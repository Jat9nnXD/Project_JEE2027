-- JEE CBT: Row Level Security (RLS) & Storage Policies

-- Helper function to check admin role safely
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Enable RLS on all 16 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answer_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- 1. Profiles
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- 2. Exams, Subjects, Chapters, Question Sources (public/authenticated read, admin write)
CREATE POLICY "exams_read_all" ON public.exams FOR SELECT USING (true);
CREATE POLICY "exams_admin_all" ON public.exams FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "subjects_read_all" ON public.subjects FOR SELECT USING (true);
CREATE POLICY "subjects_admin_all" ON public.subjects FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "chapters_read_all" ON public.chapters FOR SELECT USING (true);
CREATE POLICY "chapters_admin_all" ON public.chapters FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "sources_read_all" ON public.question_sources FOR SELECT USING (true);
CREATE POLICY "sources_admin_all" ON public.question_sources FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 3. Questions & Question Options
-- Authenticated students can read non-archived questions; admins can read/write all
CREATE POLICY "questions_read_active_or_admin" ON public.questions
  FOR SELECT USING (
    (auth.role() = 'authenticated' AND is_archived = false)
    OR public.is_admin()
  );

CREATE POLICY "questions_admin_write" ON public.questions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "options_read_active_or_admin" ON public.question_options
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id AND ((auth.role() = 'authenticated' AND q.is_archived = false) OR public.is_admin())
    )
  );

CREATE POLICY "options_admin_write" ON public.question_options
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 4. Answer Keys (STRICTLY ADMIN-ONLY; students never query this table directly)
CREATE POLICY "answer_keys_admin_only" ON public.answer_keys
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 5. Tests & Test Questions
CREATE POLICY "tests_read_published_or_admin" ON public.tests
  FOR SELECT USING (is_published = true OR public.is_admin());

CREATE POLICY "tests_admin_write" ON public.tests
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "test_questions_read_published_or_admin" ON public.test_questions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.tests t
      WHERE t.id = test_id AND (t.is_published = true OR public.is_admin())
    )
  );

CREATE POLICY "test_questions_admin_write" ON public.test_questions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 6. Attempts (Students can read own attempts; writes go through secure RPCs or own in_progress check)
CREATE POLICY "attempts_select_own_or_admin" ON public.attempts
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "attempts_insert_own" ON public.attempts
  FOR INSERT WITH CHECK (user_id = auth.uid() AND status = 'in_progress');

-- Prevent students from directly modifying status/scores outside RPC
CREATE POLICY "attempts_update_own_in_progress" ON public.attempts
  FOR UPDATE USING (user_id = auth.uid() AND status = 'in_progress')
  WITH CHECK (user_id = auth.uid() AND status = 'in_progress');

-- 7. Responses (Students can read/write own responses ONLY while attempt is in_progress)
CREATE POLICY "responses_select_own_or_admin" ON public.responses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.attempts a
      WHERE a.id = attempt_id AND (a.user_id = auth.uid() OR public.is_admin())
    )
  );

CREATE POLICY "responses_insert_own_in_progress" ON public.responses
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.attempts a
      WHERE a.id = attempt_id AND a.user_id = auth.uid() AND a.status = 'in_progress'
    )
  );

CREATE POLICY "responses_update_own_in_progress" ON public.responses
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.attempts a
      WHERE a.id = attempt_id AND a.user_id = auth.uid() AND a.status = 'in_progress'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.attempts a
      WHERE a.id = attempt_id AND a.user_id = auth.uid() AND a.status = 'in_progress'
    )
  );

-- 8. Results (Read-only for owning student; never directly writable by students)
CREATE POLICY "results_select_own_or_admin" ON public.results
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "results_admin_only_write" ON public.results
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 9. Bookmarks (Students manage only their own)
CREATE POLICY "bookmarks_own_all" ON public.bookmarks
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- 10. Question Revisions & Admin Audit Logs (Admin only)
CREATE POLICY "revisions_admin_only" ON public.question_revisions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "audit_logs_admin_only" ON public.admin_audit_logs
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Storage Bucket for question diagrams & assets
INSERT INTO storage.buckets (id, name, public)
VALUES ('question-assets', 'question-assets', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "question_assets_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'question-assets');

CREATE POLICY "question_assets_admin_insert" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'question-assets' AND public.is_admin());

CREATE POLICY "question_assets_admin_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'question-assets' AND public.is_admin());
