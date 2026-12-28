# Family Shared Roster PWA

## Quick Setup
1. Run `supabase-setup.sql` in your Supabase SQL Editor.
2. Create an admin user in Supabase Authentication -> Users (`admin@roster.local`), copy the UUID, and insert into `public.profiles`.
3. Upload this folder to a new GitHub repository.
4. Import the repository into Vercel and add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
5. Open on iPhone Safari or Android Chrome and tap **Add to Home Screen**.
