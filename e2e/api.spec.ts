import { CLUB, SERIES, TEAM, expect, test } from "./helpers";

// Backend endpoints (run once, on the desktop project).
test.describe("api", () => {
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

  test("game calendar feed only publishes the requested game", async ({ request }) => {
    const res = await request.get(`/ics/game/${SERIES}/470352.ics?lang=en`);
    expect(res.ok()).toBeTruthy();
    expect(res.headers()["content-type"]).toContain("text/calendar");
    const ics = (await res.text()).replace(/\r\n /g, "");
    expect(ics.match(/^BEGIN:VEVENT$/gm)).toHaveLength(1);
    expect(ics).toContain("X-WR-CALNAME:Games – RBC Auderghem – RBC Éclair B");
    expect(ics).toContain("UID:game-470352@awbb-fan");
    expect(ics).toContain("DTSTART;TZID=Europe/Brussels:20261205T170000");
    expect(ics).toContain("LOCATION:Centre Sportif d'Auderghem");
    expect(ics).toContain("Status: To be played");
    expect(ics).toMatch(/\r\nURL:http.+\/match\/6291\/470352\r\n/);

    const played = await request.get(`/ics/game/${SERIES}/470350.ics?lang=nl`);
    expect(played.ok()).toBeTruthy();
    expect((await played.text()).replace(/\r\n /g, "")).toContain("SUMMARY:RBC Auderghem 40–47 CRBB The Runners B");

    expect((await request.get(`/ics/game/${SERIES}/99999997.ics`)).status()).toBe(404);
    expect((await request.get("/ics/game/6576/470352.ics")).status()).toBe(404);
    expect((await request.get(`/ics/game/${SERIES}/abc.ics`)).status()).toBe(404);
  });

  test("team API", async ({ request }) => {
    const res = await request.get(`/api/teams/${TEAM}`);
    const body = await res.text();
    expect(body.toLowerCase()).not.toContain("pin");
    const data = JSON.parse(body);
    expect(data.seasonId).toBe(75);
    expect(data.team.name).toBe("CRBB The Runners B");
    expect(data.series[0].name).toBe("P3 Dames A");
    expect(data.games[0].venue.street).toBeTruthy();
  });

  test("competition calendar feed has rich notes", async ({ request }) => {
    const raw = await (await request.get(`/ics/series/6291.ics`)).text();
    const ics = raw.replace(/\r\n /g, "");
    expect(ics).toContain("X-WR-CALNAME:Matchs – P3 Dames A (Bxl-BW)");
    const event = ics.split("BEGIN:VEVENT").find((e) => e.includes("UID:game-470352@"))!;
    const notes = event.match(/\r\nDESCRIPTION:(.*)\r\n/)![1].replace(/\\n/g, "\n").replace(/\\([,;])/g, "$1");
    expect(notes).toContain("P3 Dames A · Champ. Provincial Seniors BBW · Bxl-BW");
    expect(notes).toContain("Statut: À jouer");
    expect(notes).toMatch(/Rencontre précédente \(07\/11\/2026\): RBC Éclair B 57–44 RBC Auderghem/);
    expect(notes).toMatch(/Domicile: RBC Auderghem · #\d+, \d+ pts/);
    expect(notes).toContain("Tenue: 🟣 Mauve");
    expect(notes).toContain("Salle: Centre Sportif d'Auderghem, Chaussée de Wavre 1690, 1160 Auderghem");
    expect(notes).toMatch(/Itinéraire: https:\/\/www\.google\.com\/maps/);
    expect(notes).toMatch(/Détails du match: http.+\/match\/6291\/470352/);
    expect(event).toContain("GEO:50.8160797;4.4298844");
    for (const line of raw.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  });

  test("feeds are translated", async ({ request }) => {
    const en = (await (await request.get(`/ics/series/6291.ics?lang=en`)).text()).replace(/\r\n /g, "");
    expect(en).toContain("X-WR-CALNAME:Games – P3 Dames A (Bxl-BW)");
    expect(en).toContain("Status: To be played");
    expect(en).toContain("Kit: 🟣 Mauve");
  });

  test("unknown ids and bad paths", async ({ request }) => {
    expect((await request.get("/api/clubs/99999999")).status()).toBe(404);
    expect((await request.get("/api/nope")).status()).toBe(404);
    expect((await request.get("/ics/club/abc.ics")).status()).toBe(404);
    expect((await request.get("/api/teams/99999999")).status()).toBe(404);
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

test.describe("upstream calls to awbb.be", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "runs once"));

  const stats = async (request: import("@playwright/test").APIRequestContext) =>
    (await (await request.get(`${process.env.FIXTURE_URL}/__stats`)).json()) as Record<string, number>;

  test("repeated requests are served from the cache", async ({ request }) => {
    test.skip(!process.env.FIXTURE_URL, "needs the fixture server");
    const key = "game/byMyLeague?serie_id=6291";
    await request.get("/api/series/6291"); // warm (may already be cached by other tests)
    const before = await stats(request);
    for (let i = 0; i < 5; i++) {
      expect((await request.get("/api/series/6291")).ok()).toBeTruthy();
      expect((await request.get("/ics/series/6291.ics?lang=nl")).ok()).toBeTruthy();
      expect((await request.get("/ics/game/6291/470352.ics?lang=nl")).ok()).toBeTruthy();
      const form = await request.get("/api/series/6291/form");
      expect(form.ok()).toBeTruthy();
      expect((await form.json())[51626]).toEqual(["W", "L", "L", "L", "L"]);
    }
    const after = await stats(request);
    expect(after[key]).toBe(before[key]);
    expect(after["ranking/byMyLeague?serie_id=6291"]).toBe(before["ranking/byMyLeague?serie_id=6291"]);
  });

  test("unknown clubs never reach awbb.be", async ({ request }) => {
    test.skip(!process.env.FIXTURE_URL, "needs the fixture server");
    await request.get("/api/clubs"); // club list cached
    const ids = [1, 2, 3, 99999998];
    for (const id of ids) expect((await request.get(`/api/clubs/${id}`)).status()).toBe(404);
    // (other tests run in parallel, so only look at calls for these ids)
    const keys = Object.keys(await stats(request));
    for (const id of ids) expect(keys.filter((k) => k.includes(`club_id=${id}&`))).toEqual([]);
  });

  test("unknown series never trigger an upstream lookup for form", async ({ request }) => {
    test.skip(!process.env.FIXTURE_URL, "needs the fixture server");
    const id = 99999998;
    expect((await request.get(`/api/series/${id}/form`)).status()).toBe(404);
    expect(Object.keys(await stats(request)).filter((key) => key.includes(String(id)))).toEqual([]);
  });

  test("unknown game ids never reach awbb.be", async ({ request }) => {
    test.skip(!process.env.FIXTURE_URL, "needs the fixture server");
    const id = 99999997;
    expect((await request.get(`/ics/game/${SERIES}/${id}.ics`)).status()).toBe(404);
    expect(Object.keys(await stats(request)).filter((key) => key.includes(String(id)))).toEqual([]);
  });

  test("the series list is fetched once per season", async ({ request }) => {
    test.skip(!process.env.FIXTURE_URL, "needs the fixture server");
    const s = await stats(request);
    expect(s["serie/byMyLeague?season_id=75"] ?? 0).toBeLessThanOrEqual(1);
    expect(s["/competitions-awbb/"] ?? 0).toBeLessThanOrEqual(1); // nonce page
  });
});

