import { compareIds, isBeforeMatch } from "../shared/games";
import type { Game, Id, Side } from "../shared/types";

type Result = {
  id: Id;
  date: string;
  atHome: boolean;
  scored: number;
  conceded: number;
};

type Comparison = {
  opponent: Side;
  home: Result[];
  away: Result[];
};

function averageMargin(rows: Comparison[], side: "home" | "away") {
  const total = rows.reduce((sum, row) => {
    const results = row[side];
    return sum + results.reduce((margin, game) => margin + game.scored - game.conceded, 0) / results.length;
  }, 0);
  return total / rows.length;
}

export function commonOpponents(match: Game, games: Game[]) {
  const teams = [match.home.teamId, match.away.teamId];
  const seen = new Set<Id>();
  const byOpponent = new Map<Id, Comparison>();

  for (const game of games) {
    if (seen.has(game.id) || game.seriesId !== match.seriesId || game.status !== "played" || !isBeforeMatch(game, match)) continue;
    const { home, away } = game;
    if (home.score === null || away.score === null || home.forfeit || away.forfeit) continue;

    const atHome = teams.includes(home.teamId);
    const team = atHome ? home : away;
    const opponent = atHome ? away : home;
    if (!teams.includes(team.teamId) || teams.includes(opponent.teamId) || !opponent.teamId) continue;

    seen.add(game.id);
    const row = byOpponent.get(opponent.teamId) ?? { opponent, home: [], away: [] };
    const results = team.teamId === match.home.teamId ? row.home : row.away;
    results.push({
      id: game.id, date: game.date, atHome,
      scored: atHome ? home.score : away.score,
      conceded: atHome ? away.score : home.score,
    });
    byOpponent.set(opponent.teamId, row);
  }

  const rows = [...byOpponent.values()]
    .filter((row) => row.home.length && row.away.length)
    .sort((a, b) => a.opponent.team.localeCompare(b.opponent.team));
  for (const { home, away } of rows) {
    home.sort((a, b) => a.date.localeCompare(b.date) || compareIds(a.id, b.id));
    away.sort((a, b) => a.date.localeCompare(b.date) || compareIds(a.id, b.id));
  }
  const summary = rows.length >= 3
    ? { home: averageMargin(rows, "home"), away: averageMargin(rows, "away") }
    : null;
  return { rows, summary };
}
