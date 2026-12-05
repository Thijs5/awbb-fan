import { CLUB, chooseLanguage, expect, isDesktop, settingsTrigger, shot, test } from "./helpers";

test("the shared footer identifies BBS as unofficial and links to its sources and code", async ({ page }, info) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  const github = footer.getByRole("link", { name: /GitHub$/ });
  const sources = footer.getByRole("navigation", { name: "Sources des données" });
  const awbb = sources.getByRole("link", { name: "AWBB", exact: true });
  const vbl = sources.getByRole("link", { name: "Basketbal Vlaanderen", exact: true });
  await expect(github).toHaveAttribute("href", "https://github.com/Thijs5/awbb-fan");
  await expect(github.getByRole("img")).toHaveAttribute("src", "/brand/github.webp");
  await expect(github).toHaveAccessibleName("Code source GitHub");
  await expect(sources.getByRole("link")).toHaveCount(2);
  await expect(awbb).toHaveAttribute("href", "https://www.awbb.be/");
  await expect(awbb.locator("img:visible")).toHaveAttribute("src", "/brand/awbb-standard.webp");
  await expect(vbl).toHaveAttribute("href", "https://www.basketbal.vlaanderen/");
  await expect(footer.getByText("BBS est une application non officielle.")).toBeVisible();
  await expect(footer.getByText("Sources des données")).toBeVisible();

  await footer.scrollIntoViewIfNeeded();
  await expect(footer).toBeInViewport({ ratio: 1 });
  await shot(page, info, "footer-federations", { fullPage: false });
  for (const link of [awbb, vbl, github]) {
    await expect(link).toHaveCSS("border-top-width", "0px");
    const mark = link.locator("img:visible");
    expect(await mark.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    const [image, label, row] = await Promise.all([mark.boundingBox(), link.locator("span").boundingBox(), link.boundingBox()]);
    expect(label!.x - (image!.x + image!.width)).toBeCloseTo(12, 0);
    expect(row!.height).toBeGreaterThanOrEqual(44);
  }
  if (isDesktop(info)) {
    await github.hover();
    await expect(github.getByText("Code source")).toHaveCSS("text-decoration-line", "underline");
    await shot(page, info, "footer-federations-hover", { fullPage: false });
  }
  await vbl.press("Tab");
  await expect(github).toBeFocused();
  await expect(github).toHaveCSS("outline-style", "solid");
  await shot(page, info, "footer-federations-focus", { fullPage: false });

  await chooseLanguage(page, "NL");
  await settingsTrigger(page).click();
  await page.getByRole("button", { name: "Donker", exact: true }).click();
  await expect(footer.getByText("BBS is een niet-officiële app.")).toBeVisible();
  await expect(footer.getByText("Gegevensbronnen")).toBeVisible();
  await expect(footer.getByText("Broncode")).toBeVisible();
  await footer.scrollIntoViewIfNeeded();
  const brandedLinks = footer.locator(".footer-link img:visible");
  await expect(brandedLinks).toHaveCount(3);
  for (const [index, path] of ["awbb-standard-dark", "basketbal-vlaanderen-dark", "github-dark"].entries()) {
    await expect(brandedLinks.nth(index)).toHaveAttribute("src", `/brand/${path}.webp`);
  }
  await expect(footer).toBeInViewport({ ratio: 1 });
  await shot(page, info, "footer-federations-dutch-dark", { fullPage: false });
});

test("the footer follows the results and fits with enlarged text", async ({ page }, info) => {
  await page.addInitScript(() => localStorage.setItem("textSize", "130"));
  await page.goto(`/club/${CLUB}?view=results&theme=dark`);
  await expect(page.getByTestId("game").first()).toBeVisible();
  const footer = page.getByRole("contentinfo");
  const main = page.getByRole("main");
  await expect(main).toHaveCSS("font-size", "20.8px");
  await expect(footer).not.toBeInViewport();
  await footer.scrollIntoViewIfNeeded();
  await expect(footer).toBeInViewport({ ratio: 1 });
  await shot(page, info, "footer-results-large-text", { fullPage: false });

  if (!isDesktop(info)) {
    await page.setViewportSize({ width: 320, height: 844 });
    await footer.scrollIntoViewIfNeeded();
    await expect(footer).toBeInViewport({ ratio: 1 });
    expect(await footer.evaluate((element) => element.scrollWidth)).toBe(320);
    await shot(page, info, "footer-results-narrow-large-text", { fullPage: false });
  }
});
