import type { PublicSport } from "@/app/public-shared";

export type AthleteGender = "male" | "female";
export type AthleteProfile = { id: string; full_name: string; gender: AthleteGender; academic_year: 1 | 2 | 3 | 4 };
export type SportecResult = {
  athlete_profile_id: string;
  sport_id: string;
  season_label: string;
  participated: boolean;
  rank: number | null;
};
export type SportecSportEntry = { sport: PublicSport; rank: number | null; points: number };
export type SportecStanding = {
  athlete: AthleteProfile;
  sports: SportecSportEntry[];
  score: number;
  firstPlaces: number;
  secondPlaces: number;
  thirdPlaces: number;
};

export const RANK_POINTS: Record<number, number> = { 1: 10, 2: 7, 3: 5 };

export function buildSportecStandings(
  athletes: AthleteProfile[],
  results: SportecResult[],
  sports: PublicSport[],
): SportecStanding[] {
  const athleteById = new Map(athletes.map((athlete) => [athlete.id, athlete]));
  const sportById = new Map(sports.map((sport) => [sport.id, sport]));
  const standingById = new Map<string, SportecStanding>();

  for (const result of results) {
    if (!result.participated || !sportById.has(result.sport_id)) continue;
    const athlete = athleteById.get(result.athlete_profile_id);
    const sport = sportById.get(result.sport_id);
    if (!athlete || !sport || (athlete.gender !== "male" && athlete.gender !== "female") || athlete.academic_year === 1) continue;

    let standing = standingById.get(athlete.id);
    if (!standing) {
      standing = { athlete, sports: [], score: 0, firstPlaces: 0, secondPlaces: 0, thirdPlaces: 0 };
      standingById.set(athlete.id, standing);
    }

    const points = 1 + (result.rank ? (RANK_POINTS[result.rank] ?? 0) : 0);
    standing.score += points;
    standing.sports.push({ sport, rank: result.rank, points });
    if (result.rank === 1) standing.firstPlaces += 1;
    if (result.rank === 2) standing.secondPlaces += 1;
    if (result.rank === 3) standing.thirdPlaces += 1;
  }

  return [...standingById.values()].map((standing) => ({
    ...standing,
    sports: [...standing.sports].sort((a, b) => a.sport.name.localeCompare(b.sport.name)),
  })).sort(compareSportecStandings);
}

export function compareSportecStandings(a: SportecStanding, b: SportecStanding) {
  return b.score - a.score
    || b.sports.length - a.sports.length
    || b.firstPlaces - a.firstPlaces
    || a.athlete.full_name.localeCompare(b.athlete.full_name);
}

export function sharesTopScore(a: SportecStanding, b: SportecStanding) {
  return a.score === b.score
    && a.sports.length === b.sports.length
    && a.firstPlaces === b.firstPlaces;
}
