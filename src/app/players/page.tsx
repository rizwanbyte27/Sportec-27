import Link from "next/link";
import { attachPlayers, getPublicLeague, rankedPlayers } from "@/app/public-data";
import { sportIcon } from "@/app/public-shared";
import { DirectoryFilters, matchesText, readDirectoryQuery, type DirectoryQuery } from "@/app/ui/directory-filters";
import { EmptyPublicState, PageIntro, PublicFrame } from "@/app/ui/public-site";

export default async function PlayersPage({ searchParams }: { searchParams: Promise<DirectoryQuery> }) {
  const [league, query] = await Promise.all([getPublicLeague(), searchParams]);
  const allPlayers = rankedPlayers(attachPlayers(league.sports, league.teams, league.players, league.stats));
  const rankById = new Map(allPlayers.map((player, index) => [player.id, index + 1]));
  const { q, needle, sport } = readDirectoryQuery(query, league.sports);
  const players = allPlayers.filter((player) => (!sport || player.sport.id === sport.id)
    && matchesText(needle, player.full_name, player.team.name, player.position, player.jersey_number));
  return <PublicFrame><main className="public-page-wrap"><PageIntro kicker="COLLEGE ATHLETES · 2026–27" title="Meet the players" detail="Browse active athletes across every published sport." />
    {allPlayers.length ? <>
      <DirectoryFilters action="/players" sports={league.sports} q={q} sport={sport} placeholder="Name, team, position or jersey" shown={players.length} total={allPlayers.length} noun={["athlete", "athletes"]} />
      {players.length ? <div className="player-directory-grid">{players.map((player) => <Link className="player-directory-card" href={`/players/${player.id}`} key={player.id}><div className="player-card-top"><span className="public-sport-icon">{sportIcon(player.sport)}</span><span className="team-sport-label">{player.sport.name}</span><span className="player-card-index">{String(rankById.get(player.id)).padStart(2, "0")}</span></div><div className="player-directory-person"><span className="public-player-avatar">{player.full_name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span><div><h2>{player.full_name}</h2><p>{player.position || "Athlete"} {player.jersey_number ? `· #${player.jersey_number}` : ""}</p></div></div><div className="player-card-bottom"><span>{player.team.name}</span><strong>{player.stat?.points ?? 0} <small>PTS</small></strong></div></Link>)}</div>
        : <div className="public-empty"><span>🔎</span><h3>No athletes match</h3><p>Try a different name or sport.</p><Link className="public-outline-button" href="/players">Clear filters</Link></div>}
    </> : <EmptyPublicState title="No athletes listed yet" detail="Players from published sports appear here after a team admin adds them." />}
  </main></PublicFrame>;
}
