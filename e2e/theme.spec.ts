import { mkdirSync } from "node:fs";
import { CLUB, SERIES, chooseLanguage, expect, isDesktop, settingsTrigger, shot, test } from "./helpers";

test.use({ fav: CLUB });

test("automatic follows the device and manual themes survive reload", async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(`/club/${CLUB}`);

  const trigger = settingsTrigger(page);
  const choices = page.locator(".topbar").getByRole("group", { name: "Thème", exact: true });
  const chooseTheme = async (label: string) => {
    await trigger.click();
    await choices.getByRole("button", { name: label, exact: true }).click();
    await expect(trigger).toBeFocused();
    await expect(choices).toBeHidden();
  };
  const expectTheme = async (mode: string, dark: boolean) => {
    await expect(page.locator("html")).toHaveAttribute("data-theme-mode", mode);
    await expect(page.locator("body")).toHaveCSS("background-color", dark ? "rgb(19, 20, 22)" : "rgb(245, 245, 245)");
    await expect(page.locator('meta[name="theme-color"][media="all"]')).toHaveAttribute("content", dark ? "#131416" : "#f5f5f5");
  };
  const logo = page.getByRole("link", { name: "BBS · Belgium Basket Scores", exact: true }).locator("img");
  await expect(page.getByRole("heading", { name: "CRBB The Runners" })).toBeVisible();
  await expectTheme("auto", true);
  expect(await logo.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  await expect(trigger).toBeInViewport({ ratio: 1 });
  await shot(page, info, "60-theme-dark", { fullPage: false });
  if (isDesktop(info)) {
    await trigger.hover();
    await shot(page, info, "60b-hover-settings-dark", { fullPage: false });
  }
  await trigger.click();
  const auto = choices.getByRole("button", { name: "Automatique" });
  await expect(auto).toHaveAttribute("aria-pressed", "true");
  await expect(auto).toHaveCSS("background-color", "rgb(237, 235, 230)");
  await expect(auto).toHaveCSS("color", "rgb(19, 20, 22)");
  await shot(page, info, "60c-settings-open-dark", { fullPage: false });
  if (isDesktop(info)) {
    await choices.getByRole("button", { name: "Clair" }).hover();
    await shot(page, info, "60d-hover-settings-option", { fullPage: false });
  }
  await trigger.press("Escape");
  await expect(choices).toBeHidden();
  await expect(trigger).toBeFocused();

  await page.emulateMedia({ colorScheme: "light" });
  await expectTheme("auto", false);
  await page.mouse.move(0, 0);
  await shot(page, info, "61-theme-light", { fullPage: false });
  await page.getByTestId("search-button").focus();
  await page.keyboard.press("Tab");
  await expect(trigger).toBeFocused();
  if (isDesktop(info)) await shot(page, info, "61c-focus-settings", { fullPage: false });
  await page.keyboard.press("Enter");
  await expect(choices).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.locator(".topbar").getByRole("button", { name: "FR", exact: true })).toBeFocused();
  await expect(auto).toHaveCSS("background-color", "rgb(23, 24, 27)");
  if (isDesktop(info)) await shot(page, info, "61d-focus-selected-setting", { fullPage: false });
  await page.keyboard.press("Escape");
  await expect(choices).toBeHidden();
  await expect(trigger).toBeFocused();

  await chooseTheme("Sombre");
  await expectTheme("dark", true);
  await page.goto(`/series/${SERIES}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("P3 Dames A");
  await expectTheme("dark", true);
  await shot(page, info, "62-dark-standings", { fullPage: false });

  await page.emulateMedia({ colorScheme: "dark" });
  await chooseTheme("Clair");
  await expectTheme("light", false);
  await page.reload();
  await expectTheme("light", false);
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  await expectTheme("light", false);

  await chooseTheme("Automatique");
  await expectTheme("auto", true);
  await page.reload();
  await expectTheme("auto", true);
  await page.emulateMedia({ colorScheme: "light" });
  await expectTheme("auto", false);
});

test("settings fit in every language and close on dismissal", async ({ page }, info) => {
  await page.goto("/components");
  const trigger = settingsTrigger(page);
  const panel = page.locator(".topbar .settings-panel");
  for (const [language, settings, theme, options] of [
    ["FR", "Paramètres", "Thème", ["Automatique", "Clair", "Sombre"]],
    ["NL", "Instellingen", "Thema", ["Automatisch", "Licht", "Donker"]],
    ["EN", "Settings", "Theme", ["Automatic", "Light", "Dark"]],
  ] as const) {
    await chooseLanguage(page, language);
    await expect(trigger).toHaveAccessibleName(settings);
    await trigger.click();
    const group = panel.getByRole("group", { name: theme, exact: true });
    await expect(group.getByRole("button")).toHaveText([...options]);
    await expect(panel).toBeInViewport({ ratio: 1 });
    await expect(panel.getByRole("button", { name: language, exact: true })).toHaveAttribute("aria-pressed", "true");
    if (language === "NL") {
      const directory = `e2e/screenshots/${info.project.name}`;
      mkdirSync(directory, { recursive: true });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `${directory}/63-settings-open-light-nl.png`, animations: "disabled" });
    }
    await page.locator(".component-swatches li").first().click();
    await expect(panel).toBeHidden();
  }
});
