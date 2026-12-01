import type { Locator, Page } from "@playwright/test";
import { SERIES, expect, isDesktop, shot, test } from "./helpers";

const MATCH = `/match/${SERIES}/470352`;
const OSM_EMBED = "https://www.openstreetmap.org/export/embed.html?*";

test.beforeEach(async ({ page }) => {
  await page.route(OSM_EMBED, (route) => route.fulfill({ path: "e2e/fixtures/venue-map.html", contentType: "text/html" }));
});

async function scrollOverMap(page: Page, map: Locator, desktop: boolean) {
  const bounds = await map.boundingBox();
  if (!bounds) throw new Error("Venue map is not visible");
  const x = Math.round(bounds.x + bounds.width / 2);
  const y = Math.round(bounds.y + bounds.height - 25);
  if (desktop) {
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, 130);
    return;
  }

  const session = await page.context().newCDPSession(page);
  try {
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (const offset of [26, 52, 78, 104]) {
      await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - offset }] });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } finally {
    await session.detach();
  }
}

test("the venue preview scrolls with the page until the map is activated", async ({ page }, info) => {
  const desktop = isDesktop(info);
  await page.goto(MATCH);
  const map = page.locator("iframe#venue-map");
  const frame = map.contentFrame();
  const activate = page.getByRole("button", { name: "Interagir avec la carte" });
  const exit = page.getByRole("button", { name: "Reprendre le défilement" });
  const zoom = frame.getByRole("button", { name: "Zoom in" });

  await expect(map).toHaveAttribute("loading", "lazy");
  await expect(map).toHaveAttribute("title", "Carte de la salle");
  await expect(map).toHaveAttribute("inert", "");
  await expect(map).toHaveCSS("pointer-events", "none");
  await expect(frame.getByRole("link", { name: /OpenStreetMap contributors/ })).toBeVisible();
  await expect(page.getByTestId("directions")).toHaveAttribute("href", /google\.com\/maps/);
  await shot(page, info, "venue-map-preview", { fullPage: false });

  const pageScroll = () => page.evaluate(() => window.scrollY);
  const gestures = () => frame.locator("body").getAttribute("data-gestures");

  if (desktop) {
    await activate.hover();
    await shot(page, info, "venue-map-hover", { fullPage: false });
    await activate.focus();
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("directions")).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(activate).toBeFocused();
    await page.mouse.move(0, 0);
    await shot(page, info, "venue-map-focus", { fullPage: false });
    await page.keyboard.press("Enter");
    await expect(exit).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(zoom).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(exit).toBeFocused();
  } else {
    await activate.tap();
  }
  await expect(exit).toBeVisible();
  await expect(page).toHaveURL(/map=interactive$/);
  await expect(map).not.toHaveAttribute("inert", "");
  await shot(page, info, "venue-map-active", { fullPage: false });

  const scrollBefore = await pageScroll();
  await scrollOverMap(page, map, desktop);
  await expect.poll(async () => Number(await gestures())).toBeGreaterThan(0);
  expect(await pageScroll()).toBe(scrollBefore);

  if (desktop) {
    await page.keyboard.press("Space");
    await expect(activate).toBeFocused();
  } else {
    await exit.tap();
  }
  await expect(map).toHaveAttribute("inert", "");
  const activatedGestures = await gestures();
  await scrollOverMap(page, map, desktop);
  await expect.poll(pageScroll).toBeGreaterThan(scrollBefore);
  expect(await gestures()).toBe(activatedGestures);
});

test("the venue address and directions stay available when the map goes offline", async ({ page, context }) => {
  await page.goto(MATCH);
  await page.getByRole("button", { name: "Interagir avec la carte" }).click();
  const directions = page.getByTestId("directions");
  const address = directions.locator("..");
  const addressText = await address.innerText();

  await context.setOffline(true);
  await expect(page.locator("iframe#venue-map")).toHaveCount(0);
  await expect(directions).toHaveAttribute("href", /google\.com\/maps/);
  await expect(address).toHaveText(addressText);

  await context.setOffline(false);
  await expect(page.getByRole("button", { name: "Reprendre le défilement" })).toBeVisible();
  await page.reload();
  await expect(page.locator("iframe#venue-map")).not.toHaveAttribute("inert", "");
});
