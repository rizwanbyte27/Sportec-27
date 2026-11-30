import Link from "next/link";
import { attachPlayers, getPublicLeague, rankedPlayers } from "@/app/public-data";
import { EmptyPublicState, PageIntro, PublicFrame, SportCard } from "@/app/ui/public-site";

export default async function HomePage() {
  const league = await getPublicLeague();
  const allPlayers = attachPlayers(league.sports, league.teams, league.players, league.stats);
  const spotlight = rankedPlayers(allPlayers).filter((player) => (player.stat?.points ?? 0) > 0).slice(0, 3);
  return <PublicFrame>
    <main>
      <section className="public-hero"><div className="public-hero-grid" />
        <div className="public-hero-inner"><div className="public-hero-copy"><div className="public-season-label"><span /> COLLEGE ATHLETICS <b>·</b> SEASON 2026–27</div><p className="public-kicker">ONE CAMPUS. EVERY SPORT.</p><h1>One campus.<br /><em>Eight sports.</em><br />One league.</h1><p className="public-hero-detail">Follow the athletes, teams, and leaderboards that bring your college season to life.</p><div className="public-hero-buttons"><Link className="public-primary-button" href="/sports">Explore leaderboards <span>↗</span></Link><Link className="public-outline-button" href="/teams">Browse teams</Link></div></div>
          <div className="public-hero-art" aria-label="College athletics graphic"><div className="stadium-lines"><span /><span /><span /><span /></div><div className="stadium-center-mark">S<span>27</span></div><div className="stadium-caption"><span>THE SEASON IS ON</span><b>2026 — 27</b></div><div className="public-hero-stat"><strong>{league.sports.length.toString().padStart(2, "0")}</strong><span>SPORTS<br />IN THE LEAGUE</span></div></div>
        </div>
        <div className="public-live-strip"><span className="live-dot" /> PUBLIC LEAGUE OVERVIEW <span className="strip-rule" /><span>{league.sports.length} published sports</span></div>
      </section>

      <section className="public-section public-sports-section"><PageIntro kicker="THE LINEUP" title="League sports" detail="Choose a sport to explore its teams, athletes, and season leaderboard." right={<Link className="public-text-link" href="/sports">View sport directory <span>↗</span></Link>} />
        {league.sports.length ? <div className="public-sports-grid">{league.sports.map((sport) => { const teams = league.teams.filter((team) => team.sport_id === sport.id); const athletes = league.players.filter((player) => teams.some((team) => team.id === player.team_id)); return <SportCard key={sport.id} sport={sport} teams={teams.length} players={athletes.length} />; })}</div> : <EmptyPublicState title="No sports are public yet" detail="The college admin can add sports and turn on “Show on public site” in the admin console." />}
      </section>

      <section className="public-spotlight"><div className="public-section"><PageIntro kicker="SEASON LEADERS" title="Athletes in the spotlight" detail="Top performers ranked by season points." right={<Link className="public-text-link" href="/players">View all players <span>↗</span></Link>} />
        {spotlight.length ? <div className="public-spotlight-grid">{spotlight.map((player, index) => <Link href={`/players/${player.id}`} className={`spotlight-card spotlight-card-${index + 1}`} key={player.id}><div className="spotlight-card-head"><span className="spotlight-rank">0{index + 1}</span><span className="spotlight-sport">{player.sport.name}</span></div><div className="spotlight-avatar">{player.full_name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</div><div className="spotlight-info"><h3>{player.full_name}</h3><p>{player.team.name} <span>·</span> {player.position || "Athlete"}</p></div><div className="spotlight-score"><span>SEASON POINTS</span><strong>{player.stat?.points ?? 0}</strong><b>↗</b></div></Link>)}</div> : <div className="public-empty public-empty-dark"><span>🏅</span><h3>Player standings will appear here</h3><p>Once admins add player stats for a published sport, the leaders will show here.</p></div>}
      </div></section>

      <section className="public-section public-bottom-cta"><div><p className="public-kicker">THE FULL LEAGUE</p><h2>Every roster has a story.</h2><p>Meet the squads representing your campus across the season.</p></div><Link className="public-primary-button" href="/teams">Explore teams <span>↗</span></Link></section>
    </main>
  </PublicFrame>;
}
