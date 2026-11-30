import Link from "next/link";
import { attachPlayers, getPublicLeague, rankedPlayers } from "@/app/public-data";
import { sportIcon } from "@/app/public-shared";
import { EmptyPublicState, PageIntro, PublicFrame } from "@/app/ui/public-site";

export default async function PlayersPage() {
  const league = await getPublicLeague();
  const players = rankedPlayers(attachPlayers(league.sports, league.teams, league.players, league.stats));
  return <PublicFrame><main className="public-page-wrap"><PageIntro kicker="COLLEGE ATHLETES · 2026–27" title="Meet the players" detail="Browse active athletes across every published sport." />
    {players.length ? <div className="player-directory-grid">{players.map((player, index) => <Link className="player-directory-card" href={`/players/${player.id}`} key={player.id}><div className="player-card-top"><span className="public-sport-icon">{sportIcon(player.sport)}</span><span className="team-sport-label">{player.sport.name}</span><span className="player-card-index">{String(index + 1).padStart(2, "0")}</span></div><div className="player-directory-person"><span className="public-player-avatar">{player.full_name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span><div><h2>{player.full_name}</h2><p>{player.position || "Athlete"} {player.jersey_number ? `· #${player.jersey_number}` : ""}</p></div></div><div className="player-card-bottom"><span>{player.team.name}</span><strong>{player.stat?.points ?? 0} <small>PTS</small></strong></div></Link>)}</div> : <EmptyPublicState title="No athletes listed yet" detail="Players from published sports appear here after a team admin adds them." />}
  </main></PublicFrame>;
}
