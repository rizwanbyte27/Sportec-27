import Link from "next/link";
import type { PublicSport } from "@/app/public-shared";

export type DirectoryQuery = { q?: string; sport?: string };

/** Normalises ?q=&sport= from the URL (trimmed, length-capped, unknown sports ignored). */
export function readDirectoryQuery(query: DirectoryQuery, sports: PublicSport[]) {
  const q = (query.q ?? "").trim().slice(0, 60);
  const sport = sports.find((item) => item.slug === query.sport) ?? null;
  return { q, needle: q.toLocaleLowerCase(), sport };
}

export function matchesText(needle: string, ...values: (string | null | undefined)[]) {
  return !needle || values.some((value) => value?.toLocaleLowerCase().includes(needle));
}

// A plain GET form: works without JavaScript and keeps filters in a shareable URL.
export function DirectoryFilters({ action, sports, q, sport, placeholder, shown, total, noun }: {
  action: string; sports: PublicSport[]; q: string; sport: PublicSport | null;
  placeholder: string; shown: number; total: number; noun: [string, string];
}) {
  const filtered = Boolean(q || sport);
  return <form className="directory-filters" action={action} role="search">
    <label className="directory-search"><span>SEARCH</span><input type="search" name="q" defaultValue={q} placeholder={placeholder} maxLength={60} /></label>
    <label className="directory-sport"><span>SPORT</span><select name="sport" defaultValue={sport?.slug ?? ""}><option value="">All sports</option>{sports.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}</select></label>
    <button type="submit">Apply</button>
    <p className="directory-count" aria-live="polite">{filtered ? `${shown} of ${total}` : total} {total === 1 ? noun[0] : noun[1]}{filtered && <> · <Link href={action}>Clear filters</Link></>}</p>
  </form>;
}
