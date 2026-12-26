# Beyond Tropics — Auth & Onboarding Setup

## 1. Install dependencies

```bash
npm install @supabase/ssr @supabase/supabase-js zod
```

## 2. Initialize shadcn/ui (if not already done)

```bash
npx shadcn@latest init
```

Then add the specific primitives this flow uses:

```bash
npx shadcn@latest add button input label card separator checkbox radio-group textarea
```

## 3. Environment variables

Copy `.env.local.example` to `.env.local` and fill in your Supabase project's
URL and anon key (Project Settings → API in the Supabase dashboard).

## 4. Run the migrations

Apply, in order:

1. `supabase/migrations/001_initial_schema.sql` (from the earlier step — core
   schema + RLS)
2. `supabase/migrations/002_onboarding_rpc.sql` (this step — atomic
   onboarding writes + IC encryption)

```bash
npx supabase db push
```

Then set the IC encryption key referenced by `002_onboarding_rpc.sql` (use
Supabase Vault in production; a database setting works for development):

```sql
alter database postgres set app.settings.ic_encryption_key = '<a-long-random-secret>';
```

## 5. Configure Supabase Auth

In the Supabase dashboard → Authentication:
- **URL Configuration**: set Site URL to `NEXT_PUBLIC_SITE_URL`, and add
  `${NEXT_PUBLIC_SITE_URL}/auth/callback` as a redirect URL.
- **Providers**: enable Google and Apple OAuth if you want those buttons to
  work; otherwise remove them from `login-form.tsx` / `signup-form.tsx`.

## 6. Generate real database types

The checked-in `lib/supabase/database.types.ts` is hand-written and minimal.
Once your project is linked, replace it with the generated version:

```bash
npx supabase gen types typescript --project-id <your-project-ref> > lib/supabase/database.types.ts
```

## What's included

- `lib/supabase/{client,server,middleware}.ts` — browser/server Supabase
  clients and the session-refresh helper, using `@supabase/ssr`.
- `middleware.ts` — redirects signed-out users away from protected routes
  and signed-in users away from `/auth/*`.
- `app/auth/` — login & signup pages (email/password + Google/Apple OAuth),
  the OAuth/email-confirmation callback route, and the server actions
  backing them.
- `app/onboarding/` — role selector (Explorer vs Tour Guide), the two
  detail forms from PRD Section 5.2, and the server actions that write them.
  Submission goes through Postgres RPC functions
  (`complete_tour_guide_onboarding` / `complete_explorer_onboarding`) so the
  `profiles` update and the role-specific insert happen atomically, and so
  the IC number is encrypted server-side before storage (PDPA).

## Notes / next steps

- `planned_visit_date` uses a plain `<input type="date">` for robustness. If
  you want the shadcn Calendar+Popover date picker, add
  `npx shadcn@latest add calendar popover` and swap it in.
- Routes `/dashboard/tour-guide`, `/dashboard/explorer`, and `/admin` are
  referenced as the post-onboarding destinations but aren't built yet —
  that's the Tour Guide Dashboard (5.4) and Admin Dashboard (5.6) work.
- The role-specific pages re-check `auth.getUser()` server-side rather than
  trusting the client, so a user can't skip onboarding by navigating
  directly to a dashboard URL — `middleware.ts` only guards against being
  signed out, not against incomplete onboarding.
