"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/app/lib/supabase/client";

type Sport = { id: string; name: string; slug: string; icon: string; is_public: boolean };
type Team = { id: string; sport_id: string; name: string; short_name: string | null; is_active: boolean };
type Player = { id: string; team_id: string; full_name: string; jersey_number: string | null; position: string | null; is_active: boolean };
type Stat = { id?: string; player_id: string; season_label: string; points: number; games_played: number; rating: number | null };
type PlayerRow = Player & { team?: Team; stat?: Stat };

const supabase = createClient();
const DEFAULT_SEASON = "2026-27";

function messageFrom(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export default function Home() {
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [collegeAdmin, setCollegeAdmin] = useState(false);
  const [sports, setSports] = useState<Sport[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [selectedSport, setSelectedSport] = useState("");
  const [season, setSeason] = useState(DEFAULT_SEASON);
  const [authMode, setAuthMode] = useState<"signin" | "forgot" | "update">("signin");
  const [activeTab, setActiveTab] = useState<"sports" | "teams" | "players">("sports");
  const [editingSport, setEditingSport] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState("");
  const [editingPlayerId, setEditingPlayerId] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAdminData = useCallback(async (currentUser: { id: string; email?: string }) => {
    setLoading(true);
    setError("");
    const { data: collegeRow, error: collegeError } = await supabase
      .from("college_admins").select("user_id").eq("user_id", currentUser.id).maybeSingle();
    if (collegeError) {
      setError(`Could not check your admin role: ${collegeError.message}`);
      setLoading(false);
      return;
    }
    const isCollege = Boolean(collegeRow);
    setCollegeAdmin(isCollege);

    let sportRows: Sport[] = [];
    if (isCollege) {
      const result = await supabase.from("sports").select("id,name,slug,icon,is_public").order("name");
      if (result.error) { setError(`Could not load sports: ${result.error.message}`); setLoading(false); return; }
      sportRows = (result.data ?? []) as Sport[];
    } else {
      const assignments = await supabase.from("sport_admins").select("sport_id").eq("user_id", currentUser.id);
      if (assignments.error) { setError(`Could not load your sport assignments: ${assignments.error.message}`); setLoading(false); return; }
      const ids = (assignments.data ?? []).map((row) => row.sport_id);
      if (ids.length) {
        const result = await supabase.from("sports").select("id,name,slug,icon,is_public").in("id", ids).order("name");
        if (result.error) { setError(`Could not load your sports: ${result.error.message}`); setLoading(false); return; }
        sportRows = (result.data ?? []) as Sport[];
      }
    }
    setSports(sportRows);
    const activeSport = sportRows.find((sport) => sport.id === selectedSport)?.id ?? sportRows[0]?.id ?? "";
    setSelectedSport(activeSport);
    if (!activeSport) { setTeams([]); setPlayers([]); setLoading(false); return; }

    const teamResult = await supabase.from("teams").select("id,sport_id,name,short_name,is_active")
      .eq("sport_id", activeSport).order("name");
    if (teamResult.error) { setError(`Could not load teams: ${teamResult.error.message}`); setLoading(false); return; }
    const teamRows = (teamResult.data ?? []) as Team[];
    setTeams(teamRows);
    const teamIds = teamRows.map((team) => team.id);
    if (!teamIds.length) { setPlayers([]); setLoading(false); return; }
    const playerResult = await supabase.from("players")
      .select("id,team_id,full_name,jersey_number,position,is_active")
      .in("team_id", teamIds).order("full_name");
    if (playerResult.error) { setError(`Could not load players: ${playerResult.error.message}`); setLoading(false); return; }
    const playerRows = (playerResult.data ?? []) as Player[];
    const playerIds = playerRows.map((player) => player.id);
    let statRows: Stat[] = [];
    if (playerIds.length) {
      const statResult = await supabase.from("player_stats")
        .select("id,player_id,season_label,points,games_played,rating")
        .in("player_id", playerIds).eq("season_label", season);
      if (statResult.error) { setError(`Could not load player stats: ${statResult.error.message}`); setLoading(false); return; }
      statRows = (statResult.data ?? []) as Stat[];
    }
    setPlayers(playerRows.map((player) => ({
      ...player,
      team: teamRows.find((team) => team.id === player.team_id),
      stat: statRows.find((stat) => stat.player_id === player.id) ?? {
        player_id: player.id, season_label: season, points: 0, games_played: 0, rating: null,
      },
    })));
    setLoading(false);
  }, [season, selectedSport]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const authLinkType = hashParams.get("type");
    const authErrorCode = hashParams.get("error_code") ?? params.get("error_code");
    if (authErrorCode === "otp_expired") {
      setError("This email link has expired or was already used. Choose “Forgot password?” below to request a fresh link.");
    }
    if (params.get("mode") === "update-password" || authLinkType === "invite" || authLinkType === "recovery") {
      setAuthMode("update");
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setAuthMode("update");
      const current = session?.user ? { id: session.user.id, email: session.user.email } : null;
      setUser(current);
      setAuthReady(true);
    });
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setUser({ id: data.user.id, email: data.user.email });
      setAuthReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => { if (user) void loadAdminData(user); }, [user, loadAdminData]);

  const currentSport = sports.find((sport) => sport.id === selectedSport);
  const visiblePlayers = useMemo(() => players.slice().sort((a, b) => (b.stat?.points ?? 0) - (a.stat?.points ?? 0)), [players]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: String(form.get("email") ?? "").trim(), password: String(form.get("password") ?? ""),
    });
    if (authError) setError(authError.message);
    setSaving(false);
  }

  async function sendReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    if (resetError) setError(resetError.message);
    else setNotice("Password reset link sent. Check your inbox and open the newest email.");
    setSaving(false);
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password.length < 8) { setError("Use a password with at least 8 characters."); setSaving(false); return; }
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) setError(updateError.message);
    else {
      await supabase.auth.signOut();
      setUser(null);
      setAuthMode("signin");
      setNotice("Password updated. You can now sign in with it.");
      window.history.replaceState({}, "", "/");
    }
    setSaving(false);
  }

  async function signOut() { await supabase.auth.signOut(); setSports([]); setTeams([]); setPlayers([]); }

  async function saveSport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!collegeAdmin) return;
    const formElement = event.currentTarget;
    setSaving(true); setError(""); setNotice("");
    const form = new FormData(formElement);
    const name = String(form.get("name") ?? "").trim();
    const slug = name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const { error: saveError } = await supabase.from("sports").insert({
      name, slug, icon: String(form.get("icon") ?? "🏅").trim() || "🏅", is_public: form.get("is_public") === "on",
    });
    if (saveError) setError(`Could not add sport: ${saveError.message}`);
    else { setNotice(`${name} added.`); formElement.reset(); await loadAdminData(user!); }
    setSaving(false);
  }

  async function togglePublished(sport: Sport) {
    setSaving(true); setError(""); setNotice("");
    const { error: saveError } = await supabase.from("sports").update({ is_public: !sport.is_public }).eq("id", sport.id);
    if (saveError) setError(`Could not update sport: ${saveError.message}`);
    else { setNotice(`${sport.name} is ${sport.is_public ? "hidden from" : "visible on"} the public site.`); await loadAdminData(user!); }
    setSaving(false);
  }

  async function updateSport(event: FormEvent<HTMLFormElement>, sport: Sport) {
    event.preventDefault(); if (!collegeAdmin) return;
    setSaving(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const slug = String(form.get("slug") ?? "").trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/(^-|-$)/g, "");
    const { error: saveError } = await supabase.from("sports").update({
      name, slug, icon: String(form.get("icon") ?? "🏅").trim() || "🏅", is_public: form.get("is_public") === "on",
    }).eq("id", sport.id);
    if (saveError) setError(`Could not update sport: ${saveError.message}`);
    else { setNotice(`${name} updated.`); setEditingSport(false); await loadAdminData(user!); }
    setSaving(false);
  }

  async function saveTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selectedSport) return;
    const formElement = event.currentTarget;
    setSaving(true); setError(""); setNotice("");
    const form = new FormData(formElement);
    const name = String(form.get("name") ?? "").trim();
    const { error: saveError } = await supabase.from("teams").insert({ sport_id: selectedSport, name, short_name: String(form.get("short_name") ?? "").trim() || null });
    if (saveError) setError(`Could not add team: ${saveError.message}`);
    else { setNotice(`${name} added.`); formElement.reset(); await loadAdminData(user!); }
    setSaving(false);
  }

  async function updateTeam(event: FormEvent<HTMLFormElement>, team: Team) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const { error: updateError } = await supabase.from("teams").update({
      name, short_name: String(form.get("short_name") ?? "").trim() || null,
    }).eq("id", team.id);
    if (updateError) setError(`Could not rename team: ${updateError.message}`);
    else { setNotice(`${name} updated.`); setEditingTeamId(""); await loadAdminData(user!); }
    setSaving(false);
  }

  async function savePlayer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const full_name = String(form.get("full_name") ?? "").trim();
    const { error: saveError } = await supabase.from("players").insert({
      team_id: String(form.get("team_id") ?? ""), full_name,
      jersey_number: String(form.get("jersey_number") ?? "").trim() || null,
      position: String(form.get("position") ?? "").trim() || null,
    });
    if (saveError) setError(`Could not add player: ${saveError.message}`);
    else { setNotice(`${full_name} added.`); formElement.reset(); await loadAdminData(user!); }
    setSaving(false);
  }

  async function updatePlayer(event: FormEvent<HTMLFormElement>, player: PlayerRow) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const full_name = String(form.get("full_name") ?? "").trim();
    const { error: updateError } = await supabase.from("players").update({
      full_name,
      team_id: String(form.get("team_id") ?? ""),
      jersey_number: String(form.get("jersey_number") ?? "").trim() || null,
      position: String(form.get("position") ?? "").trim() || null,
    }).eq("id", player.id);
    if (updateError) setError(`Could not update player: ${updateError.message}`);
    else { setNotice(`${full_name} updated.`); setEditingPlayerId(""); await loadAdminData(user!); }
    setSaving(false);
  }

  async function deleteTeam(team: Team) {
    const rosterSize = players.filter((player) => player.team_id === team.id).length;
    if (rosterSize > 0) {
      setError(`Remove the ${rosterSize} player${rosterSize === 1 ? "" : "s"} from ${team.name} before deleting the team.`);
      return;
    }
    if (!window.confirm(`Delete the team “${team.name}”? This cannot be undone.`)) return;
    setSaving(true); setError(""); setNotice("");
    const { error: deleteError } = await supabase.from("teams").delete().eq("id", team.id);
    if (deleteError) setError(`Could not delete team: ${deleteError.message}`);
    else { setNotice(`${team.name} deleted.`); await loadAdminData(user!); }
    setSaving(false);
  }

  async function deletePlayer(player: PlayerRow) {
    if (!window.confirm(`Delete ${player.full_name} and their saved stats? This cannot be undone.`)) return;
    setSaving(true); setError(""); setNotice("");
    const { error: deleteError } = await supabase.from("players").delete().eq("id", player.id);
    if (deleteError) setError(`Could not delete player: ${deleteError.message}`);
    else { setNotice(`${player.full_name} and their stats were deleted.`); await loadAdminData(user!); }
    setSaving(false);
  }

  async function saveStats(player: PlayerRow, form: HTMLFormElement) {
    setSaving(true); setError(""); setNotice("");
    const values = new FormData(form);
    const { data: { user: authUser } } = await supabase.auth.getUser();
    const ratingText = String(values.get("rating") ?? "");
    const { error: saveError } = await supabase.from("player_stats").upsert({
      player_id: player.id, season_label: season,
      points: Number(values.get("points") ?? 0), games_played: Number(values.get("games_played") ?? 0),
      rating: ratingText ? Number(ratingText) : null, updated_by: authUser?.id,
    }, { onConflict: "player_id,season_label" });
    if (saveError) setError(`Could not save ${player.full_name}'s stats: ${saveError.message}`);
    else { setNotice(`${player.full_name}'s stats saved for ${season}.`); await loadAdminData(user!); }
    setSaving(false);
  }

  if (!authReady) return <div className="screen-center"><div className="loader" />Loading Sportec…</div>;

  if (authMode === "update") return (
    <main className="auth-screen">
      <section className="auth-card">
        <a className="brand auth-brand" href="/" aria-label="Sportec 2027"><span className="brand-mark">🏆</span><span>SPORTEC<span className="brand-lime">27</span></span></a>
        <div className="eyebrow">ACCOUNT SECURITY</div><h1>Choose a new password</h1>
        <p className="muted">Set a password for your Sportec admin account.</p>
        {error && <div className="alert error">{error}</div>}{notice && <div className="alert success">{notice}</div>}
        <form onSubmit={updatePassword} className="form-stack">
          <label>New password<input name="password" type="password" placeholder="At least 8 characters" autoComplete="new-password" minLength={8} required /></label>
          <button className="button primary full" disabled={saving}>{saving ? "Saving…" : "Update password"}</button>
        </form>
        <div className="auth-foot">Use this password next time you sign in.</div>
      </section>
    </main>
  );

  if (!user) return (
    <main className="auth-screen">
      <section className="auth-card">
        <a className="brand auth-brand" href="/" aria-label="Sportec 2027"><span className="brand-mark">🏆</span><span>SPORTEC<span className="brand-lime">27</span></span></a>
        <div className="eyebrow">COLLEGE ATHLETICS · 2026–27</div>
        <h1>{authMode === "forgot" ? "Reset your password" : "Welcome back"}</h1>
        <p className="muted">{authMode === "signin" ? "Sign in to manage your college sports league." : "We’ll email you a secure link to reset your password."}</p>
        {error && <div className="alert error">{error}</div>}{notice && <div className="alert success">{notice}</div>}
        {authMode === "signin" && <form onSubmit={signIn} className="form-stack">
          <label>Email address<input name="email" type="email" placeholder="you@college.edu" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" placeholder="Enter your password" autoComplete="current-password" required /></label>
          <button className="button primary full" disabled={saving}>{saving ? "Signing in…" : "Sign in"}</button>
        </form>}
        {authMode === "forgot" && <form onSubmit={sendReset} className="form-stack">
          <label>Email address<input name="email" type="email" placeholder="you@college.edu" autoComplete="email" required /></label>
          <button className="button primary full" disabled={saving}>{saving ? "Sending…" : "Send reset link"}</button>
        </form>}
        {authMode === "signin" ? <button className="text-button" onClick={() => { setAuthMode("forgot"); setError(""); setNotice(""); }}>Forgot password?</button> : <button className="text-button" onClick={() => { setAuthMode("signin"); setError(""); setNotice(""); }}>Back to sign in</button>}
        <div className="auth-foot">Accounts are created by your Sportec college administrator.</div>
      </section>
    </main>
  );

  return (
    <div className="app-shell">
      <header className="topbar"><div className="topbar-inner">
        <a className="brand" href="/"><span className="brand-mark">🏆</span><span>SPORTEC<span className="brand-lime">27</span></span></a>
        <nav className="nav-links"><a href="#overview">Overview</a><a href="#teams" onClick={() => setActiveTab("teams")}>Teams</a><a href="#players" onClick={() => setActiveTab("players")}>Players</a><a className="nav-active" href="#admin">Admin</a></nav>
        <button className="button ghost signout" onClick={signOut}>↪ <span>Sign out</span></button>
      </div></header>
      <main className="main-content" id="admin">
        <section className="page-heading">
          <div><div className="eyebrow">SPORTS MANAGEMENT</div><h1>Admin dashboard</h1><p className="muted">{user.email}{collegeAdmin && <><span className="dot-separator">·</span><span className="role-pill">College admin</span></>}</p></div>
          <div className="heading-season"><label htmlFor="season">SEASON</label><input id="season" value={season} onChange={(event) => setSeason(event.target.value)} aria-label="Season label" /></div>
        </section>

        {error && <div className="alert error page-alert">{error}<button onClick={() => setError("")} aria-label="Dismiss">×</button></div>}
        {notice && <div className="alert success page-alert">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss">×</button></div>}

        {loading ? <div className="panel loading-panel"><div className="loader" />Loading league data…</div> : sports.length === 0 ? (
          <section className="empty-state panel">
            <div className="empty-icon">🏟️</div>
            <div className="eyebrow">YOUR LEAGUE STARTS HERE</div>
            <h2>{collegeAdmin ? "No sports added yet" : "No sport assigned yet"}</h2>
            <p className="muted">{collegeAdmin ? "Add your first sport, then create teams and add athletes to start tracking the season." : "Ask your college admin to assign a sport to your account."}</p>
            {collegeAdmin && <SportForm save={saveSport} saving={saving} />}
          </section>
        ) : <>
          <section className="metric-grid">
            <div className="metric-card"><span className="metric-icon">🏅</span><span className="metric-label">SPORTS</span><strong>{sports.length.toString().padStart(2, "0")}</strong><small>{collegeAdmin ? "In your college league" : "Assigned to you"}</small></div>
            <div className="metric-card"><span className="metric-icon">🛡️</span><span className="metric-label">TEAMS</span><strong>{teams.length.toString().padStart(2, "0")}</strong><small>In selected sport</small></div>
            <div className="metric-card"><span className="metric-icon">⚡</span><span className="metric-label">ATHLETES</span><strong>{players.length.toString().padStart(2, "0")}</strong><small>On the roster</small></div>
            <div className="metric-card season-card"><span className="metric-icon">📅</span><span className="metric-label">CURRENT SEASON</span><strong>{season}</strong><small>Manual stat tracking</small></div>
          </section>
          <section className="panel sport-panel">
            <div className="section-head"><div><div className="eyebrow">LEAGUE SETUP</div><h2>Sports</h2></div><span className="count-badge">{sports.length} {sports.length === 1 ? "sport" : "sports"}</span></div>
            <div className="sport-list">{sports.map((sport) => <button className={`sport-chip ${selectedSport === sport.id ? "selected" : ""}`} key={sport.id} onClick={() => { setSelectedSport(sport.id); setEditingSport(false); }}>
              <span className="sport-emoji">{sport.icon || "🏅"}</span><span className="sport-chip-name">{sport.name}</span><span className={`visibility ${sport.is_public ? "published" : "private"}`}>{sport.is_public ? "LIVE" : "HIDDEN"}</span>
            </button>)}</div>
            {collegeAdmin && <div className="sport-add-area"><details><summary>＋ Add another sport</summary><SportForm save={saveSport} saving={saving} compact /></details></div>}
          </section>

          {currentSport && <section className="panel selected-sport-panel">
            <div className="sport-title"><div className="sport-title-icon">{currentSport.icon || "🏅"}</div><div><div className="eyebrow">SELECTED SPORT</div><h2>{currentSport.name}</h2></div>
              {collegeAdmin && <button className={`button ${currentSport.is_public ? "ghost" : "outline-lime"}`} onClick={() => void togglePublished(currentSport)} disabled={saving}>{currentSport.is_public ? "● Public site: on" : "○ Publish to site"}</button>}
            </div>
            <div className="tab-row"><button className={activeTab === "sports" ? "tab active" : "tab"} onClick={() => setActiveTab("sports")}>Sport details</button><button className={activeTab === "teams" ? "tab active" : "tab"} onClick={() => setActiveTab("teams")}>Teams <span>{teams.length}</span></button><button className={activeTab === "players" ? "tab active" : "tab"} onClick={() => setActiveTab("players")}>Players & stats <span>{players.length}</span></button></div>

            {activeTab === "sports" && (editingSport && collegeAdmin ? <SportEditForm sport={currentSport} save={(event) => updateSport(event, currentSport)} saving={saving} cancel={() => setEditingSport(false)} /> : <div className="details-grid"><div className="detail-card"><span className="detail-symbol">◈</span><div><strong>{currentSport.name}</strong><small>Sport in your college league</small></div></div><div className="detail-card"><span className="detail-symbol">◎</span><div><strong>{currentSport.is_public ? "Published" : "Hidden from public"}</strong><small>{currentSport.is_public ? "Visitors can see this leaderboard" : "Only admins can see this sport"}</small></div></div><div className="detail-card"><span className="detail-symbol">✦</span><div><strong>{currentSport.slug}</strong><small>Sport page address</small></div></div><div className="detail-card"><span className="detail-symbol">◷</span><div><strong>{season}</strong><small>Stats season currently selected</small></div></div>{collegeAdmin && <div className="detail-actions"><button className="button ghost" onClick={() => setEditingSport(true)}>Edit sport details</button></div>}</div>)}

            {activeTab === "teams" && <div className="manage-layout"><div className="manage-form"><div className="eyebrow">ROSTER SETUP</div><h3>Add a team</h3><p className="muted">Create a team in {currentSport.name}.</p><TeamForm save={saveTeam} saving={saving} /></div><div className="manage-list"><div className="list-heading"><h3>Teams</h3><span className="count-badge">{teams.length}</span></div>{teams.length === 0 ? <div className="inline-empty">No teams yet. Add the first team to build the roster.</div> : teams.map((team, index) => { const rosterSize = players.filter((player) => player.team_id === team.id).length; return editingTeamId === team.id ? <div className="team-edit-wrap" key={team.id}><TeamEditForm team={team} save={(event) => updateTeam(event, team)} saving={saving} cancel={() => setEditingTeamId("")} /></div> : <div className="list-row" key={team.id}><span className="row-index">{String(index + 1).padStart(2, "0")}</span><span className="team-avatar">{(team.short_name || team.name).slice(0, 2).toUpperCase()}</span><span className="row-main"><strong>{team.name}</strong><small>{team.short_name || "Team"}</small></span><span className="row-meta">{rosterSize} athletes</span><button className="button ghost small-action" onClick={() => setEditingTeamId(team.id)}>Rename</button><button className="delete-button" onClick={() => void deleteTeam(team)} disabled={saving || rosterSize > 0} title={rosterSize > 0 ? "Remove all players before deleting this team" : "Delete team"}>Delete</button></div>; })}</div></div>}

            {activeTab === "players" && <div className="players-content"><div className="player-add panel-inset"><div className="eyebrow">ROSTER SETUP</div><h3>Add a player</h3><PlayerForm teams={teams} save={savePlayer} saving={saving} /></div>
              <div className="stats-toolbar"><div><div className="eyebrow">MANUAL SCOREKEEPING</div><h3>Player leaderboard</h3></div><span className="sort-hint">Ranked by points ↓</span></div>
              {players.length === 0 ? <div className="inline-empty">Add a team and players to start recording season stats.</div> : <div className="table-wrap"><table><thead><tr><th>RANK / PLAYER</th><th>TEAM</th><th>POINTS</th><th>GAMES</th><th>RATING / 5</th><th>ACTIONS</th></tr></thead><tbody>{visiblePlayers.map((player, index) => editingPlayerId === player.id ? <tr key={player.id}><td colSpan={6}><PlayerEditForm player={player} teams={teams} save={(event) => updatePlayer(event, player)} saving={saving} cancel={() => setEditingPlayerId("")} /></td></tr> : <tr key={player.id}><td><div className="player-cell"><span className={`rank ${index < 3 ? "top-rank" : ""}`}>{String(index + 1).padStart(2, "0")}</span><span className="player-monogram">{player.full_name.split(/\s+/).map((word) => word[0]).slice(0, 2).join("").toUpperCase()}</span><span className="row-main"><strong>{player.full_name}</strong><small>{player.position || "Player"}{player.jersey_number ? ` · #${player.jersey_number}` : ""}</small></span></div></td><td>{player.team?.name ?? "—"}</td><td colSpan={3}><form className="stat-form" id={`stats-${player.id}`} onSubmit={(event) => { event.preventDefault(); void saveStats(player, event.currentTarget); }}><label className="sr-only" htmlFor={`points-${player.id}`}>Points</label><input id={`points-${player.id}`} name="points" type="number" min="0" step="0.01" defaultValue={player.stat?.points ?? 0} /><label className="sr-only" htmlFor={`games-${player.id}`}>Games played</label><input id={`games-${player.id}`} name="games_played" type="number" min="0" step="1" defaultValue={player.stat?.games_played ?? 0} /><label className="sr-only" htmlFor={`rating-${player.id}`}>Star rating</label><select id={`rating-${player.id}`} name="rating" defaultValue={player.stat?.rating ?? ""}><option value="">—</option>{[5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1].map((rating) => <option value={rating} key={rating}>{rating.toFixed(1)} ★</option>)}</select></form></td><td><div className="row-actions"><button className="button ghost small-action" onClick={() => setEditingPlayerId(player.id)}>Edit</button><button className="save-icon" form={`stats-${player.id}`} type="submit" disabled={saving} title="Save stats">Save ↗</button><button className="delete-button" onClick={() => void deletePlayer(player)} disabled={saving} title="Delete player and their stats">Delete</button></div></td></tr>)}</tbody></table></div>}
            </div>}
          </section>}
        </>}
        <footer className="footer"><span>SPORTEC<span className="brand-lime">27</span></span><span>College sports, all in one league.</span><span>Season {season}</span></footer>
      </main>
    </div>
  );
}

function SportForm({ save, saving, compact = false }: { save: (event: FormEvent<HTMLFormElement>) => void; saving: boolean; compact?: boolean }) {
  return <form className={`sport-form ${compact ? "compact-form" : ""}`} onSubmit={save}>
    <label>Sport name<input name="name" placeholder="e.g. Basketball" required maxLength={60} /></label>
    <label className="icon-field">Icon<input name="icon" defaultValue="🏅" maxLength={8} /></label>
    <label className="publish-check"><input type="checkbox" name="is_public" /><span>Show on public site</span></label>
    <button className="button primary" disabled={saving}>{saving ? "Saving…" : "＋ Add sport"}</button>
  </form>;
}

function SportEditForm({ sport, save, saving, cancel }: { sport: Sport; save: (event: FormEvent<HTMLFormElement>) => void; saving: boolean; cancel: () => void }) {
  return <form className="sport-edit-form" onSubmit={save}>
    <div><div className="eyebrow">SPORT SETTINGS</div><h3>Edit {sport.name}</h3></div>
    <label>Sport name<input name="name" defaultValue={sport.name} required maxLength={60} /></label>
    <label>Page address<input name="slug" defaultValue={sport.slug} required maxLength={70} pattern="[a-zA-Z0-9-]+" /></label>
    <label>Icon<input name="icon" defaultValue={sport.icon} maxLength={8} /></label>
    <label className="publish-check"><input type="checkbox" name="is_public" defaultChecked={sport.is_public} /><span>Show on public site</span></label>
    <div className="edit-actions"><button type="button" className="button ghost" onClick={cancel}>Cancel</button><button className="button primary" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button></div>
  </form>;
}

function TeamForm({ save, saving }: { save: (event: FormEvent<HTMLFormElement>) => void; saving: boolean }) {
  return <form className="form-stack" onSubmit={save}>
    <label>Team name<input name="name" placeholder="e.g. Blue Hawks" required maxLength={80} /></label>
    <label>Short name <span className="optional">Optional</span><input name="short_name" placeholder="e.g. BH" maxLength={12} /></label>
    <button className="button primary" disabled={saving}>{saving ? "Adding…" : "＋ Add team"}</button>
  </form>;
}

function TeamEditForm({ team, save, saving, cancel }: { team: Team; save: (event: FormEvent<HTMLFormElement>) => void; saving: boolean; cancel: () => void }) {
  return <form className="inline-edit-form" onSubmit={save}>
    <label>Team name<input name="name" defaultValue={team.name} required maxLength={80} /></label>
    <label>Short name<input name="short_name" defaultValue={team.short_name ?? ""} maxLength={12} /></label>
    <div className="edit-actions"><button type="button" className="button ghost" onClick={cancel}>Cancel</button><button className="button primary" disabled={saving}>{saving ? "Saving…" : "Save"}</button></div>
  </form>;
}

function PlayerEditForm({ player, teams, save, saving, cancel }: { player: PlayerRow; teams: Team[]; save: (event: FormEvent<HTMLFormElement>) => void; saving: boolean; cancel: () => void }) {
  return <form className="player-edit-form" onSubmit={save}>
    <label>Player name<input name="full_name" defaultValue={player.full_name} required maxLength={100} /></label>
    <label>Team<select name="team_id" defaultValue={player.team_id} required>{teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}</select></label>
    <label>Jersey #<input name="jersey_number" defaultValue={player.jersey_number ?? ""} maxLength={8} /></label>
    <label>Position<input name="position" defaultValue={player.position ?? ""} maxLength={40} /></label>
    <div className="edit-actions"><button type="button" className="button ghost" onClick={cancel}>Cancel</button><button className="button primary" disabled={saving}>{saving ? "Saving…" : "Save"}</button></div>
  </form>;
}

function PlayerForm({ teams, save, saving }: { teams: Team[]; save: (event: FormEvent<HTMLFormElement>) => void; saving: boolean }) {
  return <form className="player-form" onSubmit={save}>
    <label>Player name<input name="full_name" placeholder="Full name" required maxLength={100} /></label>
    <label>Team<select name="team_id" defaultValue="" required><option value="" disabled>Select team</option>{teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}</select></label>
    <label>Jersey #<input name="jersey_number" placeholder="00" maxLength={8} /></label>
    <label>Position<input name="position" placeholder="Forward" maxLength={40} /></label>
    <button className="button primary" disabled={saving || !teams.length}>{saving ? "Adding…" : "＋ Add player"}</button>
  </form>;
}
