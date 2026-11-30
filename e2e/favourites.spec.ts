import { CLUB, SERIES, expect, isDesktop, shot, test } from "./helpers";

const AUDERGHEM = 1282;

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
});
