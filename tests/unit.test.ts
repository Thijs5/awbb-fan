import { describe, expect, it } from "vitest";
import type { Game } from "../shared/types";
import { buildCalendar, escapeText, fold, summary } from "../worker/ics";
import { tidyPlace, toGame } from "../worker/awbb";
import { initials, teamLabel } from "../src/format";

const raw = {
  id: 1, reference: "BW1", serie_id: 9, date: "2026-10-24", time: "17:00:00", venue_id: 118,
  home_team_id: 1, away_team_id: 2, home_score: 40, away_score: 47, game_status_id: 2, date_status_id: 0,
  home_forfeit_status_id: 0, away_forfeit_status_id: 0, home_team_pin: "1234", code: "SECRET",
  serie_name: "P3 Dames A", serie_short_name: "P3D A", home_team_name: "P3D RBC Auderghem", home_team_short_name: "RBC Auderghem",
  away_team_name: "P3D CRBB The Runners B", away_team_short_name: "CRBB The Runners B", venue_name: "CS Auderghem", venue_city: "Auderghem",
  home_club_id: 10, away_club_id: 20, home_club_logo_img_url: "uploads/a.png", away_club_logo_img_url: "/uploads2/b.png",
};

describe("toGame", () => {
  it("maps a played game and drops private fields", () => {
    const g = toGame(raw)!;
    expect(g.status).toBe("played");
    expect(g.time).toBe("17:00");
    expect(g.home.score).toBe(40);
    expect(g.away.logo).toBe("/img/uploads2/b.png");
    expect(JSON.stringify(g)).not.toMatch(/1234|SECRET/);
  });
  it("hides scores of unplayed games and skips BYE / trash", () => {
    expect(toGame({ ...raw, game_status_id: 1 })!.home.score).toBeNull();
    expect(toGame({ ...raw, game_status_id: 1, date_status_id: 2 })!.status).toBe("postponed");
    expect(toGame({ ...raw, game_status_id: 9 })).toBeNull();
    expect(toGame({ ...raw, game_status_id: 5 })).toBeNull();
  });
});

describe("ics", () => {
  it("escapes text", () => {
    expect(escapeText("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });
  it("folds long lines at 75 octets without splitting characters", () => {
    const line = "SUMMARY:" + "é".repeat(80);
    const folded = fold(line);
    for (const l of folded.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, "")).toBe(line);
  });
  it("summarises results and statuses per language", () => {
    const g = toGame(raw)!;
    expect(summary(g, "fr")).toBe("RBC Auderghem 40–47 CRBB The Runners B · P3D A");
    const p: Game = { ...g, status: "postponed", home: { ...g.home, score: null }, away: { ...g.away, score: null } };
    expect(summary(p, "nl")).toBe("[Uitgesteld] RBC Auderghem – CRBB The Runners B · P3D A");
  });
  it("uses an all-day event when the time is unknown", () => {
    const g = toGame({ ...raw, time: null })!;
    const ics = buildCalendar({ name: "X", games: [g], venues: {}, lang: "en", url: "", now: new Date(0) });
    expect(ics).toContain("DTSTART;VALUE=DATE:20261024");
    expect(ics).toContain("DTEND;VALUE=DATE:20261025");
  });
});

describe("names", () => {
  it("tidies lowercase place names", () => {
    expect(tidyPlace("Bruxelles (forest)")).toBe("Bruxelles (Forest)");
    expect(tidyPlace("Péronnes-lez-binche")).toBe("Péronnes-lez-binche");
  });
  it("builds short team labels and initials", () => {
    expect(teamLabel("P3D CRBB The Runners B", "CRBB The Runners")).toBe("P3D B");
    expect(teamLabel("PU14H CRBB The Runners", "CRBB The Runners")).toBe("PU14H");
    expect(initials("CRBB The Runners")).toBe("CRB");
    expect(initials("Royal Nivelles")).toBe("RN");
  });
});
