import Link from "next/link";
import { notFound } from "next/navigation";
import { attachPlayers, CURRENT_SEASON, getPublicLeague, rankedPlayers } from "@/app/public-data";
import { sportIcon } from "@/app/public-shared";
import { EmptyPublicState, PageIntro, PublicFrame } from "@/app/ui/public-site";
import { performanceAwards, performanceConfig } from "@/app/sport-performance";
import type { LeaguePlayer, PublicSport } from "@/app/public-shared";

function AwardsRace({ sport, players }: { sport: PublicSport; players: LeaguePlayer[] }) {
  const awards = performanceAwards(sport, players);
  const config = performanceConfig(sport.name);
  if (!awards.length || !config) return null;
  return <>
    <section className="awards-race-section"><PageIntro kicker="INDIVIDUAL TROPHIES" title="Awards race" detail={`Sport-specific stat leaders · ${sport.name}`} />
      <div className="awards-race-grid">{awards.map((award) => <article className="award-race-card" key={award.title}>
        <header><span>✦</span><h2>{award.title}</h2></header>
        {award.rows.length ? <ol>{award.rows.map((row, index) => <li key={row.player.id}><span className="award-race-rank">{index + 1}</span><span className="award-race-player"><strong>{row.player.full_name}</strong><small>{row.player.team.name} · {row.player.position || sport.name}</small></span><strong className="award-race-value">{row.score}<small>{row.valueLabel}</small></strong></li>)}</ol> : <p className="award-race-empty">Stats will appear here when a sport admin enters them.</p>}
        <p className="award-race-formula">{award.formula}</p>
      </article>)}</div>
    </section>
    <section className="performance-stats-section"><PageIntro kicker="SEASON TOTALS" title="Player performance" detail="Stats entered by the sport admin. Performance points are calculated automatically." />
      <div className="public-table-wrap"><table className="public-table performance-stats-table"><thead><tr><th>RANK</th><th>PLAYER</th><th>TEAM</th><th>GAMES</th>{config.fields.map((field) => <th key={field.key}>{field.label.toUpperCase()}</th>)}<th>POINTS</th></tr></thead><tbody>{players.slice().sort((a, b) => (b.stat?.points ?? 0) - (a.stat?.points ?? 0) || a.full_name.localeCompare(b.full_name)).map((player, index) => <tr key={player.id}><td><span className={`leader-rank ${index < 3 ? "leader-rank-top" : ""}`}>{String(index + 1).padStart(2, "0")}</span></td><td><Link className="public-player-name" href={`/players/${player.id}`}><span className="public-player-avatar">{player.full_name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span><span><strong>{player.full_name}</strong><small>{player.position || sport.name}</small></span></Link></td><td><Link className="public-team-link" href={`/teams/${player.team_id}`}>{player.team.name}</Link></td><td>{player.stat?.games_played ?? 0}</td>{config.fields.map((field) => <td key={field.key}>{player.stat?.metrics?.[field.key] ?? 0}</td>)}<td><strong className="points-value">{player.stat?.points ?? 0}</strong></td></tr>)}</tbody></table></div>
    </section>
  </>;
}

export default async function SportLeaderboardPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ season?: string }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const requestedSeason = query.season?.slice(0, 32) || CURRENT_SEASON;
  const league = await getPublicLeague(requestedSeason);
  const sport = league.sports.find((item) => item.slug === slug);
  if (!sport) notFound();
  const rows = rankedPlayers(attachPlayers(league.sports, league.teams, league.players, league.stats).filter((player) => player.sport.id === sport.id));
  const activeSeason = league.seasons.includes(requestedSeason) ? requestedSeason : CURRENT_SEASON;
  const config = performanceConfig(sport.name);
  return <PublicFrame><main className="public-page-wrap"><div className="public-breadcrumb"><Link href="/sports">Sports</Link><span>/</span><span>{sport.name}</span></div>
    <div className="sport-leaderboard-hero"><div className="sport-leaderboard-symbol">{sportIcon(sport)}</div><div><p className="public-kicker">COLLEGE LEADERBOARD</p><h1>{sport.name}</h1><p>Season standings · {league.teams.filter((team) => team.sport_id === sport.id).length} active teams</p></div><form className="season-select-form" action={`/sports/${sport.slug}`}><label htmlFor="season-filter">SEASON</label><select name="season" id="season-filter" defaultValue={activeSeason}>{league.seasons.map((season) => <option key={season} value={season}>{season}</option>)}</select><button aria-label="Apply season">View</button></form></div>
    {config ? <AwardsRace sport={sport} players={rows} /> : <PageIntro kicker="PLAYER RANKINGS" title="Season leaderboard" detail="Ranked by points. All results are entered manually by the sport admin." />}
    {!config && (rows.length ? <div className="public-table-wrap"><table className="public-table"><thead><tr><th>RANK</th><th>PLAYER</th><th>TEAM</th><th>GAMES</th><th>RATING</th><th>POINTS</th></tr></thead><tbody>{rows.map((player, index) => <tr key={player.id}><td><span className={`leader-rank ${index < 3 ? "leader-rank-top" : ""}`}>{String(index + 1).padStart(2, "0")}</span></td><td><Link className="public-player-name" href={`/players/${player.id}`}><span className="public-player-avatar">{player.full_name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span><span><strong>{player.full_name}</strong><small>{player.position || sport.name}</small></span></Link></td><td><Link className="public-team-link" href={`/teams/${player.team_id}`}>{player.team.name}</Link></td><td>{player.stat?.games_played ?? 0}</td><td><span className="rating-stars">{player.stat?.rating ? `★ ${Number(player.stat.rating).toFixed(1)}` : "—"}</span></td><td><strong className="points-value">{player.stat?.points ?? 0}</strong></td></tr>)}</tbody></table></div> : <EmptyPublicState title="No leaderboard entries for this season" detail="Player standings appear after admins enter stats for this sport and season." />)}
  </main></PublicFrame>;
}
