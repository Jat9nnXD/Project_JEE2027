-- Easy Learns: Explicit PostgreSQL Role Grants for anon and authenticated
-- RLS policies enforce row-level access; PostgreSQL still requires schema + table GRANTs.

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Public/Catalog read privileges (governed by RLS)
GRANT SELECT ON
  public.exams,
  public.subjects,
  public.chapters,
  public.question_sources,
  public.tests,
  public.test_questions
TO anon, authenticated;

-- Authenticated privileges (strictly governed by RLS policies & triggers)
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.exams,
  public.subjects,
  public.chapters,
  public.question_sources,
  public.questions,
  public.question_options,
  public.answer_keys,
  public.tests,
  public.test_questions,
  public.question_revisions,
  public.admin_audit_logs
TO authenticated;

GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.attempts, public.responses TO authenticated;
GRANT SELECT ON public.results TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.bookmarks TO authenticated;

-- Function execution privileges for secure RPCs
GRANT EXECUTE ON FUNCTION
  public.is_admin(),
  public.start_test_attempt(uuid),
  public.upsert_attempt_response(uuid, uuid, text[], text, palette_status, integer, timestamptz),
  public.submit_and_score_attempt(uuid, boolean),
  public.get_attempt_review(uuid),
  public.evaluate_practice_answer(uuid, text[], text)
TO authenticated;
