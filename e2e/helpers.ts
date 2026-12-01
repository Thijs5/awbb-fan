import { type Page, type TestInfo, test as base, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";

/** Data in fixtures/ was recorded on this day; freeze "now" so upcoming/results split is stable. */
export const NOW = new Date("2026-11-30T10:00:00+01:00");
export const CLUB = 1223; // CRBB The Runners
export const TEAM = 51626; // P3D CRBB The Runners B
export const SERIES = 6291; // P3 Dames A

export const test = base.extend<{ fav: number | number[] | null }>({
  /** Favourite club(s) to start with. */
  fav: [null, { option: true }],
  page: async ({ page, fav }, use) => {
    await page.clock.setFixedTime(NOW);
    await page.route("https://tile.openstreetmap.org/**", (route) =>
      route.fulfill({ path: "e2e/fixtures/venue-tile.svg", contentType: "image/svg+xml" }));
    const ids = fav === null ? [] : Array.isArray(fav) ? fav : [fav];
    await page.addInitScript((ids) => {
      if (ids.length && !localStorage.getItem("favouriteClubs")) localStorage.setItem("favouriteClubs", JSON.stringify(ids));
    }, ids);
    await use(page);
  },
});
export { expect };

export const isDesktop = (info: TestInfo) => info.project.name === "desktop";

export const settingsTrigger = (page: Page) => page.locator(".topbar").getByTestId("settings-trigger");

export async function chooseLanguage(page: Page, language: "FR" | "NL" | "EN") {
  await settingsTrigger(page).click();
  await page.locator(".topbar").getByRole("button", { name: language, exact: true }).click();
}

/** Saves a screenshot to e2e/screenshots/<project>/<name>.png for visual review. */
export async function shot(page: Page, info: TestInfo, name: string, opts: { fullPage?: boolean } = {}) {
  // Content is ready when no loading spinner is left and fonts are in.
  await page.locator(".spinner").first().waitFor({ state: "detached" });
  await page.evaluate(() => document.fonts.ready);
  // full-page shots: load lazy logos below the fold too, then let them settle
  await page.evaluate(() => document.querySelectorAll("img[loading=lazy]").forEach((i) => ((i as HTMLImageElement).loading = "eager")));
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  // Full-page shots freeze fixed elements at the first viewport; pin the tab bar
  // to the end of the page instead, where a user scrolling down sees it.
  if (opts.fullPage ?? true) {
    await page.addStyleTag({ content: "body{position:relative} .tabbar{position:absolute!important}" });
  }
  const dir = `e2e/screenshots/${info.project.name}`;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage: opts.fullPage ?? true, animations: "disabled" });
}
