import { CLUB, SERIES, expect, isDesktop, shot, test } from "./helpers";

test.use({ fav: CLUB });

test("theme follows the device until the user picks light or dark", async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");

  const toggle = page.getByRole("button", { name: "Mode sombre", exact: true });
  const body = page.locator("body");
  const logo = page.getByRole("link", { name: "AWBB", exact: true }).locator("img");
  await expect(page.getByRole("heading", { name: "CRBB The Runners" })).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(body).toHaveCSS("background-color", "rgb(19, 20, 22)");
  await expect(logo).toHaveAttribute("src", "/brand/awbb-standard.webp");
  await expect(logo).toHaveJSProperty("naturalWidth", 144);
  await expect(toggle).toBeInViewport({ ratio: 1 });
  await shot(page, info, "60-theme-dark", { fullPage: false });
  if (isDesktop(info)) {
    await toggle.hover();
    await shot(page, info, "60b-hover-theme-dark", { fullPage: false });
    await page.mouse.move(0, 0);
  }

  await page.emulateMedia({ colorScheme: "light" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(body).toHaveCSS("background-color", "rgb(245, 245, 245)");
  await shot(page, info, "61-theme-light", { fullPage: false });
  if (isDesktop(info)) {
    await toggle.hover();
    await shot(page, info, "61b-hover-theme-light", { fullPage: false });
  }

  await toggle.click();
  await expect(body).toHaveCSS("background-color", "rgb(19, 20, 22)");
  await page.goto(`/series/${SERIES}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("P3 Dames A");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(body).toHaveCSS("background-color", "rgb(19, 20, 22)");
  await expect(page.locator('meta[name="theme-color"][media="all"]')).toHaveAttribute("content", "#131416");
  await shot(page, info, "62-dark-standings", { fullPage: false });

  await page.emulateMedia({ colorScheme: "dark" });
  await toggle.click();
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(body).toHaveCSS("background-color", "rgb(245, 245, 245)");
  await expect(page.locator('meta[name="theme-color"][media="all"]')).toHaveAttribute("content", "#f5f5f5");
});
