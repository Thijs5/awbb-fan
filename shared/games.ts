// Game helpers for the app (the PHP calendar has its own copy in server/src/Features/Calendar/Notes.php).

import type { Game, Side } from "./types";

export const isFlagged = (g: Game) => g.status === "postponed" || g.status === "cancelled" || g.status === "stopped";
export const hasScore = (g: Game) => g.status === "played" && g.home.score !== null && g.away.score !== null;

export function isWinningSide(side: Side, opponent: Side) {
  return !side.forfeit && !opponent.forfeit && side.score !== null && opponent.score !== null && side.score > opponent.score;
}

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

/** All games between the two teams of `g`, oldest first (includes `g`). */
export function meetings(g: Game, pool: Game[]): Game[] {
  const a = g.home.teamId;
  const b = g.away.teamId;
  return pool
    .filter((x) => (x.home.teamId === a && x.away.teamId === b) || (x.home.teamId === b && x.away.teamId === a))
    .sort((x, y) => (x.date + (x.time ?? "")).localeCompare(y.date + (y.time ?? "")));
}
