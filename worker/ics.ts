// iCalendar (RFC 5545) feed generation for games.

import type { Game } from "../shared/types";
import type { VenueAddress } from "./awbb";

export type Lang = "fr" | "nl" | "en";

const WORDS: Record<Lang, Record<string, string>> = {
  fr: { postponed: "Remis", cancelled: "Annulé", stopped: "Arrêté", forfeit: "forfait", games: "Matchs", source: "Données awbb.be — application non officielle" },
  nl: { postponed: "Uitgesteld", cancelled: "Afgelast", stopped: "Gestaakt", forfeit: "forfait", games: "Wedstrijden", source: "Gegevens awbb.be — niet-officiële app" },
  en: { postponed: "Postponed", cancelled: "Cancelled", stopped: "Stopped", forfeit: "forfeit", games: "Games", source: "Data from awbb.be — unofficial app" },
};

export function parseLang(v: string | null): Lang {
  return v === "nl" || v === "en" ? v : "fr";
}

const BRUSSELS_TZ = [
  "BEGIN:VTIMEZONE",
  "TZID:Europe/Brussels",
  "X-LIC-LOCATION:Europe/Brussels",
  "BEGIN:DAYLIGHT",
  "TZOFFSETFROM:+0100",
  "TZOFFSETTO:+0200",
  "TZNAME:CEST",
  "DTSTART:19700329T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
  "END:DAYLIGHT",
  "BEGIN:STANDARD",
  "TZOFFSETFROM:+0200",
  "TZOFFSETTO:+0100",
  "TZNAME:CET",
  "DTSTART:19701025T030000",
  "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
  "END:STANDARD",
  "END:VTIMEZONE",
];

export function escapeText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
}

/** Fold lines to at most 75 octets, as required by RFC 5545 §3.1. */
export function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + b > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += b;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

const compactDate = (d: string) => d.replace(/-/g, "");

function addDays(date: string, days: number): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function summary(g: Game, lang: Lang): string {
  const w = WORDS[lang];
  const home = g.home.team;
  const away = g.away.team;
  let text: string;
  if (g.status === "played" && g.home.score !== null && g.away.score !== null) {
    const ff = g.home.forfeit || g.away.forfeit ? ` (${w.forfeit})` : "";
    text = `${home} ${g.home.score}–${g.away.score} ${away}${ff}`;
  } else {
    text = `${home} – ${away}`;
  }
  if (g.status === "postponed" || g.status === "cancelled" || g.status === "stopped") {
    text = `[${w[g.status]}] ${text}`;
  }
  return `${text} · ${g.seriesShort}`;
}

export function buildCalendar(opts: {
  name: string;
  games: Game[];
  venues: Record<string, VenueAddress>;
  lang: Lang;
  url: string;
  now?: Date;
}): string {
  const { games, venues, lang } = opts;
  const w = WORDS[lang];
  const stamp = (opts.now ?? new Date()).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//awbb-fan//calendar//" + lang.toUpperCase(),
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:" + escapeText(`${w.games} – ${opts.name}`),
    "X-WR-TIMEZONE:Europe/Brussels",
    "X-WR-CALDESC:" + escapeText(w.source),
    "REFRESH-INTERVAL;VALUE=DURATION:PT3H",
    "X-PUBLISHED-TTL:PT3H",
    ...BRUSSELS_TZ,
  ];

  for (const g of games) {
    const v = g.venue.id !== null ? venues[String(g.venue.id)] : undefined;
    const location = v
      ? [v.name, v.street, [v.zip, v.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")
      : [g.venue.name, g.venue.city].filter(Boolean).join(", ");
    const description = [g.series, g.ref, "", w.source].join("\n");

    lines.push("BEGIN:VEVENT", `UID:game-${g.id}@awbb-fan`, `DTSTAMP:${stamp}`);
    if (g.time) {
      lines.push(`DTSTART;TZID=Europe/Brussels:${compactDate(g.date)}T${g.time.replace(":", "")}00`, "DURATION:PT2H");
    } else {
      lines.push(`DTSTART;VALUE=DATE:${compactDate(g.date)}`, `DTEND;VALUE=DATE:${compactDate(addDays(g.date, 1))}`);
    }
    lines.push("SUMMARY:" + escapeText(summary(g, lang)));
    if (location) lines.push("LOCATION:" + escapeText(location));
    if (v?.lat != null && v?.lng != null) lines.push(`GEO:${v.lat};${v.lng}`);
    lines.push("DESCRIPTION:" + escapeText(description));
    lines.push("STATUS:" + (g.status === "cancelled" ? "CANCELLED" : g.status === "postponed" ? "TENTATIVE" : "CONFIRMED"));
    lines.push("TRANSP:OPAQUE", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
