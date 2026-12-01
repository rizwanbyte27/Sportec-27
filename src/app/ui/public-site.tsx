"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useState } from "react";
import { sportIcon, type PublicSport } from "@/app/public-shared";

export function PublicHeader() {
  const [open, setOpen] = useState(false);
  return <header className="public-header"><div className="public-header-inner">
    <Link className="public-brand" href="/" aria-label="Sportec 2027 home"><span className="public-brand-mark">S</span><span>SPORTEC<span>27</span></span></Link>
    <nav className="public-nav" aria-label="Main navigation"><Link href="/">Overview</Link><Link href="/sports">Sports</Link><Link href="/teams">Teams</Link><Link href="/players">Players</Link><Link href="/honors">Mr &amp; Ms</Link></nav>
    <div className="public-header-actions"><span className="season-pill">2026–27 SEASON</span><Link href="/admin" className="public-admin-link">Admin Console <span aria-hidden="true">↗</span></Link><button className="public-menu-button" aria-label="Toggle navigation" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "×" : "☰"}</button></div>
  </div>{open && <nav className="public-mobile-nav" aria-label="Mobile navigation"><Link href="/" onClick={() => setOpen(false)}>Overview</Link><Link href="/sports" onClick={() => setOpen(false)}>Sports</Link><Link href="/teams" onClick={() => setOpen(false)}>Teams</Link><Link href="/players" onClick={() => setOpen(false)}>Players</Link><Link href="/honors" onClick={() => setOpen(false)}>Mr &amp; Ms Sportec</Link></nav>}</header>;
}

export function PublicFooter() {
  return <footer className="public-footer"><div><Link className="public-brand" href="/"><span className="public-brand-mark">S</span><span>SPORTEC<span>27</span></span></Link><p>College sports, all in one league.</p></div><nav aria-label="Footer navigation"><Link href="/sports">Leaderboards</Link><Link href="/teams">Teams</Link><Link href="/players">Players</Link><Link href="/honors">Mr &amp; Ms Sportec</Link><Link href="/admin">Admin portal</Link></nav><small>Season 2026–27 · College Athletics</small></footer>;
}

export function PublicFrame({ children }: { children: ReactNode }) {
  return <div className="public-shell"><PublicHeader />{children}<PublicFooter /></div>;
}

export function SportCard({ sport, teams, players }: { sport: PublicSport; teams: number; players: number }) {
  return <Link href={`/sports/${sport.slug}`} className="public-sport-card"><div className="public-sport-card-top"><span className="public-sport-icon">{sportIcon(sport)}</span><span className="public-card-arrow">↗</span></div><div><h3>{sport.name}</h3><p>{teams} {teams === 1 ? "team" : "teams"}<span>·</span>{players} {players === 1 ? "athlete" : "athletes"}</p></div></Link>;
}

export function PageIntro({ kicker, title, detail, right }: { kicker: string; title: string; detail?: string; right?: ReactNode }) {
  return <div className="public-page-intro"><div><p className="public-kicker">{kicker}</p><h1>{title}</h1>{detail && <p className="public-intro-detail">{detail}</p>}</div>{right}</div>;
}

export function EmptyPublicState({ title, detail }: { title: string; detail: string }) {
  return <div className="public-empty"><span>🏟️</span><h3>{title}</h3><p>{detail}</p><Link className="public-outline-button" href="/admin">Open admin console <span aria-hidden="true">↗</span></Link></div>;
}
