-- 1. Profiles Table (User Roles & Privileges)
create table public.profiles (
  id uuid references auth.users on delete cascade not null primary key,
  username text unique not null,
  display_name text not null,
  role text not null default 'roster_user' check (role in ('read_only', 'roster_user', 'admin')),
  can_manage_own_shifts boolean not null default true,
  can_manage_all_shifts boolean not null default false,
  can_manage_users boolean not null default false,
  color text not null default '#3b82f6',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Reusable Shift Types
create table public.shift_types (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text not null,
  short_code text not null,
  start_time time,
  end_time time,
  color text not null default '#3b82f6',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Calendar Roster Entries
create table public.roster_entries (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  shift_type_id uuid references public.shift_types(id) on delete cascade not null,
  shift_date date not null,
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Recurring Family Birthdays (stores month/day only, in solar or lunar calendar)
create table public.family_birthdays (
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

-- 5. Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.shift_types enable row level security;
alter table public.roster_entries enable row level security;
alter table public.family_birthdays enable row level security;

-- 6. Helper Function
create or replace function public.get_my_profile()
returns public.profiles as $$
  select * from public.profiles where id = auth.uid();
$$ language sql security definer;

-- 7. Policies
create policy "Everyone can view profiles" on public.profiles for select to authenticated using (true);
create policy "Admins can update profiles" on public.profiles for update to authenticated
  using ((select can_manage_users from public.get_my_profile()) = true);

create policy "Everyone can view family birthdays" on public.family_birthdays for select to authenticated using (true);
create policy "Admins can manage family birthdays" on public.family_birthdays for all to authenticated
  using ((select can_manage_users from public.get_my_profile()) = true)
  with check ((select can_manage_users from public.get_my_profile()) = true);
grant select, insert, update, delete on public.family_birthdays to authenticated;

create policy "Everyone can view shift types" on public.shift_types for select to authenticated using (true);
create policy "Users manage permitted shift types" on public.shift_types for all to authenticated
  using ((select can_manage_all_shifts from public.get_my_profile()) = true or ((select can_manage_own_shifts from public.get_my_profile()) = true and auth.uid() = user_id))
  with check ((select can_manage_all_shifts from public.get_my_profile()) = true or ((select can_manage_own_shifts from public.get_my_profile()) = true and auth.uid() = user_id));

create policy "Everyone can view roster entries" on public.roster_entries for select to authenticated using (true);
create policy "Users manage permitted roster entries" on public.roster_entries for all to authenticated
  using ((select can_manage_all_shifts from public.get_my_profile()) = true or ((select can_manage_own_shifts from public.get_my_profile()) = true and auth.uid() = user_id))
  with check ((select can_manage_all_shifts from public.get_my_profile()) = true or ((select can_manage_own_shifts from public.get_my_profile()) = true and auth.uid() = user_id));

-- 8. Realtime Sync
alter publication supabase_realtime add table public.shift_types;
alter publication supabase_realtime add table public.roster_entries;
alter publication supabase_realtime add table public.family_birthdays;
