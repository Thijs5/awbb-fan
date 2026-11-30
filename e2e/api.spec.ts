import { CLUB, TEAM, expect, test } from "./helpers";

// Worker endpoints (run once, on the desktop project).
test.describe("worker", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "runs once"));

  test("club API never leaks private upstream fields", async ({ request }) => {
    const res = await request.get(`/api/clubs/${CLUB}`);
    expect(res.ok()).toBeTruthy();
    const body = await res.text();
    for (const secret of ["pin", "bank", "vat_number", "mobile", "email", "fees", "\"code\""]) {
      expect(body.toLowerCase()).not.toContain(secret);
    }
    const data = JSON.parse(body);
    expect(data.club.name).toBe("CRBB The Runners");
    expect(data.games.length).toBeGreaterThan(100);
  });

  test("club calendar feed", async ({ request }) => {
    const res = await request.get(`/ics/club/${CLUB}.ics?lang=nl`);
    expect(res.headers()["content-type"]).toContain("text/calendar");
    const raw = await res.text();
    const ics = raw.replace(/\r\n /g, ""); // unfold continuation lines
    expect(raw.startsWith("BEGIN:VCALENDAR\r\n")).toBeTruthy();
    expect(ics).toContain("X-WR-CALNAME:Wedstrijden – CRBB The Runners");
    expect(ics).toContain("BEGIN:VTIMEZONE");
    expect(ics.match(/BEGIN:VEVENT/g)!.length).toBeGreaterThan(100);
    // played game with a score, local Belgian time, venue address from the venue list
    expect(ics).toMatch(/SUMMARY:RBC Auderghem 40–47 CRBB The Runners B · P3D A/);
    expect(ics).toContain("DTSTART;TZID=Europe/Brussels:20261024T170000");
    expect(ics).toMatch(/LOCATION:Centre Sportif d'Auderghem\\, Chaussée de Wavre 1690\\, 1160 Auderghem/);
    // RFC 5545: lines at most 75 octets
    for (const line of raw.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  });

  test("team calendar feed only contains that team", async ({ request }) => {
    const ics = await (await request.get(`/ics/team/${TEAM}.ics`)).text();
    expect(ics).toContain("X-WR-CALNAME:Matchs – CRBB The Runners B");
    const summaries = ics.split("\r\n").filter((l) => l.startsWith("SUMMARY:"));
    expect(summaries.length).toBe(18);
    for (const s of summaries) expect(s).toContain("CRBB The Runners B");
  });

  test("unknown ids and bad paths", async ({ request }) => {
    expect((await request.get("/api/clubs/99999999")).status()).toBe(404);
    expect((await request.get("/api/nope")).status()).toBe(404);
    expect((await request.get("/ics/club/abc.ics")).status()).toBe(404);
    expect((await request.get("/img/elsewhere/x.png")).status()).toBe(404);
    expect((await request.get("/img/uploads/x.txt")).status()).toBe(404);
  });

  test("logos are static files with a manifest", async ({ request }) => {
    const manifest = await (await request.get("/logos/manifest.json")).json();
    expect(manifest.ids).toContain(CLUB);
    const logo = await request.get(`/logos/${CLUB}.webp`);
    expect(logo.headers()["content-type"]).toBe("image/webp");
  });
});

test.describe("service worker", () => {
  test.use({ serviceWorkers: "allow" });
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "runs once"));

  test("precaches logos in the background", async ({ page }) => {
    await page.goto("/");
    await expect
      .poll(
        () => page.evaluate(async () => (await (await caches.open("logos")).keys()).length),
        { timeout: 20_000 },
      )
      .toBeGreaterThan(50);
  });
});
