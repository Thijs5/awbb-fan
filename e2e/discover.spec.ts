import { CLUB, SERIES, TEAM, chooseLanguage, expect, isDesktop, shot, test } from "./helpers";

const OPPONENT_TEAM = 50640; // RBC Auderghem (P3D A)
const OPPONENT_CLUB = 1282;
const PLAYED_GAME = 470350; // RBC Auderghem 40–47 CRBB The Runners B
const UPCOMING_GAME = 470352; // RBC Auderghem – RBC Éclair B

test.describe("click-through", () => {
  test.use({ fav: CLUB });

  test("standings → team page → club page", async ({ page }, info) => {
    await page.goto(`/series/${SERIES}`);
    await page.locator("table.standings").getByRole("link", { name: "RBC Auderghem" }).click();
    await expect(page).toHaveURL(new RegExp(`/team/${OPPONENT_TEAM}$`));
    await expect(page.getByRole("heading", { name: "RBC Auderghem" })).toBeVisible();
    await expect(page.locator("tr.is-ours")).toHaveCount(1);
    await expect(page.locator("tr.is-ours")).toContainText("RBC Auderghem");
    await shot(page, info, "40-team-standings", { fullPage: false });

    await page.getByRole("tab", { name: /À venir/ }).click();
    const fixtures = page.getByRole("list", { name: "À venir" });
    await expect(fixtures.getByTestId("game").first()).toContainText("Domicile");
    const form = fixtures.getByTestId("game").first().getByRole("img", { name: /^Forme récente/ });
    await expect(form.locator(".form-mark")).toHaveText(isDesktop(info) ? ["V", "D", "V", "D", "V"] : ["V", "D", "V"]);
    await expect(page.getByTestId("calendar-default")).toHaveAttribute("href", new RegExp(`/ics/team/${OPPONENT_TEAM}\\.ics`));
    await shot(page, info, "41-team-upcoming", { fullPage: false });
    await page.getByRole("button", { name: "Par date" }).click();
    await expect(page.locator(".day-heading").first()).toBeVisible();
    await page.getByRole("button", { name: "Liste compacte" }).press("Enter");
    await expect(fixtures.getByTestId("game").first()).toBeVisible();

    await page.getByTestId("team-club").click();
    await expect(page).toHaveURL(new RegExp(`/club/${OPPONENT_CLUB}$`));
  });

  test("team names on game cards open the team", async ({ page }, info) => {
    await page.goto(`/series/${SERIES}?view=results`);
    const card = page.getByTestId("game").first();
    if (isDesktop(info)) {
      await card.locator(".team-link").first().hover();
      await shot(page, info, "42b-hover-team-link", { fullPage: false });
    }
    const name = (await card.locator(".team-link").first().textContent())!.trim();
    await card.locator(".team-link").first().click();
    await expect(page).toHaveURL(/\/team\/\d+$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  });

  test("team results put the selected team's score first at home and away", async ({ page }, info) => {
    await page.goto(`/team/${OPPONENT_TEAM}?view=results`);
    const list = page.getByRole("list", { name: "Résultats" });
    const first = list.getByTestId("game").first();
    await expect(first.getByRole("link", { name: "Genappe Lothier", exact: true })).toBeVisible();
    await expect(first.locator("time")).toHaveAttribute("datetime", "2026-11-21");
    await expect(first.locator(".team-game-meta")).toContainText("Extérieur");
    await expect(first.locator(".team-result-score")).toContainText("36–49");
    await expect(first.getByRole("link", { name: "P3D A" })).toHaveAttribute("href", `/series/${SERIES}`);
    const home = list.getByTestId("game").filter({ hasText: "CRBB The Runners B" });
    await expect(home.locator(".team-game-meta")).toContainText("Domicile");
    await expect(home.locator(".team-result-score")).toContainText("40–47");
    await shot(page, info, "48-team-results", { fullPage: false });
    if (isDesktop(info)) {
      await first.getByRole("link", { name: "Genappe Lothier", exact: true }).hover();
      await shot(page, info, "48b-hover-team-results", { fullPage: false });
    }
    await home.locator(".game-link").click();
    await expect(page).toHaveURL(new RegExp(`/match/${SERIES}/${PLAYED_GAME}$`));
  });

  test("club teams tab lists every team", async ({ page }, info) => {
    await page.goto(`/club/${CLUB}`);
    await page.getByRole("tab", { name: /Équipes/ }).click();
    await expect(page.getByTestId("team-row")).toHaveCount(11);
    await shot(page, info, "43-club-teams", { fullPage: false });
    await page.getByTestId("team-row").filter({ hasText: "P3D B" }).click();
    await expect(page).toHaveURL(new RegExp(`/team/${TEAM}$`));
  });

  test("previous meeting names the winner even when home and away swap", async ({ page }, info) => {
    await page.goto(`/series/${SERIES}?view=upcoming`);
    const prev = page.getByTestId("previous-meeting").first();
    await expect(prev).toBeVisible();
    await expect(prev).toHaveAccessibleName("Précédent sam 7/11 · RBC Éclair B a gagné 57–44");
    await expect(prev).toHaveText(/Dernier\s*44–57/);
    await shot(page, info, "44-previous-meeting", { fullPage: false });
  });
});

test.describe("match page", () => {
  test.use({ fav: CLUB });
  test.beforeEach(async ({ page }) => {
    await page.route("https://www.openstreetmap.org/export/embed.html?*", (route) => route.fulfill({
      path: "e2e/fixtures/venue-map.html", contentType: "text/html",
    }));
  });

  test("tapping a card opens the match", async ({ page }) => {
    await page.goto(`/series/${SERIES}?view=upcoming`);
    // Tap the card itself away from the team links.
    await page.getByTestId("game").first().click({ position: { x: 20, y: 20 } });
    await expect(page).toHaveURL(new RegExp(`/match/${SERIES}/\\d+$`));
    await expect(page.getByTestId("scoreboard")).toBeVisible();
  });

  test("upcoming match: kits, venue, head to head", async ({ page }, info) => {
    await page.goto(`/match/${SERIES}/${UPCOMING_GAME}`);
    const board = page.getByTestId("scoreboard");
    await expect(board).toContainText("RBC Auderghem");
    await expect(page.locator(".match-date time")).toHaveText("17:00");
    await expect(board.locator(".board-score")).toHaveCount(0);
    await expect(board.locator(".board-form .form")).toHaveCount(2);
    await expect(page.getByTestId("directions")).toHaveAttribute("href", /google\.com\/maps/);
    const homeRow = board.locator(".board-home");
    const awayRow = board.locator(".board-away");
    await expect(homeRow).toContainText("Domicile");
    await expect(awayRow).toContainText("Extérieur");
    const homeBounds = (await homeRow.boundingBox())!;
    const awayBounds = (await awayRow.boundingBox())!;
    expect(awayBounds.x).toBe(homeBounds.x);
    expect(awayBounds.width).toBe(homeBounds.width);
    expect(awayBounds.y).toBeGreaterThanOrEqual(homeBounds.y + homeBounds.height);
    const kits = page.getByTestId("match-kits");
    const kitToggle = kits.locator("summary");
    const home = kits.locator(".match-kit-home");
    const away = kits.locator(".match-kit-away");
    await expect(home).toBeHidden();
    // earlier result (57–44) and the later return game
    const h2h = page.getByTestId("head-to-head").getByTestId("game");
    await expect(h2h).toHaveCount(2);
    await expect(h2h.first()).toContainText("57");
    await expect(h2h.first().locator(".team-line").filter({ hasText: "RBC Éclair B" })).toContainText("Victoire");
    await expect(h2h.first().locator(".team-line").filter({ hasText: "RBC Auderghem" })).toContainText("Défaite");
    await expect(h2h.last().locator(".score-outcome")).toHaveCount(0);
    await shot(page, info, "45-match-upcoming");
    if (isDesktop(info)) {
      await page.getByTestId("directions").hover();
      await shot(page, info, "45b-hover-directions", { fullPage: false });
    }

    await kitToggle.press("Enter");
    await expect(home).toBeVisible();
    await expect(home.locator(".match-kit-team")).toHaveText("RBC Auderghem");
    await expect(away.locator(".match-kit-team")).toHaveText("RBC Éclair B");
    await expect(home.locator("dt")).toHaveText(["Maillot", "Short"]);
    await expect(home.locator("dd")).toHaveText(["Mauve", "Mauve"]);
    await expect(away.locator("dd")).toHaveText(["Noir", "Noir"]);
    await expect(away.locator(".swatch-black")).toHaveCount(2);
    await chooseLanguage(page, "NL");
    await expect(home.locator("dd")).toHaveText(["Paars", "Paars"]);
    await expect(away.locator("dd")).toHaveText(["Zwart", "Zwart"]);
    await chooseLanguage(page, "EN");
    await expect(home.locator("dt")).toHaveText(["Jersey", "Shorts"]);
    await expect(home.locator("dd")).toHaveText(["Purple", "Purple"]);
    await expect(away.locator("dd")).toHaveText(["Black", "Black"]);
    await expect(home.locator(".swatch-purple")).toHaveCount(2);
    const shots = `e2e/screenshots/${info.project.name}`;
    await kits.screenshot({ path: `${shots}/45c-match-kits-en.png`, animations: "disabled" });
    if (isDesktop(info)) {
      await kitToggle.hover();
      await kits.screenshot({ path: `${shots}/45d-hover-kits-en.png`, animations: "disabled" });
    }
    await kitToggle.click();
    await expect(home).toBeHidden();
  });

  test("played match shows the score", async ({ page }, info) => {
    await page.goto(`/match/${SERIES}/${PLAYED_GAME}`);
    await expect(page.locator(".match-date time")).toHaveText("17:00");
    const home = page.locator(".board-home");
    const away = page.locator(".board-away");
    await expect(home.locator(".board-score")).toHaveText("40");
    await expect(home.locator(".score-outcome")).toHaveText("Défaite");
    await expect(away.locator(".board-score")).toHaveText("47");
    await expect(away.locator(".score-outcome")).toHaveText("Victoire");
    const scores = await page.locator(".board-score").evaluateAll((elements) => elements.map((el) => {
      const { right, top, bottom } = el.getBoundingClientRect();
      return { right, top, bottom };
    }));
    expect(scores[0].right).toBe(scores[1].right);
    expect(scores[0].bottom).toBeLessThan(scores[1].top);
    await expect(page.getByRole("region", { name: "Adversaires communs" })).toContainText(
      "Aucun résultat comparable contre un adversaire commun avant ce match.",
    );
    await shot(page, info, "46-match-result", { fullPage: false });
    const teamLink = home.locator(".board-team");
    if (isDesktop(info)) {
      await teamLink.hover();
      await shot(page, info, "46b-hover-match-team", { fullPage: false });
    }
    await teamLink.click();
    await expect(page).toHaveURL(new RegExp(`/team/${OPPONENT_TEAM}$`));
  });

  test("a draw and missing kit colours are labelled under the affected team", async ({ page }) => {
    await page.route(`**/api/series/${SERIES}`, async (route) => {
      const response = await route.fetch();
      const detail: import("../shared/types").SeriesDetail = await response.json();
      const game = detail.games.find((game) => game.id === PLAYED_GAME)!;
      game.away.score = game.home.score;
      game.home.jersey = "Blanc";
      game.home.shorts = "Bleu";
      game.away.shorts = null;
      await route.fulfill({ response, json: detail });
    });
    await page.goto(`/match/${SERIES}/${PLAYED_GAME}`);
    const board = page.getByTestId("scoreboard");
    await expect(board.locator(".score-outcome")).toHaveText(["Match nul", "Match nul"]);
    const kits = page.getByTestId("match-kits");
    await kits.locator("summary").click();
    await expect(kits.locator(".match-kit-home dd")).toHaveText(["Blanc", "Bleu"]);
    await expect(kits.locator(".match-kit-away dd")).toHaveText(["Bleu", "Non renseigné"]);
  });

  test("common opponents compare both teams and link to the earlier scores", async ({ page }, info) => {
    await page.goto(`/match/${SERIES}/${UPCOMING_GAME}`);
    const board = page.getByTestId("scoreboard");
    await expect(board.locator(".board-standing")).toHaveCount(2);
    const section = page.getByRole("region", { name: "Adversaires communs" });
    const table = section.getByRole("table");
    await expect(table.getByRole("columnheader", { name: "RBC Auderghem" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "RBC Éclair B" })).toBeVisible();
    const runners = table.getByRole("row").filter({ hasText: "CRBB The Runners B" });
    await expect(runners.getByRole("cell").nth(0)).toContainText("40–47");
    await expect(runners.getByRole("cell").nth(0)).toContainText("Défaite");
    await expect(runners.getByRole("cell").nth(0)).toContainText("Domicile");
    await expect(runners.getByRole("cell").nth(1)).toContainText("81–35");
    await expect(runners.getByRole("cell").nth(1)).toContainText("Victoire");
    await expect(runners.getByRole("cell").nth(1)).toContainText("Extérieur");
    const summary = table.getByRole("row").filter({ hasText: "Écart moyen" });
    await expect(summary).toContainText("3 adversaires");
    await expect(summary.getByRole("cell").nth(0)).toHaveText("+2,7");
    await expect(summary.getByRole("cell").nth(1)).toHaveText("+28");
    expect(await table.evaluate((el) => el.getBoundingClientRect().right)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
    const score = runners.getByRole("link", { name: "40–47" });
    const shots = `e2e/screenshots/${info.project.name}`;
    await page.evaluate(() => document.fonts.ready);
    await section.screenshot({ path: `${shots}/49-common-opponents.png`, animations: "disabled" });
    if (isDesktop(info)) {
      await score.hover();
      await section.screenshot({ path: `${shots}/49b-hover-common-opponents.png`, animations: "disabled" });
    }
    await score.click();
    await expect(page).toHaveURL(new RegExp(`/match/${SERIES}/${PLAYED_GAME}$`));
  });

  test("unknown game in a known series", async ({ page }) => {
    await page.goto(`/match/${SERIES}/1`);
    await expect(page.getByText("Page introuvable.")).toBeVisible();
  });
});

test.describe("competition calendar", () => {
  test("series page offers the series feed", async ({ page }, info) => {
    await page.goto(`/series/${SERIES}`);
    await expect(page.getByTestId("calendar-default")).toHaveAttribute("href", new RegExp(`^webcal://.+/ics/series/${SERIES}\\.ics\\?lang=fr$`));
    await page.locator(".calendar-card").screenshot({ path: `e2e/screenshots/${info.project.name}/47-series-calendar.png` });
  });

  test("header shows the AWBB logo", async ({ page }) => {
    await page.goto("/clubs");
    const img = page.locator(".brand-logo");
    await expect(img).toBeVisible();
    expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  });
});
