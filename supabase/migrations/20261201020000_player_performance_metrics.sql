alter table public.player_stats
  add column if not exists metrics jsonb not null default '{}'::jsonb;

alter table public.player_stats
  add constraint player_stats_metrics_object
  check (jsonb_typeof(metrics) = 'object');
