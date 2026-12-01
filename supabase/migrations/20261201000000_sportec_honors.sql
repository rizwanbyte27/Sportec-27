create table if not exists public.athlete_profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 1 and 100),
  gender text not null check (gender in ('male', 'female')),
  created_at timestamptz not null default now()
);

alter table public.players
  add column if not exists athlete_profile_id uuid references public.athlete_profiles(id) on delete set null;

create index if not exists players_athlete_profile_id_idx
  on public.players (athlete_profile_id);

create table if not exists public.sportec_results (
  id uuid primary key default gen_random_uuid(),
  athlete_profile_id uuid not null references public.athlete_profiles(id) on delete cascade,
  sport_id uuid not null references public.sports(id) on delete cascade,
  season_label text not null default '2026-27',
  participated boolean not null default false,
  rank integer check (rank is null or rank between 1 and 3),
  updated_at timestamptz not null default now(),
  constraint sportec_result_rank_requires_participation check (participated or rank is null),
  constraint sportec_results_athlete_sport_season_key unique (athlete_profile_id, sport_id, season_label)
);

create index if not exists sportec_results_season_sport_idx
  on public.sportec_results (season_label, sport_id);

alter table public.athlete_profiles enable row level security;
alter table public.sportec_results enable row level security;

grant select on public.athlete_profiles to anon, authenticated;
grant insert, update, delete on public.athlete_profiles to authenticated;
grant select on public.sportec_results to anon, authenticated;
grant insert, update, delete on public.sportec_results to authenticated;

drop policy if exists athlete_profiles_read_public_or_admin on public.athlete_profiles;
create policy athlete_profiles_read_public_or_admin
  on public.athlete_profiles for select to anon, authenticated
  using (
    exists (
      select 1
      from public.players p
      join public.teams t on t.id = p.team_id
      join public.sports s on s.id = t.sport_id
      where p.athlete_profile_id = athlete_profiles.id
        and p.is_active and t.is_active and s.is_public
    )
    or (
      auth.uid() is not null
      and (
        exists (select 1 from public.college_admins ca where ca.user_id = auth.uid())
        or exists (select 1 from public.sport_admins sa where sa.user_id = auth.uid())
      )
    )
  );

drop policy if exists athlete_profiles_manage_admins on public.athlete_profiles;
create policy athlete_profiles_manage_admins
  on public.athlete_profiles for all to authenticated
  using (
    exists (select 1 from public.college_admins ca where ca.user_id = auth.uid())
    or exists (select 1 from public.sport_admins sa where sa.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.college_admins ca where ca.user_id = auth.uid())
    or exists (select 1 from public.sport_admins sa where sa.user_id = auth.uid())
  );

drop policy if exists sportec_results_read_public_or_admin on public.sportec_results;
create policy sportec_results_read_public_or_admin
  on public.sportec_results for select to anon, authenticated
  using (
    exists (
      select 1
      from public.players p
      join public.teams t on t.id = p.team_id
      join public.sports s on s.id = t.sport_id
      where p.athlete_profile_id = sportec_results.athlete_profile_id
        and t.sport_id = sportec_results.sport_id
        and p.is_active and t.is_active and s.is_public
    )
    or exists (select 1 from public.college_admins ca where ca.user_id = auth.uid())
    or exists (
      select 1 from public.sport_admins sa
      where sa.sport_id = sportec_results.sport_id and sa.user_id = auth.uid()
    )
  );

drop policy if exists sportec_results_manage_assigned_sport on public.sportec_results;
create policy sportec_results_manage_assigned_sport
  on public.sportec_results for all to authenticated
  using (
    exists (select 1 from public.college_admins ca where ca.user_id = auth.uid())
    or exists (
      select 1 from public.sport_admins sa
      where sa.sport_id = sportec_results.sport_id and sa.user_id = auth.uid()
    )
  )
  with check (
    exists (select 1 from public.college_admins ca where ca.user_id = auth.uid())
    or exists (
      select 1 from public.sport_admins sa
      where sa.sport_id = sportec_results.sport_id and sa.user_id = auth.uid()
    )
  );
