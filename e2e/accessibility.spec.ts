import type { ClubDetail } from "../shared/types";
import { CLUB, SERIES, TEAM, expect, isDesktop, shot, test } from "./helpers";

test("skip navigation and keep search focus while the directory updates", async ({ page }, info) => {
  await page.goto("/clubs");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Sauter au contenu principal" });
  await expect(skip).toBeFocused();
  await shot(page, info, "80-skip-navigation", { fullPage: false });
  await page.keyboard.press("Enter");
  const main = page.getByRole("main");
  await expect(main).toBeFocused();
  await expect(main).toHaveCSS("outline-style", "none");
  await page.keyboard.press("Tab");
  const search = page.getByRole("searchbox");
  await expect(search).toBeFocused();
  await search.fill("auderghem");
  await expect(page.getByRole("status")).toHaveText("1 résultat");
  await expect(search).toBeFocused();
  await page.getByTestId("club-row").click();
  await expect(main).toBeFocused();
  await page.goBack();
  await expect(main).toBeFocused();
});

test("keyboard route changes focus the page without outlining the whole page", async ({ page }, info) => {
  await page.goto("/components");
  const nav = page.locator(isDesktop(info) ? ".topnav" : ".tabbar");
  const home = nav.getByRole("link", { name: "Favoris", exact: true });
  await home.press("Enter");
  const main = page.getByRole("main");
  await expect(page).toHaveURL("/");
  await expect(main).toBeFocused();
  await expect(main).toHaveCSS("outline-style", "none");
  await shot(page, info, "route-focus-without-border", { fullPage: false });
  await page.keyboard.press("Tab");
  const add = main.getByRole("link", { name: "Ajouter mon premier favori" });
  await expect(add).toBeFocused();
  await expect(add).toHaveCSS("outline-style", "solid");
  if (isDesktop(info)) {
    await home.hover();
    await shot(page, info, "route-navigation-hover", { fullPage: false });
  }
});

test("keyboard users can move between tabs and activate the intended panel", async ({ page }, info) => {
  await page.goto(`/club/${CLUB}?view=upcoming`);
  const tabs = page.getByRole("tablist");
  const upcoming = tabs.getByRole("tab", { name: /À venir/ });
  const results = tabs.getByRole("tab", { name: /Résultats/ });
  const teams = tabs.getByRole("tab", { name: /Équipes/ });
  await upcoming.focus();
  await page.keyboard.press("ArrowRight");
  await expect(results).toBeFocused();
  await expect(upcoming).toHaveAttribute("aria-selected", "true");
  await expect(tabs.locator('[tabindex="0"]')).toHaveCount(1);
  await page.keyboard.press("End");
  await expect(teams).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(upcoming).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await expect(results).toHaveAttribute("aria-selected", "true");
  await expect(page).toHaveURL(/view=results/);
  const panel = page.getByRole("tabpanel", { name: /Résultats/ });
  await expect(panel).toBeVisible();
  await expect(results).toHaveAttribute("aria-controls", (await panel.getAttribute("id"))!);
  await expect(page.getByRole("tabpanel", { name: /À venir/ })).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(panel).toBeFocused();
  await shot(page, info, "81-keyboard-tabs", { fullPage: false });
  if (isDesktop(info)) {
    await teams.hover();
    await shot(page, info, "81b-hover-tab", { fullPage: false });
  }
});

test("an empty team filter announces zero and preserves the upcoming view", async ({ page }) => {
  await page.route(`**/api/clubs/${CLUB}`, async (route) => {
    const response = await route.fetch();
    const detail: ClubDetail = await response.json();
    detail.games = detail.games.filter((game) =>
      game.status === "played" || game.date < "2026-11-30" || (game.home.teamId !== TEAM && game.away.teamId !== TEAM),
    );
    await route.fulfill({ response, json: detail });
  });
  await page.goto(`/club/${CLUB}`);
  const chip = page.getByRole("button", { name: "P3D B", exact: true });
  await chip.focus();
  await page.keyboard.press("Space");
  await expect(chip).toBeFocused();
  await expect(page.getByRole("tab", { name: /À venir/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("status").filter({ hasText: "0 résultats" })).toBeAttached();
  await expect(page.getByRole("tabpanel", { name: /À venir/ })).toContainText("Pas de matchs à venir");
});

test("standings expose row headers and all columns without making the page scroll sideways", async ({ page }, info) => {
  if (!isDesktop(info)) await page.setViewportSize({ width: 320, height: 844 });
  await page.goto(`/series/${SERIES}`);
  const table = page.getByRole("table", { name: "Classement" });
  await expect(table.getByRole("rowheader", { name: "CRBB The Runners B" })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Différence de points" })).toBeVisible();
  await expect(table.getByRole("img", { name: /Victoire|Défaite|Match nul/ }).first()).toBeVisible();
  const scroll = page.getByRole("region", { name: "Classement", exact: true });
  if (!isDesktop(info)) {
    expect(await scroll.evaluate((el) => el.scrollWidth)).toBeGreaterThan(await scroll.evaluate((el) => el.clientWidth));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await scroll.focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => scroll.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  }
  await shot(page, info, "82-accessible-standings", { fullPage: false });
});

test("loading indicator remains static with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let release!: () => void;
  const hold = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/api/series/${SERIES}`, async (route) => {
    await hold;
    await route.continue();
  });
  try {
    await page.goto(`/series/${SERIES}`);
    await expect(page.locator(".spinner")).toHaveCSS("animation-name", "none");
    await expect(page.getByRole("status")).toHaveText("Chargement…");
  } finally {
    release();
  }
  await expect(page.getByRole("table", { name: "Classement" })).toBeVisible();
});
