import { CURRENT_SEASON, getPublicSportecBoard } from "@/app/public-data";
import { PublicFrame, PageIntro, EmptyPublicState } from "@/app/ui/public-site";
import { sportIcon } from "@/app/public-shared";
import { sharesTopScore, type SportecStanding } from "@/app/sportec-leaderboard";

function divisionLeaders(rows: SportecStanding[]) {
  if (!rows.length) return [];
  return rows.filter((row) => sharesTopScore(row, rows[0]));
}

function winnerName(rows: SportecStanding[]) {
  if (!rows.length) return "Awaiting results";
  return rows.map((row) => row.athlete.full_name).join(" & ");
}

function WinnerCard({ title, rows }: { title: string; rows: SportecStanding[] }) {
  const leader = rows[0];
  return <article className="honors-winner-card">
    <span className="honors-winner-icon" aria-hidden="true">🏆</span>
    <p className="public-kicker">SEASON TITLE</p>
    <h2>{title}</h2>
    <strong className="honors-winner-name">{winnerName(rows)}</strong>
    {leader ? <><div className="honors-winner-score"><strong>{leader.score}</strong><span>SPORTEC POINTS</span></div><p className="honors-winner-summary">{leader.sports.length} {leader.sports.length === 1 ? "sport" : "sports"} played · {leader.firstPlaces} first-place {leader.firstPlaces === 1 ? "finish" : "finishes"}</p></> : <p className="honors-winner-summary">Season results will appear here once admins record participation and ranks.</p>}
  </article>;
}

function StandingsTable({ title, rows }: { title: string; rows: SportecStanding[] }) {
  return <section className="honors-standings-panel">
    <div className="profile-history-heading"><div><p className="public-kicker">SEASON RANKING</p><h2>{title}</h2></div><span>{rows.length} {rows.length === 1 ? "athlete" : "athletes"}</span></div>
    {rows.length ? <div className="public-table-wrap"><table className="public-table honors-table"><thead><tr><th>RANK</th><th>ATHLETE</th><th>SPORTS PLAYED</th><th>PODIUMS</th><th>SCORE</th></tr></thead><tbody>{rows.map((row, index) => <tr key={row.athlete.id}>
      <td><span className={`leader-rank ${index < 3 ? "leader-rank-top" : ""}`}>{String(index + 1).padStart(2, "0")}</span></td>
      <td><span className="public-player-name"><span className="public-player-avatar">{row.athlete.full_name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span><strong>{row.athlete.full_name}</strong></span></td>
      <td><div className="honors-sports">{row.sports.map((entry) => <span className="honors-sport-tag" key={entry.sport.id}><span>{sportIcon(entry.sport)}</span>{entry.sport.name}</span>)}</div></td>
      <td><span className="honors-podium-count">🥇 {row.firstPlaces}</span><span className="honors-podium-count">🥈 {row.secondPlaces}</span><span className="honors-podium-count">🥉 {row.thirdPlaces}</span></td>
      <td><strong className="points-value">{row.score}</strong> <small className="honors-point-label">PTS</small></td>
    </tr>)}</tbody></table></div> : <div className="public-empty"><span>🏅</span><h3>No results yet</h3><p>Admins will enter participation and individual places from each sport’s player tab.</p></div>}
  </section>;
}

export default async function HonorsPage({ searchParams }: { searchParams: Promise<{ season?: string }> }) {
  const query = await searchParams;
  const requestedSeason = query.season?.slice(0, 32) || CURRENT_SEASON;
  const board = await getPublicSportecBoard(requestedSeason);
  const season = board.seasons.includes(requestedSeason) ? requestedSeason : CURRENT_SEASON;
  const activeBoard = season === requestedSeason ? board.standings : (await getPublicSportecBoard(season)).standings;
  const maleRows = activeBoard.filter((row) => row.athlete.gender === "male");
  const femaleRows = activeBoard.filter((row) => row.athlete.gender === "female");
  const maleLeaders = divisionLeaders(maleRows);
  const femaleLeaders = divisionLeaders(femaleRows);

  return <PublicFrame><main className="public-page-wrap honors-page">
    <PageIntro kicker="COLLEGE ATHLETICS · SPORTEC HONORS" title="Mr. & Ms. Sportec" detail="Open to second-, third- and fourth-year athletes competing across campus sports and earning individual podium finishes." right={<form className="season-select-form" action="/honors"><label htmlFor="honors-season">SEASON</label><select name="season" id="honors-season" defaultValue={season}>{board.seasons.map((item) => <option key={item} value={item}>{item}</option>)}</select><button>View</button></form>} />
    <section className="honors-rules"><span className="honors-rules-icon">✦</span><div><strong>How the season score works</strong><p>Point for each sport played, plus 10 for first place, 7 for second, and 5 for third. Most points wins; sports played and podiums break ties.</p></div><span className="honors-rules-season">{season} SEASON</span></section>
    {activeBoard.length ? <>
      <div className="honors-winner-grid"><WinnerCard title="Mr. Sportec" rows={maleLeaders} /><WinnerCard title="Ms. Sportec" rows={femaleLeaders} /></div>
      <div className="honors-division-grid"><StandingsTable title="Mr. Sportec leaderboard" rows={maleRows} /><StandingsTable title="Ms. Sportec leaderboard" rows={femaleRows} /></div>
    </> : <EmptyPublicState title="Sportec honor standings will appear here" detail="Once admins mark eligible athletes as played and enter individual places in each sport, the cross-sport standings and season titles will be calculated here. First-year athletes are not eligible." />}
  </main></PublicFrame>;
}
