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
    const first = fixtures.getByTestId("game").first();
    await expect(first.getByRole("img", { name: /^Forme récente/ })).toHaveCount(1);
    const form = first.locator(".team-game-opponent").getByRole("img", { name: /^Forme récente/ });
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
    await expect(first.locator(".game-link .chevron")).toBeVisible();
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

  test("the previous meeting appears in match details with its winner and score", async ({ page }, info) => {
    await page.goto(`/series/${SERIES}?view=upcoming`);
    const match = page.locator(`a.game-link[href="/match/${SERIES}/${UPCOMING_GAME}"]`);
    const card = page.getByTestId("game").filter({ has: match });
    await expect(card).toBeVisible();
    await expect(card.getByTestId("previous-meeting")).toHaveCount(0);
    await match.locator(".chevron").click();
    const previous = page.getByTestId("head-to-head").getByTestId("game").first();
    const winner = previous.locator(".team-line.is-winner");
    await expect(winner).toContainText("RBC Éclair B");
    await expect(winner.locator(".score")).toHaveText("57");
    await expect(winner.locator(".score")).toHaveCSS("font-weight", "700");
    await expect(previous.locator(".team-line:not(.is-winner) .score")).toHaveText("44");
    await previous.scrollIntoViewIfNeeded();
    if (isDesktop(info)) await winner.getByRole("link").hover();
    await shot(page, info, "44-previous-meeting-in-details", { fullPage: false });
  });
});

test.describe("match page", () => {
  test.use({ fav: CLUB });

  test("tapping a card opens the match", async ({ page }) => {
    await page.goto(`/series/${SERIES}?view=upcoming`);
    // Tap the card itself away from the team links.
    await page.getByTestId("game").first().click({ position: { x: 20, y: 20 } });
    await expect(page).toHaveURL(new RegExp(`/match/${SERIES}/\\d+$`));
    await expect(page.getByTestId("scoreboard")).toBeVisible();
  });

  test("subscribing to an individual match", async ({ page, context }, info) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(`/match/${SERIES}/${UPCOMING_GAME}`);
    const card = page.locator(".calendar-card");
    const subscribe = card.getByTestId("subscribe");
    const apple = card.getByTestId("calendar-default");
    const feed = `/ics/game/${SERIES}/${UPCOMING_GAME}.ics`;
    const screenshotStyle = { animations: "disabled", style: ".topbar,.tabbar{visibility:hidden!important}" } as const;
    await expect(subscribe).toHaveAttribute("aria-expanded", "false");
    await expect(apple).toBeHidden();
    await expect(page.locator("match-page .page > calendar-feed:last-child")).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await shot(page, info, "45d-match-calendar", { fullPage: false });

    await subscribe.click();
    await expect(page).toHaveURL(/\?calendar=open$/);
    await expect(apple).toBeVisible();
    const url = new URL(feed + "?lang=fr", page.url()).href;
    const webcal = url.replace(/^https?:/, "webcal:");
    await expect(apple).toHaveAttribute("href", webcal);
    const google = card.getByRole("link", { name: "Google Agenda" });
    expect(new URL((await google.getAttribute("href"))!).searchParams.get("cid")).toBe(webcal);
    const outlook = new URL((await card.getByRole("link", { name: "Outlook", exact: true }).getAttribute("href"))!);
    expect(outlook.searchParams.get("url")).toBe(webcal);
    expect(outlook.searchParams.get("name")).toBe("RBC Auderghem – RBC Éclair B");
    for (const icon of await card.locator(".calendar-provider img").all()) {
      await expect(icon).toHaveJSProperty("naturalWidth", 60);
    }
    if (isDesktop(info)) {
      await card.scrollIntoViewIfNeeded();
      await google.hover();
      await expect(google.locator("span").first()).toHaveCSS("text-decoration-line", "underline");
    }
    await card.screenshot({ ...screenshotStyle, path: `e2e/screenshots/${info.project.name}/45e-match-calendar-providers.png` });

    await card.getByTestId("copy-link").click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
    await apple.press("Escape");
    await expect(apple).toBeHidden();
    await expect(subscribe).toBeFocused();
    await chooseLanguage(page, "EN");
    await expect(card).toContainText("Subscribe to this game");
    await subscribe.click();
    await expect(apple).toHaveAttribute("href", webcal.replace("lang=fr", "lang=en"));
  });

  test("upcoming match: kits, venue, head to head", async ({ page }, info) => {
    await page.goto(`/match/${SERIES}/${UPCOMING_GAME}`);
    const board = page.getByTestId("scoreboard");
    await expect(board).toContainText("RBC Auderghem");
    await expect(page.locator(".match-date time")).toHaveText("17:00");
    await expect(board.locator(".board-score")).toHaveCount(0);
    await expect(board.locator(".board-context .form")).toHaveCount(2);
    for (const side of await board.locator(".board-side").all()) {
      const context = side.locator(".board-identity > .board-context");
      const [formBounds, rankBounds] = await Promise.all([
        context.locator(".form").boundingBox(),
        context.locator(".board-standing").boundingBox(),
      ]);
      expect(formBounds!.x).toBeGreaterThan(rankBounds!.x + rankBounds!.width);
      expect(formBounds!.y + formBounds!.height / 2).toBeCloseTo(rankBounds!.y + rankBounds!.height / 2, 0);
    }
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
    const homeKit = homeRow.locator(".board-crest .kit-swatches");
    const awayKit = awayRow.locator(".board-crest .kit-swatches");
    await expect(homeKit).toHaveAccessibleName("Couleurs des tenues · Mauve");
    await expect(awayKit).toHaveAccessibleName("Couleurs des tenues · Noir");
    await expect(homeKit.locator(".kit-orb > .swatch-purple")).toHaveCount(2);
    await expect(awayKit.locator(".kit-orb > .swatch-black")).toHaveCount(2);
    const crest = await homeRow.locator(".board-crest .logo").boundingBox();
    const colours = await homeKit.boundingBox();
    expect(colours!.y).toBeGreaterThan(crest!.y + crest!.height);
    // earlier result (57–44) and the later return game
    const headToHead = page.getByTestId("head-to-head");
    const venueCard = page.getByTestId("venue-card");
    const map = venueCard.getByRole("region", { name: "Carte de la salle" });
    await expect(map).toBeVisible();
    const [directionsBounds, mapBounds, cardBounds, headToHeadBounds] = await Promise.all([
      venueCard.getByTestId("directions").boundingBox(), map.boundingBox(),
      venueCard.boundingBox(), headToHead.boundingBox(),
    ]);
    expect(directionsBounds!.y + directionsBounds!.height).toBeLessThan(mapBounds!.y);
    expect(cardBounds!.y + cardBounds!.height).toBeLessThan(headToHeadBounds!.y);
    const h2h = headToHead.getByTestId("game");
    await expect(h2h).toHaveCount(2);
    await expect(headToHead.locator(".day-heading")).toHaveCount(0);
    await expect(h2h.locator(".team-game-date")).toHaveText(["Sam. 07/11", "Sam. 13/03"]);
    await expect(h2h.locator(".team-fixture-time")).toHaveCount(2);
    await expect(h2h.last().locator(".team-fixture-time")).toHaveText("17:00");
    await expect(h2h.first()).toContainText("57");
    await expect(h2h.first().locator(".team-line.is-winner .team-link")).toHaveText("RBC Éclair B");
    await expect(h2h.first().locator(".score-outcome")).toHaveCount(0);
    await expect(h2h.last().locator(".team-line.has-form")).toHaveCount(2);
    await map.scrollIntoViewIfNeeded();
    await expect(map.locator(".leaflet-tile-loaded").first()).toBeVisible();
    await shot(page, info, "45-match-upcoming");
    if (isDesktop(info)) {
      await page.getByTestId("directions").hover();
      await shot(page, info, "45b-hover-directions", { fullPage: false });
    }

    await chooseLanguage(page, "NL");
    await expect(homeKit).toHaveAccessibleName("Tenuekleuren · Paars");
    await expect(awayKit).toHaveAccessibleName("Tenuekleuren · Zwart");
    await chooseLanguage(page, "EN");
    await expect(homeKit).toHaveAccessibleName("Kit colours · Purple");
    await expect(awayKit).toHaveAccessibleName("Kit colours · Black");
    await board.scrollIntoViewIfNeeded();
    if (isDesktop(info)) await homeRow.locator(".board-team").hover();
    await shot(page, info, "45c-match-kit-swatches-en", { fullPage: false });
  });

  test("played match shows the score", async ({ page }, info) => {
    await page.goto(`/match/${SERIES}/${PLAYED_GAME}`);
    await expect(page.locator(".match-date time")).toHaveText("17:00");
    const home = page.locator(".board-home");
    const away = page.locator(".board-away");
    await expect(home.locator(".board-score")).toHaveText("40");
    await expect(home.locator(".board-score")).toHaveCSS("font-weight", "400");
    await expect(home.locator(".score-outcome")).toHaveText("Défaite");
    await expect(away.locator(".board-score")).toHaveText("47");
    await expect(away.locator(".board-score")).toHaveCSS("font-weight", "700");
    await expect(away.locator(".score-outcome")).toHaveText("Victoire");
    await expect(home.locator(".board-crest .kit-orb > .swatch-purple:visible")).toHaveCount(2);
    await expect(away.locator(".board-crest .kit-orb > .swatch-blue:visible")).toHaveCount(2);
    await expect(home.locator(".board-team")).toHaveCSS("font-weight", "600");
    await expect(away.locator(".board-team")).toHaveCSS("font-weight", "700");
    await expect(home.locator(".board-identity > .board-role")).toHaveText("Domicile");
    await expect(away.locator(".board-identity > .board-role")).toHaveText("Extérieur");
    for (const side of [home, away]) {
      const context = side.locator(".board-identity > .board-context");
      await expect(context.locator(".board-standing")).toHaveText(/#\d+ · \d+ pts/);
      await expect(context.locator(".form")).toBeVisible();
      await expect(side.locator(".board-result > *")).toHaveCount(2);
    }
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

  test("copies the game number with the inline icon", async ({ page, context }, info) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(`/match/${SERIES}/${UPCOMING_GAME}`);
    const copy = page.getByRole("button", { name: "Copier le numéro de match" });
    const gameNumber = page.locator(".fact-game-number");
    const [labelBounds, valueBounds] = await Promise.all([
      gameNumber.locator("dt").boundingBox(), gameNumber.locator("dd").boundingBox(),
    ]);
    expect(labelBounds!.x + labelBounds!.width).toBeLessThan(valueBounds!.x);
    expect(labelBounds!.y + labelBounds!.height / 2).toBeCloseTo(valueBounds!.y + valueBounds!.height / 2, 0);
    await expect(copy.locator("svg")).toBeVisible();
    const bounds = (await copy.boundingBox())!;
    expect(bounds.width).toBeLessThan(32);
    expect(bounds.height).toBeLessThan(32);
    if (isDesktop(info)) await copy.hover();
    await shot(page, info, "45d-copy-game-number", { fullPage: false });

    await copy.click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("BW111037");
    const feedback = gameNumber.getByRole("status");
    await expect(feedback).toHaveText("Numéro de match copié");
    await expect(copy.locator("svg")).toHaveCSS("animation-name", "copy-check-in");
    await expect(copy.locator("svg rect")).toHaveCount(0);
    await shot(page, info, "45e-game-number-copied", { fullPage: false });
    await expect(copy.locator("svg rect")).toHaveCount(1);
    await expect(feedback).toBeEmpty();

    await page.emulateMedia({ reducedMotion: "reduce" });
    await copy.click();
    await expect(feedback).toHaveText("Numéro de match copié");
    await expect(copy.locator("svg")).toHaveCSS("animation-name", "none");
  });

  test("a draw shows one orb per garment and omits the palette for a team without colours", async ({ page }, info) => {
    await page.route(`**/api/series/${SERIES}`, async (route) => {
      const response = await route.fetch();
      const detail: import("../shared/types").SeriesDetail = await response.json();
      const game = detail.games.find((game) => game.id === PLAYED_GAME)!;
      game.home.score = game.away.score = 108;
      game.away.team += " Bruxelles Capitale";
      game.home.jersey = "Blanc et Bleu";
      game.home.shorts = "Noir";
      game.away.jersey = null;
      game.away.shorts = null;
      await route.fulfill({ response, json: detail });
    });
    await page.goto(`/match/${SERIES}/${PLAYED_GAME}`);
    const board = page.getByTestId("scoreboard");
    await expect(board.locator(".score-outcome")).toHaveText(["Match nul", "Match nul"]);
    await expect(board.locator(".board-score")).toHaveText(["108", "108"]);
    await expect(board.locator(".board-side.is-winner")).toHaveCount(0);
    const away = board.locator(".board-away");
    const [nameBounds, resultBounds] = await Promise.all([
      away.getByRole("link", { name: "CRBB The Runners B Bruxelles Capitale" }).boundingBox(),
      away.locator(".board-result").boundingBox(),
    ]);
    expect(nameBounds!.x + nameBounds!.width).toBeLessThan(resultBounds!.x);
    const homeKit = board.locator(".board-home .board-crest .kit-swatches");
    await expect(homeKit).toHaveAccessibleName("Couleurs des tenues · Blanc et Bleu / Noir");
    const orbs = homeKit.locator(".kit-orb");
    await expect(orbs).toHaveCount(2);
    await expect(orbs.first().locator(".swatch-white")).toBeVisible();
    await expect(orbs.first().locator(".swatch-blue")).toBeVisible();
    await expect(orbs.last().locator(".swatch-black")).toBeVisible();
    await expect(board.locator(".board-away .kit-swatches")).toHaveCount(0);
    if (isDesktop(info)) await homeKit.hover();
    await shot(page, info, "46c-match-multicolour-kit", { fullPage: false });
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
    await expect(page.getByTestId("subscribe")).toHaveCount(0);
  });
});

test.describe("competition calendar", () => {
  test("series page offers the series feed", async ({ page }, info) => {
    await page.goto(`/series/${SERIES}`);
    await expect(page.getByTestId("calendar-default")).toHaveAttribute("href", new RegExp(`^webcal://.+/ics/series/${SERIES}\\.ics\\?lang=fr$`));
    await page.locator(".calendar-card").screenshot({ path: `e2e/screenshots/${info.project.name}/47-series-calendar.png` });
  });

  test("header shows the BBS logo and name", async ({ page }) => {
    await page.goto("/clubs");
    const img = page.locator(".brand-logo");
    await expect(img).toBeVisible();
    expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  });
});
