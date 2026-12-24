-- Easy Learns: Question Difficulty Tags & Historical Score-vs-Percentile Benchmarks

-- 1. Add backward-compatible difficulty column to questions (nullable so missing metadata can be filtered)
DO $$ BEGIN
  CREATE TYPE question_difficulty AS ENUM ('easy', 'medium', 'hard');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS difficulty question_difficulty;

CREATE INDEX IF NOT EXISTS idx_questions_difficulty ON public.questions(difficulty) WHERE is_archived = false;

-- 2. Assign content-appropriate difficulty tags to existing questions (preserving all existing records)
UPDATE public.questions
SET difficulty = CASE
  WHEN question_type = 'numerical' THEN 'medium'::question_difficulty
  WHEN topic IN (
    'Dimensional Analysis', 'Photoelectric Effect', 'Logic Gates', 'EM Spectrum',
    'Mole Concept & Molarity', 'Standard Limits', 'Trigonometric Identities',
    'Number of Relations', 'Modulus & Conjugate', 'Dot Product'
  ) THEN 'easy'::question_difficulty
  WHEN topic IN (
    'Lorentz Force', 'AC Circuits & Resonance', 'Capacitor Energy',
    'Aldol & Cannizzaro', 'SN1 vs SN2 Reactivity', 'Coordination Compounds',
    'IUPAC & Crystal Field', 'Definite Integration Properties', 'Inverse & Adjoint',
    'Order and Degree', 'Conditional Probability'
  ) THEN 'hard'::question_difficulty
  ELSE 'medium'::question_difficulty
END
WHERE difficulty IS NULL;

-- 3. Create Historical Score-vs-Percentile Benchmarks Table
CREATE TABLE IF NOT EXISTS public.percentile_benchmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_name text NOT NULL,
  exam_year integer,
  session text NOT NULL DEFAULT '',
  shift text NOT NULL DEFAULT '',
  min_score numeric NOT NULL,
  max_score numeric NOT NULL,
  percentile_min numeric NOT NULL CHECK (percentile_min >= 0 AND percentile_min <= 100),
  percentile_max numeric NOT NULL CHECK (percentile_max >= 0 AND percentile_max <= 100),
  rank_min integer,
  rank_max integer,
  total_candidates_reference integer,
  source_note text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.percentile_benchmarks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "percentile_benchmarks_read_active" ON public.percentile_benchmarks;
CREATE POLICY "percentile_benchmarks_read_active" ON public.percentile_benchmarks
  FOR SELECT USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "percentile_benchmarks_admin_write" ON public.percentile_benchmarks;
CREATE POLICY "percentile_benchmarks_admin_write" ON public.percentile_benchmarks
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

GRANT SELECT ON public.percentile_benchmarks TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.percentile_benchmarks TO authenticated;

-- 4. Seed Historical JEE Main Paper 1 (300-Mark Scale) Aggregate Score-vs-Percentile Reference
INSERT INTO public.percentile_benchmarks (
  dataset_name, exam_year, session, shift, min_score, max_score,
  percentile_min, percentile_max, rank_min, rank_max, total_candidates_reference, source_note, is_active
)
SELECT * FROM (VALUES
  ('JEE Main Paper 1 Historical Aggregate (300 Marks)', 2025, 'Aggregate', '', 280, 300, 99.98, 100.00, 1, 280, 1400000, 'Historical JEE Main Paper 1 (300-mark) aggregate reference. Estimated only — not an official NTA percentile.', true),
  ('JEE Main Paper 1 Historical Aggregate (300 Marks)', 2025, 'Aggregate', '', 250, 279, 99.90, 99.97, 281, 1400, 1400000, 'Historical JEE Main Paper 1 (300-mark) aggregate reference. Estimated only — not an official NTA percentile.', true),
  ('JEE Main Paper 1 Historical Aggregate (300 Marks)', 2025, 'Aggregate', '', 220, 249, 99.65, 99.89, 1401, 4900, 1400000, 'Historical JEE Main Paper 1 (300-mark) aggregate reference. Estimated only — not an official NTA percentile.', true),
  ('JEE Main Paper 1 Historical Aggregate (300 Marks)', 2025, 'Aggregate', '', 190, 219, 99.10, 99.64, 4901, 12600, 1400000, 'Historical JEE Main Paper 1 (300-mark) aggregate reference. Estimated only — not an official NTA percentile.', true),
  ('JEE Main Paper 1 Historical Aggregate (300 Marks)', 2025, 'Aggregate', '', 160, 189, 98.10, 99.09, 12601, 26600, 1400000, 'Historical JEE Main Paper 1 (300-mark) aggregate reference. Estimated only — not an official NTA percentile.', true),
  ('JEE Main Paper 1 Historical Aggregate (300 Marks)', 2025, 'Aggregate', '', 130, 159, 96.20, 98.09, 26601, 53200, 1400000, 'Historical JEE Main Paper 1 (300-mark) aggregate reference. Estimated only — not an official NTA percentile.', true),
  ('JEE Main Paper 1 Historical Aggregate (300 Marks)', 2025, 'Aggregate', '', 100, 129, 92.50, 96.19, 53201, 105000, 1400000, 'Historical JEE Main Paper 1 (300-mark) aggregate reference. Estimated only — not an official NTA percentile.', true),
  ('JEE Main Paper 1 Historical Aggregate (300 Marks)', 2025, 'Aggregate', '', 75, 99, 86.00, 92.49, 105001, 196000, 1400000, 'Historical JEE Main Paper 1 (300-mark) aggregate reference. Estimated only — not an official NTA percentile.', true),
  ('JEE Main Paper 1 Historical Aggregate (300 Marks)', 2025, 'Aggregate', '', 50, 74, 74.00, 85.99, 196001, 364000, 1400000, 'Historical JEE Main Paper 1 (300-mark) aggregate reference. Estimated only — not an official NTA percentile.', true),
  ('JEE Main Paper 1 Historical Aggregate (300 Marks)', 2025, 'Aggregate', '', 25, 49, 52.00, 73.99, 364001, 672000, 1400000, 'Historical JEE Main Paper 1 (300-mark) aggregate reference. Estimated only — not an official NTA percentile.', true),
  ('JEE Main Paper 1 Historical Aggregate (300 Marks)', 2025, 'Aggregate', '', 0, 24, 10.00, 51.99, 672001, 1260000, 1400000, 'Historical JEE Main Paper 1 (300-mark) aggregate reference. Estimated only — not an official NTA percentile.', true),
  ('JEE Main Paper 1 Historical Aggregate (300 Marks)', 2025, 'Aggregate', '', -75, -1, 0.01, 9.99, 1260001, 1400000, 1400000, 'Historical JEE Main Paper 1 (300-mark) aggregate reference. Estimated only — not an official NTA percentile.', true)
) AS v(dataset_name, exam_year, session, shift, min_score, max_score, percentile_min, percentile_max, rank_min, rank_max, total_candidates_reference, source_note, is_active)
WHERE NOT EXISTS (SELECT 1 FROM public.percentile_benchmarks LIMIT 1);

-- 5. Update get_attempt_review RPC to include difficulty, chapter_name, and topic for post-test tagged review
DROP FUNCTION IF EXISTS public.get_attempt_review(uuid);

CREATE OR REPLACE FUNCTION public.get_attempt_review(p_attempt_id uuid)
RETURNS TABLE (
  question_id uuid,
  question_order integer,
  subject_name text,
  chapter_name text,
  topic text,
  difficulty question_difficulty,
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
    COALESCE(c.name, ''),
    COALESCE(q.topic, ''),
    q.difficulty,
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
  LEFT JOIN public.chapters c ON c.id = q.chapter_id
  LEFT JOIN public.answer_keys ak ON ak.question_id = q.id AND ak.is_current = true
  LEFT JOIN public.responses r ON r.attempt_id = p_attempt_id AND r.question_id = q.id
  WHERE tq.test_id = v_attempt.test_id
  ORDER BY tq.question_order ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_attempt_review(uuid) TO authenticated;
