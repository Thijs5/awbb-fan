import { compareIds, isBeforeMatch } from "../shared/games";
import type { Game, Id, Standing } from "../shared/types";

export function seriesScoring(games: Game[], seriesId: Id, before?: Game) {
  const totals = new Map<Id, {
    count: number;
    scored: number;
    allowed: number;
    streak: number;
    longestStreak: number;
    longestLosingStreak: number;
    biggestWin: { margin: number; score: string } | null;
    biggestLoss: { margin: number; score: string } | null;
  }>();
  const seen = new Set<Id>();

  function add(teamId: Id, scored: number | null, allowed: number | null) {
    const total = totals.get(teamId) ?? {
      count: 0, scored: 0, allowed: 0, streak: 0, longestStreak: 0, longestLosingStreak: 0, biggestWin: null, biggestLoss: null,
    };
    totals.set(teamId, total);
    if (scored === null || allowed === null) {
      total.streak = 0;
      return;
    }
    total.count++;
    total.scored += scored;
    total.allowed += allowed;
    const margin = scored - allowed;
    const outcome = Math.sign(margin);
    total.streak = outcome === Math.sign(total.streak) ? total.streak + outcome : outcome;
    total.longestStreak = Math.max(total.longestStreak, total.streak);
    total.longestLosingStreak = Math.max(total.longestLosingStreak, -total.streak);
    if (margin > (total.biggestWin?.margin ?? 0)) total.biggestWin = { margin, score: `${scored}–${allowed}` };
    if (margin < (total.biggestLoss?.margin ?? 0)) total.biggestLoss = { margin, score: `${scored}–${allowed}` };
  }

  const played = games.filter((game) =>
    game.seriesId === seriesId && game.status === "played" && (!before || isBeforeMatch(game, before)),
  ).sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "") || compareIds(a.id, b.id));

  for (const { id, home, away } of played) {
    if (seen.has(id)) continue;
    seen.add(id);
    const homeScore = home.forfeit || away.forfeit ? null : home.score;
    const awayScore = home.forfeit || away.forfeit ? null : away.score;
    add(home.teamId, homeScore, awayScore);
    add(away.teamId, awayScore, homeScore);
  }

  return new Map([...totals].filter(([, total]) => total.count > 0).map(([teamId, total]) => [teamId, {
    count: total.count,
    scored: total.scored / total.count,
    allowed: total.allowed / total.count,
    margin: (total.scored - total.allowed) / total.count,
    longestStreak: total.longestStreak,
    longestLosingStreak: total.longestLosingStreak,
    biggestWin: total.biggestWin,
    biggestLoss: total.biggestLoss,
  }]));
}

type Scoring = ReturnType<typeof seriesScoring>;
type TeamScoring = NonNullable<ReturnType<Scoring["get"]>>;

export function seriesAchievements(rows: Standing[], scoring: Scoring, inverse = false) {
  function leaders(metric: (stats: TeamScoring) => number | null, direction = 1) {
    let best = -Infinity;
    const leaders: { team: Standing; stats: TeamScoring }[] = [];
    for (const team of rows) {
      const stats = scoring.get(team.teamId);
      if (!stats) continue;
      const value = metric(stats);
      if (value === null || value * direction < best) continue;
      if (value * direction > best) {
        best = value * direction;
        leaders.length = 0;
      }
      leaders.push({ team, stats });
    }
    return leaders;
  }

  const direction = inverse ? -1 : 1;
  return {
    attack: leaders((stats) => stats.count >= 3 ? stats.scored : null, direction),
    defense: leaders((stats) => stats.count >= 3 ? stats.allowed : null, -direction),
    streak: leaders((stats) => {
      const streak = inverse ? stats.longestLosingStreak : stats.longestStreak;
      return streak >= 2 ? streak : null;
    }),
    result: leaders((stats) => (inverse ? stats.biggestLoss : stats.biggestWin)?.margin ?? null, direction),
  };
}
