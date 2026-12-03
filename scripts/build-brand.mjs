// Builds the BBS icons, iOS splash screens and the default social preview from
// one SVG mark. Usage: node scripts/build-brand.mjs
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { chromium } from "@playwright/test";

const BG = "#f5f5f5";
const INK = "#17181b";
// Belgian flag colours.
const BLACK = "#17181b";
const YELLOW = "#fdda24";
const RED = "#ef3340";
// Lighter than a classic ball orange so the red stripe stays distinct at small sizes.
const ORANGE = "#f28a2a";

/**
 * An orange basketball with the Belgian flag as a scarf running top to bottom,
 * in place of the ball's vertical seam. Centred on a 512 grid; `r` is its radius.
 */
function ball(r) {
  const c = 256;
  const line = r * 0.0714; // seam and outline width
  const band = 2 * r * 0.352; // flag width
  const stripe = band / 3;
  const x0 = c - band / 2;
  const seams = [-1, 1].map((s) => {
    const x = c + s * r * 0.76;
    const k = x - s * r * 0.25;
    return `M${x} ${c - r * 0.74}C${k} ${c - r * 0.3} ${k} ${c + r * 0.3} ${x} ${c + r * 0.74}`;
  }).join("");
  return `
  <clipPath id="ball"><circle cx="${c}" cy="${c}" r="${r}"/></clipPath>
  <circle cx="${c}" cy="${c}" r="${r}" fill="${ORANGE}"/>
  <g clip-path="url(#ball)">
    <path d="M${c - r} ${c}H${c + r}${seams}" fill="none" stroke="${INK}" stroke-width="${line}" stroke-linecap="round"/>
    ${[BLACK, YELLOW, RED].map((fill, i) => `<rect x="${x0 + i * stripe}" y="${c - r}" width="${stripe + 0.5}" height="${2 * r}" fill="${fill}"/>`).join("\n    ")}
  </g>
  <circle cx="${c}" cy="${c}" r="${r - line / 2}" fill="none" stroke="${INK}" stroke-width="${line}"/>`;
}

const svg = ({ r, rounded, bg = BG }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" ${rounded ? 'rx="112"' : ""} fill="${bg}"/>${ball(r)}
</svg>
`;

// Browser tab and "any" icons: a rounded tile with a large ball.
const icon = svg({ r: 196, rounded: true });
// Maskable / iOS: full-bleed tile, ball inside Android's 80% safe circle (radius 205).
const fullBleed = svg({ r: 176, rounded: false });

await writeFile("public/icon.svg", icon);
const png = (source, size, file) => sharp(Buffer.from(source)).resize(size, size).png().toFile(file);
await png(icon, 192, "public/icon-192.png");
await png(icon, 512, "public/icon-512.png");
await png(fullBleed, 512, "public/icon-maskable-512.png");
await png(fullBleed, 180, "public/apple-touch-icon.png");

// iOS splash screens: the tile centred on the app background, sizes from index.html.
const html = await readFile("index.html", "utf8");
const sizes = [...html.matchAll(/splash\/(\d+)x(\d+)\.png/g)].map((m) => [Number(m[1]), Number(m[2])]);
for (const [w, h] of sizes) {
  const tile = Math.round(Math.min(w, h) * 0.2);
  const mark = await sharp(Buffer.from(icon)).resize(tile, tile).png().toBuffer();
  await sharp({ create: { width: w, height: h, channels: 3, background: BG } })
    .composite([{ input: mark, left: Math.round((w - tile) / 2), top: Math.round((h - tile) / 2) }])
    .png().toFile(`public/splash/${w}x${h}.png`);
}

// Default social preview, drawn with the app's fonts.
const font = (weight, family) => readFile(`node_modules/@fontsource/${family}/files/${family}-latin-${weight}-normal.woff2`, "base64");
const page = await (await chromium.launch()).newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<!doctype html><style>
  @font-face { font-family: "Barlow Condensed"; font-weight: 800; src: url(data:font/woff2;base64,${await font(800, "barlow-condensed")}) format("woff2"); }
  @font-face { font-family: Barlow; font-weight: 500; src: url(data:font/woff2;base64,${await font(500, "barlow")}) format("woff2"); }
  body { margin: 0; width: 1200px; height: 630px; background: ${BG}; color: ${INK}; display: grid; place-items: center; }
  .court { position: absolute; inset: 32px; border: 3px solid #e2e2e2; }
  .card { position: relative; text-align: center; }
  img { width: 128px; height: 128px; }
  h1 { font: 800 136px/1 "Barlow Condensed"; margin: 22px 0 14px; letter-spacing: 1px; }
  p { font: 500 34px/1.2 Barlow; margin: 0; }
</style><div class="court"></div><div class="card"><img src="data:image/svg+xml;base64,${Buffer.from(icon).toString("base64")}"><h1>BBS</h1><p>Belgium Basket Scores</p></div>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: "public/brand/social-preview.jpg", type: "jpeg", quality: 88 });
await page.context().browser()?.close();
console.log("brand assets built:", 4 + sizes.length + 2);
