import Link from "next/link";
import { getPublicLeague } from "@/app/public-data";
import { sportIcon } from "@/app/public-shared";
import { DirectoryFilters, matchesText, readDirectoryQuery, type DirectoryQuery } from "@/app/ui/directory-filters";
import { EmptyPublicState, PageIntro, PublicFrame } from "@/app/ui/public-site";

export default async function TeamsPage({ searchParams }: { searchParams: Promise<DirectoryQuery> }) {
  const [league, query] = await Promise.all([getPublicLeague(), searchParams]);
  const sportById = new Map(league.sports.map((sport) => [sport.id, sport]));
  const allTeams = league.teams.flatMap((team) => {
    const sport = sportById.get(team.sport_id);
    return sport ? [{ team, sport, count: league.players.filter((player) => player.team_id === team.id).length }] : [];
  });
  const { q, needle, sport } = readDirectoryQuery(query, league.sports);
  const teams = allTeams.filter((row) => (!sport || row.sport.id === sport.id) && matchesText(needle, row.team.name, row.team.short_name));
  return <PublicFrame><main className="public-page-wrap"><PageIntro kicker="COLLEGE DIRECTORY · 2026–27" title="Teams & rosters" detail="Find the squads representing each sport and explore their players." />
    {allTeams.length ? <>
      <DirectoryFilters action="/teams" sports={league.sports} q={q} sport={sport} placeholder="Team name" shown={teams.length} total={allTeams.length} noun={["team", "teams"]} />
      {teams.length ? <div className="team-directory-grid">{teams.map(({ team, sport: teamSport, count }) => <Link key={team.id} href={`/teams/${team.id}`} className="public-team-card"><div className="team-card-top"><span className="public-sport-icon">{sportIcon(teamSport)}</span><span className="team-sport-label">{teamSport.name}</span><span className="public-card-arrow">↗</span></div><h2>{team.name}</h2><p>{count} {count === 1 ? "athlete" : "athletes"} on roster</p><span className="team-card-cta">View roster <b>→</b></span></Link>)}</div>
        : <div className="public-empty"><span>🔎</span><h3>No teams match</h3><p>Try a different name or sport.</p><Link className="public-outline-button" href="/teams">Clear filters</Link></div>}
    </> : <EmptyPublicState title="No teams are listed yet" detail="Teams from published sports will appear here once they are added by an admin." />}
  </main></PublicFrame>;
}
