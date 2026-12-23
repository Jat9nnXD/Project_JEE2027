-- JEE CBT: Initial Database Schema Migration
-- Creates enums, all 16 core tables, constraints, indexes, and auth triggers.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enums
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('student', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE question_type AS ENUM ('mcq_single', 'mcq_multi', 'numerical');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE verification_status AS ENUM (
    'officially_verified',
    'independently_reviewed',
    'pending_verification',
    'disputed',
    'dropped'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE test_category AS ENUM (
    'full_mock',
    'pyq_paper',
    'subject_practice',
    'chapter_practice'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE attempt_status AS ENUM (
    'in_progress',
    'submitted',
    'expired_auto_submitted'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE palette_status AS ENUM (
    'not_visited',
    'not_answered',
    'answered',
    'marked_for_review',
    'answered_and_marked'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  role user_role NOT NULL DEFAULT 'student',
  target_year integer CHECK (target_year IS NULL OR (target_year >= 2024 AND target_year <= 2035)),
  preferred_language text NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi')),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Exams
CREATE TABLE IF NOT EXISTS public.exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  year integer NOT NULL CHECK (year >= 2002 AND year <= 2035),
  session text NOT NULL DEFAULT '',
  exam_date date,
  shift text DEFAULT '',
  official_bulletin_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Subjects
CREATE TABLE IF NOT EXISTS public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL UNIQUE,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Chapters
CREATE TABLE IF NOT EXISTS public.chapters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (subject_id, slug)
);

-- 5. Question Sources
CREATE TABLE IF NOT EXISTS public.question_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid REFERENCES public.exams(id) ON DELETE SET NULL,
  source_name text NOT NULL,
  official_url text,
  license_note text,
  redistribution_permitted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Questions (Publicly readable when published/active; NO correct answer stored here)
CREATE TABLE IF NOT EXISTS public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  chapter_id uuid REFERENCES public.chapters(id) ON DELETE SET NULL,
  topic text DEFAULT '',
  question_type question_type NOT NULL DEFAULT 'mcq_single',
  statement_en text NOT NULL,
  statement_hi text,
  image_url text,
  exam_year integer CHECK (exam_year IS NULL OR (exam_year >= 2002 AND exam_year <= 2035)),
  session text DEFAULT '',
  exam_date date,
  shift text DEFAULT '',
  source_id uuid REFERENCES public.question_sources(id) ON DELETE SET NULL,
  source_reference text NOT NULL DEFAULT '',
  verification_status verification_status NOT NULL DEFAULT 'pending_verification',
  is_archived boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Question Options
CREATE TABLE IF NOT EXISTS public.question_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  option_label text NOT NULL CHECK (option_label IN ('A', 'B', 'C', 'D')),
  option_text_en text NOT NULL DEFAULT '',
  option_text_hi text,
  image_url text,
  display_order integer NOT NULL DEFAULT 0,
  UNIQUE (question_id, option_label)
);

-- 8. Answer Keys (PRIVATE — strictly admin-only via RLS)
CREATE TABLE IF NOT EXISTS public.answer_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  revision_number integer NOT NULL DEFAULT 1 CHECK (revision_number >= 1),
  correct_option_labels text[] NOT NULL DEFAULT '{}',
  numerical_answer numeric,
  numerical_tolerance numeric NOT NULL DEFAULT 0 CHECK (numerical_tolerance >= 0),
  is_dropped boolean NOT NULL DEFAULT false,
  drop_rule text NOT NULL DEFAULT 'award_all' CHECK (drop_rule IN ('award_all', 'award_attempted', 'exclude')),
  explanation_en text NOT NULL DEFAULT '',
  explanation_hi text,
  source_reference text NOT NULL DEFAULT '',
  is_current boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (question_id, revision_number)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_answer_keys_current_unique
  ON public.answer_keys (question_id) WHERE is_current = true;

-- 9. Tests
CREATE TABLE IF NOT EXISTS public.tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid REFERENCES public.exams(id) ON DELETE SET NULL,
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  category test_category NOT NULL DEFAULT 'full_mock',
  exam_year integer,
  session text DEFAULT '',
  exam_date date,
  shift text DEFAULT '',
  duration_minutes integer NOT NULL DEFAULT 180 CHECK (duration_minutes > 0),
  total_marks numeric NOT NULL DEFAULT 300 CHECK (total_marks > 0),
  total_questions integer NOT NULL DEFAULT 75 CHECK (total_questions >= 0),
  subject_distribution jsonb NOT NULL DEFAULT '{}'::jsonb,
  section_rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  marking_scheme jsonb NOT NULL DEFAULT '{"mcq_single": {"correct": 4, "incorrect": -1}, "mcq_multi": {"correct": 4, "incorrect": -2}, "numerical": {"correct": 4, "incorrect": -1}}'::jsonb,
  language_availability text[] NOT NULL DEFAULT ARRAY['en'],
  navigation_rules jsonb NOT NULL DEFAULT '{"allow_section_switch": true, "allow_revisit": true}'::jsonb,
  allow_retake boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 10. Test Questions
CREATE TABLE IF NOT EXISTS public.test_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE RESTRICT,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  section_name text NOT NULL DEFAULT 'Section A',
  question_order integer NOT NULL CHECK (question_order >= 1),
  marks_positive numeric NOT NULL DEFAULT 4,
  marks_negative numeric NOT NULL DEFAULT -1,
  is_bonus_if_dropped boolean NOT NULL DEFAULT true,
  UNIQUE (test_id, question_id),
  UNIQUE (test_id, question_order)
);

-- 11. Attempts
CREATE TABLE IF NOT EXISTS public.attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE RESTRICT,
  status attempt_status NOT NULL DEFAULT 'in_progress',
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  submitted_at timestamptz,
  last_synced_at timestamptz NOT NULL DEFAULT now(),
  config_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 12. Responses
CREATE TABLE IF NOT EXISTS public.responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES public.attempts(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE RESTRICT,
  selected_options text[] NOT NULL DEFAULT '{}',
  numerical_response text,
  palette_status palette_status NOT NULL DEFAULT 'not_visited',
  time_spent_seconds integer NOT NULL DEFAULT 0 CHECK (time_spent_seconds >= 0),
  client_updated_at timestamptz NOT NULL DEFAULT now(),
  server_updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (attempt_id, question_id)
);

-- 13. Results
CREATE TABLE IF NOT EXISTS public.results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL UNIQUE REFERENCES public.attempts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE RESTRICT,
  total_score numeric NOT NULL,
  max_marks numeric NOT NULL,
  correct_count integer NOT NULL DEFAULT 0,
  incorrect_count integer NOT NULL DEFAULT 0,
  unattempted_count integer NOT NULL DEFAULT 0,
  dropped_count integer NOT NULL DEFAULT 0,
  accuracy_percent numeric NOT NULL DEFAULT 0,
  time_spent_seconds integer NOT NULL DEFAULT 0,
  subject_breakdown jsonb NOT NULL DEFAULT '{}'::jsonb,
  question_results jsonb NOT NULL DEFAULT '[]'::jsonb,
  scoring_config_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  answer_key_revisions jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 14. Bookmarks
CREATE TABLE IF NOT EXISTS public.bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  note text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, question_id)
);

-- 15. Question Revisions
CREATE TABLE IF NOT EXISTS public.question_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  revision_number integer NOT NULL DEFAULT 1,
  changed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  change_summary text NOT NULL DEFAULT '',
  previous_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 16. Admin Audit Logs
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_table text NOT NULL,
  target_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_chapters_subject ON public.chapters(subject_id);
CREATE INDEX IF NOT EXISTS idx_questions_subject_chapter ON public.questions(subject_id, chapter_id) WHERE is_archived = false;
CREATE INDEX IF NOT EXISTS idx_questions_year_session ON public.questions(exam_year, session) WHERE is_archived = false;
CREATE INDEX IF NOT EXISTS idx_test_questions_test ON public.test_questions(test_id, question_order);
CREATE INDEX IF NOT EXISTS idx_attempts_user_test ON public.attempts(user_id, test_id, status);
CREATE INDEX IF NOT EXISTS idx_responses_attempt ON public.responses(attempt_id);
CREATE INDEX IF NOT EXISTS idx_results_user ON public.results(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON public.bookmarks(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.admin_audit_logs(created_at DESC);

-- Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_questions_updated_at ON public.questions;
CREATE TRIGGER trg_questions_updated_at BEFORE UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_tests_updated_at ON public.tests;
CREATE TRIGGER trg_tests_updated_at BEFORE UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_attempts_updated_at ON public.attempts;
CREATE TRIGGER trg_attempts_updated_at BEFORE UPDATE ON public.attempts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile on Supabase Auth signup (always student role)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(COALESCE(NEW.email, ''), '@', 1)),
    COALESCE(NEW.email, ''),
    'student'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Prevent users from escalating their own role via profile updates
CREATE OR REPLACE FUNCTION public.prevent_role_self_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    ) THEN
      RAISE EXCEPTION 'Unauthorized: role cannot be modified by non-admin users';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_self_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_self_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_role_self_escalation();
