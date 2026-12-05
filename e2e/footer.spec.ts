import { chooseLanguage, expect, isDesktop, settingsTrigger, shot, test } from "./helpers";

test("the shared footer identifies BBS as unofficial and links to its sources and code", async ({ page }, info) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  const github = footer.getByRole("link", { name: "GitHub", exact: true });
  const awbb = footer.getByRole("link", { name: "AWBB", exact: true });
  const vbl = footer.getByRole("link", { name: "Basketbal Vlaanderen", exact: true });
  await expect(github).toHaveAttribute("href", "https://github.com/Thijs5/awbb-fan");
  await expect(awbb).toHaveAttribute("href", "https://www.awbb.be/");
  await expect(vbl).toHaveAttribute("href", "https://www.basketbal.vlaanderen/");
  await expect(footer.getByText("BBS est une application non officielle.")).toBeVisible();
  await expect(footer.getByText("Sources des données")).toBeVisible();

  await footer.scrollIntoViewIfNeeded();
  await expect(footer).toBeInViewport({ ratio: 1 });
  await shot(page, info, "footer-federations", { fullPage: false });
  for (const link of [awbb, vbl]) {
    expect(await link.getByRole("img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  }
  if (isDesktop(info)) {
    const border = await awbb.evaluate((link) => getComputedStyle(link).borderColor);
    await awbb.hover();
    await expect.poll(() => awbb.evaluate((link) => getComputedStyle(link).borderColor)).not.toBe(border);
    await shot(page, info, "footer-federations-hover", { fullPage: false });
  }
  await github.press("Tab");
  await expect(awbb).toBeFocused();
  await expect(awbb).toHaveCSS("outline-style", "solid");
  await shot(page, info, "footer-federations-focus", { fullPage: false });

  await chooseLanguage(page, "NL");
  await settingsTrigger(page).click();
  await page.getByRole("button", { name: "Donker", exact: true }).click();
  await expect(footer.getByText("BBS is een niet-officiële app.")).toBeVisible();
  await expect(footer.getByText("Gegevensbronnen")).toBeVisible();
  await footer.scrollIntoViewIfNeeded();
  await expect(vbl).toBeInViewport({ ratio: 1 });
  await shot(page, info, "footer-federations-dutch-dark", { fullPage: false });
});
