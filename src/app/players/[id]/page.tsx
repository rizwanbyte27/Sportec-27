import Link from "next/link";
import { notFound } from "next/navigation";
import { attachPlayers, getPublicLeague } from "@/app/public-data";
import { sportIcon } from "@/app/public-shared";
import { createClient } from "@/app/lib/supabase/server";
import { PublicFrame } from "@/app/ui/public-site";

export default async function PlayerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const league = await getPublicLeague();
  const player = attachPlayers(league.sports, league.teams, league.players, league.stats).find((item) => item.id === id);
  if (!player) notFound();
  const supabase = await createClient();
  const { data: historyData } = await supabase.from("player_stats").select("season_label,points,games_played,rating").eq("player_id", player.id).order("season_label", { ascending: false });
  const history = historyData ?? [];
  return <PublicFrame><main className="public-page-wrap"><div className="public-breadcrumb"><Link href="/players">Players</Link><span>/</span><span>{player.full_name}</span></div>
    <section className="player-profile-card"><div className="profile-glow" /><div className="profile-main"><div className="profile-avatar-large">{player.full_name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</div><div><span className="profile-sport"><span>{sportIcon(player.sport)}</span>{player.sport.name} · {player.position || "Athlete"}</span><h1>{player.full_name}</h1><p><Link href={`/teams/${player.team.id}`}>{player.team.name}</Link>{player.jersey_number ? <span> · Jersey #{player.jersey_number}</span> : null}</p></div></div><div className="profile-stat-grid"><div><span>SEASON POINTS</span><strong>{player.stat?.points ?? 0}</strong></div><div><span>GAMES PLAYED</span><strong>{player.stat?.games_played ?? 0}</strong></div><div><span>PLAYER RATING</span><strong>{player.stat?.rating ? `${Number(player.stat.rating).toFixed(1)} / 5` : "—"}</strong></div></div></section>
    <section className="profile-history"><div className="profile-history-heading"><div><p className="public-kicker">PLAYER RECORD</p><h2>Season history</h2></div><span>{history.length} {history.length === 1 ? "season" : "seasons"}</span></div>{history.length ? <div className="public-table-wrap"><table className="public-table"><thead><tr><th>SEASON</th><th>POINTS</th><th>GAMES</th><th>RATING</th></tr></thead><tbody>{history.map((row) => <tr key={row.season_label}><td><strong>{row.season_label}</strong></td><td>{row.points}</td><td>{row.games_played}</td><td><span className="rating-stars">{row.rating ? `★ ${Number(row.rating).toFixed(1)}` : "—"}</span></td></tr>)}</tbody></table></div> : <div className="public-empty"><span>📊</span><h3>No season stats yet</h3><p>Stats entered by the sport admin will appear here.</p></div>}</section>
  </main></PublicFrame>;
}
