import { mkdirSync } from "node:fs";
import { expect, isDesktop, test } from "./helpers";

test("the component gallery uses interactive examples and the app theme", async ({ page, context }, info) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const apiRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/")) apiRequests.push(request.url());
  });
  await page.goto("/components");
  await expect(page.getByRole("heading", { name: "Galerie de composants" })).toBeVisible();
  const gallery = page.locator(".component-gallery");
  const search = gallery.getByRole("searchbox");
  await search.fill("Forest");
  await expect(search).toHaveValue("Forest");

  const controls = gallery.getByRole("region", { name: "Contrôles" });
  const singleFilter = controls.getByRole("group").first();
  await singleFilter.getByRole("button", { name: "Liège" }).click();
  await expect(singleFilter.getByRole("button", { name: "Liège" })).toHaveAttribute("aria-pressed", "true");
  const multiFilter = controls.getByRole("group").nth(1);
  await multiFilter.getByRole("button", { name: "Liège" }).click();
  await expect(multiFilter.getByRole("button", { name: "Bxl-BW" })).toHaveAttribute("aria-pressed", "true");
  await expect(multiFilter.getByRole("button", { name: "Liège" })).toHaveAttribute("aria-pressed", "true");
  await gallery.getByRole("tab", { name: /À venir/ }).click();
  await expect(gallery.getByRole("tab", { name: /À venir/ })).toHaveAttribute("aria-selected", "true");
  await controls.getByTestId("set-favourite").click();
  await expect(controls.getByTestId("fav-badge")).toBeVisible();
  const teamFavourite = gallery.getByRole("region", { name: "Équipe", exact: true });
  await teamFavourite.getByTestId("set-favourite").click();
  await expect(teamFavourite.getByTestId("fav-badge")).toHaveText("Équipe suivie");

  const shots = `e2e/screenshots/${info.project.name}`;
  const sectionShot = { animations: "disabled", style: ".topbar,.tabbar{visibility:hidden!important}" } as const;
  mkdirSync(shots, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: `${shots}/70-component-gallery.png`, animations: "disabled" });
  if (isDesktop(info)) {
    const directory = gallery.getByRole("region", { name: "Annuaire" });
    await directory.scrollIntoViewIfNeeded();
    await gallery.getByTestId("component-club-row").hover();
    await directory.screenshot({ ...sectionShot, path: `${shots}/70b-hover-component-row.png` });
  }

  const games = gallery.getByRole("region", { name: "Matchs" });
  await expect(games.getByTestId("game")).toHaveCount(2);
  await games.getByRole("button").click();
  await expect(games.getByTestId("game")).toHaveCount(3);
  await games.screenshot({ ...sectionShot, path: `${shots}/71-component-game-cards.png` });

  const copy = gallery.getByTestId("copy-link");
  await expect(copy).toHaveCount(2);
  await copy.first().click();
  await expect(copy.first()).toHaveText("Lien copié");
  await expect(copy.last()).toHaveText("Copier le lien");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("/ics/series/6291.ics?lang=fr");
  const calendars = gallery.getByRole("region", { name: "Abonnements au calendrier" });
  await calendars.getByTestId("subscribe").first().click();
  await expect(calendars.getByRole("link", { name: "Google Agenda" })).toBeVisible();
  await calendars.screenshot({
    ...sectionShot, path: `${shots}/73-component-calendars.png`,
  });

  const states = gallery.getByRole("region", { name: "États" });
  await states.getByRole("button", { name: "Réessayer" }).click();
  await expect(states.getByTestId("component-retry-result")).toHaveText(/RBC Auderghem/);

  await page.getByRole("button", { name: "Mode sombre" }).click();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(19, 20, 22)");
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: `${shots}/72-component-gallery-dark.png`, animations: "disabled" });
  await gallery.getByRole("region", { name: "Résultats", exact: true }).screenshot({
    ...sectionShot, path: `${shots}/74-component-compact-results-dark.png`,
  });
  expect(apiRequests).toEqual([]);
});
