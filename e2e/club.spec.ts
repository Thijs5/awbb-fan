import { CLUB, TEAM, expect, isDesktop, shot, test } from "./helpers";

test.describe("first visit (no favourite)", () => {
  test("shows the club picker and finds a club", async ({ page }, info) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Choisissez vos clubs" })).toBeVisible();
    await expect(page.getByTestId("club-row").first()).toBeVisible();
    await shot(page, info, "01-onboarding", { fullPage: false });

    await page.getByRole("searchbox").fill("runners");
    await expect(page.getByTestId("club-row")).toHaveCount(1);
    await shot(page, info, "02-onboarding-search", { fullPage: false });

    if (isDesktop(info)) {
      await page.getByTestId("club-row").first().hover();
      await shot(page, info, "02b-hover-club-row", { fullPage: false });
    }

    await page.getByTestId("club-row").first().click();
    await expect(page).toHaveURL(new RegExp(`/club/${CLUB}$`));
    await expect(page.getByRole("heading", { name: "CRBB The Runners" })).toBeVisible();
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
  test("make favourite, then home shows the club", async ({ page }, info) => {
    await page.goto(`/club/${CLUB}`);
    await page.getByTestId("set-favourite").click();
    await expect(page.getByTestId("fav-badge")).toBeVisible();
    await page.getByRole("link", { name: "Favoris", exact: true }).filter({ visible: true }).first().click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "CRBB The Runners" })).toBeVisible();
    await shot(page, info, "10-home-favourite", { fullPage: false });
  });
});

test.describe("favourite club", () => {
  test.use({ fav: CLUB });

  test("upcoming games, full page", async ({ page }, info) => {
    await page.goto("/");
    await expect(page.getByRole("tab", { name: /À venir/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("game").first()).toBeVisible();
    await shot(page, info, "11-club-upcoming");
    if (isDesktop(info)) {
      await page.getByTestId("game").first().hover();
      await shot(page, info, "11b-hover-game", { fullPage: false });
    }
  });

  test("results with scores", async ({ page }, info) => {
    await page.goto("/");
    await page.getByRole("tab", { name: /Résultats/ }).click();
    const first = page.getByTestId("game").first();
    await expect(first.locator(".score").first()).toHaveText(/\d+/);
    // win/loss badge from the club's point of view
    await expect(first.locator(".result")).toHaveText(/^[VD]$/);
    await shot(page, info, "12-club-results", { fullPage: false });
  });

  test("team filter narrows the games and the calendar feed", async ({ page }, info) => {
    await page.goto("/");
    await expect(page.getByTestId("game").first()).toBeVisible();
    const all = await page.getByTestId("game").count();
    await page.getByRole("button", { name: "P3D B", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`team=${TEAM}`));
    await expect.poll(() => page.getByTestId("game").count()).toBeLessThan(all);
    await expect(page.getByTestId("calendar-default")).toHaveAttribute("href", new RegExp(`^webcal://.+/ics/team/${TEAM}\\.ics\\?lang=fr$`));
    await shot(page, info, "13-club-team-filter", { fullPage: false });
    if (isDesktop(info)) {
      await page.getByRole("button", { name: "P2D A", exact: true }).hover();
      await shot(page, info, "13b-hover-chip", { fullPage: false });
    }
  });

  test("several teams can be selected at once", async ({ page }, info) => {
    await page.goto("/");
    const upcoming = async () => Number(await page.getByRole("tab", { name: /À venir/ }).locator(".count").textContent());
    const chip = (name: string) => page.getByRole("button", { name, exact: true });

    await chip("P3D B").click();
    await expect(chip("P3D B")).toHaveAttribute("aria-pressed", "true");
    const one = await upcoming();

    await chip("P2H A").click();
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
    await page.goto("/");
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
    await page.goto("/");
    await page.getByRole("button", { name: "NL" }).click();
    await expect(page.getByRole("tab", { name: /Komend/ })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "nl");
    await shot(page, info, "15-club-nl", { fullPage: false });
    await page.reload();
    await expect(page.getByRole("tab", { name: /Komend/ })).toBeVisible();
  });

  test("dark mode", async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await page.getByRole("tab", { name: /Résultats/ }).click();
    await expect(page.getByTestId("game").first()).toBeVisible();
    await shot(page, info, "16-club-dark", { fullPage: false });
  });
});
