import type { ClubDetail, Game, TeamDetail } from "../shared/types";
import { CLUB, SERIES, TEAM, chooseLanguage, expect, isDesktop, shot, test } from "./helpers";

const AUDERGHEM = 1282;
const teamLabel = "P3D CRBB The Runners B";

test.describe("several favourite clubs", () => {
  test.use({ fav: [CLUB, AUDERGHEM] });

  test("favourite clubs link to public club pages", async ({ page }, info) => {
    await page.goto("/");
    const favourites = page.getByRole("region", { name: "Clubs" });
    const first = favourites.getByRole("link", { name: /CRBB The Runners/ });
    const second = favourites.getByRole("link", { name: /RBC Auderghem/ });
    await expect(first).toHaveAttribute("href", `/club/${CLUB}`);
    await expect(second).toHaveAttribute("href", `/club/${AUDERGHEM}`);
    await expect(page.getByRole("link", { name: "Ajouter des favoris" })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Favoris");
    await shot(page, info, "50-favourite-shortcuts", { fullPage: false });
    if (isDesktop(info)) {
      await second.hover();
      await shot(page, info, "50b-hover-favourite-shortcut", { fullPage: false });
    }

    await second.click();
    await expect(page).toHaveURL(`/club/${AUDERGHEM}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("RBC Auderghem");
    await page.goBack();
    await expect(first).toBeVisible();
  });

  test("standings highlight every favourite club", async ({ page }) => {
    await page.goto(`/series/${SERIES}`);
    await expect(page.locator("tr.is-ours")).toHaveCount(2);
  });

  test("shortcuts open even when the directory is unavailable", async ({ page }) => {
    await page.route("**/api/clubs", (route) => route.fulfill({ status: 503 }));
    await page.goto("/");
    const saved = page.getByRole("link", { name: `Club #${AUDERGHEM}` });
    await expect(saved).toHaveAttribute("href", `/club/${AUDERGHEM}`);
    await saved.click();
    await expect(page.getByRole("heading", { name: "RBC Auderghem", exact: true })).toBeVisible();
  });

  test("a club can be removed from the favourites", async ({ page }) => {
    await page.goto(`/club/${AUDERGHEM}`);
    await page.getByTestId("favourite-toggle").click();
    await expect(page.getByTestId("favourite-toggle")).toHaveAttribute("aria-pressed", "false");
    await page.goto("/");
    await expect(page.getByTestId("favourite-club")).toHaveCount(1);
    await expect(page.getByTestId("favourite-club")).toContainText("CRBB The Runners");
  });
});

test.describe("favourites storage", () => {
  test("an old single favourite is carried over", async ({ page }) => {
    await page.addInitScript((id) => {
      if (!localStorage.getItem("favouriteClubs")) localStorage.setItem("favouriteClub", String(id));
    }, CLUB);
    await page.goto("/");
    await expect(page.getByTestId("favourite-club")).toContainText("CRBB The Runners");
    expect(await page.evaluate(() => localStorage.getItem("favouriteClubs"))).toBe(`[${CLUB}]`);
  });

  test("the add favourites action guides users to save a club and one of its teams", async ({ page }, info) => {
    await page.goto(`/club/${AUDERGHEM}`);
    await page.getByTestId("favourite-toggle").click();
    await page.goto("/");

    const add = page.getByRole("link", { name: "Ajouter des favoris" });
    await expect(page.getByTestId("favourite-club")).toBeVisible();
    await expect(page.getByTestId("game").first()).toBeVisible();
    await expect(add).toBeInViewport({ ratio: 1 });
    expect((await add.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await shot(page, info, "59-add-favourites-action", { fullPage: false });
    if (isDesktop(info)) {
      await add.hover();
      await shot(page, info, "59d-hover-add-favourites", { fullPage: false });
      await page.mouse.move(0, 0);
      await add.press("Tab");
      await page.keyboard.press("Shift+Tab");
      await expect(add).toBeFocused();
      await shot(page, info, "59e-focus-add-favourites", { fullPage: false });
    }
    await add.click();
    await expect(page).toHaveURL("/clubs?add=favourites");
    const heading = page.getByRole("heading", { name: "Ajouter des favoris" });
    await expect(heading).toBeVisible();
    await expect(page.getByText(/étoile.*onglet Équipes/)).toBeVisible();

    const search = page.getByRole("searchbox");
    await expect(search).toBeFocused();
    await shot(page, info, "59c-add-favourites-search-focus", { fullPage: false });
    await page.keyboard.type("runners");
    await expect(search).toBeFocused();
    await page.reload();
    await expect(search).toHaveValue("runners");
    await expect(search).toBeFocused();
    await expect(heading).toBeVisible();
    const runners = page.getByTestId("club-list").getByRole("link", { name: /CRBB The Runners/ });
    if (isDesktop(info)) await runners.hover();
    await shot(page, info, "59b-add-favourites-directory", { fullPage: false });
    await runners.click();
    await expect(page).toHaveURL(`/club/${CLUB}`);
    await page.getByTestId("favourite-toggle").click();
    await page.getByRole("tab", { name: /Équipes/ }).click();
    await page.locator(`[data-testid="team-row"][href="/team/${TEAM}"]`).click();
    await page.getByTestId("favourite-toggle").click();
    await page.getByRole("link", { name: "Favoris", exact: true }).filter({ visible: true }).click();
    await expect(page.getByTestId("favourite-club")).toHaveCount(2);
    await expect(page.getByTestId("favourite-team")).toHaveAttribute("href", `/team/${TEAM}`);
  });
});

test.describe("add favourites in Dutch", () => {
  test.use({ fav: AUDERGHEM, locale: "nl-BE", colorScheme: "dark" });

  test("the heading and labelled action fit on one row", async ({ page }, info) => {
    await page.goto("/");
    await expect(page.getByTestId("favourite-club")).toBeVisible();
    await expect(page.getByTestId("game").first()).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const heading = page.getByRole("heading", { name: "Favorieten", exact: true });
    const add = page.getByRole("link", { name: "Favorieten toevoegen", exact: true });
    await expect(heading).toBeInViewport({ ratio: 1 });
    await expect(add).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => document.fonts.ready);
    const headingBox = (await heading.boundingBox())!;
    const addBox = (await add.boundingBox())!;
    expect(addBox.x).toBeGreaterThan(headingBox.x + headingBox.width);
    expect(addBox.y).toBeLessThan(headingBox.y + headingBox.height);
    await shot(page, info, "59f-add-favourites-dutch-dark", { fullPage: false });
  });
});

test.describe("favourite teams", () => {
  test("save a team without its club, open it from Home and remove it after reload", async ({ page }, info) => {
    await page.goto(`/team/${TEAM}`);
    const save = page.getByRole("button", { name: "Équipe favorite" });
    await expect(save).toHaveAttribute("aria-pressed", "false");
    await shot(page, info, "53-team-favourite-off", { fullPage: false });
    if (isDesktop(info)) {
      await save.hover();
      await shot(page, info, "53-hover-save-team", { fullPage: false });
    }
    await save.press("Space");
    await expect(save).toBeFocused();
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await shot(page, info, "53b-team-favourite-on", { fullPage: false });
    const teamRequests: string[] = [];
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith("/api/teams/")) teamRequests.push(path);
    });
    await page.getByRole("link", { name: "Favoris", exact: true }).filter({ visible: true }).click();
    const shortcut = page.getByTestId("favourite-team");
    await expect(shortcut.locator(".row-title")).toHaveText(teamLabel);
    await expect(shortcut.locator(".row-sub")).toHaveText("Bruxelles (Forest) · Bxl-BW");
    await expect(shortcut).toHaveAttribute("href", `/team/${TEAM}`);
    const crest = shortcut.locator("img.logo");
    await expect(crest).toHaveAttribute("src", `/logos/${CLUB}.webp`);
    await expect(crest).toHaveJSProperty("naturalWidth", 96);
    await expect(page.getByRole("link", { name: "Ajouter des favoris" })).toHaveAttribute("href", "/clubs?add=favourites");
    expect(teamRequests).toEqual([]);
    await shot(page, info, "54-team-only-favourite", { fullPage: false });
    await page.reload();
    await shortcut.click();
    await expect(page).toHaveURL(`/team/${TEAM}`);
    await expect(page.getByRole("tab", { name: "Classement" })).toHaveAttribute("aria-selected", "true");
    await page.getByTestId("favourite-toggle").click();
    await page.goBack();
    await expect(page.getByRole("heading", { name: "Pas encore de favoris" })).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("favouriteTeams")!))).toEqual([]);
  });

  test("a team shortcut stays usable when the club directory and crest are unavailable", async ({ page }, info) => {
    await page.addInitScript((saved) => {
      localStorage.setItem("favouriteTeams", JSON.stringify([saved]));
    }, { seasonId: 75, teamId: TEAM, clubId: CLUB, label: teamLabel });
    await page.route("**/api/clubs", (route) => route.fulfill({ status: 503 }));
    await page.route(`**/logos/${CLUB}.webp`, (route) => route.fulfill({ status: 404 }));
    await page.goto("/");
    const shortcut = page.getByTestId("favourite-team");
    await expect(shortcut.locator(".logo-initials")).toBeVisible();
    await expect(shortcut).toHaveAccessibleName(teamLabel);
    await expect(shortcut).toHaveAttribute("href", `/team/${TEAM}`);
    if (isDesktop(info)) await shortcut.hover();
    await shot(page, info, "58-favourite-team-initials", { fullPage: false });
  });

  test("mixed shortcuts reuse the schedules loaded for the weekly games", async ({ page }, info) => {
    await page.goto(`/club/${CLUB}`);
    await page.getByTestId("favourite-toggle").click();
    await page.goto(`/team/${TEAM}`);
    await page.getByTestId("favourite-toggle").click();
    const requests: string[] = [];
    page.on("request", (request) => requests.push(new URL(request.url()).pathname));
    await page.goto("/");
    const club = page.getByTestId("favourite-club");
    const team = page.getByTestId("favourite-team");
    await expect(club).toHaveAttribute("href", `/club/${CLUB}`);
    await expect(team).toHaveAttribute("href", `/team/${TEAM}`);
    await expect(team.locator(".row-sub")).toHaveText("Bruxelles (Forest) · Bxl-BW");
    expect(requests.filter((path) => path === "/api/clubs")).toHaveLength(1);
    await expect.poll(() => requests.filter((path) => /^\/api\/(teams|clubs)\//.test(path)).sort())
      .toEqual([`/api/clubs/${CLUB}`, `/api/teams/${TEAM}`]);
    await shot(page, info, "56-mixed-favourites", { fullPage: false });
    if (isDesktop(info)) {
      await team.hover();
      await shot(page, info, "55-hover-mixed-favourites", { fullPage: false });
    }
    await team.click();
    await expect(page).toHaveURL(`/team/${TEAM}`);
    await expect(page.locator("tr.is-ours")).toContainText("CRBB The Runners B");
    expect(requests.filter((path) => path.startsWith("/api/teams/"))).toEqual([`/api/teams/${TEAM}`]);
    await page.goBack();
    await club.click();
    await expect(page).toHaveURL(`/club/${CLUB}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("CRBB The Runners");
    expect(await page.evaluate(() => localStorage.getItem("favouriteClubs"))).toBe(`[${CLUB}]`);

    await page.goto(`/?club=${CLUB}&view=teams`);
    await expect(page).toHaveURL(`/club/${CLUB}?view=teams`);
    await expect(page.getByRole("tab", { name: /Équipes/ })).toHaveAttribute("aria-selected", "true");
    await page.goto(`/?favTeam=75-${TEAM}&view=results`);
    await expect(page).toHaveURL(`/team/${TEAM}?view=results`);
    await expect(page.getByRole("tab", { name: /Résultats/ })).toHaveAttribute("aria-selected", "true");
  });

  test("saved clubs and teams can be removed from the favourites list", async ({ page }, info) => {
    await page.addInitScript(({ club, team }) => {
      if (localStorage.getItem("favouriteClubs") === null) localStorage.setItem("favouriteClubs", JSON.stringify([club, 1282]));
      if (localStorage.getItem("favouriteTeams") === null) localStorage.setItem("favouriteTeams", JSON.stringify([team]));
    }, { club: CLUB, team: { seasonId: 75, teamId: TEAM, clubId: CLUB, label: teamLabel } });
    await page.goto("/");
    const clubs = page.getByRole("region", { name: "Clubs" });
    const teams = page.getByRole("region", { name: "Équipes" });
    await expect(clubs.getByTestId("favourite-club")).toHaveCount(2);
    await expect(teams.getByTestId("favourite-team")).toBeVisible();
    // Each button names its club, so screen readers can tell them apart.
    const removeClub = clubs.getByRole("button", { name: /^Club favori / }).first();
    await expect(clubs.getByRole("button", { name: "Club favori RBC Auderghem" })).toBeVisible();
    await expect(removeClub).toHaveAttribute("aria-pressed", "true");
    await expect(removeClub).toHaveAttribute("title", "Retirer des favoris");
    if (isDesktop(info)) await removeClub.hover();
    await shot(page, info, "59-favourites-remove-buttons", { fullPage: false });

    await removeClub.click();
    await expect(clubs.getByTestId("favourite-club")).toHaveCount(1);
    await expect(clubs.getByTestId("favourite-club")).toContainText("RBC Auderghem");
    expect(await page.evaluate(() => localStorage.getItem("favouriteClubs"))).toBe("[1282]");

    await teams.getByRole("button", { name: `Équipe favorite ${teamLabel}` }).click();
    await expect(page.getByRole("region", { name: "Équipes" })).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("favouriteTeams"))).toBe("[]");
    await shot(page, info, "59b-favourites-after-remove", { fullPage: false });

    await page.getByRole("region", { name: "Clubs" }).getByRole("button", { name: "Club favori" }).click();
    await expect(page.getByRole("heading", { name: "Pas encore de favoris" })).toBeVisible();
  });

  test("a past-season favourite can be removed or used to find the club’s current teams", async ({ page }, info) => {
    await page.addInitScript((saved) => {
      if (localStorage.getItem("favouriteTeams") === null) localStorage.setItem("favouriteTeams", JSON.stringify([saved]));
    }, { seasonId: 74, teamId: TEAM, clubId: CLUB, label: teamLabel });
    const teamRequests: string[] = [];
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith("/api/teams/")) teamRequests.push(path);
    });
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Équipes" }).locator(".row-title")).toHaveText(teamLabel);
    await expect(page.getByTestId("favourite-team")).toHaveCount(0);
    await expect(page.getByText("Cette équipe a été suivie lors d’une saison précédente.")).toBeVisible();
    const browse = page.getByRole("link", { name: "Voir les équipes du club" });
    await expect(browse).toHaveAttribute("href", `/club/${CLUB}?view=teams`);
    await expect(page.getByRole("tab", { name: /À venir/ })).toHaveCount(0);
    expect(teamRequests).toEqual([]);
    if (isDesktop(info)) await browse.hover();
    await shot(page, info, "57-favourite-past-season", { fullPage: false });
    await page.getByTestId("favourite-toggle").click();
    await expect(page.getByRole("heading", { name: "Pas encore de favoris" })).toBeVisible();
  });

  test("a saved team can be removed when season metadata is unavailable", async ({ page }) => {
    await page.addInitScript((saved) => {
      localStorage.setItem("favouriteTeams", JSON.stringify([saved]));
    }, { seasonId: 75, teamId: TEAM, clubId: CLUB, label: teamLabel });
    await page.route("**/api/meta", (route) => route.fulfill({ status: 503 }));
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Réessayer" })).toBeVisible();
    await page.getByTestId("favourite-toggle").click();
    await expect(page.getByRole("heading", { name: "Pas encore de favoris" })).toBeVisible();
  });
});

test.describe("weekly favourite games", () => {
  test.use({ fav: CLUB });

  test.beforeEach(async ({ page }) => {
    await page.addInitScript((saved) => {
      if (!localStorage.getItem("favouriteTeams")) localStorage.setItem("favouriteTeams", JSON.stringify([saved]));
    }, { seasonId: 75, teamId: TEAM, clubId: CLUB, label: teamLabel });
  });

  test("browses a mixed week, deduplicates games and restores the week from history", async ({ page, request }, info) => {
    const url = `/api/clubs/${CLUB}`;
    const club = (await (await request.get(url)).json()) as ClubDetail;
    const final = club.games.find((game) => game.id === 497112)!;
    const fixture = club.games.find((game) => game.id === 470426)!;
    const played: Game = {
      ...final, date: "2026-12-02",
      home: { ...final.home, team: "ASA Saint-Hubert de Boitsfort – Équipe Seniors A", score: 102 },
    };
    // Include a result during this week and fixture copies from both schedules.
    await page.route(`**${url}`, (route) => route.fulfill({ json: { ...club, games: [fixture, played] } }));
    const requests: string[] = [];
    const formRequests: string[] = [];
    page.on("request", (req) => {
      const path = new URL(req.url()).pathname;
      if (/^\/api\/(clubs|teams)\//.test(path)) requests.push(path);
      if (path.endsWith("/form")) formRequests.push(path);
    });

    await page.goto("/");
    const week = page.getByRole("region", { name: "Matchs", exact: true });
    const games = week.getByTestId("game");
    const previous = week.getByRole("button", { name: "Semaine précédente" });
    const next = week.getByRole("button", { name: "Semaine suivante" });
    const matchup = week.locator(`a[href="/match/${SERIES}/470426"]`);
    await expect(week.getByText("Cette semaine")).toBeVisible();
    await expect(games).toHaveCount(2);
    await expect(games.first()).toContainText("Terminé");
    await expect(games.first()).toContainText("102");
    await expect(games.first()).toContainText(played.home.team);
    await expect(games.first().locator(".team-line.is-ours")).toContainText("CRBB The Runners C");
    await expect(games.first().getByRole("img", { name: /^Forme récente/ })).toHaveCount(0);
    await expect(games.last()).toContainText("17:00");
    await expect(games.last().getByRole("img", { name: /^Forme récente/ })).toHaveCount(2);
    const form = games.last().getByRole("img", { name: /Forme récente · CRBB The Runners B/ });
    await expect(form.locator(".form-mark")).toHaveText(["V", "D", "D", "D", "D"]);
    await expect(matchup).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(await page.evaluate(() => innerWidth));
    await shot(page, info, "60-favourites-current-week");
    if (isDesktop(info)) {
      await next.hover();
      await shot(page, info, "60b-hover-next-week", { fullPage: false });
    }

    await previous.click();
    await expect(page).toHaveURL("/?week=2026-11-23");
    await expect(week.getByText("Aucun match des favoris cette semaine.")).toBeVisible();
    await expect(page.getByTestId("favourite-club")).toBeVisible();
    await shot(page, info, "61-favourites-empty-week", { fullPage: false });
    await next.press("Enter");
    await expect(next).toBeFocused();
    await expect(games).toHaveCount(2);
    await next.press("Enter");
    await expect(page).toHaveURL("/?week=2026-12-07");
    await expect(games).toHaveCount(1);
    const nextGame = week.locator(`a[href="/match/${SERIES}/470416"]`);
    await expect(nextGame).toBeVisible();
    await expect(games.first().getByRole("img", { name: /^Forme récente/ })).toHaveCount(2);
    expect(requests.sort()).toEqual([url, `/api/teams/${TEAM}`]);
    expect(formRequests).toEqual([`/api/series/${SERIES}/form`]);
    await shot(page, info, "62-favourites-next-week", { fullPage: false });
    await nextGame.locator(".chevron").click();
    await expect(page).toHaveURL(`/match/${SERIES}/470416`);
    await page.goBack();
    await expect(page).toHaveURL("/?week=2026-12-07");
    await expect(nextGame).toBeVisible();

    await page.goto("/?week=2026-12-28");
    await chooseLanguage(page, "NL");
    const navigation = page.getByRole("group", { name: "Wedstrijdweek" });
    const range = navigation.getByRole("status");
    const currentWeek = navigation.getByRole("button", { name: "Toon de week van vandaag" });
    await expect(range).toHaveText(/2026.*2027/);
    await expect(currentWeek).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(await page.evaluate(() => innerWidth));
    await shot(page, info, "63-favourites-new-year", { fullPage: false });
    if (isDesktop(info)) {
      await currentWeek.hover();
      await shot(page, info, "63b-hover-show-current-week", { fullPage: false });
      await page.getByRole("heading", { level: 1 }).hover();
    }
    await navigation.getByRole("button", { name: "Volgende week" }).press("Tab");
    await expect(currentWeek).toBeFocused();
    await shot(page, info, "63c-focus-show-current-week", { fullPage: false });
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/");
    await expect(range).toHaveText(/30 nov.*6 dec.*2026/);
    await expect(range.locator(".week-range")).toBeFocused();
    await page.goBack();
    await expect(page).toHaveURL("/?week=2026-12-28");
    await chooseLanguage(page, "EN");
    await expect(page.getByRole("button", { name: "Show the current week" })).toBeInViewport({ ratio: 1 });
  });

  test("the week arrows align with the date and the empty schedule edges", async ({ page, request }, info) => {
    const clubPath = `/api/clubs/${CLUB}`;
    const teamPath = `/api/teams/${TEAM}`;
    const [club, team] = await Promise.all([
      request.get(clubPath).then((response) => response.json() as Promise<ClubDetail>),
      request.get(teamPath).then((response) => response.json() as Promise<TeamDetail>),
    ]);
    await page.route(`**${clubPath}`, (route) => route.fulfill({ json: { ...club, games: [] } }));
    await page.route(`**${teamPath}`, (route) => route.fulfill({ json: { ...team, games: [] } }));
    await page.goto("/?theme=dark");
    await chooseLanguage(page, "EN");
    const games = page.getByRole("region", { name: "Games", exact: true });
    const empty = games.getByText("No favourite games this week.");
    await expect(empty).toBeVisible();
    const previous = games.getByRole("button", { name: "Previous week" });
    const next = games.getByRole("button", { name: "Next week" });
    const date = games.getByRole("status");
    const [left, right, range, card] = await Promise.all([
      previous.boundingBox(), next.boundingBox(), date.boundingBox(), empty.boundingBox(),
    ]);
    expect(left!.x).toBeCloseTo(card!.x, 0);
    expect(right!.x + right!.width).toBeCloseTo(card!.x + card!.width, 0);
    expect(left!.y).toBeCloseTo(right!.y, 0);
    expect(left!.y + left!.height / 2).toBeCloseTo(range!.y + range!.height / 2, 0);
    await shot(page, info, "week-navigation-empty-dark", { fullPage: false });
    if (isDesktop(info)) {
      await next.hover();
      await shot(page, info, "week-navigation-empty-hover", { fullPage: false });
    }
  });

  test("keeps games from available favourites visible while a failed schedule can be retried", async ({ page }) => {
    let attempts = 0;
    await page.route(`**/api/clubs/${CLUB}`, (route) => ++attempts === 1 ? route.fulfill({ status: 503 }) : route.continue());
    await page.goto("/");
    const week = page.getByRole("region", { name: "Matchs", exact: true });
    const games = week.getByTestId("game");
    await expect(week.getByRole("alert")).toContainText("Certains matchs de vos favoris sont indisponibles.");
    await expect(games).toHaveCount(1);
    await expect(games.first()).toContainText("CRBB The Runners B");
    await week.getByRole("button", { name: "Réessayer" }).click();
    await expect(week.getByRole("alert")).toHaveCount(0);
    await expect(games).not.toHaveCount(1);
    expect(attempts).toBe(2);
  });
});

test.describe("quick search", () => {
  test.use({ fav: CLUB });

  test("find a club by name or town, open it in place to see its teams", async ({ page }, info) => {
    await page.goto(`/series/${SERIES}`);
    await page.getByTestId("search-button").click();
    await expect(page).toHaveURL(/\/search$/);
    await expect(page.getByRole("searchbox")).toBeFocused();
    await shot(page, info, "51-search-empty", { fullPage: false });

    await page.getByRole("searchbox").fill("auder");
    await expect(page.getByTestId("search-result").first()).toContainText("RBC Auderghem");
    await shot(page, info, "52-search-results", { fullPage: false });
    if (isDesktop(info)) {
      await page.getByTestId("search-result").first().hover();
      await shot(page, info, "52b-hover-search-result", { fullPage: false });
    }

    // by town
    await page.getByRole("searchbox").fill("forest");
    await expect(page.getByTestId("search-result").filter({ hasText: "CRBB The Runners" })).toHaveCount(1);

    await page.getByRole("searchbox").fill("auder");
    const result = page.getByTestId("search-result").first();
    await result.click();
    const teams = page.getByTestId("search-teams");
    await expect(teams.getByTestId("team-row").first()).toBeVisible();
    await expect(page.locator(".club-disclosure").first()).toHaveAttribute("open", "");
    await shot(page, info, "52c-search-result-open", { fullPage: false });
    if (isDesktop(info)) {
      await teams.getByTestId("team-row").first().hover();
      await shot(page, info, "52d-hover-search-team", { fullPage: false });
    }

    // Closing hides the teams; the club page is one tap away when open.
    await result.click();
    await expect(teams).toHaveCount(0);
    await result.press("Enter");
    await teams.getByTestId("search-open-club").click();
    await expect(page).toHaveURL(`/club/${AUDERGHEM}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("RBC Auderghem");
  });

  test("a club without teams this season opens its page directly", async ({ page }) => {
    await page.goto("/search");
    await page.getByRole("searchbox").fill("Intercorporation"); // no games in the fixtures
    await page.getByTestId("search-result").first().click();
    await expect(page).toHaveURL("/club/1306");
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
