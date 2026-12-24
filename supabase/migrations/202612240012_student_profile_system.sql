-- Migration: Complete Student Profile & Account System
-- Safe, idempotent, preserves all existing user records, roles, tests, questions, and results.

-- 1. Extend existing public.profiles table with student profile fields
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS student_id TEXT,
  ADD COLUMN IF NOT EXISTS target_exam TEXT NOT NULL DEFAULT 'JEE Main 2027',
  ADD COLUMN IF NOT EXISTS target_percentile NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS prep_preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS profile_completed BOOLEAN NOT NULL DEFAULT false;

-- Constraints (added safely via DO block)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_student_id_key'
  ) THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_student_id_key UNIQUE (student_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_target_percentile_range'
  ) THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_target_percentile_range
      CHECK (target_percentile IS NULL OR (target_percentile >= 0 AND target_percentile <= 100));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_account_status_check'
  ) THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_account_status_check
      CHECK (account_status IN ('active', 'inactive', 'suspended'));
  END IF;
END $$;

-- 2. Helper function to generate unique readable student IDs (e.g., EL27-A3F9C2)
CREATE OR REPLACE FUNCTION public.generate_student_id(p_user_id UUID)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT 'EL27-' || upper(substr(replace(p_user_id::text, '-', ''), 1, 6));
$$;

-- Backfill student_id and sensible defaults for existing profiles without overwriting user data
UPDATE public.profiles
SET
  student_id = public.generate_student_id(id),
  target_year = COALESCE(target_year, 2027),
  target_exam = COALESCE(NULLIF(target_exam, ''), 'JEE Main 2027'),
  account_status = COALESCE(NULLIF(account_status, ''), 'active')
WHERE student_id IS NULL;

-- Ensure new rows automatically receive a student_id if omitted
ALTER TABLE public.profiles
  ALTER COLUMN student_id SET DEFAULT ('EL27-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)));

-- 3. Update handle_new_user() trigger so Google & Email signups auto-populate student_id, avatar_url, target_exam
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role user_role := 'student';
  v_avatar TEXT;
  v_name TEXT;
  v_target_year INTEGER;
BEGIN
  IF lower(COALESCE(NEW.email, '')) = 'jat9nn@gmail.com' THEN
    v_role := 'admin';
  END IF;

  v_name := COALESCE(
    NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'name', ''),
    split_part(COALESCE(NEW.email, ''), '@', 1)
  );

  v_avatar := COALESCE(
    NULLIF(NEW.raw_user_meta_data ->> 'avatar_url', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'picture', '')
  );

  BEGIN
    v_target_year := COALESCE((NEW.raw_user_meta_data ->> 'target_year')::integer, 2027);
  EXCEPTION WHEN OTHERS THEN
    v_target_year := 2027;
  END;

  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    role,
    student_id,
    target_exam,
    target_year,
    avatar_url,
    account_status
  )
  VALUES (
    NEW.id,
    v_name,
    COALESCE(NEW.email, ''),
    v_role,
    public.generate_student_id(NEW.id),
    'JEE Main 2027',
    v_target_year,
    v_avatar,
    'active'
  )
  ON CONFLICT (id) DO UPDATE SET
    role = CASE
      WHEN lower(EXCLUDED.email) = 'jat9nn@gmail.com' THEN 'admin'::user_role
      ELSE public.profiles.role
    END,
    student_id = COALESCE(public.profiles.student_id, EXCLUDED.student_id),
    avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url),
    email = COALESCE(NULLIF(public.profiles.email, ''), EXCLUDED.email);

  RETURN NEW;
END;
$$;

-- 4. Ensure RLS is enabled on public.profiles & add safe INSERT policy for self-healing
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'profiles_insert_own'
  ) THEN
    CREATE POLICY profiles_insert_own ON public.profiles
      FOR INSERT
      WITH CHECK (id = auth.uid() AND role = 'student');
  END IF;
END $$;

-- Prevent students from escalating their own role or modifying account_status
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    NEW.role := OLD.role;
    NEW.account_status := OLD.account_status;
    NEW.student_id := COALESCE(OLD.student_id, NEW.student_id);
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_privileged_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_privileged_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_privileged_columns();

-- 5. Create secure 'avatars' Storage bucket (2 MB max, images only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

-- Storage RLS policies for 'avatars' bucket: public read, users can only write/delete their own folder
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'avatars_public_read'
  ) THEN
    CREATE POLICY avatars_public_read ON storage.objects
      FOR SELECT
      USING (bucket_id = 'avatars');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'avatars_insert_own'
  ) THEN
    CREATE POLICY avatars_insert_own ON storage.objects
      FOR INSERT
      TO authenticated
      WITH CHECK (
        bucket_id = 'avatars'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'avatars_update_own'
  ) THEN
    CREATE POLICY avatars_update_own ON storage.objects
      FOR UPDATE
      TO authenticated
      USING (
        bucket_id = 'avatars'
        AND (storage.foldername(name))[1] = auth.uid()::text
      )
      WITH CHECK (
        bucket_id = 'avatars'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'avatars_delete_own'
  ) THEN
    CREATE POLICY avatars_delete_own ON storage.objects
      FOR DELETE
      TO authenticated
      USING (
        bucket_id = 'avatars'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;
END $$;
