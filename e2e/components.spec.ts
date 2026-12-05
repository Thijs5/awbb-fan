import { mkdirSync } from "node:fs";
import { chooseLanguage, expect, isDesktop, settingsTrigger, test } from "./helpers";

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
  const achievementSwitch = controls.getByRole("group", { name: "Vue des distinctions" });
  await expect(achievementSwitch.getByRole("button", { name: "Points forts" })).toHaveAttribute("aria-pressed", "true");
  await achievementSwitch.getByRole("button", { name: "Points faibles" }).press("Space");
  await expect(achievementSwitch.getByRole("button", { name: "Points faibles" })).toHaveAttribute("aria-pressed", "true");
  const directory = gallery.getByRole("region", { name: "Annuaire" });
  const clubFavourite = directory.getByTestId("favourite-toggle");
  await clubFavourite.click();
  await expect(clubFavourite).toHaveAttribute("aria-pressed", "true");
  const teamFavourite = gallery.getByRole("region", { name: "Équipe", exact: true });
  await teamFavourite.getByTestId("favourite-toggle").click();
  await expect(teamFavourite.getByTestId("favourite-toggle")).toHaveAttribute("aria-pressed", "true");

  const shots = `e2e/screenshots/${info.project.name}`;
  const sectionShot = { animations: "disabled", style: ".topbar,.tabbar{visibility:hidden!important}" } as const;
  mkdirSync(shots, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: `${shots}/70-component-gallery.png`, animations: "disabled" });
  if (isDesktop(info)) await achievementSwitch.getByRole("button", { name: "Points forts" }).hover();
  await controls.screenshot({ ...sectionShot, path: `${shots}/70c-component-controls.png` });
  if (isDesktop(info)) {
    await directory.scrollIntoViewIfNeeded();
    await gallery.getByTestId("component-club-row").hover();
    await directory.screenshot({ ...sectionShot, path: `${shots}/70b-hover-component-row.png` });
  }

  const games = gallery.getByRole("region", { name: "Matchs", exact: true });
  await expect(games.getByTestId("game")).toHaveCount(2);
  await games.getByRole("button").click();
  await expect(games.getByTestId("game")).toHaveCount(3);
  await expect(games.getByTestId("game").nth(2).locator(".game-link")).toBeFocused();
  await games.screenshot({ ...sectionShot, path: `${shots}/71-component-game-cards.png` });

  const week = gallery.getByRole("region", { name: "Semaine des matchs", exact: true });
  await expect(week.getByTestId("game")).toHaveCount(2);
  await expect(week.getByTestId("game").last().getByRole("img", { name: /^Forme récente/ })).toHaveCount(2);
  const nextWeek = week.getByRole("button", { name: "Semaine suivante" });
  await nextWeek.press("Enter");
  await expect(nextWeek).toBeFocused();
  await expect(week.getByText("Aucun match des favoris cette semaine.")).toBeVisible();
  await week.getByRole("button", { name: "Afficher la semaine en cours" }).click();
  await expect(week.getByTestId("game")).toHaveCount(2);

  const recent = gallery.getByRole("region", { name: "Forme récente", exact: true });
  const longName = recent.getByRole("link", { name: "RBC Auderghem Saint-Julien Seniors A", exact: true });
  await expect(longName).toBeVisible();
  const recentForms = recent.getByRole("img", { name: /^Forme récente/ });
  await expect(recentForms).toHaveCount(2);
  for (const form of await recentForms.all()) await expect(form.locator(".form-mark")).toHaveCount(5);
  await recent.screenshot({ ...sectionShot, path: `${shots}/78-component-recent-form.png` });
  if (isDesktop(info)) {
    await longName.hover();
    await recent.screenshot({ ...sectionShot, path: `${shots}/78b-hover-recent-form-team.png` });
  }

  const copy = gallery.getByTestId("copy-link");
  await expect(copy).toHaveCount(3);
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

  await gallery.getByTestId("settings-trigger").click();
  await gallery.getByRole("button", { name: "Sombre", exact: true }).click();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(19, 20, 22)");
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: `${shots}/72-component-gallery-dark.png`, animations: "disabled" });
  await gallery.getByRole("region", { name: "Résultats", exact: true }).screenshot({
    ...sectionShot, path: `${shots}/74-component-compact-results-dark.png`,
  });
  const competition = controls.getByTestId("competition-filter");
  await competition.click();
  const dialog = page.getByRole("dialog", { name: "Compétitions" });
  const options = dialog.getByRole("checkbox");
  const showAll = dialog.getByRole("button", { name: "Voir tout", exact: true });
  if (!isDesktop(info)) expect(await dialog.boundingBox()).toEqual({ x: 0, y: 0, ...page.viewportSize()! });
  await expect(options).toHaveCount(3);
  await expect(showAll).toBeVisible();
  for (const option of await options.all()) await option.check();
  await expect(showAll).toBeVisible();
  await page.screenshot({ path: `${shots}/77-component-competition-dialog-dark.png`, animations: "disabled" });
  await showAll.click();
  await expect(competition).toBeFocused();
  await expect(page).not.toHaveURL(/series=/);
  expect(apiRequests).toEqual([]);
});

test("the component gallery shows compact and grouped team schedules", async ({ page }, info) => {
  await page.goto("/components");
  const schedule = page.getByRole("region", { name: "À venir", exact: true });
  const fixtures = schedule.getByRole("list", { name: "À venir" });
  await expect(fixtures.getByTestId("game")).toHaveCount(2);
  const first = fixtures.getByTestId("game").first();
  await expect(first.getByRole("img", { name: /^Forme récente/ })).toHaveCount(1);
  const form = first.locator(".team-game-opponent").getByRole("img", { name: /^Forme récente/ });
  await expect(form.locator(".form-mark")).toHaveText(["V", "V", "D", "V", "D"]);
  const postponed = fixtures.getByTestId("game").last();
  await expect(postponed.locator(".tag-warn")).toBeVisible();
  await expect(postponed.locator("time")).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
  const shots = `e2e/screenshots/${info.project.name}`;
  mkdirSync(shots, { recursive: true });
  await schedule.screenshot({
    path: `${shots}/75-component-team-schedule.png`,
    animations: "disabled",
    style: ".topbar,.tabbar{visibility:hidden!important}",
  });
  await schedule.getByRole("button", { name: "Par date" }).click();
  await expect(schedule.locator(".day-heading")).toHaveCount(2);
  for (const [language, layout, compact, grouped] of [
    ["NL", "Weergave van de kalender", "Compacte lijst", "Op datum"],
    ["EN", "Schedule layout", "Compact list", "By date"],
  ] as const) {
    await chooseLanguage(page, language);
    const control = page.getByRole("group", { name: layout });
    const compactChoice = control.getByRole("button", { name: compact });
    const groupedChoice = control.getByRole("button", { name: grouped });
    await expect(compactChoice).toBeVisible();
    await expect(compactChoice).toHaveAttribute("title", compact);
    await expect(groupedChoice).toHaveAttribute("title", grouped);
    await expect(groupedChoice).toHaveAttribute("aria-pressed", "true");
    await expect(groupedChoice).toHaveCSS("width", "44px");
    await expect(groupedChoice).toHaveCSS("height", "44px");
    const fits = await control.evaluate((element) => element.scrollWidth <= element.clientWidth);
    expect(fits).toBe(true);
  }
  await settingsTrigger(page).click();
  await page.locator(".topbar").getByRole("button", { name: "Dark", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("group", { name: "Schedule layout" }).screenshot({
    path: `${shots}/76-component-layout-switch-dark.png`,
    animations: "disabled",
    style: ".topbar,.tabbar{visibility:hidden!important}",
  });
});
