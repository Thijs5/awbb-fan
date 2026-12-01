import { CLUB, SERIES, TEAM, expect, isDesktop, shot, test } from "./helpers";

const AUDERGHEM = 1282;
const teamLabel = "P3D CRBB The Runners B";

test.describe("several favourite clubs", () => {
  test.use({ fav: [CLUB, AUDERGHEM] });

  test("home switches between favourite clubs", async ({ page }, info) => {
    await page.goto("/");
    const switcher = page.getByTestId("fav-switch");
    await expect(switcher.getByRole("link", { name: "CRBB The Runners" })).toHaveAttribute("aria-current", "page");
    await expect(switcher.getByRole("link", { name: "RBC Auderghem" })).toBeInViewport({ ratio: 1 });
    await expect(switcher.getByRole("link", { name: "Ajouter un club" })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("CRBB The Runners");
    await shot(page, info, "50-favourites-switcher", { fullPage: false });
    if (isDesktop(info)) {
      await switcher.getByRole("link", { name: "RBC Auderghem" }).hover();
      await shot(page, info, "50b-hover-switcher", { fullPage: false });
    }

    await switcher.getByRole("link", { name: "RBC Auderghem" }).click();
    await expect(page).toHaveURL(new RegExp(`\\?club=${AUDERGHEM}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("RBC Auderghem");
    await expect(switcher.getByRole("link", { name: "RBC Auderghem" })).toHaveAttribute("aria-current", "page");
  });

  test("standings highlight every favourite club", async ({ page }) => {
    await page.goto(`/series/${SERIES}`);
    await expect(page.locator("tr.is-ours")).toHaveCount(2);
  });

  test("a club can be removed from the favourites", async ({ page }) => {
    await page.goto(`/club/${AUDERGHEM}`);
    await page.getByTestId("remove-favourite").click();
    await expect(page.getByTestId("set-favourite")).toBeVisible();
    await page.goto("/");
    await expect(page.getByTestId("fav-switch")).toHaveCount(0); // one favourite left: no switcher
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("CRBB The Runners");
  });
});

test.describe("favourites storage", () => {
  test("an old single favourite is carried over", async ({ page }) => {
    await page.addInitScript((id) => {
      if (!localStorage.getItem("favouriteClubs")) localStorage.setItem("favouriteClub", String(id));
    }, CLUB);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("CRBB The Runners");
    expect(await page.evaluate(() => localStorage.getItem("favouriteClubs"))).toBe(`[${CLUB}]`);
  });

  test("adding a second club keeps the first", async ({ page }) => {
    await page.goto(`/club/${CLUB}`);
    await page.getByTestId("set-favourite").click();
    await page.goto(`/club/${AUDERGHEM}`);
    await page.getByTestId("set-favourite").click();
    await page.goto("/");
    await expect(page.getByTestId("fav-switch").getByRole("link")).toHaveCount(3); // 2 clubs + "add"
  });
});

test.describe("favourite teams", () => {
  test("save a team without its club, open it from Home and remove it after reload", async ({ page }, info) => {
    await page.goto(`/team/${TEAM}`);
    const save = page.getByRole("button", { name: "Ajouter l’équipe aux favoris" });
    await expect(save).toBeVisible();
    if (isDesktop(info)) {
      await save.hover();
      await shot(page, info, "53-hover-save-team", { fullPage: false });
    }
    await save.click();
    await expect(page.getByTestId("fav-badge")).toHaveText("Équipe suivie");
    const teamRequests: string[] = [];
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith("/api/teams/")) teamRequests.push(path);
    });
    await page.getByRole("link", { name: "Favoris", exact: true }).filter({ visible: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(teamLabel);
    await expect(page.getByRole("tab", { name: /À venir/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("link", { name: "Trouver des clubs et des équipes" })).toHaveAttribute("href", "/clubs");
    expect(teamRequests).toEqual([]);
    await shot(page, info, "54-team-only-favourite", { fullPage: false });
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(teamLabel);
    await page.getByTestId("remove-favourite").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Choisissez vos clubs");
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("favouriteTeams")!))).toEqual([]);
  });

  test("switch between a club and a team and load only the active view", async ({ page }, info) => {
    await page.goto(`/club/${CLUB}`);
    await page.getByTestId("set-favourite").click();
    await page.goto(`/team/${TEAM}`);
    await page.getByTestId("set-favourite").click();
    const requests: string[] = [];
    page.on("request", (request) => requests.push(new URL(request.url()).pathname));
    await page.goto("/");
    const switcher = page.getByTestId("fav-switch");
    const club = switcher.getByRole("link", { name: "CRBB The Runners", exact: true });
    const team = switcher.getByRole("link", { name: teamLabel, exact: true });
    await expect(club).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("CRBB The Runners");
    expect(requests.some((path) => path.startsWith("/api/teams/"))).toBe(false);
    await expect(team).toBeInViewport({ ratio: 1 });
    if (isDesktop(info)) {
      await team.hover();
      await shot(page, info, "55-hover-mixed-favourites", { fullPage: false });
    }
    await team.click();
    await expect(page).toHaveURL(new RegExp(`favTeam=75-${TEAM}$`));
    await expect(team).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(teamLabel);
    expect(requests.filter((path) => path.startsWith("/api/teams/"))).toEqual([`/api/teams/${TEAM}`]);
    expect(requests.filter((path) => path === `/api/series/${SERIES}`)).toHaveLength(0);
    await shot(page, info, "56-mixed-favourites", { fullPage: false });
    await page.getByRole("tab", { name: "Classement" }).click();
    await expect(page.locator("tr.is-ours")).toContainText("CRBB The Runners B");
    await club.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("CRBB The Runners");
    expect(await page.evaluate(() => localStorage.getItem("favouriteClubs"))).toBe(`[${CLUB}]`);
  });

  test("a past-season favourite can be removed or used to find the club’s current teams", async ({ page }) => {
    await page.addInitScript((saved) => {
      if (localStorage.getItem("favouriteTeams") === null) localStorage.setItem("favouriteTeams", JSON.stringify([saved]));
    }, { seasonId: 74, teamId: TEAM, clubId: CLUB, label: teamLabel });
    const teamRequests: string[] = [];
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith("/api/teams/")) teamRequests.push(path);
    });
    await page.goto(`/?favTeam=74-${TEAM}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(teamLabel);
    await expect(page.getByText("Cette équipe a été suivie lors d’une saison précédente.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Voir les équipes du club" })).toHaveAttribute("href", `/club/${CLUB}?view=teams`);
    await expect(page.getByRole("tab", { name: /À venir/ })).toHaveCount(0);
    expect(teamRequests).toEqual([]);
    await page.getByTestId("remove-favourite").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Choisissez vos clubs");
  });

  test("a saved team can be removed when season metadata is unavailable", async ({ page }) => {
    await page.addInitScript((saved) => {
      localStorage.setItem("favouriteTeams", JSON.stringify([saved]));
    }, { seasonId: 75, teamId: TEAM, clubId: CLUB, label: teamLabel });
    await page.route("**/api/meta", (route) => route.fulfill({ status: 503 }));
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Réessayer" })).toBeVisible();
    await page.getByTestId("remove-favourite").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Choisissez vos clubs");
  });
});

test.describe("quick search", () => {
  test.use({ fav: CLUB });

  test("find a club by name or town, jump to its teams", async ({ page }, info) => {
    await page.goto(`/series/${SERIES}`);
    await page.getByTestId("search-button").click();
    await expect(page).toHaveURL(/\/search$/);
    await expect(page.getByRole("searchbox")).toBeFocused();
    await shot(page, info, "51-search-empty", { fullPage: false });

    await page.getByRole("searchbox").fill("auder");
    await expect(page.getByTestId("search-result").first()).toContainText("RBC Auderghem");
    await shot(page, info, "52-search-results", { fullPage: false });
    if (isDesktop(info)) {
      await page.getByTestId("search-teams").first().hover();
      await shot(page, info, "52b-hover-search-teams", { fullPage: false });
    }

    // by town
    await page.getByRole("searchbox").fill("forest");
    await expect(page.getByTestId("search-result").filter({ hasText: "CRBB The Runners" })).toHaveCount(1);

    await page.getByRole("searchbox").fill("auder");
    await page.getByTestId("search-teams").first().click();
    await expect(page).toHaveURL(new RegExp(`/club/${AUDERGHEM}\\?view=teams$`));
    await expect(page.getByRole("tab", { name: /Équipes/ })).toHaveAttribute("aria-selected", "true");
  });

  test("no match", async ({ page }) => {
    await page.goto("/search");
    await page.getByRole("searchbox").fill("zzzz");
    await expect(page.getByText("Aucun club trouvé.")).toBeVisible();
  });

  test("Escape and the header icon close search and restore focus", async ({ page }, info) => {
    const origin = `/series/${SERIES}?view=results`;
    await page.goto(origin);
    const trigger = page.getByTestId("search-button");
    await trigger.click();
    const search = page.getByRole("searchbox");
    await expect(search).toBeFocused();
    await search.fill("runners");
    await expect(trigger).toHaveAccessibleName("Fermer la recherche");
    if (isDesktop(info)) await page.mouse.move(0, 0);
    await expect(trigger).toHaveCSS("background-color", "rgba(23, 24, 27, 0.055)");
    if (isDesktop(info)) {
      await trigger.hover();
      await expect(trigger).toHaveCSS("background-color", "rgba(23, 24, 27, 0.08)");
      await shot(page, info, "52c-hover-close-search", { fullPage: false });
    } else {
      await shot(page, info, "52c-close-search", { fullPage: false });
    }

    await search.press("Escape");
    await expect(page).toHaveURL(origin);
    await expect(trigger).toBeFocused();
    await trigger.press("Enter");
    await expect(search).toBeFocused();
    await trigger.click();
    await expect(page).toHaveURL(origin);
    await expect(trigger).toBeFocused();

    await page.goto("/search");
    await search.press("Escape");
    await expect(page).toHaveURL("/");
    await expect(trigger).toBeFocused();
  });
});
