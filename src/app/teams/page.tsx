import Link from "next/link";
import { getPublicLeague } from "@/app/public-data";
import { sportIcon } from "@/app/public-shared";
import { EmptyPublicState, PageIntro, PublicFrame } from "@/app/ui/public-site";

export default async function TeamsPage() {
  const league = await getPublicLeague();
  return <PublicFrame><main className="public-page-wrap"><PageIntro kicker="COLLEGE DIRECTORY · 2026–27" title="Teams & rosters" detail="Find the squads representing each sport and explore their players." />
    {league.teams.length ? <div className="team-directory-grid">{league.teams.map((team) => { const sport = league.sports.find((item) => item.id === team.sport_id); if (!sport) return null; const count = league.players.filter((player) => player.team_id === team.id).length; return <Link key={team.id} href={`/teams/${team.id}`} className="public-team-card"><div className="team-card-top"><span className="public-sport-icon">{sportIcon(sport)}</span><span className="team-sport-label">{sport.name}</span><span className="public-card-arrow">↗</span></div><h2>{team.name}</h2><p>{count} {count === 1 ? "athlete" : "athletes"} on roster</p><span className="team-card-cta">View roster <b>→</b></span></Link>; })}</div> : <EmptyPublicState title="No teams are listed yet" detail="Teams from published sports will appear here once they are added by an admin." />}
  </main></PublicFrame>;
}
