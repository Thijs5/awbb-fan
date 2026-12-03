import type { Locator } from "@playwright/test";
import type { Game, SeriesDetail } from "../shared/types";
import { chooseLanguage, expect, isDesktop, SERIES, shot, test } from "./helpers";

const matchId = 470352;

function tableLayout(table: Locator) {
  return table.evaluate((element: HTMLTableElement) => {
    const header = element.tHead!.getBoundingClientRect();
    const team = element.tBodies[0].rows[0].cells[1].getBoundingClientRect();
    return {
      headerTop: Math.round(header.top),
      headerHeight: Math.round(header.height),
      teamLeft: Math.round(team.left),
      teamWidth: Math.round(team.width),
      firstRowTop: Math.round(team.top),
    };
  });
}

test("series and matchup averages use eligible scores and retain official records", async ({ page }) => {
  await page.route(`**/api/series/${SERIES}`, async (route) => {
    const response = await route.fetch();
    const detail: SeriesDetail = await response.json();
    const match = detail.games.find((game) => game.id === matchId)!;
    const valid: Game = {
      ...match, id: 1, date: "2026-10-25", status: "played",
      home: { ...match.home, score: 70, forfeit: false },
      away: { ...match.away, score: 60, forfeit: false },
    };
    detail.games = [
      match, valid, valid,
      { ...valid, id: 2, home: { ...valid.home, score: 99, forfeit: true } },
      { ...valid, id: 3, away: { ...valid.away, score: null } },
      { ...valid, id: 4, seriesId: SERIES + 1 },
      { ...valid, id: 5, date: "2027-02-01", home: { ...valid.home, score: 64 } },
    ];
    await route.fulfill({ response, json: detail });
  });

  await page.goto(`/series/${SERIES}?table=stats`);
  const section = page.getByRole("table", { name: "Statistiques de la série" });
  const leader = section.getByRole("row").filter({ hasText: "Genappe Lothier" });
  await expect(leader.getByRole("cell")).toHaveText(["1", "0", "–", "–", /71,4\s?%/, "–"]);
  await expect(leader.getByRole("rowheader")).toContainText("1 forfait");
  const auderghem = section.getByRole("row").filter({ hasText: "RBC Auderghem" });
  await expect(auderghem.getByRole("cell")).toHaveText(["6", "2", "+7", "67 / 60", /40\s?%/, "0"]);
  const awards = page.getByRole("region", { name: "Distinctions de la série" });
  await expect(awards.getByRole("heading", { name: "Meilleure attaque" })).toHaveCount(0);
  await expect(awards.getByRole("heading", { name: "Plus longue série de victoires" })).toHaveCount(0);
  await expect(awards).toContainText("70–60");
  await page.goto(`/match/${SERIES}/${matchId}`);
  const stats = page.getByRole("table", { name: "Comparaison avant le match" });
  await expect(stats.getByRole("columnheader")).toHaveText(["RBC Auderghem", "RBC Éclair B"]);
  await expect(stats.getByRole("row").filter({ hasText: "Écart moyen" }).getByRole("cell")).toHaveText(["+10", "−10"]);
  await expect(stats.getByRole("row").filter({ hasText: /^Matchs/ }).getByRole("cell")).toHaveText(["1", "1"]);
  await expect(stats.locator("tbody strong")).toHaveText(["+10", "70", "60"]);
  await expect(stats.locator("tbody strong").first()).toHaveCSS("font-weight", "700");
  await expect(page.getByTestId("scoreboard").locator(".board-context .form").first()).toBeVisible();
});

test("series statistics and pre-match comparison fit phone and desktop layouts", async ({ page }, info) => {
  await page.goto(`/series/${SERIES}`);
  const switcher = page.getByRole("group", { name: "Type de tableau" });
  const standings = switcher.getByRole("button", { name: "Classement" });
  const statistics = switcher.getByRole("button", { name: "Statistiques" });
  await expect(standings).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Classement", exact: true })).toBeVisible();
  const official = page.getByRole("table", { name: "Classement", exact: true });
  await shot(page, info, "85a-series-standings", { fullPage: false });
  const officialLayout = await tableLayout(official);
  const switcherPosition = await switcher.boundingBox();
  await statistics.click();
  await expect(statistics).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Statistiques de la série" })).toBeVisible();
  await expect(page).toHaveURL(/table=stats/);
  const section = page.getByRole("table", { name: "Statistiques de la série" });
  await expect(official).toHaveCount(0);
  expect(await tableLayout(section)).toEqual(officialLayout);
  expect(await switcher.boundingBox()).toEqual(switcherPosition);
  const overview = page.getByRole("button", { name: "Statistiques de la série" });
  await overview.click();
  const overviewDialog = page.getByRole("dialog", { name: "Statistiques de la série" });
  await expect(overviewDialog).toContainText("Moyennes par match");
  await overviewDialog.getByRole("button", { name: "Fermer" }).click();
  await expect(overview).toBeFocused();
  await expect(section.getByRole("rowheader", { name: /Genappe Lothier/ }).locator("club-logo")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(await page.evaluate(() => innerWidth));
  await shot(page, info, "85-series-stats", { fullPage: false });

  const help = section.getByRole("button", { name: "Aide : Écart moyen" });
  if (isDesktop(info)) {
    await help.hover();
    await shot(page, info, "85b-hover-series-stats", { fullPage: false });
    await help.press("Enter");
  } else {
    await help.tap();
  }
  const dialog = page.getByRole("dialog", { name: "Écart moyen" });
  await expect(dialog).toContainText("divisé par le nombre de matchs");
  await expect(dialog.getByRole("button", { name: "Fermer" })).toBeFocused();
  if (!isDesktop(info)) expect(await dialog.boundingBox()).toEqual({ x: 0, y: 0, ...page.viewportSize()! });
  await shot(page, info, "85c-column-help", { fullPage: false });
  if (isDesktop(info)) await page.keyboard.press("Escape");
  else await dialog.getByRole("button", { name: "Fermer" }).tap();
  await expect(dialog).toBeHidden();
  await expect(help).toBeFocused();
  await section.getByRole("button", { name: /Aide : Points de retard/ }).click();
  await expect(page.getByRole("dialog", { name: "Points de retard sur l’équipe précédente" })).toBeVisible();
  await page.keyboard.press("Escape");
  const awards = page.getByRole("region", { name: "Distinctions de la série" });
  for (const name of ["Meilleure attaque", "Meilleure défense", "Plus longue série de victoires", "Plus large victoire"]) {
    const heading = awards.getByRole("heading", { name });
    await expect(heading).toBeVisible();
    await expect(heading.locator('svg[aria-hidden="true"]')).toBeVisible();
  }
  await awards.scrollIntoViewIfNeeded();
  await shot(page, info, "87-series-achievements", { fullPage: false });
  if (isDesktop(info)) {
    await awards.getByRole("link").first().hover();
    await shot(page, info, "87b-hover-achievement-team", { fullPage: false });
  } else {
    await page.setViewportSize({ width: 320, height: 844 });
  }
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await awards.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(await page.evaluate(() => innerWidth));
  await shot(page, info, "87c-series-achievements-dark", { fullPage: false });
  const switcherAwards = awards.getByRole("group", { name: "Vue des distinctions" });
  const worst = switcherAwards.getByRole("button", { name: "Points faibles" });
  const best = switcherAwards.getByRole("button", { name: "Points forts" });
  await expect(best).toHaveAttribute("aria-pressed", "true");
  if (isDesktop(info)) await worst.press("Enter");
  else await worst.tap();
  await expect(worst).toHaveAttribute("aria-pressed", "true");
  if (isDesktop(info)) await expect(worst).toBeFocused();
  for (const name of ["Moins de points marqués", "Plus de points encaissés", "Plus longue série de défaites", "Plus lourde défaite"]) {
    await expect(awards.getByRole("heading", { name })).toBeVisible();
  }
  await expect(awards).toContainText("27–86");
  await awards.scrollIntoViewIfNeeded();
  await shot(page, info, "87d-inverse-achievements", { fullPage: false });
  const achievementHelp = awards.getByRole("button", { name: "Distinctions de la série" });
  await expect(awards.getByText(/Trois matchs minimum/)).toHaveCount(0);
  if (isDesktop(info)) {
    await achievementHelp.hover();
    await shot(page, info, "87e-hover-achievement-help", { fullPage: false });
    await achievementHelp.press("Enter");
  } else {
    await achievementHelp.tap();
  }
  const achievementDialog = page.getByRole("dialog", { name: "Distinctions de la série" });
  await expect(achievementDialog).toContainText("Trois matchs minimum");
  await shot(page, info, "87f-achievement-help", { fullPage: false });
  await achievementDialog.getByRole("button", { name: "Fermer" }).click();
  await expect(achievementDialog).toBeHidden();
  await expect(achievementHelp).toBeFocused();
  await expect(worst).toHaveAttribute("aria-pressed", "true");
  await best.click();
  await expect(awards.getByRole("heading", { name: "Meilleure attaque" })).toBeVisible();
  await page.emulateMedia({ colorScheme: "light" });
  if (!isDesktop(info)) await page.setViewportSize({ width: 390, height: 844 });
  await standings.click();
  await expect(standings).toHaveAttribute("aria-pressed", "true");
  await expect(section).toHaveCount(0);

  await page.goto(`/match/${SERIES}/${matchId}`);
  const stats = page.getByRole("region", { name: "Comparaison avant le match" });
  await stats.scrollIntoViewIfNeeded();
  await shot(page, info, "86-matchup-stats", { fullPage: false });
});

for (const { language, standings, statistics, title, scoringHelp } of [
  { language: "FR", standings: "Classement", statistics: "Statistiques", title: "Statistiques de la série", scoringHelp: /Points marqués et encaissés par match/ },
  { language: "NL", standings: "Rangschikking", statistics: "Statistieken", title: "Reeksstatistieken", scoringHelp: /Gescoorde punten en tegenpunten per wedstrijd/ },
  { language: "EN", standings: "Standings", statistics: "Statistics", title: "Series statistics", scoringHelp: /Points scored and allowed per game/ },
] as const) {
  test(`statistics column labels fit on one line in ${language}`, async ({ page }, info) => {
    await page.goto(`/series/${SERIES}`);
    await chooseLanguage(page, language);
    const official = page.getByRole("table", { name: standings, exact: true });
    await expect(official).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const officialLayout = await tableLayout(official);
    await page.getByRole("button", { name: statistics, exact: true }).click();
    const stats = page.getByRole("table", { name: title });
    await expect(stats).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await tableLayout(stats)).toEqual(officialLayout);
    const buttons = stats.getByRole("columnheader").getByRole("button");
    const overflowingLabels = await buttons.evaluateAll((elements) => elements.flatMap((button) => {
      const text = document.createRange();
      text.selectNodeContents(button);
      const lines = text.getClientRects();
      return lines.length === 1 && lines[0].width <= button.clientWidth ? [] : [button.textContent];
    }));
    expect(overflowingLabels).toEqual([]);
    if (isDesktop(info)) await stats.getByRole("button", { name: scoringHelp }).hover();
    await shot(page, info, `85d-series-stats-${language.toLowerCase()}`, { fullPage: false });
  });
}
