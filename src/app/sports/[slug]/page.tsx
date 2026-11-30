import Link from "next/link";
import { notFound } from "next/navigation";
import { attachPlayers, CURRENT_SEASON, getPublicLeague, rankedPlayers } from "@/app/public-data";
import { sportIcon } from "@/app/public-shared";
import { EmptyPublicState, PageIntro, PublicFrame } from "@/app/ui/public-site";

export default async function SportLeaderboardPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ season?: string }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const requestedSeason = query.season?.slice(0, 32) || CURRENT_SEASON;
  const league = await getPublicLeague(requestedSeason);
  const sport = league.sports.find((item) => item.slug === slug);
  if (!sport) notFound();
  const rows = rankedPlayers(attachPlayers(league.sports, league.teams, league.players, league.stats).filter((player) => player.sport.id === sport.id));
  const activeSeason = league.seasons.includes(requestedSeason) ? requestedSeason : CURRENT_SEASON;
  return <PublicFrame><main className="public-page-wrap"><div className="public-breadcrumb"><Link href="/sports">Sports</Link><span>/</span><span>{sport.name}</span></div>
    <div className="sport-leaderboard-hero"><div className="sport-leaderboard-symbol">{sportIcon(sport)}</div><div><p className="public-kicker">COLLEGE LEADERBOARD</p><h1>{sport.name}</h1><p>Season standings · {league.teams.filter((team) => team.sport_id === sport.id).length} active teams</p></div><form className="season-select-form" action={`/sports/${sport.slug}`}><label htmlFor="season-filter">SEASON</label><select name="season" id="season-filter" defaultValue={activeSeason}>{league.seasons.map((season) => <option key={season} value={season}>{season}</option>)}</select><button aria-label="Apply season">View</button></form></div>
    <PageIntro kicker="PLAYER RANKINGS" title="Season leaderboard" detail="Ranked by points. All results are entered manually by the sport admin." />
    {rows.length ? <div className="public-table-wrap"><table className="public-table"><thead><tr><th>RANK</th><th>PLAYER</th><th>TEAM</th><th>GAMES</th><th>RATING</th><th>POINTS</th></tr></thead><tbody>{rows.map((player, index) => <tr key={player.id}><td><span className={`leader-rank ${index < 3 ? "leader-rank-top" : ""}`}>{String(index + 1).padStart(2, "0")}</span></td><td><Link className="public-player-name" href={`/players/${player.id}`}><span className="public-player-avatar">{player.full_name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span><span><strong>{player.full_name}</strong><small>{player.position || sport.name}</small></span></Link></td><td><Link className="public-team-link" href={`/teams/${player.team_id}`}>{player.team.name}</Link></td><td>{player.stat?.games_played ?? 0}</td><td><span className="rating-stars">{player.stat?.rating ? `★ ${Number(player.stat.rating).toFixed(1)}` : "—"}</span></td><td><strong className="points-value">{player.stat?.points ?? 0}</strong></td></tr>)}</tbody></table></div> : <EmptyPublicState title="No leaderboard entries for this season" detail="Player standings appear after admins enter stats for this sport and season." />}
  </main></PublicFrame>;
}
