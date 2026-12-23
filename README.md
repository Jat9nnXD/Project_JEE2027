# JEE CBT — Practice Like the Real Examination

An independent, free Computer-Based Test (CBT) practice platform for **JEE Main Paper 1 (B.E./B.Tech.)** aspirants, built with React, Vite, TypeScript, and Supabase.

> **Disclaimer:** JEE CBT is an independent practice platform and is not officially affiliated with the National Testing Agency (NTA).

---

## Tech Stack

- **Frontend:** React 19, Vite, TypeScript (strict mode), React Router, Lucide React, KaTeX, SheetJS (`xlsx`), CSS Modules + CSS custom properties (Light & Dark themes)
- **Backend & Database:** Supabase (PostgreSQL, Row Level Security, PL/pgSQL RPCs, Supabase Auth, Supabase Storage, Deno Edge Functions)
- **Hosting:** Vercel (frontend) + Supabase (backend)

---

## Required Credentials & Setup

### 1. Create a Supabase Project
1. Create a new project at [supabase.com](https://supabase.com).
2. Copy your **Project URL** and **Anon Key** from **Project Settings → API**.
3. Create a `.env` file in the project root (see `.env.example`):
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

### 2. Apply Database Migrations
Run the SQL migrations in `supabase/migrations/` in order (via Supabase SQL Editor or `supabase db push`):
1. `202612230001_initial_schema.sql` — All 16 tables, indexes, and auth triggers
2. `202612230002_rls_and_storage.sql` — Row Level Security policies and `question-assets` storage bucket
3. `202612230003_scoring_and_rpcs.sql` — Server-side attempt lifecycle, response sync, atomic scoring engine, review RPC, and practice evaluator
4. `202612230004_seed_curriculum.sql` — Physics, Chemistry, and Mathematics subjects & chapters

### 3. Deploy Supabase Edge Functions
```bash
supabase functions deploy score-attempt
supabase functions deploy admin-bulk-import
```

### 4. Configure Google OAuth (Optional)
In **Supabase Dashboard → Authentication → Providers → Google**:
- Add your Google Cloud OAuth Client ID & Client Secret.
- Add `https://your-domain.vercel.app/dashboard` and `http://localhost:5173/dashboard` to **Redirect URLs**.

### 5. Create Your First Admin Account
Users cannot assign themselves the `admin` role from the frontend (blocked by RLS and a PostgreSQL trigger). Promote an account via the Supabase SQL Editor:
```sql
UPDATE public.profiles
SET role = 'admin'
WHERE email = 'your-admin@example.com';
```

---

## Local Development

```bash
npm install
npm run dev
```

## Testing, Linting & Build

```bash
npm run test
npm run lint
npm run build
```

## Vercel Deployment

1. Import the repository into Vercel.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel Environment Variables.
3. Deploy — `vercel.json` handles SPA rewrites and security headers.
