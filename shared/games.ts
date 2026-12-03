// Game helpers for the app (the PHP calendar has its own copy in server/src/Features/Calendar/Notes.php).

import type { Game, Id, Side } from "./types";

/** Orders ids: AWBB numbers numerically, VBL GUIDs after them, alphabetically. */
export const compareIds = (a: Id, b: Id) =>
  typeof a === "number" && typeof b === "number" ? a - b : typeof a === "number" ? -1 : typeof b === "number" ? 1 : a.localeCompare(b);

/** An id in a URL path (same as the server's Router::ID): AWBB digits or a VBL GUID, whose letters can be lower-case. */
export const ID_PATTERN = String.raw`\d{1,9}|BVBL[0-9A-Za-z_]{1,40}`;
const VBL_ID = /^BVBL[0-9A-Za-z_]{1,40}$/;

/** An id from a URL segment or query value: digits are AWBB ids, `BVBL…` VBL GUIDs. */
export function parseId(value: string | null | undefined): Id | null {
  if (!value) return null;
  if (/^[1-9]\d{0,8}$/.test(value)) return Number(value);
  return VBL_ID.test(value) ? value : null;
}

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

export function directionsUrl(g: Game): string | null {
  const { lat, lng } = g.venue;
  const place = lat != null && lng != null ? `${lat},${lng}` : address(g);
  return place ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}` : null;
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
