import type { Locator, Page } from "@playwright/test";
import { SERIES, expect, isDesktop, shot, test } from "./helpers";

const MATCH = `/match/${SERIES}/470352`;

async function centre(map: Locator) {
  await map.evaluate((element) => element.scrollIntoView({ block: "center" }));
}

async function swipeMap(page: Page, map: Locator, fingers: 1 | 2) {
  const box = (await map.boundingBox())!;
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height * 0.72);
  const session = await page.context().newCDPSession(page);
  try {
    const points = (offset: number) => fingers === 1
      ? [{ x, y: y - offset, id: 1 }]
      : [{ x: x - 30, y: y - offset, id: 1 }, { x: x + 30, y: y - offset, id: 2 }];
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(0) });
    for (const offset of [26, 52, 78, 104]) {
      await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(offset) });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } finally {
    await session.detach();
  }
}

test("the map keeps ordinary scrolling and responds to deliberate gestures", async ({ page }, info) => {
  const desktop = isDesktop(info);
  await page.goto(MATCH);
  const map = page.getByRole("region", { name: "Carte de la salle" });
  await centre(map);
  await expect(map.getByRole("link", { name: "OpenStreetMap contributors" })).toBeVisible();
  await expect(map.locator(".leaflet-tile-loaded").first()).toBeVisible();
  await expect(page.getByTestId("directions")).toHaveAttribute("href", /google\.com\/maps/);
  const pinPosition = () => map.evaluate((element) => {
    const mapBounds = element.getBoundingClientRect();
    const pinBounds = element.querySelector(".venue-map-pin")!.getBoundingClientRect();
    return { x: pinBounds.x - mapBounds.x, y: pinBounds.y - mapBounds.y };
  });
  const pageScroll = () => page.evaluate(() => window.scrollY);
  await shot(page, info, "venue-map-preview", { fullPage: false });

  const previousScroll = await pageScroll();
  const originalPin = await pinPosition();
  if (desktop) {
    await map.hover();
    await shot(page, info, "venue-map-hover", { fullPage: false });
    await page.mouse.wheel(0, 130);
  } else {
    await swipeMap(page, map, 1);
  }
  await expect.poll(pageScroll).toBeGreaterThan(previousScroll);
  expect(await pinPosition()).toEqual(originalPin);
  // Start the map gesture on a fresh page so touch scroll momentum has ended.
  await page.reload();
  await centre(map);
  await expect(map.locator(".leaflet-tile-loaded").first()).toBeVisible();
  const scrollBeforeGesture = await pageScroll();
  const pinBeforeGesture = await pinPosition();

  if (desktop) {
    await map.hover();
    await page.keyboard.down("Control");
    try {
      await page.mouse.wheel(0, -45);
    } finally {
      await page.keyboard.up("Control");
    }
    await expect(map.locator('.leaflet-tile-loaded[src*="/16/"]').first()).toBeVisible();
    await map.focus();
    await expect(map).toBeFocused();
    const beforePan = await pinPosition();
    await page.keyboard.press("ArrowRight");
    await expect.poll(pinPosition).not.toEqual(beforePan);
    await shot(page, info, "venue-map-focus", { fullPage: false });
    const box = (await map.boundingBox())!;
    const beforeDrag = await pinPosition();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 4 });
    await page.mouse.up();
    await expect.poll(pinPosition).not.toEqual(beforeDrag);
  } else {
    await swipeMap(page, map, 2);
    await expect.poll(pinPosition).not.toEqual(pinBeforeGesture);
  }
  expect(await pageScroll()).toBe(scrollBeforeGesture);
  await expect(page).toHaveURL(MATCH);
  await shot(page, info, "venue-map-gesture", { fullPage: false });
});

test("the venue address and directions stay available when the map goes offline", async ({ page, context }) => {
  await page.goto(MATCH);
  const map = page.getByRole("region", { name: "Carte de la salle" });
  await centre(map);
  await expect(map.locator(".leaflet-tile-loaded").first()).toBeVisible();
  const directions = page.getByTestId("directions");
  const address = directions.locator("..");
  const addressText = await address.innerText();

  await context.setOffline(true);
  await expect(map).toHaveCount(0);
  await expect(directions).toHaveAttribute("href", /google\.com\/maps/);
  await expect(address).toHaveText(addressText);

  await context.setOffline(false);
  await centre(map);
  await expect(map.locator(".leaflet-tile-loaded").first()).toBeVisible();
});
