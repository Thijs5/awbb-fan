// Frontend helpers. Backend logic (mapping, calendar, cache) is tested in server/tests.
import { describe, expect, it } from "vitest";
import { parseColours } from "../shared/colors";
import { meetings, previousMeeting } from "../shared/games";
import type { Game } from "../shared/types";
import { initials, teamLabel } from "../src/format";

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

describe("kit colours", () => {
  it("finds colour words in free text", () => {
    expect(parseColours("Noir avec ligne jaune")).toEqual(["black", "yellow"]);
    expect(parseColours("Bordeuax et bleu")).toEqual(["red", "blue"]);
    expect(parseColours("NOIR")).toEqual(["black"]);
  });
});

describe("meetings", () => {
  const first = game(1, "2026-09-01", 1, 2, [50, 41]);
  const other = game(2, "2026-09-08", 1, 3, [60, 30]);
  const second = game(3, "2026-11-01", 2, 1, [44, 57]);
  const next = game(4, "2027-02-01", 1, 2, null);
  const pool = [first, other, second, next];

  it("finds the latest earlier meeting, in either home/away order", () => {
    expect(previousMeeting(next, pool)?.id).toBe(3);
    expect(previousMeeting(second, pool)?.id).toBe(1);
    expect(previousMeeting(first, pool)).toBeNull();
  });
  it("lists all meetings oldest first", () => {
    expect(meetings(next, pool).map((g) => g.id)).toEqual([1, 3, 4]);
  });
});
