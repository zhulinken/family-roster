-- Run this once on existing installations to enable birthday management.
create table if not exists public.family_birthdays (
  id uuid default gen_random_uuid() primary key,
  name text not null check (length(btrim(name)) between 1 and 60),
  birth_month smallint not null,
  birth_day smallint not null,
  is_lunar boolean not null default false,
  is_leap_month boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  constraint family_birthdays_birth_date_check check (
    birth_month between 1 and 12
    and birth_day between 1 and case
      when is_lunar then 30
      when birth_month = 2 then 29
      when birth_month in (4, 6, 9, 11) then 30
      else 31
    end
    and (not is_leap_month or is_lunar)
  )
);

alter table public.family_birthdays add column if not exists is_lunar boolean not null default false;
alter table public.family_birthdays add column if not exists is_leap_month boolean not null default false;
alter table public.family_birthdays drop constraint if exists family_birthdays_check;
alter table public.family_birthdays drop constraint if exists family_birthdays_birth_date_check;
alter table public.family_birthdays add constraint family_birthdays_birth_date_check check (
  birth_month between 1 and 12
  and birth_day between 1 and case
    when is_lunar then 30
    when birth_month = 2 then 29
    when birth_month in (4, 6, 9, 11) then 30
    else 31
  end
  and (not is_leap_month or is_lunar)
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
