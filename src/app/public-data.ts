import { createClient } from "@/app/lib/supabase/server";
import type { LeaguePlayer, PublicPlayer, PublicSport, PublicStat, PublicTeam } from "@/app/public-shared";

export const CURRENT_SEASON = "2026-27";

export async function getPublicLeague(season = CURRENT_SEASON) {
  try {
    const supabase = await createClient();
    const { data: sportData, error: sportError } = await supabase
      .from("sports").select("id,name,slug,icon,is_public").eq("is_public", true).order("name");
    if (sportError || !sportData?.length) return { sports: [], teams: [], players: [], stats: [], seasons: [CURRENT_SEASON] };
    const sports = sportData as PublicSport[];
    const sportIds = sports.map((sport) => sport.id);
    const { data: teamData, error: teamError } = await supabase
      .from("teams").select("id,sport_id,name,short_name,is_active").in("sport_id", sportIds).eq("is_active", true).order("name");
    if (teamError) return { sports, teams: [], players: [], stats: [], seasons: [CURRENT_SEASON] };
    const teams = (teamData ?? []) as PublicTeam[];
    const teamIds = teams.map((team) => team.id);
    if (!teamIds.length) return { sports, teams, players: [], stats: [], seasons: await getSeasons(supabase, []) };
    const { data: playerData, error: playerError } = await supabase
      .from("players").select("id,team_id,full_name,jersey_number,position,is_active").in("team_id", teamIds).eq("is_active", true).order("full_name");
    if (playerError) return { sports, teams, players: [], stats: [], seasons: [CURRENT_SEASON] };
    const players = (playerData ?? []) as PublicPlayer[];
    const playerIds = players.map((player) => player.id);
    if (!playerIds.length) return { sports, teams, players: [], stats: [], seasons: await getSeasons(supabase, []) };
    const [statResult, seasons] = await Promise.all([
      supabase.from("player_stats").select("player_id,season_label,points,games_played,rating").in("player_id", playerIds).eq("season_label", season),
      getSeasons(supabase, playerIds),
    ]);
    const stats = statResult.error ? [] : (statResult.data ?? []) as PublicStat[];
    return { sports, teams, players, stats, seasons };
  } catch {
    return { sports: [], teams: [], players: [], stats: [], seasons: [CURRENT_SEASON] };
  }
}

async function getSeasons(supabase: Awaited<ReturnType<typeof createClient>>, playerIds: string[]) {
  if (!playerIds.length) return [CURRENT_SEASON];
  const { data, error } = await supabase.from("player_stats").select("season_label").in("player_id", playerIds).order("season_label", { ascending: false });
  return error ? [CURRENT_SEASON] : [...new Set([CURRENT_SEASON, ...(data ?? []).map((row) => row.season_label).filter(Boolean)])];
}

export function attachPlayers(sports: PublicSport[], teams: PublicTeam[], players: PublicPlayer[], stats: PublicStat[]) {
  const sportById = new Map(sports.map((sport) => [sport.id, sport]));
  return players.flatMap((player) => {
    const team = teams.find((item) => item.id === player.team_id);
    const sport = team ? sportById.get(team.sport_id) : undefined;
    return team && sport ? [{ ...player, team, sport, stat: stats.find((stat) => stat.player_id === player.id) }] : [];
  });
}

export function rankedPlayers(rows: LeaguePlayer[]) {
  return [...rows].sort((a, b) => (b.stat?.points ?? 0) - (a.stat?.points ?? 0) || a.full_name.localeCompare(b.full_name));
}
