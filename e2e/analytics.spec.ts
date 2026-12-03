import type { BrowserContext, Page } from "@playwright/test";
import { CLUB, expect, shot, test } from "./helpers";

// The production image is built without an endpoint; these tests switch counting on
// by rewriting the page HTML and answer the counter themselves. Nothing leaves the test.
const ENDPOINT = "https://awbb-test.goatcounter.com/count";
type Counter = "ok" | "fail" | "block" | "hang";

async function enable(page: Page) {
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
  await page.route((url) => url.hostname === "localhost", async (route) => {
    if (route.request().resourceType() !== "document") return route.fallback();
    const response = await route.fetch();
    const body = (await response.text()).replace('<meta name="goatcounter" content="" />', `<meta name="goatcounter" content="${ENDPOINT}" />`);
    await route.fulfill({ response, body });
  });
}

/** Records page views sent to the counter, which answers as `mode` says. */
async function counter(context: BrowserContext, mode: Counter = "ok") {
  const views: URL[] = [];
  const headers: Record<string, string>[] = [];
  await context.route(`${ENDPOINT}**`, async (route) => {
    views.push(new URL(route.request().url()));
    headers.push(await route.request().allHeaders());
    if (mode === "fail") return route.fulfill({ status: 500 });
    if (mode === "block") return route.abort("blockedbyclient");
    if (mode === "hang") return; // never answers
    await route.fulfill({ status: 200, contentType: "image/gif", body: Buffer.from("R0lGODlhAQABAAAAACw=", "base64") });
  });
  return { paths: () => views.filter((v) => v.searchParams.get("e") !== "true").map((v) => v.searchParams.get("p")), views, headers };
}

const pageErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};

/** Lets queued idle work (where page views are sent) run. */
const settle = (page: Page) => page.evaluate(() => new Promise((done) => requestIdleCallback(() => setTimeout(done, 200), { timeout: 6000 })));

const navLink = (page: Page, href: string) => page.locator(`a[href="${href}"]:visible`).first();

test("counts one page view per page, without view state or identifiers", async ({ context, page }) => {
  const errors = pageErrors(page);
  const { paths, views, headers } = await counter(context);
  await enable(page);

  await page.goto(`/club/${CLUB}?theme=dark`);
  await expect(page.getByRole("heading", { name: "CRBB The Runners", exact: true })).toBeVisible();
  await expect.poll(paths).toEqual([`/club/${CLUB}`]);
  const [first] = views;
  expect(first.searchParams.get("t")).toBe("CRBB The Runners"); // sent once the club has loaded
  expect(["360,0,1", "1280,0,1", "1920,0,1"]).toContain(first.searchParams.get("s")); // a device class only
  expect(first.searchParams.get("r")).toBe("");
  expect(first.searchParams.has("q")).toBe(false);
  await expect(page.locator("footer")).toContainText("Statistiques de visite anonymes, sans cookies.");

  await page.getByRole("tab", { name: /Résultats/ }).click();
  await expect(page).toHaveURL(/view=/);
  await navLink(page, "/competitions").click();
  await expect(page.getByRole("heading", { name: "Compétitions" }).first()).toBeVisible();
  await expect.poll(paths).toEqual([`/club/${CLUB}`, "/competitions"]);

  await page.goBack();
  await expect.poll(paths).toEqual([`/club/${CLUB}`, "/competitions", `/club/${CLUB}`]);
  await settle(page);
  expect(paths()).toHaveLength(3);
  expect(await page.evaluate(() => document.cookie)).toBe("");
  for (const sent of headers) {
    expect(sent).not.toHaveProperty("cookie");
    expect(sent).not.toHaveProperty("referer");
  }
  expect(errors).toEqual([]);
});

test("sends nothing when no endpoint is configured", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
  const external: string[] = [];
  page.on("request", (request) => {
    if (!["localhost", "tile.openstreetmap.org"].includes(new URL(request.url()).hostname)) external.push(request.url());
  });
  await page.goto("/");
  await navLink(page, "/clubs").click();
  await expect(page).toHaveURL(/\/clubs$/);
  await settle(page);
  expect(external).toEqual([]);
  await expect(page.locator('meta[name="goatcounter"]')).toHaveAttribute("content", "");
  await expect(page.locator("footer")).not.toContainText("Statistiques"); // no notice for what is not done
});

for (const signal of ["Do Not Track", "Global Privacy Control"]) {
  test(`sends nothing with ${signal}`, async ({ context, page }) => {
    const { views } = await counter(context);
    await enable(page);
    await page.addInitScript((dnt) => {
      if (dnt) Object.defineProperty(Navigator.prototype, "doNotTrack", { get: () => "1" });
      else Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { get: () => true });
    }, signal === "Do Not Track");
    await page.goto("/");
    await navLink(page, "/clubs").click();
    await expect(page).toHaveURL(/\/clubs$/);
    await settle(page);
    expect(views).toEqual([]);
  });
}

for (const mode of ["fail", "block", "hang"] as const) {
  test(`pages work when the counter ${mode === "fail" ? "fails" : mode === "block" ? "is blocked" : "hangs"}`, async ({ context, page }, info) => {
    const errors = pageErrors(page);
    const { views } = await counter(context, mode);
    await enable(page);
    await page.goto(`/club/${CLUB}`);
    await expect(page.getByRole("heading", { name: "CRBB The Runners", exact: true })).toBeVisible();
    await expect.poll(() => views.length).toBe(1);
    await navLink(page, "/competitions").click();
    await expect(page.getByRole("heading", { name: "Compétitions" }).first()).toBeVisible();
    await expect.poll(() => views.length).toBe(2);
    await page.goBack();
    await page.getByRole("tab", { name: /Résultats/ }).click();
    await expect(page.getByTestId("game").first()).toBeVisible();
    expect(errors).toEqual([]);
    if (mode === "hang") await shot(page, info, "96-analytics-counter-hangs", { fullPage: false });
  });
}

test.describe("with the service worker", () => {
  test.use({ serviceWorkers: "allow", fav: CLUB });

  test("passes counts through, never caches them, and stays quiet offline", async ({ context, page }) => {
    const errors = pageErrors(page);
    const { paths } = await counter(context);
    await enable(page);
    await page.goto(`/club/${CLUB}`);
    await expect(page.getByRole("heading", { name: "CRBB The Runners", exact: true })).toBeVisible();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await expect.poll(paths).toEqual([`/club/${CLUB}`]);

    // Controlled by the worker now: the next count passes through it.
    await navLink(page, "/").click();
    await expect(page.getByTestId("favourite-club")).toBeVisible();
    await expect.poll(paths).toEqual([`/club/${CLUB}`, "/"]);
    const cached = await page.evaluate(async () => {
      const urls: string[] = [];
      for (const name of await caches.keys()) urls.push(...(await (await caches.open(name)).keys()).map((r) => r.url));
      return urls.filter((url) => !url.startsWith(location.origin)).length + "/" + urls.length;
    });
    expect(cached).toMatch(/^0\/[1-9]/);

    await context.setOffline(true);
    await page.getByTestId("favourite-club").click();
    await expect(page.getByRole("heading", { name: "CRBB The Runners", exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "CRBB The Runners", exact: true })).toBeVisible();
    await settle(page);
    expect(paths()).toEqual([`/club/${CLUB}`, "/"]);
    expect(errors).toEqual([]);
  });
});
