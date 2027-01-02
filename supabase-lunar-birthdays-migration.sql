-- Run once on installations that already have family birthday support.
-- Existing birthdays remain Gregorian; new columns support lunar birthdays.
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
