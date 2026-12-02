"use client";

import { useEffect } from "react";
import { PublicFrame } from "@/app/ui/public-site";

// Shown when a public page cannot load its data (for example Supabase is down).
// Before, those failures were swallowed and the page said "No sports are public yet",
// which looked like missing data instead of an outage.
export default function PublicError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";

  return <PublicFrame><main className="public-page-wrap">
    <div className="public-empty" role="alert">
      <span>⚠️</span>
      <h3>We couldn’t load the league right now</h3>
      <p>This is a temporary problem on our side, not missing results. Please try again in a moment.</p>
      <button type="button" className="public-outline-button" onClick={() => retry()}>Try again</button>
      {digest && <p><small>Reference: {digest}</small></p>}
    </div>
  </main></PublicFrame>;
}
