-- Fix PostgreSQL NULL trap: array_length('{}'::text[], 1) returns NULL (not 0),
-- so `array_length(selected_options, 1) > 0` evaluated to NULL instead of FALSE.
-- `NOT NULL` then skipped the unattempted branch and penalized visited-but-unanswered
-- MCQ questions as incorrect (-1 mark).
-- Use cardinality(...) > 0, which returns 0 for empty arrays and never NULL.

CREATE OR REPLACE FUNCTION public.submit_and_score_attempt(
  p_attempt_id uuid,
  p_is_auto_expired boolean DEFAULT false
)
RETURNS public.results
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_attempt public.attempts;
  v_existing_result public.results;
  v_test public.tests;
  v_rec RECORD;
  v_total_score numeric := 0;
  v_max_marks numeric := 0;
  v_correct_count integer := 0;
  v_incorrect_count integer := 0;
  v_unattempted_count integer := 0;
  v_dropped_count integer := 0;
  v_total_time integer := 0;
  v_accuracy numeric := 0;
  v_subject_map jsonb := '{}'::jsonb;
  v_question_results jsonb := '[]'::jsonb;
  v_revisions jsonb := '{}'::jsonb;
  v_is_attempted boolean;
  v_is_correct boolean;
  v_marks numeric;
  v_status text;
  v_num_val numeric;
  v_subj_entry jsonb;
  v_final_result public.results;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Lock attempt row to prevent concurrent duplicate submissions
  SELECT * INTO v_attempt
  FROM public.attempts
  WHERE id = p_attempt_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Attempt not found or unauthorized';
  END IF;

  -- Idempotency: if already finalized, return existing result
  IF v_attempt.status <> 'in_progress' THEN
    SELECT * INTO v_existing_result FROM public.results WHERE attempt_id = p_attempt_id;
    IF FOUND THEN
      RETURN v_existing_result;
    END IF;
  END IF;

  SELECT * INTO v_test FROM public.tests WHERE id = v_attempt.test_id;

  FOR v_rec IN
    SELECT
      tq.question_id,
      tq.subject_id,
      s.name AS subject_name,
      tq.question_order,
      tq.marks_positive,
      tq.marks_negative,
      tq.is_bonus_if_dropped,
      q.question_type,
      q.verification_status,
      ak.revision_number,
      ak.correct_option_labels,
      ak.numerical_answer,
      ak.numerical_tolerance,
      ak.is_dropped,
      ak.drop_rule,
      r.selected_options,
      r.numerical_response,
      COALESCE(r.time_spent_seconds, 0) AS time_spent_seconds
    FROM public.test_questions tq
    JOIN public.subjects s ON s.id = tq.subject_id
    JOIN public.questions q ON q.id = tq.question_id
    LEFT JOIN public.answer_keys ak ON ak.question_id = tq.question_id AND ak.is_current = true
    LEFT JOIN public.responses r ON r.attempt_id = p_attempt_id AND r.question_id = tq.question_id
    WHERE tq.test_id = v_attempt.test_id
    ORDER BY tq.question_order ASC
  LOOP
    v_max_marks := v_max_marks + v_rec.marks_positive;
    v_total_time := v_total_time + v_rec.time_spent_seconds;

    IF v_rec.revision_number IS NOT NULL THEN
      v_revisions := v_revisions || jsonb_build_object(v_rec.question_id::text, v_rec.revision_number);
    END IF;

    -- Determine if attempted (cardinality returns 0 for '{}', avoiding NULL trap)
    IF v_rec.question_type = 'numerical' THEN
      v_is_attempted := (v_rec.numerical_response IS NOT NULL AND btrim(v_rec.numerical_response) <> '');
    ELSE
      v_is_attempted := (v_rec.selected_options IS NOT NULL AND cardinality(v_rec.selected_options) > 0);
    END IF;

    v_is_correct := false;
    v_marks := 0;
    v_status := 'unattempted';

    IF COALESCE(v_rec.is_dropped, false) OR v_rec.verification_status = 'dropped' THEN
      v_dropped_count := v_dropped_count + 1;
      v_status := 'dropped';
      IF COALESCE(v_rec.drop_rule, 'award_all') = 'award_all' AND v_rec.is_bonus_if_dropped THEN
        v_marks := v_rec.marks_positive;
      ELSIF v_rec.drop_rule = 'award_attempted' AND v_is_attempted THEN
        v_marks := v_rec.marks_positive;
      ELSE
        v_marks := 0;
      END IF;
    ELSIF NOT COALESCE(v_is_attempted, false) THEN
      v_unattempted_count := v_unattempted_count + 1;
      v_status := 'unattempted';
      v_marks := 0;
    ELSE
      IF v_rec.question_type = 'numerical' THEN
        BEGIN
          v_num_val := btrim(v_rec.numerical_response)::numeric;
          IF v_rec.numerical_answer IS NOT NULL AND abs(v_num_val - v_rec.numerical_answer) <= COALESCE(v_rec.numerical_tolerance, 0) THEN
            v_is_correct := true;
          END IF;
        EXCEPTION WHEN OTHERS THEN
          v_is_correct := false;
        END;
      ELSE
        -- Compare sorted arrays for MCQ single/multi
        IF v_rec.correct_option_labels IS NOT NULL AND
           (SELECT array_agg(x ORDER BY x) FROM unnest(v_rec.selected_options) x) =
           (SELECT array_agg(y ORDER BY y) FROM unnest(v_rec.correct_option_labels) y) THEN
          v_is_correct := true;
        END IF;
      END IF;

      IF v_is_correct THEN
        v_correct_count := v_correct_count + 1;
        v_marks := v_rec.marks_positive;
        v_status := 'correct';
      ELSE
        v_incorrect_count := v_incorrect_count + 1;
        v_marks := v_rec.marks_negative;
        v_status := 'incorrect';
      END IF;
    END IF;

    v_total_score := v_total_score + v_marks;

    -- Subject breakdown accumulation
    v_subj_entry := COALESCE(
      v_subject_map -> v_rec.subject_name,
      jsonb_build_object(
        'score', 0,
        'max_marks', 0,
        'correct', 0,
        'incorrect', 0,
        'unattempted', 0,
        'dropped', 0,
        'time_spent_seconds', 0
      )
    );

    v_subj_entry := jsonb_build_object(
      'score', (v_subj_entry ->> 'score')::numeric + v_marks,
      'max_marks', (v_subj_entry ->> 'max_marks')::numeric + v_rec.marks_positive,
      'correct', (v_subj_entry ->> 'correct')::integer + CASE WHEN v_status = 'correct' THEN 1 ELSE 0 END,
      'incorrect', (v_subj_entry ->> 'incorrect')::integer + CASE WHEN v_status = 'incorrect' THEN 1 ELSE 0 END,
      'unattempted', (v_subj_entry ->> 'unattempted')::integer + CASE WHEN v_status = 'unattempted' THEN 1 ELSE 0 END,
      'dropped', (v_subj_entry ->> 'dropped')::integer + CASE WHEN v_status = 'dropped' THEN 1 ELSE 0 END,
      'time_spent_seconds', (v_subj_entry ->> 'time_spent_seconds')::integer + v_rec.time_spent_seconds
    );

    v_subject_map := jsonb_set(v_subject_map, ARRAY[v_rec.subject_name], v_subj_entry);

    v_question_results := v_question_results || jsonb_build_array(
      jsonb_build_object(
        'question_id', v_rec.question_id,
        'question_order', v_rec.question_order,
        'subject_name', v_rec.subject_name,
        'status', v_status,
        'marks_awarded', v_marks,
        'selected_options', COALESCE(v_rec.selected_options, '{}'),
        'numerical_response', v_rec.numerical_response,
        'time_spent_seconds', v_rec.time_spent_seconds
      )
    );
  END LOOP;

  IF (v_correct_count + v_incorrect_count) > 0 THEN
    v_accuracy := round((v_correct_count::numeric / (v_correct_count + v_incorrect_count)::numeric) * 100, 2);
  ELSE
    v_accuracy := 0;
  END IF;

  INSERT INTO public.results (
    attempt_id,
    user_id,
    test_id,
    total_score,
    max_marks,
    correct_count,
    incorrect_count,
    unattempted_count,
    dropped_count,
    accuracy_percent,
    time_spent_seconds,
    subject_breakdown,
    question_results,
    scoring_config_snapshot,
    answer_key_revisions
  )
  VALUES (
    p_attempt_id,
    v_user_id,
    v_attempt.test_id,
    v_total_score,
    v_max_marks,
    v_correct_count,
    v_incorrect_count,
    v_unattempted_count,
    v_dropped_count,
    v_accuracy,
    v_total_time,
    v_subject_map,
    v_question_results,
    v_attempt.config_snapshot,
    v_revisions
  )
  RETURNING * INTO v_final_result;

  UPDATE public.attempts
  SET
    status = CASE WHEN p_is_auto_expired OR now() > expires_at THEN 'expired_auto_submitted'::attempt_status ELSE 'submitted'::attempt_status END,
    submitted_at = now()
  WHERE id = p_attempt_id;

  RETURN v_final_result;
END;
$$;

-- Also fix the same empty-array NULL trap in complete_practice_session
CREATE OR REPLACE FUNCTION public.complete_practice_session(
  p_subject_id UUID,
  p_chapter_id UUID,
  p_practice_mode TEXT,
  p_difficulty_filter TEXT,
  p_duration_seconds INTEGER,
  p_filters_snapshot JSONB,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_session_id UUID;
  v_mode TEXT;
  v_total INTEGER := 0;
  v_attempted INTEGER := 0;
  v_correct INTEGER := 0;
  v_incorrect INTEGER := 0;
  v_unattempted INTEGER := 0;
  v_total_score NUMERIC(8,2) := 0;
  v_max_marks NUMERIC(8,2) := 0;
  v_accuracy NUMERIC(5,2) := 0;
  v_item JSONB;
  v_q RECORD;
  v_ak RECORD;
  v_sel TEXT[];
  v_num_text TEXT;
  v_num_val NUMERIC;
  v_tol NUMERIC;
  v_status TEXT;
  v_marks NUMERIC(6,2);
  v_time_spent INTEGER;
  v_seen UUID[] := ARRAY[]::UUID[];
  v_reviews JSONB := '[]'::jsonb;
  v_sorted_sel TEXT[];
  v_sorted_ans TEXT[];
  v_q_id UUID;
  v_is_attempted BOOLEAN;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Practice session must include at least one question';
  END IF;

  v_mode := CASE WHEN p_practice_mode IN ('learn', 'test', 'weak', 'pyq') THEN p_practice_mode ELSE 'learn' END;

  INSERT INTO public.practice_sessions (
    user_id, subject_id, chapter_id, practice_mode, difficulty_filter,
    duration_seconds, filters_snapshot, started_at, completed_at
  )
  VALUES (
    v_user_id, p_subject_id, p_chapter_id, v_mode, COALESCE(NULLIF(p_difficulty_filter, ''), 'all'),
    GREATEST(0, COALESCE(p_duration_seconds, 0)), COALESCE(p_filters_snapshot, '{}'::jsonb),
    now() - make_interval(secs => GREATEST(0, COALESCE(p_duration_seconds, 0))),
    now()
  )
  RETURNING id INTO v_session_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    BEGIN
      v_q_id := (v_item ->> 'question_id')::uuid;
    EXCEPTION WHEN OTHERS THEN
      CONTINUE;
    END;

    IF v_q_id IS NULL OR v_q_id = ANY(v_seen) THEN
      CONTINUE;
    END IF;
    v_seen := array_append(v_seen, v_q_id);

    SELECT q.id, q.question_type, q.topic, q.difficulty, q.source_reference
    INTO v_q
    FROM public.questions q
    WHERE q.id = v_q_id;

    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    SELECT ak.correct_option_labels, ak.numerical_answer, ak.numerical_tolerance,
           ak.explanation_en, ak.is_dropped
    INTO v_ak
    FROM public.answer_keys ak
    WHERE ak.question_id = v_q_id;

    v_total := v_total + 1;
    v_max_marks := v_max_marks + 4;

    v_sel := ARRAY(
      SELECT jsonb_array_elements_text(COALESCE(v_item -> 'selected_options', '[]'::jsonb))
    );
    v_num_text := NULLIF(btrim(COALESCE(v_item ->> 'numerical_response', '')), '');
    v_time_spent := GREATEST(0, COALESCE((v_item ->> 'time_spent_seconds')::integer, 0));

    v_is_attempted := (
      (v_q.question_type = 'numerical' AND v_num_text IS NOT NULL) OR
      (v_q.question_type <> 'numerical' AND cardinality(COALESCE(v_sel, ARRAY[]::TEXT[])) > 0)
    );

    v_marks := 0;
    IF COALESCE(v_ak.is_dropped, false) THEN
      v_status := 'dropped';
      v_marks := 4;
      v_total_score := v_total_score + 4;
    ELSIF NOT COALESCE(v_is_attempted, false) THEN
      v_status := 'unattempted';
      v_unattempted := v_unattempted + 1;
    ELSIF v_q.question_type = 'numerical' THEN
      v_attempted := v_attempted + 1;
      BEGIN
        v_num_val := v_num_text::numeric;
        v_tol := COALESCE(v_ak.numerical_tolerance, 0.01);
        IF v_ak.numerical_answer IS NOT NULL AND abs(v_num_val - v_ak.numerical_answer) <= v_tol THEN
          v_status := 'correct';
          v_marks := 4;
          v_correct := v_correct + 1;
        ELSE
          v_status := 'incorrect';
          v_marks := 0;
          v_incorrect := v_incorrect + 1;
        END IF;
      EXCEPTION WHEN OTHERS THEN
        v_status := 'incorrect';
        v_marks := 0;
        v_incorrect := v_incorrect + 1;
      END;
      v_total_score := v_total_score + v_marks;
    ELSE
      v_attempted := v_attempted + 1;
      SELECT ARRAY(SELECT unnest(COALESCE(v_sel, ARRAY[]::TEXT[])) ORDER BY 1) INTO v_sorted_sel;
      SELECT ARRAY(SELECT unnest(COALESCE(v_ak.correct_option_labels, ARRAY[]::TEXT[])) ORDER BY 1) INTO v_sorted_ans;
      IF cardinality(COALESCE(v_sorted_ans, ARRAY[]::TEXT[])) > 0 AND v_sorted_sel = v_sorted_ans THEN
        v_status := 'correct';
        v_marks := 4;
        v_correct := v_correct + 1;
      ELSE
        v_status := 'incorrect';
        v_marks := -1;
        v_incorrect := v_incorrect + 1;
      END IF;
      v_total_score := v_total_score + v_marks;
    END IF;

    INSERT INTO public.practice_responses (
      practice_session_id, user_id, question_id, selected_options,
      numerical_response, evaluation_status, marks_awarded, time_spent_seconds
    )
    VALUES (
      v_session_id, v_user_id, v_q_id, COALESCE(v_sel, ARRAY[]::TEXT[]),
      v_num_text, v_status, v_marks, v_time_spent
    );

    v_reviews := v_reviews || jsonb_build_array(
      jsonb_build_object(
        'question_id', v_q_id,
        'status', v_status,
        'marks_awarded', v_marks,
        'correct_option_labels', COALESCE(v_ak.correct_option_labels, ARRAY[]::TEXT[]),
        'numerical_answer', v_ak.numerical_answer,
        'explanation_en', COALESCE(v_ak.explanation_en, ''),
        'is_dropped', COALESCE(v_ak.is_dropped, false),
        'source_reference', COALESCE(v_q.source_reference, ''),
        'difficulty', v_q.difficulty,
        'topic', COALESCE(v_q.topic, ''),
        'selected_options', COALESCE(v_sel, ARRAY[]::TEXT[]),
        'numerical_response', v_num_text,
        'time_spent_seconds', v_time_spent
      )
    );
  END LOOP;

  IF (v_correct + v_incorrect) > 0 THEN
    v_accuracy := round((v_correct::numeric / (v_correct + v_incorrect)::numeric) * 100, 1);
  END IF;

  UPDATE public.practice_sessions
  SET
    total_questions = v_total,
    attempted_count = v_attempted,
    correct_count = v_correct,
    incorrect_count = v_incorrect,
    unattempted_count = v_unattempted,
    total_score = v_total_score,
    max_marks = v_max_marks,
    accuracy_percent = v_accuracy
  WHERE id = v_session_id;

  RETURN jsonb_build_object(
    'session_id', v_session_id,
    'total_questions', v_total,
    'attempted_count', v_attempted,
    'correct_count', v_correct,
    'incorrect_count', v_incorrect,
    'unattempted_count', v_unattempted,
    'total_score', v_total_score,
    'max_marks', v_max_marks,
    'accuracy_percent', v_accuracy,
    'duration_seconds', GREATEST(0, COALESCE(p_duration_seconds, 0)),
    'reviews', v_reviews
  );
END;
$$;

-- Safely recalculate any historical results rows where empty responses were falsely marked incorrect
DO $$
DECLARE
  v_res RECORD;
  v_elem jsonb;
  v_new_qr jsonb;
  v_subj_map jsonb;
  v_subj_entry jsonb;
  v_subj_name text;
  v_status text;
  v_marks numeric;
  v_max_q numeric;
  v_time integer;
  v_total_score numeric;
  v_correct integer;
  v_incorrect integer;
  v_unattempted integer;
  v_dropped integer;
  v_accuracy numeric;
  v_changed boolean;
  v_has_sel boolean;
  v_has_num boolean;
BEGIN
  FOR v_res IN SELECT * FROM public.results LOOP
    v_new_qr := '[]'::jsonb;
    v_subj_map := '{}'::jsonb;
    v_total_score := 0;
    v_correct := 0;
    v_incorrect := 0;
    v_unattempted := 0;
    v_dropped := 0;
    v_changed := false;

    FOR v_elem IN SELECT value FROM jsonb_array_elements(COALESCE(v_res.question_results, '[]'::jsonb)) LOOP
      v_status := v_elem ->> 'status';
      v_marks := COALESCE((v_elem ->> 'marks_awarded')::numeric, 0);
      v_subj_name := COALESCE(v_elem ->> 'subject_name', 'General');
      v_time := COALESCE((v_elem ->> 'time_spent_seconds')::integer, 0);

      v_has_sel := (
        jsonb_typeof(v_elem -> 'selected_options') = 'array'
        AND jsonb_array_length(v_elem -> 'selected_options') > 0
      );
      v_has_num := (
        v_elem ->> 'numerical_response' IS NOT NULL
        AND btrim(v_elem ->> 'numerical_response') <> ''
      );

      IF v_status = 'incorrect' AND NOT v_has_sel AND NOT v_has_num THEN
        v_status := 'unattempted';
        v_marks := 0;
        v_elem := jsonb_set(jsonb_set(v_elem, '{status}', '"unattempted"'::jsonb), '{marks_awarded}', '0'::jsonb);
        v_changed := true;
      END IF;

      v_total_score := v_total_score + v_marks;
      IF v_status = 'correct' THEN
        v_correct := v_correct + 1;
      ELSIF v_status = 'incorrect' THEN
        v_incorrect := v_incorrect + 1;
      ELSIF v_status = 'unattempted' THEN
        v_unattempted := v_unattempted + 1;
      ELSIF v_status = 'dropped' THEN
        v_dropped := v_dropped + 1;
      END IF;

      -- Preserve original per-subject max_marks from existing subject_breakdown
      v_max_q := COALESCE((v_res.subject_breakdown -> v_subj_name ->> 'max_marks')::numeric, 0);

      v_subj_entry := COALESCE(
        v_subj_map -> v_subj_name,
        jsonb_build_object(
          'score', 0,
          'max_marks', v_max_q,
          'correct', 0,
          'incorrect', 0,
          'unattempted', 0,
          'dropped', 0,
          'time_spent_seconds', 0
        )
      );

      v_subj_entry := jsonb_build_object(
        'score', (v_subj_entry ->> 'score')::numeric + v_marks,
        'max_marks', v_max_q,
        'correct', (v_subj_entry ->> 'correct')::integer + CASE WHEN v_status = 'correct' THEN 1 ELSE 0 END,
        'incorrect', (v_subj_entry ->> 'incorrect')::integer + CASE WHEN v_status = 'incorrect' THEN 1 ELSE 0 END,
        'unattempted', (v_subj_entry ->> 'unattempted')::integer + CASE WHEN v_status = 'unattempted' THEN 1 ELSE 0 END,
        'dropped', (v_subj_entry ->> 'dropped')::integer + CASE WHEN v_status = 'dropped' THEN 1 ELSE 0 END,
        'time_spent_seconds', (v_subj_entry ->> 'time_spent_seconds')::integer + v_time
      );

      v_subj_map := jsonb_set(v_subj_map, ARRAY[v_subj_name], v_subj_entry);
      v_new_qr := v_new_qr || jsonb_build_array(v_elem);
    END LOOP;

    IF v_changed THEN
      IF (v_correct + v_incorrect) > 0 THEN
        v_accuracy := round((v_correct::numeric / (v_correct + v_incorrect)::numeric) * 100, 2);
      ELSE
        v_accuracy := 0;
      END IF;

      UPDATE public.results
      SET
        total_score = v_total_score,
        correct_count = v_correct,
        incorrect_count = v_incorrect,
        unattempted_count = v_unattempted,
        dropped_count = v_dropped,
        accuracy_percent = v_accuracy,
        subject_breakdown = v_subj_map,
        question_results = v_new_qr
      WHERE id = v_res.id;
    END IF;
  END LOOP;
END;
$$;
