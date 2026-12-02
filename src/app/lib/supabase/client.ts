import { createBrowserClient } from "@supabase/ssr";

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type Database = {
  public: {
    Tables: {
      college_admins: Table<{ user_id: string; created_at: string }, { user_id: string; created_at?: string }>;
      sports: Table<{ id: string; name: string; slug: string; icon: string; is_public: boolean; created_at: string }, { id?: string; name: string; slug: string; icon?: string; is_public?: boolean; created_at?: string }>;
      sport_admins: Table<{ sport_id: string; user_id: string; created_at: string }, { sport_id: string; user_id: string; created_at?: string }>;
      teams: Table<{ id: string; sport_id: string; name: string; short_name: string | null; is_active: boolean; created_at: string }, { id?: string; sport_id: string; name: string; short_name?: string | null; is_active?: boolean; created_at?: string }>;
      athlete_profiles: Table<{ id: string; full_name: string; gender: "male" | "female"; academic_year: 1 | 2 | 3 | 4; created_at: string }, { id?: string; full_name: string; gender: "male" | "female"; academic_year?: 1 | 2 | 3 | 4; created_at?: string }>;
      players: Table<{ id: string; team_id: string; athlete_profile_id: string | null; full_name: string; jersey_number: string | null; position: string | null; is_active: boolean; created_at: string }, { id?: string; team_id: string; athlete_profile_id?: string | null; full_name: string; jersey_number?: string | null; position?: string | null; is_active?: boolean; created_at?: string }>;
      player_stats: Table<{ id: string; player_id: string; season_label: string; points: number; games_played: number; rating: number | null; metrics: Record<string, number>; updated_by: string | null; updated_at: string }, { id?: string; player_id: string; season_label?: string; points?: number; games_played?: number; rating?: number | null; metrics?: Record<string, number>; updated_by?: string | null; updated_at?: string }>;
      sportec_results: Table<{ id: string; athlete_profile_id: string; sport_id: string; season_label: string; participated: boolean; rank: number | null; updated_at: string }, { id?: string; athlete_profile_id: string; sport_id: string; season_label?: string; participated?: boolean; rank?: number | null; updated_at?: string }>;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

let client: ReturnType<typeof createBrowserClient<Database>> | undefined;

// Browser client. It uses @supabase/ssr so the session lives in cookies
// (shared with the server client and src/proxy.ts) instead of localStorage.
export function createClient() {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local.");
  }
  client = createBrowserClient<Database>(url, publishableKey);
  return client;
}
