import { CLUB, SERIES, expect, isDesktop, settingsTrigger, shot, test } from "./helpers";

test.use({ fav: CLUB });

test("settings change the text size, keep it across pages, and can reset it", async ({ page }, info) => {
  await page.goto("/");
  const teamName = page.locator(".team-name").first();
  await expect(teamName).toHaveCSS("font-size", "16px");
  const trigger = settingsTrigger(page);
  await trigger.click();
  const control = page.getByRole("group", { name: "Taille du texte", exact: true });
  const smaller = control.getByRole("button", { name: "Réduire le texte" });
  const larger = control.getByRole("button", { name: "Agrandir le texte" });

  await smaller.press("Enter");
  await expect(control.getByRole("status")).toHaveText("90%");
  await expect(teamName).toHaveCSS("font-size", "14.4px");
  await smaller.press("Enter");
  await expect(control.getByRole("status")).toHaveText("80%");
  await expect(smaller).toBeDisabled();
  await expect(teamName).toHaveCSS("font-size", "12.8px");
  await shot(page, info, "text-size-small", { fullPage: false });

  await page.reload();
  await expect(teamName).toHaveCSS("font-size", "12.8px");
  await shot(page, info, "text-size-small-favourites", { fullPage: false });
  await trigger.click();
  await expect(control.getByRole("status")).toHaveText("80%");
  await expect(smaller).toBeDisabled();

  for (const size of [90, 100, 110, 120, 130]) {
    await larger.press("Enter");
    await expect(control.getByRole("status")).toHaveText(`${size}%`);
  }
  await expect(larger).toBeDisabled();
  await expect(larger).toBeFocused();
  await expect(teamName).toHaveCSS("font-size", "20.8px");
  await expect(control).toBeInViewport({ ratio: 1 });
  await shot(page, info, "text-size-large", { fullPage: false });
  if (isDesktop(info)) {
    await smaller.hover();
    await shot(page, info, "text-size-hover", { fullPage: false });
  }

  await page.goto(`/match/${SERIES}/470350`);
  const scoreboard = page.getByTestId("scoreboard");
  await expect(scoreboard.locator(".board-score")).toHaveText(["40", "47"]);
  await expect(scoreboard.locator(".board-team").first()).toHaveCSS("font-size", "23.4px");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(await page.evaluate(() => innerWidth));
  await shot(page, info, "text-size-large-scoreboard", { fullPage: false });

  await page.reload();
  await expect(scoreboard.locator(".board-team").first()).toHaveCSS("font-size", "23.4px");
  await trigger.click();
  await control.getByRole("button", { name: /Rétablir la taille par défaut/ }).click();
  await expect(control.getByRole("status")).toHaveText("100%");
  await expect(scoreboard.locator(".board-team").first()).toHaveCSS("font-size", "18px");
});
