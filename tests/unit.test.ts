// Frontend helpers. Backend logic (mapping, calendar, cache) is tested in server/tests.
import { describe, expect, it } from "vitest";
import { parseColours } from "../shared/colors";
import { meetings, parseId } from "../shared/games";
import type { Game } from "../shared/types";
import { addDays, belgianToday, initials, isWeekStart, mondayOf, teamLabel, weekRange } from "../src/format";
import { kitColourLabel } from "../src/kit-colours";
import { games as galleryGames, standings as galleryStandings } from "../src/elements/component-examples";
import { seriesAchievements, seriesScoring } from "../src/series-stats";
import { commonOpponents } from "../src/match-opponents";

const side = (teamId: number, score: number | null) => ({
  teamId, team: `T${teamId}`, teamFull: `P3D T${teamId}`, clubId: teamId, club: `C${teamId}`, logo: null,
  score, forfeit: false, jersey: null, shorts: null,
});
const game = (id: number, date: string, home: number, away: number, scores: [number, number] | null): Game => ({
  id, ref: "", date, time: "17:00", status: scores ? "played" : "scheduled", seriesId: 1, series: "S", seriesShort: "S",
  round: null, week: null, home: side(home, scores?.[0] ?? null), away: side(away, scores?.[1] ?? null),
  venue: { id: null, name: "", city: "" },
});

describe("names", () => {
  it("builds short team labels and initials", () => {
    expect(teamLabel("P3D CRBB The Runners B", "CRBB The Runners")).toBe("P3D B");
    expect(teamLabel("PU14H CRBB The Runners", "CRBB The Runners")).toBe("PU14H");
    expect(initials("CRBB The Runners")).toBe("CRB");
    expect(initials("Royal Nivelles")).toBe("RN");
  });
});

describe("Belgian weeks", () => {
  it("uses Brussels midnight to switch weeks across daylight saving time", () => {
    expect(mondayOf(belgianToday(new Date("2026-03-29T21:59:59Z")))).toBe("2026-03-23");
    expect(mondayOf(belgianToday(new Date("2026-03-29T22:00:00Z")))).toBe("2026-03-30");
  });

  it("validates calendar Mondays and preserves both years in a cross-year range", () => {
    expect(isWeekStart("2026-02-30")).toBe(false); // Some engines normalize it to Monday, 2 March.
    expect(isWeekStart("2026-04-00")).toBe(false);
    expect(isWeekStart("2026-12-29")).toBe(false);
    expect(isWeekStart("2026-12-28")).toBe(true);
    expect(addDays("2026-12-28", 6)).toBe("2027-01-03");
    expect(weekRange("2026-12-28", "nl")).toMatch(/2026.*2027/);
  });
});

describe("kit colours", () => {
  it("finds colour words in free text", () => {
    expect(parseColours("Noir avec ligne jaune")).toEqual(["black", "yellow"]);
    expect(parseColours("Bordeuax et bleu")).toEqual(["red", "blue"]);
    expect(parseColours("NOIR")).toEqual(["black"]);
  });

  it("localises common shades and descriptions while preserving French and unrecognised text", () => {
    expect(kitColourLabel("Bleu foncé et blanc", "en")).toBe("Dark blue and white");
    expect(kitColourLabel("Noir liseré magenta", "en")).toBe("Black with trim in magenta");
    expect(kitColourLabel("Bordeaux ou blanc", "nl")).toBe("Bordeauxrood of wit");
    expect(kitColourLabel("Noir/Rose", "en")).toBe("Black/pink");
    expect(kitColourLabel("Bleu Royal", "fr")).toBe("Bleu Royal");
    expect(kitColourLabel("Motif géométrique", "en")).toBe("Motif géométrique");
  });
});

describe("meetings", () => {
  const first = game(1, "2026-09-01", 1, 2, [50, 41]);
  const other = game(2, "2026-09-08", 1, 3, [60, 30]);
  const second = game(3, "2026-11-01", 2, 1, [44, 57]);
  const next = game(4, "2027-02-01", 1, 2, null);
  const pool = [first, other, second, next];

  it("lists all meetings oldest first", () => {
    expect(meetings(next, pool).map((g) => g.id)).toEqual([1, 3, 4]);
  });
});

describe("common opponents", () => {
  const matchup = game(10, "2026-11-01", 1, 2, null);
  const first = game(1, "2026-10-01", 3, 1, [40, 50]);
  const other = game(2, "2026-10-02", 2, 3, [0, 0]);

  it("uses only earlier scored games in the series and reads scores from each team's perspective", () => {
    const forfeit = game(3, "2026-10-03", 2, 3, [72, 31]);
    forfeit.home.forfeit = true;
    const sameDayEarlier = { ...game(4, matchup.date, 1, 3, [21, 20]), time: "15:00" };
    const result = commonOpponents(matchup, [
      first, first, other, forfeit, sameDayEarlier,
      game(5, matchup.date, 1, 3, [65, 50]),
      { ...game(6, matchup.date, 1, 3, [65, 50]), time: null },
      game(7, "2026-11-02", 1, 3, [65, 50]),
      { ...game(8, "2026-10-04", 1, 3, [65, 50]), seriesId: 2 },
      { ...game(9, "2026-10-04", 1, 3, null), status: "played" },
      game(11, "2026-10-05", 1, 2, [65, 50]),
      game(12, "2026-10-05", 1, 4, [65, 50]),
    ]);

    expect(result.rows.map((row) => row.opponent.teamId)).toEqual([3]);
    expect(result.rows[0].home).toMatchObject([
      { id: 1, scored: 50, conceded: 40, atHome: false },
      { id: 4, scored: 21, conceded: 20, atHome: true },
    ]);
    expect(result.rows[0].away).toMatchObject([{ id: 2, scored: 0, conceded: 0, atHome: true }]);
    expect(result.summary).toBeNull();
  });

  it("weights each shared opponent equally once there are three", () => {
    const games = [
      first, other, game(3, "2026-10-03", 1, 3, [50, 30]),
      game(4, "2026-10-04", 1, 4, [55, 55]), game(5, "2026-10-04", 2, 4, [61, 58]),
      game(6, "2026-10-05", 1, 5, [20, 50]), game(7, "2026-10-05", 2, 5, [60, 54]),
    ];
    expect(commonOpponents(matchup, games.slice(0, 5)).summary).toBeNull();
    expect(commonOpponents(matchup, games).summary).toEqual({ home: -5, away: 3 });
  });
});

describe("series achievements", () => {
  it("uses chronological results and keeps every tied leader", () => {
    const first = galleryGames[0];
    const game = (id: number, home: number, away: number) => ({
      ...first, id, date: `2026-10-0${id}`,
      home: { ...first.home, score: home },
      away: { ...first.away, score: away },
    });
    const results = [game(1, 80, 60), game(3, 60, 80), game(2, 80, 60), game(4, 60, 80)];
    const awards = seriesAchievements(galleryStandings, seriesScoring(results, first.seriesId));
    expect(awards.attack.map(({ stats }) => stats.scored)).toEqual([70, 70]);
    expect(awards.defense.map(({ stats }) => stats.allowed)).toEqual([70, 70]);
    expect(awards.streak.map(({ stats }) => stats.longestStreak)).toEqual([2, 2]);
    expect(awards.result.map(({ stats }) => stats.biggestWin?.score)).toEqual(["80–60", "80–60"]);

    const inverse = seriesAchievements(galleryStandings, seriesScoring(results, first.seriesId), true);
    expect(inverse.attack.map(({ stats }) => stats.scored)).toEqual([70, 70]);
    expect(inverse.defense.map(({ stats }) => stats.allowed)).toEqual([70, 70]);
    expect(inverse.streak.map(({ stats }) => stats.longestLosingStreak)).toEqual([2, 2]);
    expect(inverse.result.map(({ stats }) => stats.biggestLoss?.score)).toEqual(["60–80", "60–80"]);
  });
});

describe("parseId", () => {
  it("reads AWBB numbers and VBL GUIDs, including lower-case letters", () => {
    expect(parseId("263089")).toBe(263089);
    expect(parseId("BVBL1049HSE__1")).toBe("BVBL1049HSE__1");
    expect(parseId("BVBL26279180ORBBSH__Za")).toBe("BVBL26279180ORBBSH__Za");
  });
  it("rejects anything else", () => {
    for (const value of ["0", "abc", "BVBL1049/..", "bvbl1049", "BVBL", "1".repeat(10)]) expect(parseId(value)).toBeNull();
  });
});
