import { LOCALES, type Lang } from "./i18n";
import type { Game } from "../shared/types";

/** Today's date in Belgium as YYYY-MM-DD. */
export function belgianToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(now);
}

export function splitGames(games: Game[], today = belgianToday()) {
  const results: Game[] = [];
  const upcoming: Game[] = [];
  for (const game of games) {
    const list = game.status === "played" || game.date < today ? results : upcoming;
    list.push(game);
  }
  return { results, upcoming };
}

const asUtc = (date: string) => new Date(date + "T12:00:00Z");

export function addDays(date: string, n: number): string {
  const d = asUtc(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function mondayOf(date: string): string {
  const weekday = asUtc(date).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

/** Accept only real ISO Mondays with a whole week in the four-digit year range. */
export function isWeekStart(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = asUtc(value);
  return date.getUTCDay() === 1 && addDays(value, 0) === value && addDays(value, 6)[0] !== "+";
}

export function weekRange(start: string, lang: Lang): string {
  return new Intl.DateTimeFormat(LOCALES[lang], {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).formatRange(asUtc(start), asUtc(addDays(start, 6)));
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "Samedi 6 décembre", with "Aujourd'hui"/"Demain" where relevant. */
export function dayHeading(date: string, lang: Lang, words: { today: string; tomorrow: string }, today = belgianToday()) {
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  const full = new Intl.DateTimeFormat(LOCALES[lang], {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: sameYear ? undefined : "numeric",
    timeZone: "UTC",
  }).format(asUtc(date));
  if (date === today) return `${words.today} · ${full}`;
  if (date === addDays(today, 1)) return `${words.tomorrow} · ${full}`;
  return cap(full);
}

/** Compact "sa 6/12". */
export function shortDate(date: string, lang: Lang) {
  const d = asUtc(date);
  const wd = shortWeekday(d, lang).replace(".", "");
  return `${wd} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
}

function shortWeekday(date: Date, lang: Lang) {
  return new Intl.DateTimeFormat(LOCALES[lang], { weekday: "short", timeZone: "UTC" }).format(date);
}

export function compactDate(date: string, lang: Lang) {
  const [, month, day] = date.split("-");
  return `${cap(shortWeekday(asUtc(date), lang))} ${day}/${month}`;
}

export function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/[\s-]+/)
    .filter(Boolean);
  if (!words.length) return "?";
  const first = words[0];
  if (first.length >= 2 && first === first.toUpperCase() && /\p{L}/u.test(first)) return first.slice(0, 3);
  return (words[0][0] + (words[1]?.[0] ?? "")).toUpperCase();
}

/** Short team label for filter chips: "P3D CRBB The Runners B" → "P3D B". */
export function teamLabel(full: string, clubName: string): string {
  const parts = full.trim().split(/\s+/);
  const category = parts[0] ?? full;
  const last = parts[parts.length - 1];
  const suffix = parts.length > 1 && /^[A-Z]$/.test(last) ? " " + last : "";
  return category === clubName.split(/\s+/)[0] ? full : category + suffix;
}

/** A signed scoring margin rounded to a tenth, with zero unsigned. */
export function scoringMargin(value: number, format: Intl.NumberFormat) {
  const rounded = Math.round(Math.abs(value) * 10) / 10;
  const sign = rounded === 0 ? "" : value > 0 ? "+" : "−";
  return sign + format.format(rounded);
}
