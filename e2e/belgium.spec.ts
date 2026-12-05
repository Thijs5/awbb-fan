import { expect, isDesktop, shot, test } from "./helpers";

// Basketbal Vlaanderen data next to AWBB's (ADR 0011). Fixtures: fixtures/vbl/.
const ORLY = "BVBL1049"; // Orly Hasselt, Limburg
const ORLY_HSE_A = "BVBL1049HSE__1";
const LIMBURG = "BVBL26279120LIHSE21A"; // 2e Prov. Heren Limburg
const LIMBURG_CUP = "BVBL26279120BLIHSE16";
const LEAGUE_NAME = "2e Prov. Heren Limburg";
const CUP_NAME = "Beker van Limburg Heren 1/16 Finale Provinciaal";
const TDM2A = "BVBL26279180NAHSE21A"; // Top Division Men 2 A
const AWBB_TDM2A = 6340;
const FLEURUS = 263089; // AWBB club, plays TDM2 A
const FLEURUS_TDM2 = 50661; // its AWBB team id
const GENTSON = "BVBL1414"; // Flemish club that AWBB also lists (as 263118)

test.describe("Flemish clubs", () => {
  test("Flemish clubs are listed per province and open their own page", async ({ page }, info) => {
    await page.goto("/clubs?league=Limburg");
    await expect(page.getByRole("button", { name: "Limburg" })).toHaveAttribute("aria-pressed", "true");
    const orly = page.getByTestId("club-row").filter({ hasText: "Orly Hasselt" });
    await expect(orly).toHaveAttribute("href", `/club/${ORLY}`);
    await shot(page, info, "70-clubs-limburg", { fullPage: false });
    if (isDesktop(info)) {
      await orly.hover();
      await shot(page, info, "70b-hover-flemish-club", { fullPage: false });
    }

    // VBL's crest, served resized by the backend.
    await expect(orly.locator("img.logo")).toHaveAttribute("src", `/img/vbl/${ORLY}.webp`);
    await expect.poll(() => orly.locator("img.logo").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

    await orly.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Orly Hasselt");
    await expect(page.getByTestId("game").first()).toBeVisible();
    await shot(page, info, "71-flemish-club");

    await page.getByRole("tab", { name: /Équipes/ }).click();
    const team = page.getByTestId("team-row").filter({ hasText: "HSE A" }).first();
    await expect(team).toHaveAttribute("href", `/team/${ORLY_HSE_A}`);
    // The main competition, then a count of the cups and friendlies.
    await expect(team).toContainText(/2e Prov\. Heren Limburg · \+\d+ autres/);
    await shot(page, info, "72-flemish-club-teams");
    await team.click();
    await expect(page).toHaveURL(`/team/${ORLY_HSE_A}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Orly Hasselt");
    await shot(page, info, "73-flemish-team");

    await page.getByRole("tab", { name: /Résultats/ }).click();
    const games = page.getByTestId("game");
    const all = await games.count();
    const competition = page.getByTestId("competition-filter");
    const dialog = page.getByRole("dialog", { name: "Compétitions" });
    await competition.click();
    await expect(dialog.getByRole("button", { name: "Voir tout", exact: true })).toBeVisible();
    await dialog.getByRole("checkbox", { name: LEAGUE_NAME, exact: true }).check();
    await expect(dialog.getByRole("button", { name: "Appliquer (1)" })).toBeVisible();
    await dialog.getByRole("checkbox", { name: CUP_NAME, exact: true }).check();
    await shot(page, info, "73b-team-competition-dialog", { fullPage: false });
    await dialog.getByRole("button", { name: "Appliquer (2)" }).click();
    await expect(competition).toHaveText("2 compétitions");
    await expect(games.locator(`a.game-link[href^="/match/${LIMBURG_CUP}/"]`)).toHaveCount(1);
    await expect.poll(() => games.count()).toBeLessThan(all);
    await expect(page.getByRole("tab", { name: /Résultats/ })).toContainText(String(await games.count()));
    await page.getByRole("tab", { name: "Classement" }).click();
    await expect(competition).toHaveCount(0);
  });

  test("a club can apply several competitions and share the filtered game lists", async ({ page }, info) => {
    const resultsPath = `/club/${ORLY}?view=results`;
    const filteredPath = `${resultsPath}&series=${LIMBURG}%2C${LIMBURG_CUP}`;
    await page.goto(`${resultsPath}&series=${LIMBURG}`);
    const competition = page.getByTestId("competition-filter");
    const dialog = page.getByRole("dialog", { name: "Compétitions" });
    const search = dialog.getByRole("searchbox", { name: "Rechercher une compétition" });
    const close = dialog.getByRole("button", { name: "Fermer" });
    const league = dialog.getByRole("checkbox", { name: LEAGUE_NAME, exact: true });
    const cup = dialog.getByRole("checkbox", { name: CUP_NAME, exact: true });
    await expect(competition).toHaveText(LEAGUE_NAME);
    if (isDesktop(info)) {
      await competition.hover();
      await shot(page, info, "71c-hover-competition-filter", { fullPage: false });
      await competition.focus();
      await shot(page, info, "71f-focus-competition-filter", { fullPage: false });
      await competition.press("Enter");
    } else {
      await competition.click();
    }
    await expect(league).toBeChecked();
    await expect(close).toHaveCSS("border-top-width", "0px");
    const openBounds = await dialog.boundingBox();
    if (!isDesktop(info)) {
      const viewport = page.viewportSize()!;
      expect(openBounds).toEqual({ x: 0, y: 0, width: viewport.width, height: viewport.height });
    }
    await shot(page, info, "71g-club-competition-dialog-open", { fullPage: false });
    await search.fill("unknown competition");
    await expect(dialog.getByRole("status")).toHaveText("Aucune compétition trouvée.");
    await expect(dialog.getByRole("checkbox")).toHaveCount(0);
    expect(await dialog.boundingBox()).toEqual(openBounds);
    await search.fill("  BÉKER VAN LIMBURG HEREN 1/16  ");
    await search.press("Enter");
    await expect(dialog).toBeVisible();
    await expect(league).toBeHidden();
    await expect(dialog.getByRole("button", { name: "Appliquer (1)" })).toBeVisible();
    await expect(dialog.getByRole("status")).toBeHidden();
    await cup.check();
    await expect(page).toHaveURL(`${resultsPath}&series=${LIMBURG}`);
    await shot(page, info, "71b-club-competition-dialog", { fullPage: false });
    await dialog.getByRole("button", { name: "Appliquer (2)" }).click();
    await expect(dialog).toBeHidden();
    await expect(competition).toBeFocused();
    await expect(competition).toHaveText("2 compétitions");
    await expect(page).toHaveURL(filteredPath);

    const matchLinks = page.getByTestId("game").locator("a.game-link");
    const displayedSeries = async () => [...new Set(await matchLinks.evaluateAll((links) =>
      links.map((link) => (link as HTMLAnchorElement).pathname.split("/")[2])))].sort();
    await expect.poll(displayedSeries).toEqual([LIMBURG, LIMBURG_CUP].sort());
    await shot(page, info, "71e-club-competitions-applied", { fullPage: false });

    await page.goBack();
    await expect(competition).toHaveText(LEAGUE_NAME);
    await page.goto(filteredPath);
    await expect.poll(displayedSeries).toEqual([LIMBURG, LIMBURG_CUP].sort());
    await page.getByRole("tab", { name: /À venir/ }).click();
    await expect(competition).toHaveText("2 compétitions");
    await competition.click();
    await expect(league).toBeChecked();
    await expect(cup).toBeChecked();
    await expect(search).toHaveValue("");
    await search.fill("Beker van Limburg");
    await dialog.getByRole("button", { name: "Réinitialiser" }).click();
    await expect(search).toHaveValue("");
    await expect(dialog.getByRole("button", { name: "Voir tout", exact: true })).toBeVisible();
    await expect(league).toBeVisible();
    await expect(dialog.getByRole("checkbox", { checked: true })).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`series=${LIMBURG}%2C${LIMBURG_CUP}`));
    if (isDesktop(info)) {
      await page.keyboard.press("Escape");
    } else {
      await close.click();
    }
    await expect(competition).toHaveText("2 compétitions");

    await page.getByRole("tab", { name: /Équipes/ }).click();
    await expect(competition).toHaveCount(0);
    const teamFilter = page.locator(".team-filter");
    await expect(teamFilter).toBeVisible();
    await expect(teamFilter).toHaveAttribute("inert", "");
    expect(await teamFilter.evaluate((el) => !!(el.compareDocumentPosition(document.querySelector('[role="tablist"]')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    await shot(page, info, "71d-club-teams-chips-disabled", { fullPage: false });

    await page.getByRole("tab", { name: /À venir/ }).click();
    await competition.click();
    await expect(league).toBeChecked();
    await expect(cup).toBeChecked();
    await dialog.getByRole("button", { name: "Réinitialiser" }).click();
    await dialog.getByRole("button", { name: "Voir tout", exact: true }).click();
    await expect(page).not.toHaveURL(/series=/);
    await expect(competition).toHaveText("Toutes compétitions");
  });

  test("a Flemish club AWBB also lists appears once, with AWBB's crest", async ({ request }) => {
    const clubs = (await (await request.get("/api/clubs")).json()) as { id: number | string; name: string; logo: string | null }[];
    const gentson = clubs.filter((c) => c.name === "Amon Jeugd Gentson");
    expect(gentson).toHaveLength(1);
    expect(gentson[0].id).toBe(GENTSON);
    expect(gentson[0].logo).toMatch(/^\/img\/uploads\//);
  });

  test("a Flemish club can be saved as a favourite", async ({ page }) => {
    await page.goto(`/club/${ORLY}`);
    await page.getByTestId("favourite-toggle").click();
    expect(await page.evaluate(() => localStorage.getItem("favouriteClubs"))).toBe(`["${ORLY}"]`);
    await page.goto("/");
    await expect(page.getByTestId("favourite-club")).toHaveAttribute("href", `/club/${ORLY}`);
    await expect(page.getByTestId("favourite-club")).toContainText("Orly Hasselt");
  });
});

test("favourites saved under a Flemish club's AWBB id move to its VBL id", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("favouriteClubs") === null) localStorage.setItem("favouriteClubs", "[263118]"); // Gentson, as AWBB knew it
    if (localStorage.getItem("favouriteSettings") === null) {
      localStorage.setItem("favouriteSettings", JSON.stringify({
        "club-263118": { alias: "Gent basket", includeGames: false },
      }));
    }
  });
  await page.goto("/");
  await expect(page.getByTestId("favourite-club")).toHaveAttribute("href", `/club/${GENTSON}`);
  await expect(page.getByTestId("favourite-club")).toContainText("Gent basket");
  await expect(page.getByTestId("favourite-club")).toContainText("Matchs masqués");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("favouriteClubs"))).toBe(`["${GENTSON}"]`);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("favouriteSettings")!))).toEqual({
    [`club-${GENTSON}`]: { alias: "Gent basket", includeGames: false },
  });
});

test.describe("Flemish and national competitions", () => {
  test("competitions list VBL provinces and national series from VBL only", async ({ page, request }, info) => {
    const series = (await (await request.get("/api/series")).json()) as { id: number | string; organization: string; name: string }[];
    expect(series.some((s) => s.id === AWBB_TDM2A)).toBe(false); // AWBB's copy is replaced by VBL's
    expect(series.find((s) => s.id === TDM2A)?.organization).toBe("National");
    expect(series.find((s) => s.id === LIMBURG)?.organization).toBe("Limburg");

    await page.goto("/competitions?org=National");
    await expect(page.getByTestId("series-row").filter({ hasText: "Top Division Men 2 A" })).toHaveAttribute("href", `/series/${TDM2A}`);
    await shot(page, info, "74-competitions-national", { fullPage: false });
    await page.goto("/competitions?org=Limburg");
    await expect(page.getByTestId("series-row").filter({ hasText: "2e Prov. Heren Limburg" })).toBeVisible();
    await shot(page, info, "75-competitions-limburg", { fullPage: false });
  });

  test("a provincial series shows VBL standings", async ({ page }, info) => {
    await page.goto(`/series/${LIMBURG}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("2e Prov. Heren Limburg");
    await expect(page.locator("table tbody tr").first()).toBeVisible();
    await shot(page, info, "76-series-limburg");
  });

  test("national standings link Walloon teams to their AWBB pages", async ({ page }, info) => {
    await page.goto(`/series/${TDM2A}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Top Division Men 2 A");
    const fleurus = page.locator("table tbody tr").filter({ hasText: "Fleurus" });
    await expect(fleurus.getByRole("link").first()).toHaveAttribute("href", `/team/${FLEURUS_TDM2}`);
    await shot(page, info, "77-series-national");
    if (isDesktop(info)) {
      await fleurus.hover();
      await shot(page, info, "77b-hover-national-standing", { fullPage: false });
    }
  });

  test("a Walloon club shows the VBL version of its national games", async ({ page, request }, info) => {
    const club = (await (await request.get(`/api/clubs/${FLEURUS}`)).json()) as { games: { seriesId: number | string }[] };
    const national = club.games.filter((g) => g.seriesId === TDM2A || g.seriesId === AWBB_TDM2A);
    expect(national.length).toBeGreaterThan(0);
    expect(national.filter((g) => g.seriesId === TDM2A).length).toBeGreaterThan(national.length / 2);

    await page.goto(`/club/${FLEURUS}?view=results`);
    const card = page.locator('a[href^="/match/BVBL26279180NAHSE21A/"]').first();
    await expect(card).toBeVisible();
    await shot(page, info, "78-walloon-club-national-results", { fullPage: false });
    await card.click();
    await expect(page.getByRole("link", { name: "Top Division Men 2 A" })).toBeVisible();
    await shot(page, info, "79-national-match");
  });
});

test.describe("VBL privacy and validation", () => {
  test("a Flemish club without a VBL logo shows its initials", async ({ page }) => {
    await page.goto("/clubs?league=Limburg");
    // Hasselt BT has no logo fixture: the backend answers 404 and the row falls back to initials.
    await expect(page.getByTestId("club-row").filter({ hasText: "Hasselt BT" }).locator(".logo-initials")).toHaveText("HB");
  });

  test("VBL responses never carry referees or club officials", async ({ request }) => {
    for (const path of [`/api/clubs/${ORLY}`, `/api/teams/${ORLY_HSE_A}`, `/api/series/${TDM2A}`, `/api/series/${LIMBURG}`, "/api/clubs"]) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
      const body = await res.text();
      for (const field of ["wedOff", "bestuur", "email", "mobiel", "telefoon", "sGebDat", "adres"]) {
        expect(body, `${path} leaks ${field}`).not.toContain(field);
      }
    }
  });

  test("made-up team ids of a known club never reach VBL", async ({ request }, info) => {
    test.skip(!process.env.FIXTURE_URL || !isDesktop(info), "needs the fixture server; runs once");
    const calls = async () => {
      const stats = await (await request.get(`${process.env.FIXTURE_URL}/__stats`)).json() as Record<string, number>;
      return Object.entries(stats)
        .filter(([path]) => path.startsWith(`/vbl/TeamMatchesByGuid?teamguid=${ORLY}`))
        .reduce((sum, [, count]) => sum + count, 0);
    };
    expect((await request.get(`/api/teams/${ORLY_HSE_A}`)).ok()).toBeTruthy(); // real team: cached
    const before = await calls();
    for (const id of ["BVBL1049ZZFAKE1", "BVBL1049HSE__9", "BVBL1049hse__1"]) {
      expect((await request.get(`/api/teams/${id}`)).status(), id).toBe(404);
    }
    expect(await calls()).toBe(before);
  });

  test("unknown VBL ids are not found", async ({ request }) => {
    expect((await request.get("/api/clubs/BVBL99999")).status()).toBe(404);
    expect((await request.get("/api/clubs/BVBL-bad")).status()).toBe(404);
    expect((await request.get("/api/teams/BVBL99999HSE__1")).status()).toBe(404);
    expect((await request.get("/img/vbl/BVBL99999.webp")).status()).toBe(404);
  });
});
