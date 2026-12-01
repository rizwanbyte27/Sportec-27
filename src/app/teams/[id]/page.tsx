import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicLeague } from "@/app/public-data";
import { sportIcon } from "@/app/public-shared";
import { EmptyPublicState, PageIntro, PublicFrame } from "@/app/ui/public-site";

export default async function TeamRosterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const league = await getPublicLeague();
  const team = league.teams.find((item) => item.id === id);
  if (!team) notFound();
  const sport = league.sports.find((item) => item.id === team.sport_id);
  if (!sport) notFound();
  const roster = league.players.filter((player) => player.team_id === team.id);
  return <PublicFrame><main className="public-page-wrap"><div className="public-breadcrumb"><Link href="/teams">Teams</Link><span>/</span><span>{team.name}</span></div><PageIntro kicker={`${sport.name.toUpperCase()} · TEAM ROSTER`} title={team.name} detail="The athletes representing this squad this season." />
    <section className="roster-panel"><div className="roster-panel-head"><span className="public-sport-icon">{sportIcon(sport)}</span><div><span className="team-sport-label">{sport.name}</span><h2>Active roster</h2></div><strong className="roster-count">{roster.length.toString().padStart(2, "0")} <small>ATHLETES</small></strong></div>
      {roster.length ? <div className="public-table-wrap"><table className="public-table"><thead><tr><th>JERSEY</th><th>PLAYER</th><th>POSITION</th><th>PROFILE</th></tr></thead><tbody>{roster.map((player) => <tr key={player.id}><td><span className="jersey-number">{player.jersey_number ? `#${player.jersey_number}` : "—"}</span></td><td><Link className="public-player-name" href={`/players/${player.id}`}><span className="public-player-avatar">{player.full_name.split(/\s+/).map((part: string) => part[0]).slice(0, 2).join("").toUpperCase()}</span><strong>{player.full_name}</strong></Link></td><td>{player.position || "Athlete"}</td><td><Link className="public-text-link" href={`/players/${player.id}`}>View profile <span>↗</span></Link></td></tr>)}</tbody></table></div> : <EmptyPublicState title="The roster is empty" detail="Players will appear here after they are added by a team admin." />}
    </section>
  </main></PublicFrame>;
}
