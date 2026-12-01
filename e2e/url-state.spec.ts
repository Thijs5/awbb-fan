import { CLUB, NOW, SERIES, TEAM, expect, isDesktop, settingsTrigger, shot, test } from "./helpers";

test("directory searches and filters survive reload and browser history", async ({ page }, info) => {
  await page.goto("/competitions");
  const search = page.getByRole("searchbox");
  const province = page.getByRole("button", { name: "Bxl-BW", exact: true });
  const result = page.getByRole("link", { name: "P3 Dames A", exact: true });

  await search.fill("P3 Dames");
  await province.click();
  const url = page.url();
  expect([...new URL(url).searchParams.entries()]).toEqual([["q", "P3 Dames"], ["org", "Bxl-BW"]]);
  await page.reload();
  await expect(search).toHaveValue("P3 Dames");
  await expect(province).toHaveAttribute("aria-pressed", "true");
  await expect(result).toBeVisible();
  if (isDesktop(info)) await result.hover();
  await shot(page, info, "url-competition-filters", { fullPage: false });

  await page.goBack();
  await expect(search).toHaveValue("P3 Dames");
  await expect(province).toHaveAttribute("aria-pressed", "false");
  await page.goForward();
  await expect(page).toHaveURL(url);
  await expect(province).toHaveAttribute("aria-pressed", "true");

  await page.goto("/?browse=clubs&league=Li%C3%A8ge&q=jauche");
  await expect(page).toHaveURL("/clubs?league=Li%C3%A8ge&q=jauche");
  await expect(search).toHaveValue("jauche");
  await expect(page.getByTestId("club-row")).toHaveCount(1);
  await expect(page.getByTestId("club-row")).toContainText("Orp-Jauche");

  await page.getByTestId("search-button").click();
  await search.fill("auder");
  await expect(page).toHaveURL("/search?q=auder");
  await page.reload();
  await expect(search).toHaveValue("auder");
  await expect(page.getByTestId("search-result").first()).toContainText("RBC Auderghem");
  await search.press("Escape");
  await expect(page).toHaveURL("/clubs?league=Li%C3%A8ge&q=jauche");
});

test("quick search closes to its origin after theme changes", async ({ page }) => {
  const origin = `/series/${SERIES}?view=results`;
  await page.goto(origin);
  const trigger = page.getByTestId("search-button");
  await trigger.click();
  const search = page.getByRole("searchbox");
  await search.fill("runners");
  await settingsTrigger(page).click();
  await page.getByRole("button", { name: "Sombre", exact: true }).click();
  await settingsTrigger(page).click();
  await page.getByRole("button", { name: "Clair", exact: true }).click();
  await expect(page).toHaveURL("/search?q=runners&theme=light");
  await search.press("Escape");
  await expect(page).toHaveURL(origin);
  await expect(trigger).toBeFocused();
  await page.goForward();
  await expect(search).toHaveValue("runners");
  await trigger.click();
  await expect(page).toHaveURL(origin);
});

test("shared club links restore filters, layout, and calendar options without saving favourites", async ({ page, browser }, info) => {
  await page.goto(`/club/${CLUB}`);
  await page.getByTestId("favourite-toggle").click();
  await page.getByRole("button", { name: "P3D B", exact: true }).click();
  const group = page.getByRole("button", { name: "Par date" });
  await group.click();
  await page.getByTestId("subscribe").click();
  const shared = page.url();
  expect(Object.fromEntries(new URL(shared).searchParams)).toEqual({ team: String(TEAM), layout: "grouped", calendar: "open" });

  const recipient = await browser.newContext({ locale: "nl-BE" });
  try {
    const incoming = await recipient.newPage();
    await incoming.clock.setFixedTime(NOW);
    await incoming.goto(shared);
    await expect(incoming.locator("html")).toHaveAttribute("lang", "nl");
    await expect(incoming.getByRole("heading", { name: "CRBB The Runners", exact: true })).toBeVisible();
    await expect(incoming.getByRole("button", { name: "P3D B", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(incoming.getByTestId("subscribe")).toHaveAttribute("aria-expanded", "true");
    await expect(incoming.locator(".day-heading").first()).toBeVisible();
    await expect(incoming.getByTestId("favourite-toggle")).toHaveAttribute("aria-pressed", "false");
    await incoming.goto(`/?club=${CLUB}`);
    await expect(incoming.getByRole("heading", { name: "Nog geen favorieten" })).toBeVisible();
  } finally {
    await recipient.close();
  }

  await page.goBack();
  await expect(page.getByTestId("subscribe")).toHaveAttribute("aria-expanded", "false");
  await expect(group).toHaveAttribute("aria-pressed", "true");
  await page.goForward();
  await expect(page.getByTestId("subscribe")).toHaveAttribute("aria-expanded", "true");
  await page.locator(".calendar-card").scrollIntoViewIfNeeded();
  if (isDesktop(info)) await page.getByTestId("subscribe").hover();
  await shot(page, info, "url-calendar-options", { fullPage: false });
});

test("expanded game lists restore their size when revisiting a tab", async ({ page }, info) => {
  await page.goto(`/club/${CLUB}?view=results`);
  const games = page.getByTestId("game");
  await expect(games).toHaveCount(30);
  const more = page.getByRole("button", { name: "Afficher plus" });
  if (isDesktop(info)) {
    await more.hover();
    await shot(page, info, "url-hover-more-games", { fullPage: false });
  }
  await more.click();
  await expect(page).toHaveURL(/limit=60/);
  await expect(games).toHaveCount(60);
  await page.reload();
  await expect(games).toHaveCount(60);
  await page.getByRole("tab", { name: /À venir/ }).click();
  await expect(page).toHaveURL(/view=upcoming$/);
  await page.goBack();
  await expect(games).toHaveCount(60);
  await page.goBack();
  await expect(games).toHaveCount(30);
  await shot(page, info, "url-results-list", { fullPage: false });
});

test("team links restore the stats and achievements selections", async ({ page }, info) => {
  await page.goto(`/team/${TEAM}`);
  const stats = page.getByRole("button", { name: "Statistiques", exact: true });
  const weak = page.getByRole("button", { name: "Points faibles", exact: true });
  await stats.click();
  await weak.click();
  await expect(page).toHaveURL(`/team/${TEAM}?table=stats&achievements=worst`);

  await page.reload();
  await expect(stats).toHaveAttribute("aria-pressed", "true");
  await expect(weak).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("region", { name: "Distinctions de la série" }).scrollIntoViewIfNeeded();
  if (isDesktop(info)) await page.getByRole("button", { name: "Points forts", exact: true }).hover();
  await shot(page, info, "url-team-achievements", { fullPage: false });
  await page.goBack();
  await expect(weak).toHaveAttribute("aria-pressed", "false");
  await page.goBack();
  await expect(stats).toHaveAttribute("aria-pressed", "false");
});

test("a match link restores kit colours and explicit theme", async ({ page }, info) => {
  await page.route("https://www.openstreetmap.org/export/embed.html?*", (route) =>
    route.fulfill({ path: "e2e/fixtures/venue-map.html", contentType: "text/html" }));
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(`/match/${SERIES}/470352`);
  const kits = page.getByTestId("match-kits");
  await kits.locator("summary").press("Enter");
  await expect(kits).toHaveAttribute("open", "");
  await settingsTrigger(page).click();
  await page.getByRole("button", { name: "Sombre", exact: true }).click();
  await expect(page).toHaveURL(/kits=open&theme=dark$/);

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(kits).toHaveAttribute("open", "");
  await kits.scrollIntoViewIfNeeded();
  if (isDesktop(info)) await kits.locator("summary").hover();
  await shot(page, info, "url-match-kits", { fullPage: false });

  await page.getByRole("link", { name: "P3 Dames A", exact: true }).click();
  await expect(page).toHaveURL(`/series/${SERIES}?theme=dark`);
  await page.goBack();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(kits).toHaveAttribute("open", "");
  await page.goBack();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(kits).toHaveAttribute("open", "");
  await page.goBack();
  await expect(kits).not.toHaveAttribute("open", "");
});
