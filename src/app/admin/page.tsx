"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { createClient } from "@/app/lib/supabase/client";
import { calculatePerformancePoints, performanceConfig, type SportMetric } from "@/app/sport-performance";

type Sport = { id: string; name: string; slug: string; icon: string; is_public: boolean };
type Team = { id: string; sport_id: string; name: string; short_name: string | null; is_active: boolean };
type AthleteProfile = { id: string; full_name: string; gender: "male" | "female"; academic_year: 1 | 2 | 3 | 4 };
type Player = { id: string; team_id: string; athlete_profile_id: string | null; full_name: string; jersey_number: string | null; position: string | null; is_active: boolean };
type PlayerRow = Player & { team?: Team; athlete?: AthleteProfile };
type SportecResult = { id: string; athlete_profile_id: string; sport_id: string; season_label: string; participated: boolean; rank: number | null };

const supabase = createClient();
const DEFAULT_SEASON = "2026-27";
const SPORT_OPTIONS = ["Football", "Kabaddi", "Volleyball", "Cricket", "Throwball", "Tug of War", "Chess", "Carrom"];
const SPORT_ICONS: Record<string, string> = {
  football: "⚽", kabaddi: "🤼", volleyball: "🏐", cricket: "🏏",
  throwball: "🥎", "tug of war": "🪢", chess: "♟️", carrom: "🔴",
};
const POSITION_OPTIONS: Record<string, string[]> = {
  football: ["Goalkeeper", "Defender", "Midfielder", "Forward", "Captain", "Other"],
  kabaddi: ["Raider", "Defender", "All-rounder", "Captain", "Other"],
  volleyball: ["Setter", "Libero", "Outside hitter", "Middle blocker", "Opposite hitter", "Captain", "Other"],
  cricket: ["Batter", "Bowler", "All-rounder", "Wicketkeeper", "Captain", "Other"],
  throwball: ["Attacker", "Defender", "Setter", "Captain", "Other"],
  "tug of war": ["Anchor", "Puller", "Captain", "Other"],
  chess: ["Board 1", "Board 2", "Board 3", "Board 4", "Reserve", "Captain", "Other"],
  carrom: ["Board 1", "Board 2", "Board 3", "Board 4", "Reserve", "Captain", "Other"],
};

function messageFrom(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function positionOptionsForSport(sportName: string) {
  return POSITION_OPTIONS[sportName.trim().toLowerCase()] ?? ["Player", "Captain", "Other"];
}

function sportIcon(sportName: string, fallback = "🏅") {
  return SPORT_ICONS[sportName.trim().toLowerCase()] ?? fallback;
}

export default function Home() {
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [collegeAdmin, setCollegeAdmin] = useState(false);
  const [sports, setSports] = useState<Sport[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [athletes, setAthletes] = useState<AthleteProfile[]>([]);
  const [sportecResults, setSportecResults] = useState<SportecResult[]>([]);
  const [selectedSport, setSelectedSport] = useState("");
  const [season, setSeason] = useState(DEFAULT_SEASON);
  const [authMode, setAuthMode] = useState<"signin" | "forgot" | "update">("signin");
  const [activeTab, setActiveTab] = useState<"sports" | "teams" | "players">("sports");
  const [editingSport, setEditingSport] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState("");
  const [editingPlayerId, setEditingPlayerId] = useState("");
  const [playerFormKey, setPlayerFormKey] = useState(0);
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
    const athleteResult = await supabase.from("athlete_profiles").select("id,full_name,gender,academic_year").order("full_name");
    if (athleteResult.error) { setError(`Could not load athlete identities: ${athleteResult.error.message}`); setLoading(false); return; }
    const athleteRows = (athleteResult.data ?? []) as AthleteProfile[];
    setAthletes(athleteRows);
    const activeSport = sportRows.find((sport) => sport.id === selectedSport)?.id ?? sportRows[0]?.id ?? "";
    setSelectedSport(activeSport);
    if (!activeSport) { setTeams([]); setPlayers([]); setSportecResults([]); setLoading(false); return; }

    const teamResult = await supabase.from("teams").select("id,sport_id,name,short_name,is_active")
      .eq("sport_id", activeSport).order("name");
    if (teamResult.error) { setError(`Could not load teams: ${teamResult.error.message}`); setLoading(false); return; }
    const teamRows = (teamResult.data ?? []) as Team[];
    setTeams(teamRows);
    const resultQuery = await supabase.from("sportec_results").select("id,athlete_profile_id,sport_id,season_label,participated,rank")
      .eq("sport_id", activeSport);
    if (resultQuery.error) { setError(`Could not load Sportec placements: ${resultQuery.error.message}`); setLoading(false); return; }
    setSportecResults((resultQuery.data ?? []) as SportecResult[]);
    if (!teamRows.length) { setPlayers([]); setLoading(false); return; }
    // Filter by sport through the teams join instead of sending every team id in the URL.
    const playerResult = await supabase.from("players")
      .select("id,team_id,athlete_profile_id,full_name,jersey_number,position,is_active,teams!inner()")
      .eq("teams.sport_id", activeSport).order("full_name");
    if (playerResult.error) { setError(`Could not load players: ${playerResult.error.message}`); setLoading(false); return; }
    const playerRows = (playerResult.data ?? []) as Player[];
    setPlayers(playerRows.map((player) => ({
      ...player,
      full_name: athleteRows.find((athlete) => athlete.id === player.athlete_profile_id)?.full_name ?? player.full_name,
      team: teamRows.find((team) => team.id === player.team_id),
      athlete: athleteRows.find((athlete) => athlete.id === player.athlete_profile_id),
    })));
    setLoading(false);
  }, [selectedSport]);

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

  useEffect(() => {
    if (!notice && !error) return;
    const timeout = window.setTimeout(() => { setNotice(""); setError(""); }, 5000);
    return () => window.clearTimeout(timeout);
  }, [notice, error]);

  const currentSport = sports.find((sport) => sport.id === selectedSport);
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
      redirectTo: `${window.location.origin}/admin?mode=update-password`,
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
      window.history.replaceState({}, "", "/admin");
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
    if (sports.some((sport) => sport.name.trim().toLowerCase() === name.toLowerCase())) {
      setError(`${name} is already in your league.`);
      setSaving(false);
      return;
    }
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
    const form = new FormData(event.currentTarget);
    const athleteId = String(form.get("athlete_profile_id") ?? "");
    let athlete = athletes.find((row) => row.id === athleteId);
    let createdProfileId = "";
    if (!athleteId) {
      const full_name = String(form.get("full_name") ?? "").trim();
      const gender = String(form.get("gender") ?? "") as AthleteProfile["gender"];
      const academic_year = Number(form.get("academic_year") ?? 1) as AthleteProfile["academic_year"];
      const { data, error: profileError } = await supabase.from("athlete_profiles")
        .insert({ full_name, gender, academic_year }).select("id,full_name,gender,academic_year").single();
      if (profileError || !data) {
        setError(`Could not create athlete identity: ${profileError?.message ?? "No profile was returned."}`);
        setSaving(false);
        return;
      }
      athlete = data as AthleteProfile;
      createdProfileId = athlete.id;
    }
    if (!athlete) { setError("Choose an existing athlete or enter a new athlete."); setSaving(false); return; }
    const { error: saveError } = await supabase.from("players").insert({
      team_id: String(form.get("team_id") ?? ""), athlete_profile_id: athlete.id, full_name: athlete.full_name,
      jersey_number: String(form.get("jersey_number") ?? "").trim() || null,
      position: String(form.get("position") ?? "").trim() || null,
    });
    if (saveError) {
      if (createdProfileId) await supabase.from("athlete_profiles").delete().eq("id", createdProfileId);
      setError(`Could not add player: ${saveError.message}`);
    } else {
      setNotice(`${athlete.full_name} added to ${currentSport?.name ?? "the sport"}.`);
      setPlayerFormKey((key) => key + 1);
      await loadAdminData(user!);
    }
    setSaving(false);
  }

  async function updatePlayer(event: FormEvent<HTMLFormElement>, player: PlayerRow) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const full_name = String(form.get("full_name") ?? "").trim();
    const gender = String(form.get("gender") ?? player.athlete?.gender ?? "male") as AthleteProfile["gender"];
    const academic_year = Number(form.get("academic_year") ?? player.athlete?.academic_year ?? 1) as AthleteProfile["academic_year"];
    let updateError: { message: string } | null = null;
    if (player.athlete_profile_id) {
      const profileUpdate = await supabase.from("athlete_profiles").update({ full_name, gender, academic_year }).eq("id", player.athlete_profile_id);
      if (profileUpdate.error) updateError = profileUpdate.error;
    } else {
      const profileInsert = await supabase.from("athlete_profiles").insert({ full_name, gender, academic_year }).select("id").single();
      if (profileInsert.error) updateError = profileInsert.error;
      else {
        const linkResult = await supabase.from("players").update({ athlete_profile_id: profileInsert.data.id, full_name }).eq("id", player.id);
        if (linkResult.error) {
          updateError = linkResult.error;
          await supabase.from("athlete_profiles").delete().eq("id", profileInsert.data.id);
        }
      }
    }
    const { error: playerUpdateError } = updateError ? { error: updateError } : await supabase.from("players").update({
      full_name,
      team_id: String(form.get("team_id") ?? ""),
      jersey_number: String(form.get("jersey_number") ?? "").trim() || null,
      position: String(form.get("position") ?? "").trim() || null,
    }).eq("id", player.id);
    if (playerUpdateError) setError(`Could not update player: ${playerUpdateError.message}`);
    else { setNotice(`${full_name} updated.`); setEditingPlayerId(""); await loadAdminData(user!); }
    setSaving(false);
  }

  async function saveSportecResult(event: FormEvent<HTMLFormElement>, player: PlayerRow) {
    event.preventDefault();
    if (!player.athlete_profile_id || !selectedSport || !user) {
      setError("This player needs a shared athlete identity before a Sportec result can be saved.");
      return;
    }
    setSaving(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const participated = form.get("participated") === "on";
    const rankValue = String(form.get("rank") ?? "");
    const seasonLabel = season.trim() || DEFAULT_SEASON;
    setSeason(seasonLabel);
    const { error: resultError } = await supabase.from("sportec_results").upsert({
      athlete_profile_id: player.athlete_profile_id,
      sport_id: selectedSport,
      season_label: seasonLabel,
      participated,
      rank: participated && rankValue ? Number(rankValue) : null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "athlete_profile_id,sport_id,season_label" });
    if (resultError) setError(`Could not save Sportec result: ${resultError.message}`);
    else { setNotice(`${player.full_name}’s participation and rank were saved.`); await loadAdminData(user); }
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

  async function deleteSport(sport: Sport) {
    if (!collegeAdmin || !user) return;
    const { data: existingTeams, error: teamCheckError } = await supabase
      .from("teams").select("id").eq("sport_id", sport.id).limit(1);
    if (teamCheckError) { setError(`Could not check teams for ${sport.name}: ${teamCheckError.message}`); return; }
    if (existingTeams?.length) {
      setError(`Delete all teams in ${sport.name} before deleting the sport.`);
      return;
    }
    const { data: assignedAdmins, error: adminCheckError } = await supabase
      .from("sport_admins").select("user_id").eq("sport_id", sport.id).limit(1);
    if (adminCheckError) { setError(`Could not check sport admins for ${sport.name}: ${adminCheckError.message}`); return; }
    if (assignedAdmins?.length) {
      setError(`Remove sport admin assignments for ${sport.name} before deleting the sport.`);
      return;
    }
    if (!window.confirm(`Delete ${sport.name}? This cannot be undone.`)) return;
    setSaving(true); setError(""); setNotice("");
    const { error: deleteError } = await supabase.from("sports").delete().eq("id", sport.id);
    if (deleteError) setError(`Could not delete ${sport.name}: ${deleteError.message}`);
    else {
      setNotice(`${sport.name} deleted.`);
      setEditingSport(false);
      await loadAdminData(user);
    }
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
    <div className="app-shell admin-console-shell">
      <header className="topbar"><div className="topbar-inner">
        <a className="brand" href="/"><span className="brand-mark">🏆</span><span>SPORTEC<span className="brand-lime">27</span></span></a>
        <nav className="nav-links"><a href="/">Overview</a><a href="#admin" onClick={() => setActiveTab("teams")}>Teams</a><a href="#admin" onClick={() => setActiveTab("players")}>Players</a><a className="nav-active" href="/admin">Admin</a></nav>
        <button className="button ghost signout" onClick={signOut}>↪ <span>Sign out</span></button>
      </div></header>
      <main className="main-content" id="admin">
        <section className="page-heading admin-hero" id="overview">
          <div className="hero-copy"><div className="hero-kicker"><span className="hero-kicker-icon">✦</span> COLLEGE ATHLETICS <span className="hero-kicker-divider">/</span> ADMIN CONSOLE</div><h1>Run the season.</h1><p className="hero-support">Manage sports, rosters, and player performance from one place.</p><p className="muted hero-account">{user.email}{collegeAdmin && <><span className="dot-separator">·</span><span className="role-pill">College admin</span></>}</p></div>
          <div className="heading-season"><label htmlFor="season">SEASON</label><input id="season" value={season} onChange={(event) => setSeason(event.target.value)} aria-label="Season label" /></div>
        </section>

        {error && <div className="alert error page-alert" role="alert" aria-live="assertive">{error}<button onClick={() => setError("")} aria-label="Dismiss notification">×</button></div>}
        {notice && <div className="alert success page-alert" role="status" aria-live="polite">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notification">×</button></div>}

        {loading ? <div className="panel loading-panel"><div className="loader" />Loading league data…</div> : sports.length === 0 ? (
          <section className="empty-state panel">
            <div className="empty-icon">🏟️</div>
            <div className="eyebrow">YOUR LEAGUE STARTS HERE</div>
            <h2>{collegeAdmin ? "No sports added yet" : "No sport assigned yet"}</h2>
            <p className="muted">{collegeAdmin ? "Add your first sport, then create teams and add athletes to start tracking the season." : "Ask your college admin to assign a sport to your account."}</p>
            {collegeAdmin && <SportForm key={sports.length} sports={sports} save={saveSport} saving={saving} />}
          </section>
        ) : <>
          <section className="metric-grid">
            <div className="metric-card"><span className="metric-icon">🏅</span><span className="metric-label">SPORTS</span><strong>{sports.length.toString().padStart(2, "0")}</strong><small>{collegeAdmin ? "In your college league" : "Assigned to you"}</small></div>
            <div className="metric-card"><span className="metric-icon">🛡️</span><span className="metric-label">TEAMS</span><strong>{teams.length.toString().padStart(2, "0")}</strong><small>In selected sport</small></div>
            <div className="metric-card"><span className="metric-icon">⚡</span><span className="metric-label">ATHLETES</span><strong>{players.length.toString().padStart(2, "0")}</strong><small>On the roster</small></div>
            <div className="metric-card season-card"><span className="metric-icon">📅</span><span className="metric-label">CURRENT SEASON</span><strong>{season}</strong><small>Manual stat tracking</small></div>
          </section>
          <section className="panel sport-panel">
            <div className="section-head"><div><div className="eyebrow">LEAGUE SETUP</div><h2>Sports</h2></div></div>
            <div className="sport-list">{sports.map((sport) => <button className={`sport-chip ${selectedSport === sport.id ? "selected" : ""}`} key={sport.id} onClick={() => { setSelectedSport(sport.id); setEditingSport(false); }}>
              <span className="sport-emoji">{sportIcon(sport.name, sport.icon)}</span><span className="sport-chip-name">{sport.name}</span><span className={`visibility ${sport.is_public ? "published" : "private"}`}>{sport.is_public ? "LIVE" : "HIDDEN"}</span>
            </button>)}</div>
            {collegeAdmin && <div className="sport-add-area"><details><summary>＋ Add another sport</summary><SportForm key={sports.length} sports={sports} save={saveSport} saving={saving} compact /></details></div>}
          </section>

          {currentSport && <section className="panel selected-sport-panel">
            <div className="sport-title"><div className="sport-title-icon">{sportIcon(currentSport.name, currentSport.icon)}</div><div><div className="eyebrow">SELECTED SPORT</div><h2>{currentSport.name}</h2></div>
              {collegeAdmin && <div className="sport-admin-actions"><button className={`button ${currentSport.is_public ? "ghost" : "outline-lime"}`} onClick={() => void togglePublished(currentSport)} disabled={saving}>{currentSport.is_public ? "● Public site: on" : "○ Publish to site"}</button><button className="delete-button" onClick={() => void deleteSport(currentSport)} disabled={saving} title="Deletes only after its teams and sport-admin assignments are removed">Delete sport</button></div>}
            </div>
            <div className="tab-row"><button className={activeTab === "sports" ? "tab active" : "tab"} onClick={() => setActiveTab("sports")}>Sport details</button><button className={activeTab === "teams" ? "tab active" : "tab"} onClick={() => setActiveTab("teams")}>Teams <span>{teams.length}</span></button><button className={activeTab === "players" ? "tab active" : "tab"} onClick={() => setActiveTab("players")}>Players <span>{players.length}</span></button></div>

            {activeTab === "sports" && (editingSport && collegeAdmin ? <SportEditForm sport={currentSport} save={(event) => updateSport(event, currentSport)} saving={saving} cancel={() => setEditingSport(false)} /> : <div className="details-grid"><div className="detail-card"><span className="detail-symbol">◈</span><div><strong>{currentSport.name}</strong><small>Sport in your college league</small></div></div><div className="detail-card"><span className="detail-symbol">◎</span><div><strong>{currentSport.is_public ? "Published" : "Hidden from public"}</strong><small>{currentSport.is_public ? "Visitors can see this leaderboard" : "Only admins can see this sport"}</small></div></div><div className="detail-card"><span className="detail-symbol">✦</span><div><strong>{currentSport.slug}</strong><small>Sport page address</small></div></div><div className="detail-card"><span className="detail-symbol">◷</span><div><strong>{season}</strong><small>Stats season currently selected</small></div></div>{collegeAdmin && <div className="detail-actions"><button className="button ghost" onClick={() => setEditingSport(true)}>Edit sport details</button></div>}</div>)}

            {activeTab === "teams" && <div className="manage-layout"><div className="manage-form"><div className="eyebrow">ROSTER SETUP</div><h3>Add a team</h3><p className="muted">Create a team in {currentSport.name}.</p><TeamForm save={saveTeam} saving={saving} /></div><div className="manage-list"><div className="list-heading"><h3>Teams</h3><span className="count-badge">{teams.length}</span></div>{teams.length === 0 ? <div className="inline-empty">No teams yet. Add the first team to build the roster.</div> : teams.map((team, index) => { const rosterSize = players.filter((player) => player.team_id === team.id).length; return editingTeamId === team.id ? <div className="team-edit-wrap" key={team.id}><TeamEditForm team={team} save={(event) => updateTeam(event, team)} saving={saving} cancel={() => setEditingTeamId("")} /></div> : <div className="list-row" key={team.id}><span className="row-index">{String(index + 1).padStart(2, "0")}</span><span className="team-avatar">{(team.short_name || team.name).slice(0, 2).toUpperCase()}</span><span className="row-main"><strong>{team.name}</strong><small>{team.short_name || "Team"}</small></span><span className="row-meta">{rosterSize} athletes</span><button className="button ghost small-action" onClick={() => setEditingTeamId(team.id)}>Rename</button><button className="delete-button" onClick={() => void deleteTeam(team)} disabled={saving || rosterSize > 0} title={rosterSize > 0 ? "Remove all players before deleting this team" : "Delete team"}>Delete</button></div>; })}</div></div>}

            {activeTab === "players" && <div className="players-content"><div className="player-add panel-inset"><div className="eyebrow">ROSTER SETUP</div><h3 style={{ margin: "8px 0 16px", fontFamily: "Alatsi, sans-serif", fontSize: 22, fontStyle: "normal", fontWeight: 700, lineHeight: 1.25, letterSpacing: 0, textTransform: "none", color: "#0b2f69" }}>Add a player</h3><PlayerForm key={playerFormKey} sportName={currentSport.name} teams={teams} athletes={athletes} save={savePlayer} saving={saving} /></div>
              <section className="result-admin-panel">
                <div className="stats-toolbar"><div><div className="eyebrow">MR. &amp; MS. SPORTEC</div><h3>Individual participation &amp; rank</h3></div><span className="sort-hint">Season {season}</span></div>
                {collegeAdmin ? <p className="result-admin-help">Assigned sport admins enter participation and placements for this leaderboard.</p> : <>
                  <p className="result-admin-help">Mark athletes who played this sport and record a first, second, or third place finish. Their score is added to the college-wide leaderboard.</p>
                  {players.length === 0 ? <div className="inline-empty">Add athletes to this sport before entering participation and rank.</div> : <div className="table-wrap"><table className="result-admin-table"><thead><tr><th>ATHLETE</th><th>TEAM</th><th>PARTICIPATED</th><th>PLACE</th><th>ACTION</th></tr></thead><tbody>{players.map((player) => {
                    const result = sportecResults.find((row) => row.athlete_profile_id === player.athlete_profile_id && row.season_label === season.trim());
                    return <tr key={player.id}><td><strong>{player.full_name}</strong><small className="gender-caption">{player.athlete?.gender === "male" ? "Mr. Sportec division" : player.athlete?.gender === "female" ? "Ms. Sportec division" : "Set player identity"}</small></td><td>{player.team?.name ?? "—"}</td><td colSpan={3}><SportecResultForm key={`${player.id}-${result?.participated ?? false}-${result?.rank ?? ""}`} result={result} save={(event) => saveSportecResult(event, player)} saving={saving} disabled={!player.athlete_profile_id} /></td></tr>;
                  })}</tbody></table></div>}
                </>}
              </section>
              <PerformanceStatsSection sport={currentSport} players={players} season={season} userId={user!.id} collegeAdmin={collegeAdmin} />
              <div className="stats-toolbar"><div><div className="eyebrow">ROSTER MANAGEMENT</div><h3>Player roster</h3></div><span className="sort-hint">Edit player details or remove a player</span></div>
              {players.length === 0 ? <div className="inline-empty">Add a team and players to build the roster.</div> : <div className="table-wrap"><table><thead><tr><th>PLAYER</th><th>TEAM</th><th>ACTIONS</th></tr></thead><tbody>{players.map((player) => editingPlayerId === player.id ? <tr key={player.id}><td colSpan={3}><PlayerEditForm player={player} sportName={currentSport.name} teams={teams} save={(event) => updatePlayer(event, player)} saving={saving} cancel={() => setEditingPlayerId("")} /></td></tr> : <tr key={player.id}><td><div className="player-cell"><span className="player-monogram">{player.full_name.split(/\s+/).map((word) => word[0]).slice(0, 2).join("").toUpperCase()}</span><span className="row-main"><strong>{player.full_name}</strong><small>{player.position || "Player"}{player.jersey_number ? ` · #${player.jersey_number}` : ""}</small></span></div></td><td>{player.team?.name ?? "—"}</td><td><div className="row-actions"><button className="button ghost small-action" onClick={() => setEditingPlayerId(player.id)}>Edit</button><button className="delete-button" onClick={() => void deletePlayer(player)} disabled={saving} title="Delete player and their saved Sportec results">Delete</button></div></td></tr>)}</tbody></table></div>}
            </div>}
          </section>}
        </>}
        <footer className="footer"><span>SPORTEC<span className="brand-lime">27</span></span><span>College sports, all in one league.</span><span>Season {season}</span></footer>
      </main>
    </div>
  );
}

function SportForm({ sports, save, saving, compact = false }: { sports: Sport[]; save: (event: FormEvent<HTMLFormElement>) => void; saving: boolean; compact?: boolean }) {
  const [selectedSport, setSelectedSport] = useState("");
  const existingNames = new Set(sports.map((sport) => sport.name.trim().toLowerCase()));
  const availableSports = SPORT_OPTIONS.filter((sport) => !existingNames.has(sport.toLowerCase()));
  const selectedIcon = selectedSport ? sportIcon(selectedSport) : "🏟️";
  return <form className={`sport-form ${compact ? "compact-form" : ""}`} onSubmit={save}>
    <label>Select sport<select name="name" value={selectedSport} onChange={(event) => setSelectedSport(event.target.value)} required disabled={!availableSports.length} style={{ colorScheme: "light" }}><option value="" disabled style={{ color: "#0f172a", backgroundColor: "#fff" }}>{availableSports.length ? "Choose a sport" : "All sports added"}</option>{availableSports.map((sport) => <option value={sport} key={sport} style={{ color: "#0f172a", backgroundColor: "#fff" }}>{sport}</option>)}</select></label>
    <input type="hidden" name="icon" value={selectedIcon} />
    <div className="sport-icon-preview" aria-live="polite"><span>{selectedIcon}</span><div><small>SPORT ICON</small><strong>{selectedSport || "Choose sport"}</strong></div></div>
    <label className="publish-check"><input type="checkbox" name="is_public" /><span>Show on public site</span></label>
    <button className="button primary" disabled={saving || !availableSports.length}>{saving ? "Saving…" : "＋ Add sport"}</button>
  </form>;
}

function SportEditForm({ sport, save, saving, cancel }: { sport: Sport; save: (event: FormEvent<HTMLFormElement>) => void; saving: boolean; cancel: () => void }) {
  return <form className="sport-edit-form" onSubmit={save}>
    <div><div className="eyebrow">SPORT SETTINGS</div><h3>Edit {sport.name}</h3></div>
    <label>Sport name<input name="name" defaultValue={sport.name} required maxLength={60} /></label>
    <label>Page address<input name="slug" defaultValue={sport.slug} required maxLength={70} pattern="[a-zA-Z0-9-]+" /></label>
    <label>Icon<input name="icon" defaultValue={sportIcon(sport.name, sport.icon)} maxLength={8} /></label>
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

function PlayerEditForm({ player, sportName, teams, save, saving, cancel }: { player: PlayerRow; sportName: string; teams: Team[]; save: (event: FormEvent<HTMLFormElement>) => void; saving: boolean; cancel: () => void }) {
  const positionOptions = positionOptionsForSport(sportName);
  return <form className="player-edit-form" onSubmit={save}>
    <label>Player name<input name="full_name" defaultValue={player.full_name} required maxLength={100} /></label>
    <label>Team<select name="team_id" defaultValue={player.team_id} required>{teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}</select></label>
    <label>Gender<select name="gender" defaultValue={player.athlete?.gender ?? "male"} required><option value="male">Male</option><option value="female">Female</option></select></label>
    <label>Year of study<select name="academic_year" defaultValue={String(player.athlete?.academic_year ?? 1)} required>{YEAR_OPTIONS.map((year) => <option value={year.value} key={year.value}>{year.label}</option>)}</select></label>
    <label>Jersey #<input name="jersey_number" defaultValue={player.jersey_number ?? ""} maxLength={8} /></label>
    <label>Position<select name="position" defaultValue={player.position ?? ""}><option value="">Select position</option>{player.position && !positionOptions.includes(player.position) && <option value={player.position}>{player.position}</option>}{positionOptions.map((position) => <option value={position} key={position}>{position}</option>)}</select></label>
    <div className="edit-actions"><button type="button" className="button ghost" onClick={cancel}>Cancel</button><button className="button primary" disabled={saving}>{saving ? "Saving…" : "Save"}</button></div>
  </form>;
}

function PlayerForm({ sportName, teams, athletes, save, saving }: { sportName: string; teams: Team[]; athletes: AthleteProfile[]; save: (event: FormEvent<HTMLFormElement>) => void; saving: boolean }) {
  const positionOptions = positionOptionsForSport(sportName);
  const [athleteId, setAthleteId] = useState("");
  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState<AthleteProfile["gender"]>("male");
  const [academicYear, setAcademicYear] = useState<AthleteProfile["academic_year"]>(1);
  function selectAthlete(id: string) {
    setAthleteId(id);
    const athlete = athletes.find((row) => row.id === id);
    setFullName(athlete?.full_name ?? "");
    setGender(athlete?.gender ?? "male");
    setAcademicYear(athlete?.academic_year ?? 1);
  }
  return <form className="player-form" onSubmit={save}>
    <label>Shared athlete<select name="athlete_profile_id" value={athleteId} onChange={(event) => selectAthlete(event.target.value)}><option value="">Add a new athlete</option>{athletes.map((athlete) => <option value={athlete.id} key={athlete.id}>{athlete.full_name} · {athlete.gender}</option>)}</select></label>
    <label>Player name<input name="full_name" placeholder="Full name" value={fullName} onChange={(event) => setFullName(event.target.value)} disabled={Boolean(athleteId)} required maxLength={100} /></label>
    <label>Gender<select name="gender" value={gender} onChange={(event) => setGender(event.target.value as AthleteProfile["gender"])} disabled={Boolean(athleteId)} required><option value="male">Male</option><option value="female">Female</option></select></label>
    <label>Year of study<select name="academic_year" value={academicYear} onChange={(event) => setAcademicYear(Number(event.target.value) as AthleteProfile["academic_year"])} disabled={Boolean(athleteId)} required>{YEAR_OPTIONS.map((year) => <option value={year.value} key={year.value}>{year.label}</option>)}</select></label>
    <label>Team<select name="team_id" defaultValue="" required><option value="" disabled>Select team</option>{teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}</select></label>
    <label>Jersey #<input name="jersey_number" placeholder="00" maxLength={8} /></label>
    <label>Position<select name="position" defaultValue=""><option value="">Select position</option>{positionOptions.map((position) => <option value={position} key={position}>{position}</option>)}</select></label>
    <button className="button primary" disabled={saving || !teams.length}>{saving ? "Adding…" : "＋ Add player"}</button>
  </form>;
}

const YEAR_OPTIONS: { value: AthleteProfile["academic_year"]; label: string }[] = [
  { value: 1, label: "1st year" }, { value: 2, label: "2nd year" },
  { value: 3, label: "3rd year" }, { value: 4, label: "4th year" },
];

function SportecResultForm({ result, save, saving, disabled }: { result?: SportecResult; save: (event: FormEvent<HTMLFormElement>) => void; saving: boolean; disabled: boolean }) {
  const [participated, setParticipated] = useState(result?.participated ?? false);
  return <form className="sportec-result-form" onSubmit={save}>
    <label className="played-toggle"><input name="participated" type="checkbox" checked={participated} onChange={(event) => setParticipated(event.target.checked)} disabled={disabled} /><span>Played</span></label>
    <label className="rank-select-label">Finish<select name="rank" defaultValue={result?.rank ? String(result.rank) : ""} disabled={disabled || !participated}>
      <option value="">No podium place</option><option value="1">1st place</option><option value="2">2nd place</option><option value="3">3rd place</option>
    </select></label>
    <button className="button primary small-action" disabled={saving || disabled}>{saving ? "Saving…" : "Save"}</button>
  </form>;
}

type PerformanceRecord = { player_id: string; season_label: string; points: number; games_played: number; rating: number | null; metrics: Record<string, number>; updated_at: string };

function PerformanceStatsSection({ sport, players, season, userId, collegeAdmin }: { sport: Sport; players: PlayerRow[]; season: string; userId: string; collegeAdmin: boolean }) {
  const config = performanceConfig(sport.name);
  const [records, setRecords] = useState<Record<string, PerformanceRecord>>({});
  const [loading, setLoading] = useState(false);
  const [savingPlayerId, setSavingPlayerId] = useState("");
  const [message, setMessage] = useState("");
  const hasPlayers = players.length > 0;
  const sportId = sport.id;
  // Reload when the roster changes (a player is added or removed).
  const playersKey = players.map((player) => player.id).join(",");

  useEffect(() => {
    let live = true;
    async function load() {
      if (!config || collegeAdmin) return;
      if (!hasPlayers) { setRecords({}); return; }
      setLoading(true);
      // Filter by sport through players -> teams instead of sending every player id in the URL.
      const { data, error: loadError } = await supabase.from("player_stats")
        .select("player_id,season_label,points,games_played,rating,metrics,updated_at,players!inner(teams!inner())")
        .eq("players.teams.sport_id", sportId).eq("season_label", season);
      if (!live) return;
      if (loadError) setMessage(`Could not load performance stats: ${loadError.message}`);
      else setRecords(Object.fromEntries(((data ?? []) as unknown as PerformanceRecord[])
        .map(({ player_id, season_label, points, games_played, rating, metrics, updated_at }) => [player_id, { player_id, season_label, points, games_played, rating, metrics, updated_at }])));
      setLoading(false);
    }
    void load();
    return () => { live = false; };
  }, [sportId, hasPlayers, playersKey, season, collegeAdmin, config]);

  if (!config) return null;
  if (collegeAdmin) return <section className="performance-admin-panel"><div className="stats-toolbar"><div><div className="eyebrow">SPORT PERFORMANCE</div><h3>{sport.name} player stats</h3></div><span className="sort-hint">Season {season}</span></div><p className="result-admin-help">Assigned sport admins are responsible for entering and updating this sport’s performance stats.</p></section>;

  async function saveStats(event: FormEvent<HTMLFormElement>, player: PlayerRow) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const metrics = Object.fromEntries(config.fields.map((field) => [field.key, Math.max(0, Math.floor(Number(form.get(field.key) ?? 0)))]));
    const gamesPlayed = Math.max(0, Math.floor(Number(form.get("games_played") ?? 0)));
    const points = calculatePerformancePoints(sport.name, metrics);
    const old = records[player.id];
    setSavingPlayerId(player.id); setMessage("");
    const { data, error: saveError } = await supabase.from("player_stats").upsert({
      player_id: player.id, season_label: season.trim() || DEFAULT_SEASON, points, games_played: gamesPlayed,
      rating: old?.rating ?? null, metrics, updated_by: userId, updated_at: new Date().toISOString(),
    }, { onConflict: "player_id,season_label" }).select("player_id,season_label,points,games_played,rating,metrics,updated_at").single();
    if (saveError) setMessage(`Could not save ${player.full_name}’s stats: ${saveError.message}`);
    else if (data) {
      const row = data as PerformanceRecord;
      setRecords((current) => ({ ...current, [player.id]: row }));
      setMessage(`${player.full_name}’s performance stats saved. Total: ${points} points.`);
    }
    setSavingPlayerId("");
  }

  return <section className="performance-admin-panel">
    <div className="stats-toolbar"><div><div className="eyebrow">SPORT PERFORMANCE</div><h3>{sport.name} player stats</h3></div><span className="sort-hint">Season {season}</span></div>
    <div className="performance-rules"><strong>Points &amp; leaderboards</strong><ul>{config.rules.map((rule) => <li key={rule}>{rule}</li>)}</ul></div>
    {message && <p className="performance-message" role="status" aria-live="polite">{message}</p>}
    {loading ? <div className="inline-empty">Loading stats for {season}…</div> : players.length === 0 ? <div className="inline-empty">Add players to enter their sport performance stats.</div> : <div className="performance-player-list">{players.map((player) => {
      const row = records[player.id];
      const isGoalkeeper = /goal.?keeper|\bgk\b/i.test(player.position ?? "");
      const fields = sport.name.trim().toLowerCase() === "football"
        ? config.fields.filter((field) => isGoalkeeper ? ["clean_sheets", "saves", "goals_conceded"].includes(field.key) : field.key !== "saves" && field.key !== "goals_conceded")
        : config.fields;
      return <form className="performance-player-card" key={`${player.id}-${row?.updated_at ?? "new"}`} onSubmit={(event) => void saveStats(event, player)}>
        <div className="performance-player-heading"><div><strong>{player.full_name}</strong><small>{player.team?.name ?? "Team"} · {player.position || sport.name}</small></div><span>{row?.points ?? 0} PTS</span></div>
        <label className="performance-games-field">Games played<input name="games_played" type="number" min="0" step="1" defaultValue={row?.games_played ?? 0} /></label>
        <div className="performance-fields">{fields.map((field: SportMetric) => <label key={field.key}>{field.label}<input name={field.key} type="number" min="0" step="1" defaultValue={row?.metrics?.[field.key] ?? 0} /></label>)}</div>
        <button className="button primary small-action" disabled={savingPlayerId === player.id}>{savingPlayerId === player.id ? "Saving…" : "Save stats"}</button>
      </form>;
    })}</div>}
  </section>;
}
