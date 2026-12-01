import { createClient } from "@/app/lib/supabase/server";
import type { LeaguePlayer, PublicPlayer, PublicSport, PublicStat, PublicTeam } from "@/app/public-shared";
import { buildSportecStandings, type AthleteProfile, type SportecResult } from "@/app/sportec-leaderboard";
import { calculatePerformancePoints, performanceConfig } from "@/app/sport-performance";

export const CURRENT_SEASON = "2026-27";

export async function getPublicSportecBoard(season = CURRENT_SEASON) {
  try {
    const supabase = await createClient();
    const { data: sportData, error: sportError } = await supabase
      .from("sports").select("id,name,slug,icon,is_public").eq("is_public", true).order("name");
    if (sportError || !sportData?.length) return { standings: [], seasons: [CURRENT_SEASON] };
    const sports = sportData as PublicSport[];
    const { data: resultData, error: resultError } = await supabase.from("sportec_results")
      .select("athlete_profile_id,sport_id,season_label,participated,rank")
      .in("sport_id", sports.map((sport) => sport.id)).order("season_label", { ascending: false });
    if (resultError) return { standings: [], seasons: [CURRENT_SEASON] };
    const allResults = (resultData ?? []) as SportecResult[];
    const seasons = [...new Set([CURRENT_SEASON, ...allResults.map((row) => row.season_label).filter(Boolean)])]
      .sort((a, b) => b.localeCompare(a));
    const seasonResults = allResults.filter((row) => row.season_label === season && row.participated);
    if (!seasonResults.length) return { standings: [], seasons };
    const athleteIds = [...new Set(seasonResults.map((row) => row.athlete_profile_id))];
    const { data: athleteData, error: athleteError } = await supabase.from("athlete_profiles")
      .select("id,full_name,gender,academic_year").in("id", athleteIds);
    if (athleteError) return { standings: [], seasons };
    const athletes = (athleteData ?? []) as AthleteProfile[];
    return { standings: buildSportecStandings(athletes, seasonResults, sports), seasons };
  } catch {
    return { standings: [], seasons: [CURRENT_SEASON] };
  }
}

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
      .from("players").select("id,team_id,athlete_profile_id,full_name,jersey_number,position,is_active").in("team_id", teamIds).eq("is_active", true).order("full_name");
    if (playerError) return { sports, teams, players: [], stats: [], seasons: [CURRENT_SEASON] };
    const playerRows = (playerData ?? []) as PublicPlayer[];
    const athleteIds = [...new Set(playerRows.map((player) => player.athlete_profile_id).filter((id): id is string => Boolean(id)))];
    const athleteResult = athleteIds.length ? await supabase.from("athlete_profiles").select("id,full_name,gender,academic_year").in("id", athleteIds) : { data: [], error: null };
    const athleteNameById = new Map((athleteResult.data ?? []).map((row) => [row.id, row.full_name]));
    const players = playerRows.map((player) => ({
      ...player,
      full_name: (player.athlete_profile_id && athleteNameById.get(player.athlete_profile_id)) || player.full_name,
    }));
    const playerIds = players.map((player) => player.id);
    if (!playerIds.length) return { sports, teams, players: [], stats: [], seasons: await getSeasons(supabase, []) };
    const [statResult, seasons] = await Promise.all([
      supabase.from("player_stats").select("player_id,season_label,points,games_played,rating,metrics").in("player_id", playerIds).eq("season_label", season),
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
    const stat = stats.find((item) => item.player_id === player.id);
    const points = stat && performanceConfig(sport?.name ?? "") && Object.keys(stat.metrics ?? {}).length
      ? calculatePerformancePoints(sport!.name, stat.metrics)
      : stat?.points;
    return team && sport ? [{ ...player, team, sport, stat: stat ? { ...stat, points: points ?? 0 } : undefined }] : [];
  });
}

export function rankedPlayers(rows: LeaguePlayer[]) {
  return [...rows].sort((a, b) => (b.stat?.points ?? 0) - (a.stat?.points ?? 0) || a.full_name.localeCompare(b.full_name));
}
