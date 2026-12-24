-- Migration: Persistent Chapter-wise PYQ Practice Sessions & Secure Server-side Evaluation
-- Safe, additive, idempotent. Preserves all existing tables, records, answer_keys privacy, and RLS.

-- 1. practice_sessions table
CREATE TABLE IF NOT EXISTS public.practice_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  chapter_id UUID REFERENCES public.chapters(id) ON DELETE SET NULL,
  total_questions INTEGER NOT NULL DEFAULT 0 CHECK (total_questions >= 0),
  attempted_count INTEGER NOT NULL DEFAULT 0 CHECK (attempted_count >= 0),
  correct_count INTEGER NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
  incorrect_count INTEGER NOT NULL DEFAULT 0 CHECK (incorrect_count >= 0),
  unattempted_count INTEGER NOT NULL DEFAULT 0 CHECK (unattempted_count >= 0),
  total_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  max_marks NUMERIC(8,2) NOT NULL DEFAULT 0,
  accuracy_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  difficulty_filter TEXT NOT NULL DEFAULT 'all',
  practice_mode TEXT NOT NULL DEFAULT 'learn' CHECK (practice_mode IN ('learn', 'test', 'weak', 'pyq')),
  filters_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_practice_sessions_user ON public.practice_sessions(user_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_practice_sessions_chapter ON public.practice_sessions(user_id, chapter_id);
CREATE INDEX IF NOT EXISTS idx_practice_sessions_subject ON public.practice_sessions(user_id, subject_id);

-- 2. practice_responses table (never stores answer_keys or correct answers)
CREATE TABLE IF NOT EXISTS public.practice_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_session_id UUID NOT NULL REFERENCES public.practice_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  selected_options TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  numerical_response TEXT,
  evaluation_status TEXT NOT NULL CHECK (evaluation_status IN ('correct', 'incorrect', 'unattempted', 'dropped')),
  marks_awarded NUMERIC(6,2) NOT NULL DEFAULT 0,
  time_spent_seconds INTEGER NOT NULL DEFAULT 0 CHECK (time_spent_seconds >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (practice_session_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_practice_responses_session ON public.practice_responses(practice_session_id);
CREATE INDEX IF NOT EXISTS idx_practice_responses_user_q ON public.practice_responses(user_id, question_id);
CREATE INDEX IF NOT EXISTS idx_practice_responses_user_status ON public.practice_responses(user_id, evaluation_status);

-- 3. Enable RLS and isolate student records
ALTER TABLE public.practice_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.practice_responses ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='practice_sessions' AND policyname='practice_sessions_select_own_or_admin') THEN
    CREATE POLICY practice_sessions_select_own_or_admin ON public.practice_sessions
      FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='practice_sessions' AND policyname='practice_sessions_insert_own') THEN
    CREATE POLICY practice_sessions_insert_own ON public.practice_sessions
      FOR INSERT WITH CHECK (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='practice_sessions' AND policyname='practice_sessions_update_own') THEN
    CREATE POLICY practice_sessions_update_own ON public.practice_sessions
      FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='practice_responses' AND policyname='practice_responses_select_own_or_admin') THEN
    CREATE POLICY practice_responses_select_own_or_admin ON public.practice_responses
      FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='practice_responses' AND policyname='practice_responses_insert_own') THEN
    CREATE POLICY practice_responses_insert_own ON public.practice_responses
      FOR INSERT WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE ON public.practice_sessions TO authenticated;
GRANT SELECT, INSERT ON public.practice_responses TO authenticated;

-- 4. Secure server-side RPC to evaluate and persist a completed practice session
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

    -- Prevent duplicates in a single session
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
      (v_q.question_type <> 'numerical' AND array_length(v_sel, 1) > 0)
    );

    v_marks := 0;
    IF COALESCE(v_ak.is_dropped, false) THEN
      v_status := 'dropped';
      v_marks := 4;
      v_total_score := v_total_score + 4;
    ELSIF NOT v_is_attempted THEN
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
      IF array_length(v_sorted_ans, 1) > 0 AND v_sorted_sel = v_sorted_ans THEN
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

GRANT EXECUTE ON FUNCTION public.complete_practice_session(UUID, UUID, TEXT, TEXT, INTEGER, JSONB, JSONB) TO authenticated;
