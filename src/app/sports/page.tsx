import { attachPlayers, getPublicLeague } from "@/app/public-data";
import { EmptyPublicState, PageIntro, PublicFrame, SportCard } from "@/app/ui/public-site";

export default async function SportsPage() {
  const league = await getPublicLeague();
  const roster = attachPlayers(league.sports, league.teams, league.players, league.stats);
  return <PublicFrame><main className="public-page-wrap"><PageIntro kicker="2026–27 SEASON · SPORT DIRECTORY" title="Explore the sports" detail="Choose a discipline to see its active teams and player leaderboard." />
    {league.sports.length ? <><div className="public-directory-note"><strong>{league.sports.length.toString().padStart(2, "0")}</strong><span>SPORTS IN THE LEAGUE</span><span className="public-directory-line" /><span>Updated through the season</span></div><div className="public-sports-grid public-directory-grid">{league.sports.map((sport) => { const teams = league.teams.filter((team) => team.sport_id === sport.id); return <SportCard key={sport.id} sport={sport} teams={teams.length} players={roster.filter((player) => player.sport.id === sport.id).length} />; })}</div></> : <EmptyPublicState title="No published sports yet" detail="When a college admin publishes a sport, it will appear in this directory." />}
  </main></PublicFrame>;
}
