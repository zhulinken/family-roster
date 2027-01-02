# Family Shared Roster PWA

## Quick Setup
1. For a new Supabase project, run `supabase-setup.sql`. For an existing installation, run `supabase-birthdays-migration.sql` to add birthday support. If birthday support was already installed, run `supabase-lunar-birthdays-migration.sql` to add lunar birthday fields.
2. Create an admin user in Supabase Authentication -> Users (`admin@roster.local`), copy the UUID, and insert into `public.profiles`.
3. Upload this folder to a new GitHub repository.
4. Import the repository into Vercel and add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
5. Open on iPhone Safari or Android Chrome and tap **Add to Home Screen**.
