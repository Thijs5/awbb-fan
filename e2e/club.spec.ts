import { CLUB, TEAM, chooseLanguage, expect, isDesktop, shot, test } from "./helpers";

test.describe("first visit (no favourite)", () => {
  test("guides a new visitor from the empty screen to their first favourite", async ({ page }, info) => {
    await page.goto("/");
    const empty = page.getByRole("region", { name: "Pas encore de favoris" });
    const add = empty.getByRole("link", { name: "Ajouter mon premier favori" });
    await expect(add).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("searchbox")).toHaveCount(0);
    if (isDesktop(info)) await add.hover();
    await shot(page, info, "01-empty-favourites", { fullPage: false });

    await add.click();
    await expect(page).toHaveURL("/clubs?add=favourites");
    const search = page.getByRole("searchbox");
    await expect(search).toBeFocused();
    await expect(page.getByTestId("club-row").first()).toBeVisible();

    await search.fill("runners");
    await expect(page.getByTestId("club-row")).toHaveCount(1);
    await shot(page, info, "02-onboarding-search", { fullPage: false });

    if (isDesktop(info)) {
      await page.getByTestId("club-row").first().hover();
      await shot(page, info, "02b-hover-club-row", { fullPage: false });
    }

    await page.getByTestId("club-row").first().click();
    await expect(page).toHaveURL(new RegExp(`/club/${CLUB}$`));
    await expect(page.getByRole("heading", { name: "CRBB The Runners" })).toBeVisible();
    await page.getByTestId("favourite-toggle").click();
    await page.getByRole("link", { name: "Favoris", exact: true }).filter({ visible: true }).click();
    await expect(page.getByTestId("favourite-club")).toHaveAttribute("href", `/club/${CLUB}`);
    await expect(empty).toHaveCount(0);
  });

  test("filters clubs by the league they play in", async ({ page }, info) => {
    await page.goto("/clubs");
    await page.getByRole("button", { name: "Liège" }).click();
    await expect(page).toHaveURL(/league=Li%C3%A8ge/);
    // Orp-Jauche's address is in Brabant wallon, but it plays in Liège
    await page.getByRole("searchbox").fill("jauche");
    await expect(page.getByTestId("club-row")).toHaveCount(1);
    await expect(page.getByTestId("club-row")).toContainText("Orp-Jauche · Liège");
    await page.getByRole("searchbox").fill("");
    await expect(page.getByTestId("club-row").first()).toBeVisible();
    await shot(page, info, "03-clubs-province", { fullPage: false });
  });
});

test.describe("club page", () => {
  test("save a shortcut to the public club page", async ({ page }, info) => {
    await page.goto(`/club/${CLUB}`);
    const toggle = page.getByRole("button", { name: "Club favori" });
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    if (isDesktop(info)) await toggle.hover();
    await shot(page, info, "10a-club-favourite-off", { fullPage: false });
    await toggle.click();
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await shot(page, info, "10b-club-favourite-on", { fullPage: false });
    await page.getByRole("link", { name: "Favoris", exact: true }).filter({ visible: true }).first().click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId("favourite-club")).toHaveAttribute("href", `/club/${CLUB}`);
    await shot(page, info, "10-home-favourite", { fullPage: false });
  });
});

test.describe("favourite club", () => {
  test.use({ fav: CLUB });

  test("upcoming games, full page", async ({ page }, info) => {
    await page.goto(`/club/${CLUB}`);
    await expect(page.getByRole("tab", { name: /À venir/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("game").first()).toBeVisible();
    await shot(page, info, "11-club-upcoming");
    if (isDesktop(info)) {
      await page.getByTestId("game").first().hover();
      await shot(page, info, "11b-hover-game", { fullPage: false });
    }
  });

  test("results with scores", async ({ page }, info) => {
    await page.goto(`/club/${CLUB}`);
    await page.getByRole("tab", { name: /Résultats/ }).click();
    const first = page.getByTestId("game").first();
    await expect(first.locator(".score").first()).toHaveText(/\d+/);
    await expect(first.locator(".game-link .chevron")).toBeVisible();
    await expect(first.locator(".team-line.is-winner .team-link")).toHaveCSS("font-weight", "700");
    await expect(first.locator(".team-line:not(.is-winner) .team-link")).toHaveCSS("font-weight", "500");
    // win/loss badge from the club's point of view
    await expect(first.locator(".result")).toHaveText(/^[VD]$/);
    await shot(page, info, "12-club-results", { fullPage: false });
  });

  test("team filter narrows the games and the calendar feed", async ({ page }, info) => {
    await page.goto(`/club/${CLUB}`);
    await expect(page.getByTestId("game").first()).toBeVisible();
    const all = await page.getByTestId("game").count();
    await page.getByRole("button", { name: "P3D B", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`team=${TEAM}`));
    const teamPage = page.getByRole("link", { name: "Fiche de P3D B" });
    await expect(teamPage).toHaveAttribute("href", `/team/${TEAM}`);
    await expect.poll(() => page.getByTestId("game").count()).toBeLessThan(all);
    await expect(page.getByTestId("calendar-default")).toHaveAttribute("href", new RegExp(`^webcal://.+/ics/team/${TEAM}\\.ics\\?lang=fr$`));
    const list = page.getByRole("list", { name: "À venir" });
    const first = list.getByTestId("game").first();
    const chevron = first.locator(".game-link .chevron");
    await expect(chevron).toBeVisible();
    expect(await chevron.evaluate((icon) => {
      const bounds = icon.getBoundingClientRect();
      const card = icon.closest(".game")!.getBoundingClientRect();
      return bounds.right <= card.right && card.right - bounds.right <= 10;
    })).toBe(true);
    await expect(first.getByRole("link", { name: "Atlas Brussels BB Academy", exact: true })).toBeVisible();
    await expect(first.locator("time").first()).toHaveAttribute("datetime", "2026-12-05");
    await expect(first.locator(".team-game-date")).toHaveText("Sam. 05/12");
    await expect(first.locator("time").last()).toHaveText("17:00");
    await expect(first.locator(".team-fixture-time")).toHaveCSS("font-variant-numeric", "tabular-nums");
    const [day, time] = await Promise.all([
      first.locator(".team-game-date").boundingBox(),
      first.locator(".team-fixture-time").boundingBox(),
    ]);
    expect(day!.x).toBeCloseTo(time!.x, 0);
    for (const value of [first.locator(".team-game-date"), first.locator(".team-fixture-time")]) {
      const widths = await value.evaluate(async (element) => {
        await document.fonts.ready;
        const node = [...element.childNodes].find((item) => item.nodeType === Node.TEXT_NODE)!;
        const range = document.createRange();
        return [...element.textContent!].flatMap((character, i) => {
          if (!/\d/.test(character)) return [];
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          return [range.getBoundingClientRect().width];
        });
      });
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(0.1);
    }
    await expect(first).toContainText("Extérieur");
    await expect(list.getByTestId("previous-meeting")).toHaveCount(0);
    await expect(first.getByRole("img", { name: /^Forme récente/ })).toHaveCount(1);
    await expect(first.locator(".team-fixture-when club-logo")).toHaveCount(0);
    const opponentForm = first.getByRole("img", { name: /^Forme récente · Atlas Brussels BB Academy/ });
    await expect(opponentForm.locator(".form-mark")).toHaveCount(5);
    if (isDesktop(info)) {
      const [formBounds, chevronBounds] = await Promise.all([opponentForm.boundingBox(), chevron.boundingBox()]);
      expect(formBounds!.y + formBounds!.height / 2).toBeCloseTo(chevronBounds!.y + chevronBounds!.height / 2, 0);
    } else {
      const [formBounds, nameBounds] = await Promise.all([opponentForm.boundingBox(), first.locator(".team-game-details").boundingBox()]);
      expect(formBounds!.x).toBe(nameBounds!.x);
      expect(formBounds!.y).toBeGreaterThanOrEqual(nameBounds!.y + nameBounds!.height);
    }
    await shot(page, info, "13-club-team-filter", { fullPage: false });
    if (!isDesktop(info)) {
      const expectVisibleRows = async (count: number) => {
        const lastVisible = await list.getByTestId("game").nth(count - 1).boundingBox();
        const tabbar = await page.locator(".tabbar").boundingBox();
        expect(lastVisible!.y + lastVisible!.height).toBeLessThanOrEqual(tabbar!.y);
      };
      await expectVisibleRows(5);
      await page.setViewportSize({ width: 390, height: 664 });
      await expectVisibleRows(4);
      await shot(page, info, "13g-club-team-short-viewport", { fullPage: false });
      await page.setViewportSize({ width: 390, height: 844 });
    }
    if (isDesktop(info)) {
      await chevron.hover();
      await shot(page, info, "13k-hover-fixture-chevron", { fullPage: false });
      await teamPage.hover();
      await shot(page, info, "13h-hover-filtered-team-link", { fullPage: false });
      await first.locator(".game-link").hover({ position: { x: 16, y: 16 } });
      await shot(page, info, "13d-hover-compact-game", { fullPage: false });
      await page.getByRole("button", { name: "P2D A", exact: true }).hover();
      await shot(page, info, "13b-hover-chip", { fullPage: false });
    }

    const count = await list.getByTestId("game").count();
    const layout = page.getByRole("group", { name: "Présentation du calendrier" });
    const group = layout.getByRole("button", { name: "Par date" });
    const compact = layout.getByRole("button", { name: "Liste compacte" });
    await expect(compact).toHaveAttribute("aria-pressed", "true");
    await expect(group).toHaveAttribute("aria-pressed", "false");
    if (isDesktop(info)) {
      await group.hover();
      await shot(page, info, "13f-hover-schedule-toggle", { fullPage: false });
    }
    await group.press("Enter");
    await expect(group).toBeFocused();
    await expect(group).toHaveAttribute("aria-pressed", "true");
    await expect(compact).toHaveAttribute("aria-pressed", "false");
    await expect(page).toHaveURL(/layout=grouped/);
    await expect(page.locator(".day-heading").first()).toHaveText("Samedi 5 décembre");
    await expect(page.getByTestId("game")).toHaveCount(count);
    const groupedGame = page.getByTestId("game").first();
    await expect(groupedGame.locator(".game-link .chevron")).toBeVisible();
    await expect(groupedGame.locator(".team-line.is-ours .game-form")).toHaveCount(1);
    await expect(groupedGame.getByRole("img", { name: /^Forme récente/ })).toHaveCount(2);
    await shot(page, info, "13e-club-team-grouped", { fullPage: false });
    await page.reload();
    await expect(group).toHaveAttribute("aria-pressed", "true");
    await group.click();
    await expect(group).toHaveAttribute("aria-pressed", "true");
    await compact.click();
    await expect(compact).toHaveAttribute("aria-pressed", "true");
    await expect(list.getByTestId("game")).toHaveCount(count);
    await chevron.click();
    await expect(page).toHaveURL(/\/match\/6291\/470426$/);
  });

  test("a filtered schedule links to the team’s separate favourite control", async ({ page }) => {
    const club = `/club/${CLUB}?team=${TEAM}&view=results`;
    await page.goto(club);
    const saveClub = page.getByRole("button", { name: "Club favori" });
    await expect(saveClub).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".club-head p")).toContainText(/^Club ·/);
    await page.getByRole("link", { name: "Fiche de P3D B" }).click();
    await expect(page).toHaveURL(`/team/${TEAM}`);
    const saveTeam = page.getByRole("button", { name: "Équipe favorite" });
    await expect(saveTeam).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".club-head p")).toContainText(/^Équipe ·/);
    await saveTeam.click();
    await expect(saveTeam).toHaveAttribute("aria-pressed", "true");
    await page.goBack();
    await expect(page).toHaveURL(club);
    await expect(saveClub).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("link", { name: "Favoris", exact: true }).filter({ visible: true }).click();
    await expect(page.getByTestId("favourite-club")).toHaveCount(1);
    await expect(page.getByTestId("favourite-team")).toHaveCount(1);
  });

  test("the star inside a team chip saves the team independently of its filter", async ({ page }, info) => {
    const club = `/club/${CLUB}`;
    await page.goto(club);
    const filter = page.getByRole("button", { name: "P3D B", exact: true });
    const star = page.getByRole("button", { name: "Équipe favorite P3D B" });
    const path = star.locator("svg path");
    await expect(star).toHaveAttribute("aria-pressed", "false");
    await expect(path).toHaveAttribute("fill", "none");

    await filter.click();
    const filtered = page.url();
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    const tag = page.locator(".chip-with-action").filter({ has: star });
    if (isDesktop(info)) {
      await filter.hover();
      const hoverBackground = await tag.evaluate((element) => getComputedStyle(element).backgroundColor);
      await star.hover();
      await expect(tag).toHaveCSS("background-color", hoverBackground);
      await expect(filter).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(star).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    }
    const background = await tag.evaluate((element) => getComputedStyle(element).backgroundColor);
    await shot(page, info, "13i-team-chip-star-outline", { fullPage: false });

    await star.press("Space");
    await expect(star).toBeFocused();
    await expect(star).toHaveAttribute("aria-pressed", "true");
    await expect(path).toHaveAttribute("fill", "currentColor");
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    await expect(tag).toHaveCSS("background-color", background);
    await expect(page).toHaveURL(filtered);
    await shot(page, info, "13j-team-chip-star-filled", { fullPage: false });

    await filter.click();
    await expect(star).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(club);
    await page.getByRole("link", { name: "Favoris", exact: true }).filter({ visible: true }).click();
    await expect(page.getByTestId("favourite-team")).toHaveAttribute("href", `/team/${TEAM}`);
    await page.goBack();
    await expect(star).toHaveAttribute("aria-pressed", "true");
    await star.click();
    await expect(path).toHaveAttribute("fill", "none");
    await expect(filter).toHaveAttribute("aria-pressed", "false");
    await expect(page).toHaveURL(club);
  });

  test("several teams can be selected at once", async ({ page }, info) => {
    await page.goto(`/club/${CLUB}`);
    const upcoming = async () => Number(await page.getByRole("tab", { name: /À venir/ }).locator(".count").textContent());
    const chip = (name: string) => page.getByRole("button", { name, exact: true });

    await chip("P3D B").click();
    await expect(chip("P3D B")).toHaveAttribute("aria-pressed", "true");
    const one = await upcoming();

    await chip("P2H A").click();
    await expect(page.getByRole("button", { name: "Par date" })).toHaveCount(0);
    await expect(page.locator(".day-heading").first()).toBeVisible();
    const leagueGame = page.getByTestId("game").filter({
      has: page.locator('a.game-link[href="/match/6291/470426"]'),
    });
    await expect(leagueGame.getByRole("img", { name: /^Forme récente/ })).toHaveCount(2);
    await expect(chip("P3D B")).toHaveAttribute("aria-pressed", "true");
    await expect(chip("P2H A")).toHaveAttribute("aria-pressed", "true");
    await expect(chip("Toutes")).toHaveAttribute("aria-pressed", "false");
    await expect(page).toHaveURL(/team=\d+(%2C|,)\d+/);
    await expect.poll(upcoming).toBeGreaterThan(one);
    // one calendar for exactly these teams
    await expect(page.getByTestId("calendar-default")).toHaveAttribute(
      "href",
      new RegExp(`^webcal://.+/ics/club/${CLUB}\\.ics\\?teams=\\d+,\\d+&lang=fr$`),
    );
    await expect(page.getByTestId("calendar-default")).toHaveAttribute("href", new RegExp(`${TEAM}`));
    await shot(page, info, "13c-club-multi-team", { fullPage: false });
    await page.getByTestId("subscribe").click();
    const filteredFeed = await page.getByTestId("calendar-default").getAttribute("href");
    const outlookHandoff = new URL((await page.getByRole("link", { name: "Outlook", exact: true }).getAttribute("href"))!);
    expect(outlookHandoff.searchParams.get("url")).toBe(filteredFeed);

    // the selection survives a reload (shareable link)
    await page.reload();
    await expect(chip("P2H A")).toHaveAttribute("aria-pressed", "true");
    await expect(chip("P3D B")).toHaveAttribute("aria-pressed", "true");

    // tapping a selected team removes it; "Toutes" clears everything
    await chip("P3D B").click();
    await expect(chip("P3D B")).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId("calendar-default")).toHaveAttribute("href", /\/ics\/team\/\d+\.ics\?lang=fr$/);
    await chip("Toutes").click();
    await expect(page).not.toHaveURL(/team=/);
    await expect(chip("Toutes")).toHaveAttribute("aria-pressed", "true");
  });

  test("calendar card", async ({ page, context }, info) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(`/club/${CLUB}`);
    const card = page.locator(".calendar-card");
    const screenshotStyle = { style: ".tabbar{visibility:hidden!important}" };
    await card.scrollIntoViewIfNeeded();
    const subscribe = card.getByTestId("subscribe");
    const defaultApp = card.getByTestId("calendar-default");
    await expect(subscribe).toHaveAttribute("aria-expanded", "false");
    await expect(defaultApp).toBeHidden();
    await card.screenshot({ ...screenshotStyle, path: `e2e/screenshots/${info.project.name}/14-calendar-card.png` });
    await subscribe.press("Enter");
    await expect(subscribe).toHaveAttribute("aria-expanded", "true");
    await expect(defaultApp).toBeVisible();
    await expect(defaultApp).toHaveAttribute("href", new RegExp(`^webcal://.+/ics/club/${CLUB}\\.ics\\?lang=fr$`));
    const feed = await defaultApp.getAttribute("href");
    const google = card.getByRole("link", { name: "Google Agenda" });
    const googleHref = new URL((await google.getAttribute("href"))!);
    expect(googleHref.origin + googleHref.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(googleHref.searchParams.get("cid")).toBe(feed);
    for (const [label, host] of [["Outlook", "outlook.live.com"], ["Outlook professionnel ou scolaire", "outlook.office.com"]]) {
      const link = card.getByRole("link", { name: label, exact: true });
      const href = new URL((await link.getAttribute("href"))!);
      expect(href.origin + href.pathname).toBe(`https://${host}/calendar/0/addfromweb/`);
      expect(href.searchParams.get("url")).toBe(feed);
      expect(href.searchParams.get("name")).toBe("CRBB The Runners");
    }
    for (const icon of await card.locator(".calendar-provider img").all()) {
      await expect(icon).toHaveJSProperty("naturalWidth", 60);
    }
    await card.screenshot({ ...screenshotStyle, path: `e2e/screenshots/${info.project.name}/14c-calendar-providers.png` });
    await page.getByTestId("copy-link").click();
    await expect(page.getByTestId("copy-link")).toHaveText("Lien copié");
    await expect(card.getByRole("status")).toHaveText("Lien copié");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(new RegExp(`^http://.+/ics/club/${CLUB}\\.ics\\?lang=fr$`));
    if (isDesktop(info)) {
      await google.hover();
      await card.screenshot({ ...screenshotStyle, path: `e2e/screenshots/${info.project.name}/14b-hover-subscribe.png` });
    }
    await defaultApp.press("Escape");
    await expect(defaultApp).toBeHidden();
    await expect(subscribe).toBeFocused();
  });

  test("dutch", async ({ page }, info) => {
    await page.goto(`/club/${CLUB}`);
    await chooseLanguage(page, "NL");
    await expect(page.getByRole("tab", { name: /Komend/ })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "nl");
    await shot(page, info, "15-club-nl", { fullPage: false });
    await page.reload();
    await expect(page.getByRole("tab", { name: /Komend/ })).toBeVisible();
  });

  test("dark mode", async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(`/club/${CLUB}`);
    await page.getByRole("tab", { name: /Résultats/ }).click();
    await expect(page.getByTestId("game").first()).toBeVisible();
    await shot(page, info, "16-club-dark", { fullPage: false });
  });
});
