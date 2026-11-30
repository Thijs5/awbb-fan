import { CLUB, SERIES, TEAM, expect, isDesktop, shot, test } from "./helpers";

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
    await expect(page.getByTestId("game").first()).toBeVisible();
    await expect(page.getByTestId("subscribe")).toHaveAttribute("href", new RegExp(`/ics/team/${OPPONENT_TEAM}\\.ics`));
    await shot(page, info, "41-team-upcoming");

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
    await expect(first.locator(".team-result-meta")).toContainText("Extérieur");
    await expect(first.locator(".team-result-score")).toContainText("36–49");
    await expect(first.getByRole("link", { name: "P3D A" })).toHaveAttribute("href", `/series/${SERIES}`);
    const home = list.getByTestId("game").filter({ hasText: "CRBB The Runners B" });
    await expect(home.locator(".team-result-meta")).toContainText("Domicile");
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

  test("previous meeting is shown on game cards", async ({ page }, info) => {
    await page.goto(`/series/${SERIES}?view=upcoming`);
    const prev = page.getByTestId("previous-meeting").first();
    await expect(prev).toBeVisible();
    await expect(prev).toContainText(/Précédent .+ · \d+–\d+/);
    await shot(page, info, "44-previous-meeting", { fullPage: false });
  });
});

test.describe("match page", () => {
  test.use({ fav: CLUB });

  test("tapping a card opens the match", async ({ page }) => {
    await page.goto(`/series/${SERIES}?view=upcoming`);
    // tap the card itself (not a team name or the venue)
    await page.getByTestId("game").first().click({ position: { x: 20, y: 20 } });
    await expect(page).toHaveURL(new RegExp(`/match/${SERIES}/\\d+$`));
    await expect(page.getByTestId("scoreboard")).toBeVisible();
  });

  test("upcoming match: kits, venue, head to head", async ({ page }, info) => {
    await page.goto(`/match/${SERIES}/${UPCOMING_GAME}`);
    const board = page.getByTestId("scoreboard");
    await expect(board).toContainText("RBC Auderghem");
    await expect(board).toContainText("17:00");
    await expect(page.getByTestId("directions")).toHaveAttribute("href", /google\.com\/maps/);
    await expect(page.locator(".kit .swatch-purple").first()).toBeVisible();
    // earlier result (57–44) and the later return game
    const h2h = page.getByTestId("head-to-head").getByTestId("game");
    await expect(h2h).toHaveCount(2);
    await expect(h2h.first()).toContainText("57");
    await shot(page, info, "45-match-upcoming");
    if (isDesktop(info)) {
      await page.getByTestId("directions").hover();
      await shot(page, info, "45b-hover-directions", { fullPage: false });
    }
  });

  test("played match shows the score", async ({ page }, info) => {
    await page.goto(`/match/${SERIES}/${PLAYED_GAME}`);
    await expect(page.locator(".board-score")).toHaveText(/40\s*–\s*47/);
    await shot(page, info, "46-match-result", { fullPage: false });
    await page.locator(".board-team").first().click();
    await expect(page).toHaveURL(new RegExp(`/team/${OPPONENT_TEAM}$`));
  });

  test("unknown game in a known series", async ({ page }) => {
    await page.goto(`/match/${SERIES}/1`);
    await expect(page.getByText("Page introuvable.")).toBeVisible();
  });
});

test.describe("competition calendar", () => {
  test("series page offers the series feed", async ({ page }, info) => {
    await page.goto(`/series/${SERIES}`);
    await expect(page.getByTestId("subscribe")).toHaveAttribute("href", new RegExp(`^webcal://.+/ics/series/${SERIES}\\.ics\\?lang=fr$`));
    await page.locator(".calendar-card").screenshot({ path: `e2e/screenshots/${info.project.name}/47-series-calendar.png` });
  });

  test("header shows the AWBB logo", async ({ page }) => {
    await page.goto("/clubs");
    const img = page.locator(".brand-logo");
    await expect(img).toBeVisible();
    expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  });
});
