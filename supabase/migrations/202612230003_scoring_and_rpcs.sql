-- JEE CBT: Secure Server-Side RPCs & Scoring Engine

-- 1. Start or resume a test attempt using server timestamps
CREATE OR REPLACE FUNCTION public.start_test_attempt(p_test_id uuid)
RETURNS public.attempts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_test public.tests;
  v_existing public.attempts;
  v_new_attempt public.attempts;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_test
  FROM public.tests
  WHERE id = p_test_id AND is_published = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Test not found or not published';
  END IF;

  -- Check if there is an active in_progress attempt that has not expired
  SELECT * INTO v_existing
  FROM public.attempts
  WHERE user_id = v_user_id
    AND test_id = p_test_id
    AND status = 'in_progress'
  ORDER BY created_at DESC
  LIMIT 1;

  IF FOUND THEN
    IF v_existing.expires_at > now() THEN
      RETURN v_existing;
    ELSE
      -- Auto-finalize expired attempt before starting a new one
      PERFORM public.submit_and_score_attempt(v_existing.id, true);
    END IF;
  END IF;

  -- Check retake policy
  IF NOT v_test.allow_retake THEN
    IF EXISTS (
      SELECT 1 FROM public.attempts
      WHERE user_id = v_user_id AND test_id = p_test_id
    ) THEN
      RAISE EXCEPTION 'Retakes are not permitted for this test';
    END IF;
  END IF;

  INSERT INTO public.attempts (
    user_id,
    test_id,
    status,
    started_at,
    expires_at,
    config_snapshot
  )
  VALUES (
    v_user_id,
    p_test_id,
    'in_progress',
    now(),
    now() + make_interval(mins => v_test.duration_minutes),
    jsonb_build_object(
      'title', v_test.title,
      'duration_minutes', v_test.duration_minutes,
      'total_marks', v_test.total_marks,
      'marking_scheme', v_test.marking_scheme,
      'section_rules', v_test.section_rules
    )
  )
  RETURNING * INTO v_new_attempt;

  RETURN v_new_attempt;
END;
$$;

-- 2. Safe response upsert (prevents stale offline data from overwriting newer server data)
CREATE OR REPLACE FUNCTION public.upsert_attempt_response(
  p_attempt_id uuid,
  p_question_id uuid,
  p_selected_options text[],
  p_numerical_response text,
  p_palette_status palette_status,
  p_time_spent_seconds integer,
  p_client_updated_at timestamptz
)
RETURNS public.responses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_attempt public.attempts;
  v_existing public.responses;
  v_result public.responses;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_attempt
  FROM public.attempts
  WHERE id = p_attempt_id AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Attempt not found or unauthorized';
  END IF;

  IF v_attempt.status <> 'in_progress' THEN
    RAISE EXCEPTION 'Attempt is already finalized';
  END IF;

  -- Allow small 15-second grace window for network transit
  IF now() > (v_attempt.expires_at + interval '15 seconds') THEN
    RAISE EXCEPTION 'Examination deadline has expired';
  END IF;

  SELECT * INTO v_existing
  FROM public.responses
  WHERE attempt_id = p_attempt_id AND question_id = p_question_id;

  IF FOUND AND v_existing.client_updated_at > p_client_updated_at THEN
    -- Server already has newer data; do not overwrite with stale local buffer
    RETURN v_existing;
  END IF;

  INSERT INTO public.responses (
    attempt_id,
    question_id,
    selected_options,
    numerical_response,
    palette_status,
    time_spent_seconds,
    client_updated_at,
    server_updated_at
  )
  VALUES (
    p_attempt_id,
    p_question_id,
    COALESCE(p_selected_options, '{}'),
    p_numerical_response,
    COALESCE(p_palette_status, 'not_visited'),
    GREATEST(0, COALESCE(p_time_spent_seconds, 0)),
    p_client_updated_at,
    now()
  )
  ON CONFLICT (attempt_id, question_id) DO UPDATE SET
    selected_options = EXCLUDED.selected_options,
    numerical_response = EXCLUDED.numerical_response,
    palette_status = EXCLUDED.palette_status,
    time_spent_seconds = GREATEST(public.responses.time_spent_seconds, EXCLUDED.time_spent_seconds),
    client_updated_at = EXCLUDED.client_updated_at,
    server_updated_at = now()
  RETURNING * INTO v_result;

  UPDATE public.attempts SET last_synced_at = now() WHERE id = p_attempt_id;

  RETURN v_result;
END;
$$;

-- 3. Atomic, Idempotent Server-Side Scoring Engine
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

    -- Determine if attempted
    IF v_rec.question_type = 'numerical' THEN
      v_is_attempted := (v_rec.numerical_response IS NOT NULL AND btrim(v_rec.numerical_response) <> '');
    ELSE
      v_is_attempted := (v_rec.selected_options IS NOT NULL AND array_length(v_rec.selected_options, 1) > 0);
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
    ELSIF NOT v_is_attempted THEN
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

-- 4. Post-submission review RPC (exposes correct answers & explanations ONLY after attempt is finalized)
CREATE OR REPLACE FUNCTION public.get_attempt_review(p_attempt_id uuid)
RETURNS TABLE (
  question_id uuid,
  question_order integer,
  subject_name text,
  question_type question_type,
  statement_en text,
  image_url text,
  verification_status verification_status,
  source_reference text,
  options jsonb,
  correct_option_labels text[],
  numerical_answer numeric,
  explanation_en text,
  selected_options text[],
  numerical_response text,
  time_spent_seconds integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_attempt public.attempts;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_attempt
  FROM public.attempts
  WHERE id = p_attempt_id AND (user_id = v_user_id OR public.is_admin());

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Attempt not found';
  END IF;

  IF v_attempt.status = 'in_progress' THEN
    RAISE EXCEPTION 'Review is locked until the examination is submitted';
  END IF;

  RETURN QUERY
  SELECT
    q.id,
    tq.question_order,
    s.name,
    q.question_type,
    q.statement_en,
    q.image_url,
    q.verification_status,
    q.source_reference,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'option_label', qo.option_label,
            'option_text_en', qo.option_text_en,
            'image_url', qo.image_url
          ) ORDER BY qo.display_order
        )
        FROM public.question_options qo
        WHERE qo.question_id = q.id
      ),
      '[]'::jsonb
    ) AS options,
    ak.correct_option_labels,
    ak.numerical_answer,
    ak.explanation_en,
    COALESCE(r.selected_options, '{}'),
    r.numerical_response,
    COALESCE(r.time_spent_seconds, 0)
  FROM public.test_questions tq
  JOIN public.questions q ON q.id = tq.question_id
  JOIN public.subjects s ON s.id = tq.subject_id
  LEFT JOIN public.answer_keys ak ON ak.question_id = q.id AND ak.is_current = true
  LEFT JOIN public.responses r ON r.attempt_id = p_attempt_id AND r.question_id = q.id
  WHERE tq.test_id = v_attempt.test_id
  ORDER BY tq.question_order ASC;
END;
$$;

-- 5. Practice Mode Answer Evaluator (evaluates single question on server without exposing answer_keys table)
CREATE OR REPLACE FUNCTION public.evaluate_practice_answer(
  p_question_id uuid,
  p_selected_options text[],
  p_numerical_response text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_q public.questions;
  v_ak public.answer_keys;
  v_is_correct boolean := false;
  v_num_val numeric;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_q FROM public.questions WHERE id = p_question_id AND is_archived = false;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Question not found';
  END IF;

  SELECT * INTO v_ak FROM public.answer_keys WHERE question_id = p_question_id AND is_current = true;
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'is_correct', false,
      'is_dropped', false,
      'correct_option_labels', '[]'::jsonb,
      'numerical_answer', null,
      'explanation_en', 'Answer key not yet published for this question.',
      'source_reference', v_q.source_reference
    );
  END IF;

  IF v_ak.is_dropped THEN
    v_is_correct := true;
  ELSIF v_q.question_type = 'numerical' THEN
    BEGIN
      v_num_val := btrim(p_numerical_response)::numeric;
      IF v_ak.numerical_answer IS NOT NULL AND abs(v_num_val - v_ak.numerical_answer) <= COALESCE(v_ak.numerical_tolerance, 0) THEN
        v_is_correct := true;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      v_is_correct := false;
    END;
  ELSE
    IF (SELECT array_agg(x ORDER BY x) FROM unnest(COALESCE(p_selected_options, '{}')) x) =
       (SELECT array_agg(y ORDER BY y) FROM unnest(v_ak.correct_option_labels) y) THEN
      v_is_correct := true;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'is_correct', v_is_correct,
    'is_dropped', v_ak.is_dropped,
    'correct_option_labels', to_jsonb(v_ak.correct_option_labels),
    'numerical_answer', v_ak.numerical_answer,
    'explanation_en', v_ak.explanation_en,
    'source_reference', COALESCE(NULLIF(v_ak.source_reference, ''), v_q.source_reference)
  );
END;
$$;
