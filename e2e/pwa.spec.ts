import { createHash } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Page } from "@playwright/test";
import { CLUB, SERIES, chooseLanguage, expect, isDesktop, shot, test } from "./helpers";

test.use({ serviceWorkers: "allow", fav: CLUB });

const clubHeading = (page: Page) => page.getByRole("heading", { name: "CRBB The Runners", exact: true });
const noConnection = (page: Page) => page.getByText("Pas de connexion Internet", { exact: true });
const failedRefresh = (page: Page) => page.getByText("Impossible d’actualiser les données", { exact: true });
const shellCacheNames = (page: Page) => page.evaluate(async () => (
  (await caches.keys()).filter((name) => name.startsWith("awbb-fan:/shell-"))
));

async function waitForWorker(page: Page) {
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
}

test("reopens favourite games and a visited standings page offline", async ({ context, page }, info) => {
  await page.goto("/");
  await page.getByTestId("favourite-club").click();
  await expect(clubHeading(page)).toBeVisible();
  await waitForWorker(page);
  await page.getByRole("tab", { name: /Résultats/ }).click();
  const score = page.getByTestId("game").first().locator(".score").first();
  const onlineScore = await score.innerText();

  await page.goto(`/series/${SERIES}`);
  const favouriteRow = page.locator("tr.is-ours");
  await expect(favouriteRow).toBeVisible();
  const standing = await favouriteRow.innerText();
  await context.setOffline(true);

  await page.goto("/");
  const savedGames = page.getByRole("region", { name: "Matchs", exact: true });
  await expect(savedGames.getByText("Pas de connexion Internet")).toBeVisible();
  await expect(savedGames.getByText("Les dernières données enregistrées sont affichées.")).toBeVisible();
  await shot(page, info, "90a-offline-favourites-home", { fullPage: false });
  await expect.poll(() => page.getByRole("contentinfo").getByRole("img").evaluateAll((logos) =>
    logos.length === 2 && logos.every((logo) => (logo as HTMLImageElement).naturalWidth > 0),
  )).toBe(true);
  await page.getByTestId("favourite-club").click();
  await page.getByRole("tab", { name: /Résultats/ }).click();
  await expect(clubHeading(page)).toBeVisible();
  await expect(score).toHaveText(onlineScore);
  await expect(noConnection(page)).toBeVisible();
  await expect(page.getByText(/^Données enregistrées le/)).toBeVisible();
  await expect(page.locator("main")).toHaveJSProperty("scrollWidth", await page.locator("main").evaluate((el) => el.clientWidth));
  await expect.poll(() => page.evaluate(() => [...document.fonts].some((font) =>
    font.family === "Barlow Condensed" && font.weight === "700" && font.status === "loaded",
  ))).toBe(true);
  await shot(page, info, "90-offline-favourite", { fullPage: false });
  if (isDesktop(info)) {
    await page.getByTestId("game").first().hover();
    await shot(page, info, "90b-offline-hover-game", { fullPage: false });
  }

  await page.goto(`/series/${SERIES}`);
  await expect(favouriteRow).toHaveText(standing, { useInnerText: true });
  await expect(noConnection(page)).toBeVisible();
  await shot(page, info, "91-offline-standings", { fullPage: false });
});

test("shows the cached response before a slower refresh finishes", async ({ page }, info) => {
  await page.goto(`/club/${CLUB}`);
  await expect(clubHeading(page)).toBeVisible();
  await waitForWorker(page);

  let finishRefresh!: () => void;
  const waitForRefresh = new Promise<void>((resolve) => (finishRefresh = resolve));
  const path = `**/api/clubs/${CLUB}`;
  await page.route(path, async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    json.club.name = "CRBB The Runners Basket";
    await waitForRefresh;
    await route.fulfill({ response, json });
  });

  await page.reload();
  await expect(clubHeading(page)).toBeVisible({ timeout: 3500 });
  await expect(failedRefresh(page)).toHaveCount(0);
  finishRefresh();
  await expect(page.getByRole("heading", { name: "CRBB The Runners Basket" })).toBeVisible();

  await page.unroute(path);
  await page.route(path, (route) => route.fulfill({ status: 503 }));
  await page.reload();
  await expect(page.getByRole("heading", { name: "CRBB The Runners Basket" })).toBeVisible();
  await expect(failedRefresh(page)).toBeVisible();
  await expect(noConnection(page)).toHaveCount(0);
  await expect(page.getByText(/^Données enregistrées le/)).toBeVisible();
  await shot(page, info, "92-unavailable-backend", { fullPage: false });
  if (isDesktop(info)) {
    await page.getByTestId("game").first().hover();
    await shot(page, info, "92b-unavailable-backend-hover", { fullPage: false });
  }
  await chooseLanguage(page, "NL");
  await expect(page.getByText("Gegevens vernieuwen lukt niet", { exact: true })).toBeVisible();
  await shot(page, info, "92c-unavailable-backend-dutch", { fullPage: false });
});

test("Chromium recognises the app as installable", async ({ context, page, request }) => {
  await page.goto("/");
  await waitForWorker(page);
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
  expect(installabilityErrors).toEqual([]);

  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({
    id: "/", lang: "fr", scope: "./", start_url: "./", display: "standalone",
    shortcuts: [{ name: "Favoris", url: "./" }, { name: "Compétitions", url: "competitions" }],
  });
  expect(manifest.icons).toContainEqual(expect.objectContaining({ purpose: "maskable", sizes: "512x512" }));
  for (const asset of [...manifest.icons, ...manifest.screenshots]) {
    expect((await request.get(`/${asset.src}`)).headers()["content-type"]).toContain(asset.type);
  }
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
  const splash = await page.locator('link[rel="apple-touch-startup-image"]').first().getAttribute("href");
  expect((await request.get(splash!)).headers()["content-type"]).toContain("image/png");
});

test("offers the native install action on phones and remembers dismissal", async ({ page }, info) => {
  await page.goto(`/club/${CLUB}`);
  await expect(clubHeading(page)).toBeVisible();

  const nativePrompt = () => page.evaluate(() => {
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: async () => {
        sessionStorage.setItem("nativeInstallPrompt", "opened");
        return { outcome: "dismissed" };
      },
    });
    dispatchEvent(event);
  });
  const hint = page.getByText("Ajouter à l’écran d’accueil", { exact: true });
  await nativePrompt();
  if (isDesktop(info)) {
    await expect(hint).toHaveCount(0);
    return;
  }
  await expect(hint).toBeVisible();
  await shot(page, info, "93-phone-install", { fullPage: false });
  await page.getByRole("button", { name: "Installer", exact: true }).click();
  expect(await page.evaluate(() => sessionStorage.getItem("nativeInstallPrompt"))).toBe("opened");
  await expect(hint).toHaveCount(0);
  await page.reload();
  await nativePrompt();
  await expect(hint).toHaveCount(0);
});

test("shows iOS instructions and remembers closing them", async ({ page }, info) => {
  test.skip(isDesktop(info), "iPhone instructions");
  await page.addInitScript(() => Object.defineProperty(navigator, "userAgent", { value: "iPhone Safari" }));
  await page.goto("/");
  const instructions = page.getByText("Dans le menu Partager, choisissez « Sur l’écran d’accueil ».");
  await expect(instructions).toBeVisible();
  await shot(page, info, "94-ios-install", { fullPage: false });
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.reload();
  await expect(instructions).toHaveCount(0);
});

for (const connection of [{ saveData: true, effectiveType: "4g" }, { saveData: false, effectiveType: "2g" }]) {
  test(`skips logo preloading on ${connection.saveData ? "Data Saver" : "2G"} and still installs the shell`, async ({ page }) => {
    await page.addInitScript((connection) => {
      Object.defineProperty(navigator, "connection", { value: connection });
      const postMessage = ServiceWorker.prototype.postMessage;
      ServiceWorker.prototype.postMessage = function (message, ...args: []) {
        if (message.type === "precache-logos") sessionStorage.setItem("precacheLogos", "1");
        postMessage.call(this, message, ...args);
      };
      window.requestIdleCallback = (callback) => window.setTimeout(() => callback({ didTimeout: true, timeRemaining: () => 0 }), 0);
    }, connection);
    await page.goto("/");
    await expect(page.getByTestId("favourite-club")).toBeVisible();
    await waitForWorker(page);
    expect(await shellCacheNames(page)).toHaveLength(1);
    expect(await page.evaluate(() => sessionStorage.getItem("precacheLogos"))).toBeNull();
  });
}

test("a new deployment replaces the shell and preserves saved data", async ({ context, page, request, baseURL }, info) => {
  const index = await (await request.get("/index.html")).text();
  const script = await (await request.get("/sw.js")).text();
  const version = index.match(/name="awbb-build" content="([^"]+)"/)![1];
  const nextVersion = "updated-build";
  const updatedIndex = index.replace(version, nextVersion);
  const integrity = "sha256-" + createHash("sha256").update(updatedIndex).digest("base64");
  const updatedScript = script.replace(version, nextVersion).replace(/"indexIntegrity":"sha256-[^"]+"/, `"indexIntegrity":"${integrity}"`);

  // Serve two real worker scripts on the same origin, simulating a deployment
  // without changing files in the backend used by other tests.
  let deployed = false;
  const server = createServer(async (req, res) => {
    try {
      if (deployed && (req.url === "/sw.js" || req.url === "/index.html")) {
        res.setHeader("Content-Type", req.url === "/sw.js" ? "application/javascript" : "text/html");
        res.setHeader("Cache-Control", "no-cache");
        res.end(req.url === "/sw.js" ? updatedScript : updatedIndex);
        return;
      }
      const upstream = await fetch(new URL(req.url!, baseURL));
      for (const name of ["content-type", "cache-control", "date"]) {
        const value = upstream.headers.get(name);
        if (value) res.setHeader(name, value);
      }
      res.writeHead(upstream.status).end(Buffer.from(await upstream.arrayBuffer()));
    } catch {
      res.writeHead(502).end();
    }
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    await page.goto(`${origin}/club/${CLUB}`);
    await waitForWorker(page);
    await expect(clubHeading(page)).toBeVisible();
    expect(await shellCacheNames(page)).toEqual([`awbb-fan:/shell-${version}`]);

    deployed = true;
    await page.reload();
    const reload = page.getByRole("button", { name: "Actualiser", exact: true });
    await expect(reload).toBeVisible();
    await expect.poll(() => shellCacheNames(page)).toEqual([`awbb-fan:/shell-${nextVersion}`]);
    await shot(page, info, "95-update-available", { fullPage: false });
    if (isDesktop(info)) {
      await reload.hover();
      await shot(page, info, "95b-hover-update", { fullPage: false });
    }

    await context.setOffline(true);
    await reload.click();
    await expect(page.locator('meta[name="awbb-build"]')).toHaveAttribute("content", nextVersion);
    await expect(reload).toHaveCount(0);
    await expect(clubHeading(page)).toBeVisible();
    await expect(noConnection(page)).toBeVisible();
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
