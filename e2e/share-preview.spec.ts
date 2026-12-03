import { createHash } from "node:crypto";
import { CLUB, SERIES, TEAM, expect, isDesktop, shot, test } from "./helpers";

const scheduled = `/match/${SERIES}/470352`;
const played = `/match/${SERIES}/470350`;
const directions = "https://www.google.com/maps/dir/?api=1&destination=50.8160797%2C4.4298844";

test.describe("shared link metadata", () => {
  test.use({ javaScriptEnabled: false });

  test("a fixture preview includes accessible matchup details and a separate venue caption", async ({ page, request }) => {
    const headers = { "Accept-Encoding": "identity" };
    const head = await request.head(scheduled, { headers });
    const html = await request.get(scheduled, { headers });
    expect(head.ok()).toBeTruthy();
    expect(Number(head.headers()["content-length"])).toBe((await html.body()).length);
    expect((await head.body()).length).toBe(0);

    await page.goto(scheduled + "?theme=dark");
    const meta = (key: string) => page.locator(`meta[property="og:${key}"]`);
    await expect(meta("title")).toHaveAttribute("content", "Match");
    await expect(meta("description")).toHaveAttribute("content", "Centre Sportif d'Auderghem");
    await expect(meta("image:alt")).toHaveAttribute(
      "content", "RBC Auderghem – RBC Éclair B · 05/12/2026 à 17:00 · P3 Dames A · Centre Sportif d'Auderghem",
    );
    await expect(meta("url")).toHaveAttribute("content", new URL(scheduled, page.url()).href);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
    await expect(meta("image:width")).toHaveAttribute("content", "1200");
    await expect(meta("image:height")).toHaveAttribute("content", "630");

    await page.goto(played);
    await expect(meta("image:alt")).toHaveAttribute("content", /RBC Auderghem 40–47 CRBB The Runners B/);
    await page.goto(`/match/${SERIES}/99999997`);
    await expect(meta("title")).toHaveAttribute("content", "BBS · Belgium Basket Scores");
    await expect(meta("image")).toHaveAttribute("content", /\/brand\/social-preview\.jpg$/);
  });
});

test("each page type has distinct artwork that fits a phone and desktop link card", async ({ page, request }, info) => {
  const cases = [
    { label: "Match · Upcoming", path: scheduled, title: "Match" },
    { label: "Match · Result", path: played, title: "Match" },
    { label: "Club", path: `/club/${CLUB}`, title: "CRBB The Runners" },
    { label: "Team", path: `/team/${TEAM}`, title: "P3D CRBB The Runners B" },
    { label: "Clubs directory", path: "/clubs", title: "Clubs de basket belges" },
    { label: "Competitions directory", path: "/competitions", title: "Compétitions de basket belges" },
    { label: "Competition series", path: `/series/${SERIES}`, title: "P3 Dames A" },
    { label: "Home · Favourites", path: "/", title: "BBS · Belgium Basket Scores" },
    { label: "Search", path: "/search", title: "Recherche · BBS" },
    { label: "Component gallery", path: "/components", title: "Composants · BBS" },
  ];
  await page.goto("/");
  const previews = [];
  const checksums = new Set<string>();
  for (const { path, label, title } of cases) {
    const response = await request.get(path);
    expect(response.ok()).toBeTruthy();
    const meta = await page.evaluate((markup) => {
      const doc = new DOMParser().parseFromString(markup, "text/html");
      const read = (key: string) => doc.querySelector<HTMLMetaElement>(`meta[property="og:${key}"]`)?.content ?? "";
      return { url: read("url"), image: read("image"), alt: read("image:alt"), title: read("title"), description: read("description") };
    }, await response.text());
    expect(meta.title).toBe(title);
    expect(new URL(meta.image).pathname).toBe(path === "/" ? "/social/home.jpg" : `/social${path}.jpg`);
    const image = await request.get(meta.image, { maxRedirects: 0 });
    expect(image.ok()).toBeTruthy();
    expect(image.headers()["content-type"]).toBe("image/jpeg");
    const bytes = await image.body();
    expect(bytes.length).toBeLessThan(100_000);
    checksums.add(createHash("sha256").update(bytes).digest("hex"));
    previews.push({ label, ...meta });
  }
  expect(checksums.size).toBe(cases.length);

  // Approximate a chat layout using the actual public images and crawler metadata.
  await page.setContent(`<style>
    body { margin: 0; padding: 16px; font: 16px/1.35 system-ui; background: #f5f5f5; }
    main { padding: 0; max-width: 930px; margin: auto; display: grid; gap: 16px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    @media (max-width: 620px) { main { grid-template-columns: 1fr; } }
    figure { min-width: 0; margin: 0; }
    figcaption { margin-bottom: 6px; font-size: 14px; }
    a { display: block; overflow: hidden; border: 1px solid #dedfe1; border-radius: 12px;
        color: #17181b; background: white; text-decoration: none; }
    a:hover h2 { text-decoration: underline; }
    img { display: block; width: 100%; aspect-ratio: 1200 / 630; object-fit: cover; }
    section { padding: 10px 12px; }
    h2 { font-size: 17px; margin: 0 0 3px; }
    p { margin: 0; color: #51545a; }
    .square img { aspect-ratio: 1; }
  </style><main></main>`);
  await page.evaluate((previews) => {
    const main = document.querySelector("main")!;
    for (const preview of previews) {
      const figure = document.createElement("figure");
      figure.innerHTML = "<figcaption></figcaption><a><img><section><h2></h2><p></p></section></a>";
      figure.querySelector("figcaption")!.textContent = preview.label;
      figure.querySelector("a")!.href = preview.url;
      Object.assign(figure.querySelector("img")!, { src: preview.image, alt: preview.alt });
      figure.querySelector("h2")!.textContent = preview.title;
      figure.querySelector("p")!.textContent = preview.description;
      main.append(figure);
    }
  }, previews);
  await expect.poll(() => page.locator("img").evaluateAll((images: HTMLImageElement[]) =>
    images.every((img) => img.naturalWidth === 1200 && img.naturalHeight === 630))).toBe(true);
  await shot(page, info, "social-link-previews");
  const upcoming = page.getByRole("link").first();
  if (isDesktop(info)) {
    await upcoming.hover();
    await shot(page, info, "social-link-preview-hover", { fullPage: false });
  }
  await upcoming.evaluate((element) => element.classList.add("square"));
  await shot(page, info, "social-link-preview-square-crop", { fullPage: false });
});

test("match sharing puts Directions after the match URL", async ({ page }, info) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => true });
    Object.defineProperty(navigator, "share", {
      value: async (data: ShareData) => { sessionStorage.setItem("shared", data.text ?? ""); },
    });
  });
  await page.goto(scheduled + "?theme=light");
  const share = page.getByTestId("share-match");
  await expect(share).toHaveText("Partager le match");
  await share.click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("shared")))
    .toBe(`${page.url()}\n\nItinéraire\n${directions}`);
  await expect(page.getByTestId("directions")).toHaveAttribute("href", directions);
  if (isDesktop(info)) await share.hover();
  await shot(page, info, isDesktop(info) ? "match-share-hover" : "match-share", { fullPage: false });
});

test("copy fallback shares the same message when native sharing is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: async (text: string) => { sessionStorage.setItem("copied", text); },
    });
  });
  await page.goto(scheduled);
  const copy = page.getByTestId("share-match");
  await expect(copy).toHaveText("Copier le partage");
  await copy.click();
  await expect(copy).toHaveText("Message copié");
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("copied")))
    .toBe(`${page.url()}\n\nItinéraire\n${directions}`);
});
