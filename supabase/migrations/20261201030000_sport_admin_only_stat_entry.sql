drop policy if exists player_stats_manage_assigned_sport on public.player_stats;
create policy player_stats_manage_assigned_sport
  on public.player_stats for all to authenticated
  using (
    exists (
      select 1
      from public.players p
      join public.teams t on t.id = p.team_id
      join public.sport_admins sa on sa.sport_id = t.sport_id
      where p.id = player_stats.player_id and sa.user_id = auth.uid()
    )
  )
  with check (
    updated_by = auth.uid()
    and exists (
      select 1
      from public.players p
      join public.teams t on t.id = p.team_id
      join public.sport_admins sa on sa.sport_id = t.sport_id
      where p.id = player_stats.player_id and sa.user_id = auth.uid()
    )
  );

drop policy if exists sportec_results_manage_assigned_sport on public.sportec_results;
create policy sportec_results_manage_assigned_sport
  on public.sportec_results for all to authenticated
  using (
    exists (
      select 1 from public.sport_admins sa
      where sa.sport_id = sportec_results.sport_id and sa.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.sport_admins sa
      where sa.sport_id = sportec_results.sport_id and sa.user_id = auth.uid()
    )
  );
