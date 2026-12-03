import { CLUB, SERIES, TEAM, expect, isDesktop, shot, test } from "./helpers";

test.use({ fav: CLUB });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ clubId, teamId }) => {
    localStorage.setItem("lang", "en");
    if (!localStorage.getItem("favouriteTeams")) {
      localStorage.setItem("favouriteTeams", JSON.stringify([
        { seasonId: 75, teamId, clubId, label: "P3D CRBB The Runners B" },
      ]));
    }
  }, { clubId: CLUB, teamId: TEAM });
});

test("edits favourites, keeps overlapping games, and persists both settings", async ({ page }, info) => {
  await page.goto("/");
  const games = page.getByRole("region", { name: "Games", exact: true });
  const gameCards = games.getByTestId("game");
  const sharedGame = games.locator(`[href="/match/${SERIES}/470426"]`);
  const dialog = page.getByRole("dialog", { name: "Favourite settings" });
  const alias = dialog.getByRole("textbox", { name: "Alias" });
  const showGames = dialog.getByRole("switch", { name: "Show in favourite games" });
  const save = dialog.getByRole("button", { name: "Save" });
  const clubSettings = page.getByRole("button", { name: "Settings for CRBB The Runners" });
  await expect(sharedGame).toHaveCount(1);
  await expect.poll(() => gameCards.count()).toBeGreaterThan(1);
  const initialGameCount = await gameCards.count();

  await clubSettings.scrollIntoViewIfNeeded();
  if (isDesktop(info)) {
    await clubSettings.hover();
    await shot(page, info, "64-hover-favourite-settings", { fullPage: false });
  }
  await clubSettings.press("Enter");
  await expect(showGames).toBeChecked();
  await expect(alias).toBeEmpty();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  const viewport = page.viewportSize()!;
  if (isDesktop(info)) {
    expect((await dialog.boundingBox())!.width).toBeLessThan(viewport.width);
  } else {
    expect(await dialog.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
    await expect(save).toBeInViewport({ ratio: 1 });
  }
  await shot(page, info, "64-favourite-settings-open", { fullPage: false });
  await alias.fill("  Forest Basket  ");
  await showGames.uncheck();
  await shot(page, info, "64b-favourite-settings-draft", { fullPage: false });
  await save.click();
  const renamedClubSettings = page.getByRole("button", { name: "Settings for Forest Basket", exact: true });
  await expect(renamedClubSettings).toBeFocused();
  await expect(page.getByTestId("favourite-club")).toContainText("Games off");
  await expect(gameCards).toHaveCount(1);
  await expect(sharedGame).toHaveCount(1);
  await expect(gameCards.first()).toContainText("Forest Basket B");

  const teamSettings = page.getByRole("button", { name: "Settings for P3D Forest Basket B" });
  await teamSettings.click();
  await alias.fill("Sunday Squad");
  await save.click();
  await expect(page.getByTestId("favourite-team")).toContainText("Sunday Squad");
  await expect(gameCards.first()).toContainText("Sunday Squad");
  await expect(sharedGame).toHaveAccessibleName(/Sunday Squad/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(await page.evaluate(() => innerWidth));
  await page.evaluate(() => scrollTo(0, 0));
  await shot(page, info, "64c-favourite-settings-saved");

  const requests: string[] = [];
  page.on("request", (request) => requests.push(new URL(request.url()).pathname));
  await page.reload();
  await expect(gameCards).toHaveCount(1);
  await expect(page.getByTestId("favourite-club")).toContainText("Forest Basket");
  expect(requests).not.toContain(`/api/clubs/${CLUB}`);

  const renamedTeamSettings = page.getByRole("button", { name: "Settings for Sunday Squad" });
  await renamedTeamSettings.click();
  await expect(alias).toHaveValue("Sunday Squad");
  await alias.fill("Discarded");
  await showGames.uncheck();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(gameCards).toHaveCount(1);
  await renamedTeamSettings.click();
  await expect(alias).toHaveValue("Sunday Squad");
  await expect(showGames).toBeChecked();
  await showGames.uncheck();
  await save.click();
  await expect(games).toContainText("Games are off for all favourites.");
  await expect(gameCards).toHaveCount(0);
  await expect(page.getByTestId("favourite-team")).toContainText("Games off");
  await page.evaluate(() => scrollTo(0, 0));
  await shot(page, info, "64d-favourite-games-off");

  await renamedClubSettings.click();
  await expect(showGames).not.toBeChecked();
  await showGames.check();
  await save.click();
  await expect(gameCards).toHaveCount(initialGameCount);
  await expect(sharedGame).toHaveCount(1);
  await expect(sharedGame).toHaveAccessibleName(/Sunday Squad/);
  await sharedGame.locator(".chevron").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Sunday Squad/);
  await expect(page.getByTestId("scoreboard").getByRole("link", { name: "Sunday Squad", exact: true })).toBeVisible();
  await page.goBack();
  await renamedTeamSettings.click();
  await alias.fill(" ");
  await save.click();
  await expect(page.getByTestId("favourite-team")).toContainText("P3D Forest Basket B");
  await expect(page.getByTestId("favourite-team")).toContainText("Games off");
  await page.getByRole("button", { name: "Favourite team P3D Forest Basket B" }).click();
  await expect(page.getByTestId("favourite-team")).toHaveCount(0);
  expect(await page.evaluate((teamId) => JSON.parse(localStorage.getItem("favouriteSettings")!)[`team-75-${teamId}`], TEAM)).toBeUndefined();
});

test("uses aliases on the directory, team pages and both standings views", async ({ page }, info) => {
  await page.addInitScript(({ clubId, teamId }) => {
    localStorage.setItem("favouriteSettings", JSON.stringify({
      [`club-${clubId}`]: { alias: "Forest Basket", includeGames: true },
      [`team-75-${teamId}`]: { alias: "Sunday Squad", includeGames: false },
    }));
  }, { clubId: CLUB, teamId: TEAM });
  await page.goto("/clubs?q=Forest%20Basket");
  const club = page.getByTestId("club-row").filter({ hasText: "Forest Basket" });
  await expect(club).toHaveCount(1);
  await club.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Forest Basket");
  await page.getByRole("tab", { name: /^Teams/ }).click();
  const team = page.getByRole("link", { name: /^Sunday Squad/ });
  await team.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sunday Squad");
  await expect(page.getByTestId("team-club")).toContainText("Forest Basket");
  const row = page.locator("tr.is-ours");
  await expect(row.getByRole("link", { name: "Sunday Squad" })).toBeVisible();
  await shot(page, info, "65-favourite-alias-standings", { fullPage: false });
  await page.getByRole("button", { name: "Statistics", exact: true }).click();
  await expect(row.getByRole("link", { name: "Sunday Squad" })).toBeVisible();
  await shot(page, info, "65b-favourite-alias-statistics", { fullPage: false });
  await page.getByRole("tab", { name: /^Results/ }).click();
  await expect(page.getByTestId("game").first()).toBeVisible();

  await page.goto("/search?q=crbb");
  await expect(page.getByTestId("search-result").filter({ hasText: "Forest Basket" })).toHaveCount(1);
});
