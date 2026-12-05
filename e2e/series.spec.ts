import { CLUB, SERIES, expect, isDesktop, shot, test } from "./helpers";

test.describe("competitions", () => {
  test("browse by province and open a series", async ({ page }, info) => {
    await page.goto("/competitions");
    await expect(page.getByTestId("series-row").first()).toBeVisible();
    await shot(page, info, "20-competitions", { fullPage: false });

    await page.getByRole("button", { name: "Bxl-BW" }).click();
    await page.getByRole("searchbox").fill("P3 Dames");
    await expect(page.getByTestId("series-row").first()).toBeVisible();
    await shot(page, info, "21-competitions-filtered", { fullPage: false });
    if (isDesktop(info)) {
      await page.getByTestId("series-row").first().hover();
      await shot(page, info, "21b-hover-series-row", { fullPage: false });
    }
    await page.getByRole("link", { name: "P3 Dames A" }).click();
    await expect(page).toHaveURL(new RegExp(`/series/${SERIES}`));
  });
});

test.describe("series page", () => {
  test.use({ fav: CLUB });

  test("standings highlight the favourite club", async ({ page }, info) => {
    await page.goto(`/series/${SERIES}`);
    await expect(page.getByRole("heading", { name: "P3 Dames A" })).toBeVisible();
    await expect(page.locator("table.standings tbody tr")).not.toHaveCount(0);
    await expect(page.locator("tr.is-ours")).toHaveCount(1);
    await shot(page, info, "22-standings");
    if (isDesktop(info)) {
      await page.locator("table.standings tbody tr").nth(2).hover();
      await shot(page, info, "22b-hover-standings-row", { fullPage: false });
    }
  });

  test("results", async ({ page }, info) => {
    await page.goto(`/series/${SERIES}?view=results`);
    await expect(page.getByTestId("game").first()).toBeVisible();
    // no club context column in a series' result list
    await expect(page.locator(".game-time")).toHaveCount(0);
    await shot(page, info, "23-series-results", { fullPage: false });
  });

  test("upcoming shows team form within the card rows", async ({ page }, info) => {
    await page.goto(`/series/${SERIES}?view=upcoming`);
    const game = page.getByTestId("game").filter({
      has: page.locator(`a.game-link[href="/match/${SERIES}/470352"]`),
    });
    const forms = game.getByRole("img", { name: /^Forme récente/ });
    await expect(forms).toHaveCount(2);
    await expect(forms.first().locator(".form-mark")).toHaveCount(5);
    await expect(game.getByTestId("previous-meeting")).toHaveCount(0);
    await expect(game.getByRole("link", { name: /Centre Sportif/ })).toHaveCount(0);
    const formFits = await game.locator(".team-line").evaluateAll((rows, desktop) => rows.every((row) => {
      const name = row.querySelector(".team-name")!.getBoundingClientRect();
      const form = row.querySelector(".game-form .form")!.getBoundingClientRect();
      return desktop
        ? form.left >= name.right && form.top < name.bottom && form.bottom > name.top
        : form.left === name.left && form.top >= name.bottom && form.right <= name.right;
    }), isDesktop(info));
    expect(formFits).toBe(true);
    await game.scrollIntoViewIfNeeded();
    await shot(page, info, "25-upcoming-form", { fullPage: false });
    if (isDesktop(info)) {
      await game.hover();
      await shot(page, info, "25b-hover-upcoming-form", { fullPage: false });
    }
  });

  test("bigger series (P1 Liège) standings", async ({ page }, info) => {
    await page.goto(`/series/6576`);
    await expect(page.locator("table.standings tbody tr")).toHaveCount(14);
    await shot(page, info, "24-standings-p1");
  });
});

test.describe("errors", () => {
  test("unknown club", async ({ page }, info) => {
    await page.goto("/club/99999999");
    await expect(page.getByText("Page introuvable.")).toBeVisible();
    await shot(page, info, "30-not-found", { fullPage: false });
  });
});
