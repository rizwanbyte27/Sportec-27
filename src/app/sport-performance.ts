import type { LeaguePlayer, PublicSport } from "@/app/public-shared";

export type SportMetric = { key: string; label: string };
export type PerformanceAward = { title: string; formula: string; rows: { player: LeaguePlayer; score: number; valueLabel: string }[] };

const configs: Record<string, { fields: SportMetric[]; rules: string[] }> = {
  football: {
    fields: [
      { key: "goals", label: "Goals" }, { key: "assists", label: "Assists" },
      { key: "tackles", label: "Tackles" }, { key: "blocks", label: "Blocks" },
      { key: "clean_sheets", label: "Clean sheets" }, { key: "saves", label: "Keeper saves" },
      { key: "goals_conceded", label: "Keeper goals conceded" },
    ],
    rules: ["Top scorer: most goals; assists break ties.", "Best defender: tackles + blocks + clean sheets × 2 + goals × 4 + assists × 3. Goalkeepers are excluded.", "Best goalkeeper: saves + clean sheets × 3 − goals conceded. Goalkeepers only.", "Performance points: goals + assists + tackles + blocks + saves."],
  },
  cricket: {
    fields: [
      { key: "runs", label: "Runs" }, { key: "wickets", label: "Wickets" },
      { key: "catches", label: "Catches" }, { key: "run_outs", label: "Run outs" },
      { key: "stumpings", label: "Stumpings" },
    ],
    rules: ["Top batter: most runs.", "Top bowler: most wickets.", "Best fielder: catches + run outs + stumpings.", "Performance points: runs + wickets × 20 + catches/run outs/stumpings × 10."],
  },
  volleyball: {
    fields: [
      { key: "kills", label: "Kills" }, { key: "blocks", label: "Blocks" },
      { key: "aces", label: "Aces" }, { key: "digs", label: "Digs" }, { key: "assists", label: "Assists" },
    ],
    rules: ["Top attacker: most kills.", "Best blocker: most blocks.", "Top setter: most assists.", "Performance points: kills × 2 + blocks × 2 + aces × 2 + digs + assists."],
  },
  kabaddi: {
    fields: [{ key: "raid_points", label: "Raid points" }, { key: "tackle_points", label: "Tackle points" }],
    rules: ["Top raider: most raid points.", "Best defender: most tackle points.", "Performance points: raid points + tackle points × 2."],
  },
};

const value = (player: LeaguePlayer, key: string) => Number(player.stat?.metrics?.[key] ?? 0);
const goalkeeper = (player: LeaguePlayer) => /goal.?keeper|\bgk\b/i.test(player.position ?? "");

export function performanceConfig(sportName: string) {
  return configs[sportName.trim().toLowerCase()] ?? null;
}

export function calculatePerformancePoints(sportName: string, metrics: Record<string, number>) {
  const n = (key: string) => Number(metrics[key] ?? 0);
  switch (sportName.trim().toLowerCase()) {
    case "football": return n("goals") + n("assists") + n("tackles") + n("blocks") + n("saves");
    case "cricket": return n("runs") + n("wickets") * 20 + (n("catches") + n("run_outs") + n("stumpings")) * 10;
    case "volleyball": return n("kills") * 2 + n("blocks") * 2 + n("aces") * 2 + n("digs") + n("assists");
    case "kabaddi": return n("raid_points") + n("tackle_points") * 2;
    default: return 0;
  }
}

function award(title: string, formula: string, players: LeaguePlayer[], getScore: (player: LeaguePlayer) => number, eligible = (_player: LeaguePlayer) => true, tieBreak = (_player: LeaguePlayer) => 0): PerformanceAward {
  const rows = players.filter(eligible).map((player) => ({ player, score: getScore(player), tieBreak: tieBreak(player) }))
    .filter((row) => (row.player.stat?.games_played ?? 0) > 0)
    .sort((a, b) => b.score - a.score || b.tieBreak - a.tieBreak || a.player.full_name.localeCompare(b.player.full_name))
    .slice(0, 5)
    .map(({ player, score }) => ({ player, score, valueLabel: "PTS" }));
  return { title, formula, rows };
}

function labeledAward(title: string, formula: string, label: string, players: LeaguePlayer[], getScore: (player: LeaguePlayer) => number, eligible = (_player: LeaguePlayer) => true, tieBreak = (_player: LeaguePlayer) => 0): PerformanceAward {
  const result = award(title, formula, players, getScore, eligible, tieBreak);
  return { ...result, rows: result.rows.map((row) => ({ ...row, valueLabel: label })) };
}

export function performanceAwards(sport: PublicSport, players: LeaguePlayer[]): PerformanceAward[] {
  switch (sport.name.trim().toLowerCase()) {
    case "football": return [
      labeledAward("Top scorer", "Goals · assists break ties", "GOALS", players, (p) => value(p, "goals"), () => true, (p) => value(p, "assists")),
      award("Best defender", "Tackles + blocks + clean sheets × 2 + goals × 4 + assists × 3", players, (p) => value(p, "tackles") + value(p, "blocks") + value(p, "clean_sheets") * 2 + value(p, "goals") * 4 + value(p, "assists") * 3, (p) => !goalkeeper(p)),
      award("Best goalkeeper", "Saves + clean sheets × 3 − goals conceded", players, (p) => value(p, "saves") + value(p, "clean_sheets") * 3 - value(p, "goals_conceded"), goalkeeper),
    ];
    case "cricket": return [
      labeledAward("Top batter", "Runs", "RUNS", players, (p) => value(p, "runs")),
      labeledAward("Top bowler", "Wickets", "WKTS", players, (p) => value(p, "wickets")),
      award("Best fielder", "Catches + run outs + stumpings", players, (p) => value(p, "catches") + value(p, "run_outs") + value(p, "stumpings")),
    ];
    case "volleyball": return [
      labeledAward("Top attacker", "Kills", "KILLS", players, (p) => value(p, "kills")),
      labeledAward("Best blocker", "Blocks", "BLOCKS", players, (p) => value(p, "blocks")),
      labeledAward("Top setter", "Assists", "ASSISTS", players, (p) => value(p, "assists")),
    ];
    case "kabaddi": return [
      labeledAward("Top raider", "Raid points", "RAID PTS", players, (p) => value(p, "raid_points")),
      labeledAward("Best defender", "Tackle points", "TACKLE PTS", players, (p) => value(p, "tackle_points")),
      award("Performance points", "Raid points + tackle points × 2", players, (p) => calculatePerformancePoints("kabaddi", p.stat?.metrics ?? {})),
    ];
    default: return [];
  }
}
