import { cache } from "react";
import { createClient } from "@/app/lib/supabase/server";
import type { LeaguePlayer, PublicPlayer, PublicSport, PublicStat, PublicTeam } from "@/app/public-shared";
import { buildSportecStandings, type AthleteProfile, type SportecResult } from "@/app/sportec-leaderboard";
import { calculatePerformancePoints, performanceConfig } from "@/app/sport-performance";

export const CURRENT_SEASON = "2026-27";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Thrown when a public query fails. The page's error boundary (src/app/error.tsx)
 * shows a retry screen, so a database outage is never shown as "no data yet".
 */
export class PublicDataError extends Error {
  constructor(what: string, cause: { message: string; code?: string }) {
    super(`Could not load ${what}: ${cause.message}`, { cause });
    this.name = "PublicDataError";
  }
}

// The server client is untyped, so it guesses every embed is an array; PostgREST
// actually returns many-to-one embeds (team -> sport, player -> athlete) as objects.
// Callers state the real row shape through T.
function check<T>(what: string, result: { data: unknown; error: { message: string; code?: string } | null }): T {
  if (result.error) throw new PublicDataError(what, result.error);
  return result.data as T;
}

function uniqueSeasons(labels: (string | null | undefined)[]) {
  return [...new Set([CURRENT_SEASON, ...labels.filter((label): label is string => Boolean(label))])]
    .sort((a, b) => b.localeCompare(a));
}

// The filters below are applied in the database through inner joins, so the
// request URL stays the same size however many teams, players or athletes exist.
// (The old version sent every id back in `.in("id", [...])`, which breaks once
// the URL passes the ~8 KB limit and silently returned empty pages.)
const PUBLIC_SPORT = "sports!inner()";
const PUBLIC_TEAM = `teams!inner(${PUBLIC_SPORT})`;
const PUBLIC_PLAYER = `players!inner(${PUBLIC_TEAM})`;

async function getPublicSports(supabase: Supabase) {
  return check<PublicSport[]>("sports", await supabase
    .from("sports").select("id,name,slug,icon,is_public").eq("is_public", true).order("name")) ?? [];
}

export const getPublicSportecBoard = cache(async (season: string = CURRENT_SEASON) => {
  const supabase = await createClient();
  const sports = await getPublicSports(supabase);
  if (!sports.length) return { standings: [], seasons: [CURRENT_SEASON] };

  const [seasonRows, resultRows] = await Promise.all([
    supabase.from("sportec_results").select(`season_label,${PUBLIC_SPORT}`)
      .eq("sports.is_public", true).eq("participated", true),
    supabase.from("sportec_results")
      .select(`athlete_profile_id,sport_id,season_label,participated,rank,${PUBLIC_SPORT},athlete_profiles!inner(id,full_name,gender,academic_year)`)
      .eq("sports.is_public", true).eq("season_label", season).eq("participated", true),
  ]);
  const seasons = uniqueSeasons(check<{ season_label: string }[]>("Sportec seasons", seasonRows).map((row) => row.season_label));
  const rows = check<(SportecResult & { athlete_profiles: AthleteProfile })[]>("Sportec results", resultRows) ?? [];

  const athletes = [...new Map(rows.map((row) => [row.athlete_profiles.id, row.athlete_profiles])).values()];
  const results: SportecResult[] = rows.map(({ athlete_profile_id, sport_id, season_label, participated, rank }) =>
    ({ athlete_profile_id, sport_id, season_label, participated, rank }));
  return { standings: buildSportecStandings(athletes, results, sports), seasons };
});

type PlayerRow = PublicPlayer & { athlete_profiles: { full_name: string } | null };

export const getPublicLeague = cache(async (season: string = CURRENT_SEASON) => {
  const supabase = await createClient();
  const sports = await getPublicSports(supabase);
  if (!sports.length) return { sports, teams: [], players: [], stats: [], seasons: [CURRENT_SEASON] };

  const [teamResult, playerResult, statResult, seasonResult] = await Promise.all([
    supabase.from("teams").select(`id,sport_id,name,short_name,is_active,${PUBLIC_SPORT}`)
      .eq("is_active", true).eq("sports.is_public", true).order("name"),
    supabase.from("players")
      .select(`id,team_id,athlete_profile_id,full_name,jersey_number,position,is_active,${PUBLIC_TEAM},athlete_profiles(full_name)`)
      .eq("is_active", true).eq("teams.is_active", true).eq("teams.sports.is_public", true).order("full_name"),
    supabase.from("player_stats").select(`player_id,season_label,points,games_played,rating,metrics,${PUBLIC_PLAYER}`)
      .eq("season_label", season)
      .eq("players.is_active", true).eq("players.teams.is_active", true).eq("players.teams.sports.is_public", true),
    supabase.from("player_stats").select(`season_label,${PUBLIC_PLAYER}`)
      .eq("players.is_active", true).eq("players.teams.is_active", true).eq("players.teams.sports.is_public", true),
  ]);

  const teams = (check<(PublicTeam & { sports?: unknown })[]>("teams", teamResult) ?? [])
    .map(({ id, sport_id, name, short_name, is_active }): PublicTeam => ({ id, sport_id, name, short_name, is_active }));
  const players = (check<PlayerRow[]>("players", playerResult) ?? [])
    .map(({ id, team_id, athlete_profile_id, full_name, jersey_number, position, is_active, athlete_profiles }): PublicPlayer => ({
      id, team_id, athlete_profile_id, jersey_number, position, is_active,
      full_name: athlete_profiles?.full_name || full_name,
    }));
  const stats = (check<PublicStat[]>("player stats", statResult) ?? [])
    .map(({ player_id, season_label, points, games_played, rating, metrics }): PublicStat => ({ player_id, season_label, points: Number(points), games_played, rating, metrics }));
  const seasons = uniqueSeasons((check<{ season_label: string }[]>("seasons", seasonResult) ?? []).map((row) => row.season_label));
  return { sports, teams, players, stats, seasons };
});

export async function getPlayerHistory(playerId: string) {
  const supabase = await createClient();
  return check<{ season_label: string; points: number; games_played: number; rating: number | null }[]>("season history", await supabase
    .from("player_stats").select("season_label,points,games_played,rating").eq("player_id", playerId).order("season_label", { ascending: false })) ?? [];
}

export function attachPlayers(sports: PublicSport[], teams: PublicTeam[], players: PublicPlayer[], stats: PublicStat[]) {
  const sportById = new Map(sports.map((sport) => [sport.id, sport]));
  const teamById = new Map(teams.map((team) => [team.id, team]));
  const statByPlayer = new Map(stats.map((stat) => [stat.player_id, stat]));
  return players.flatMap((player) => {
    const team = teamById.get(player.team_id);
    const sport = team ? sportById.get(team.sport_id) : undefined;
    const stat = statByPlayer.get(player.id);
    const points = stat && sport && performanceConfig(sport.name) && Object.keys(stat.metrics ?? {}).length
      ? calculatePerformancePoints(sport.name, stat.metrics)
      : stat?.points;
    return team && sport ? [{ ...player, team, sport, stat: stat ? { ...stat, points: points ?? 0 } : undefined }] : [];
  });
}

export function rankedPlayers(rows: LeaguePlayer[]) {
  return [...rows].sort((a, b) => (b.stat?.points ?? 0) - (a.stat?.points ?? 0) || a.full_name.localeCompare(b.full_name));
}
