-- Run this once on existing installations to enable birthday management.
create table if not exists public.family_birthdays (
  id uuid default gen_random_uuid() primary key,
  name text not null check (length(btrim(name)) between 1 and 60),
  birth_month smallint not null,
  birth_day smallint not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  check (make_date(2000, birth_month, birth_day) is not null)
);

alter table public.family_birthdays enable row level security;
grant select, insert, update, delete on public.family_birthdays to authenticated;

drop policy if exists "Everyone can view family birthdays" on public.family_birthdays;
create policy "Everyone can view family birthdays" on public.family_birthdays
  for select to authenticated using (true);

drop policy if exists "Admins can manage family birthdays" on public.family_birthdays;
create policy "Admins can manage family birthdays" on public.family_birthdays
  for all to authenticated
  using ((select can_manage_users from public.get_my_profile()) = true)
  with check ((select can_manage_users from public.get_my_profile()) = true);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'family_birthdays'
    ) then
    alter publication supabase_realtime add table public.family_birthdays;
  end if;
end
$$;
