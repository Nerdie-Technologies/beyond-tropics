# Beyond Tropics

Social commerce marketplace connecting verified local Tour Guides with
travelers (Explorers) in Malaysia.

- **Stack**: Next.js 14 (App Router), TypeScript, Tailwind CSS, shadcn/ui,
  Supabase (Postgres, Auth, Storage).
- **Database**: see `supabase/migrations/001_initial_schema.sql` for the
  core schema + RLS policies, and `002_onboarding_rpc.sql` for the atomic
  onboarding write functions.
- **Setup**: see [SETUP.md](./SETUP.md) for install steps, environment
  variables, and how to run the migrations.

## Status

- [x] Database schema + RLS (Section 4 / 7)
- [x] Auth flow: email/password + Google/Apple OAuth (Section 2/3)
- [x] Onboarding forms for Tour Guides and Explorers (Section 5.2)
- [ ] Explorer discovery & booking flow (Section 5.3)
- [ ] Tour Guide dashboard (Section 5.4)
- [ ] Messaging & AI itinerary assistant (Section 5.5)
- [ ] Admin dashboard (Section 5.6)
