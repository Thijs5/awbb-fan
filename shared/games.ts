// Game helpers for the app (the PHP calendar has its own copy in server/src/Features/Calendar/Notes.php).

import type { Game } from "./types";

export const isFlagged = (g: Game) => g.status === "postponed" || g.status === "cancelled" || g.status === "stopped";
export const hasScore = (g: Game) => g.status === "played" && g.home.score !== null && g.away.score !== null;

/** Whether a fixture is known to have started before the reference match. */
export function isBeforeMatch(game: Game, match: Game): boolean {
  return game.id !== match.id && (game.date < match.date ||
    (game.date === match.date && !!game.time && !!match.time && game.time < match.time));
}

export function mapsUrl(g: Game): string | null {
  const v = g.venue;
  if (v.lat != null && v.lng != null) return `https://www.google.com/maps/search/?api=1&query=${v.lat},${v.lng}`;
  const q = [v.name, v.street, [v.zip, v.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null;
}

export function address(g: Game): string {
  const v = g.venue;
  return [v.name, v.street, [v.zip, v.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}

/** Most recent played meeting of the same two teams before `g`. */
export function previousMeeting(g: Game, pool: Game[]): Game | null {
  const pair = (x: Game) => [x.home.teamId, x.away.teamId].sort((a, b) => a - b).join("-");
  const key = pair(g);
  let best: Game | null = null;
  for (const x of pool) {
    if (x.id === g.id || !hasScore(x) || pair(x) !== key) continue;
    if (x.date > g.date || (x.date === g.date && (x.time ?? "") >= (g.time ?? ""))) continue;
    if (!best || x.date > best.date) best = x;
  }
  return best;
}


/** All games between the two teams of `g`, oldest first (includes `g`). */
export function meetings(g: Game, pool: Game[]): Game[] {
  const a = g.home.teamId;
  const b = g.away.teamId;
  return pool
    .filter((x) => (x.home.teamId === a && x.away.teamId === b) || (x.home.teamId === b && x.away.teamId === a))
    .sort((x, y) => (x.date + (x.time ?? "")).localeCompare(y.date + (y.time ?? "")));
}
