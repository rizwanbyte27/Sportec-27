export type PublicSport = { id: string; name: string; slug: string; icon: string; is_public: boolean };
export type PublicTeam = { id: string; sport_id: string; name: string; short_name: string | null; is_active: boolean };
export type PublicPlayer = { id: string; team_id: string; athlete_profile_id: string | null; full_name: string; jersey_number: string | null; position: string | null; is_active: boolean };
export type PublicStat = { player_id: string; season_label: string; points: number; games_played: number; rating: number | null; metrics: Record<string, number> };
export type LeaguePlayer = PublicPlayer & { team: PublicTeam; sport: PublicSport; stat?: PublicStat };

export const SPORT_ICONS: Record<string, string> = {
  football: "⚽", kabaddi: "🤼", volleyball: "🏐", cricket: "🏏",
  throwball: "🥎", "tug of war": "🪢", chess: "♟️", carrom: "🔴",
};

export function sportIcon(sport: Pick<PublicSport, "name" | "icon">) {
  return SPORT_ICONS[sport.name.trim().toLowerCase()] ?? sport.icon ?? "🏅";
}
