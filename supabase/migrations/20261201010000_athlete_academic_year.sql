alter table public.athlete_profiles
  add column if not exists academic_year smallint not null default 1
  check (academic_year between 1 and 4);
