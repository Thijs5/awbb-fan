// Downloads every active AWBB club logo, resizes it to a 96px WebP and writes
// public/logos/<clubId>.webp plus public/logos/manifest.json. These are served as
// static assets (served by Apache, never hitting awbb.be) and precached by the
// service worker.
//
// Usage: npm run logos            (live data from awbb.be)
//        AWBB_FIXTURES=1 npm run logos   (from fixtures/, used in tests)
import { mkdir, readFile, writeFile, readdir, rm } from "node:fs/promises";
import sharp from "sharp";

const ORIGIN = "https://www.awbb.be";
const IMG = "https://gestion.awbb.be/lms_league_ws/public/img/";
const UA = "awbb-fan/1.0 (logo build)";
const OUT = "public/logos";
const SIZE = 96;
const CONCURRENCY = 4;
const fromFixtures = process.env.AWBB_FIXTURES === "1";

async function loadClubs() {
  if (fromFixtures) {
    return JSON.parse(await readFile("fixtures/club_byMyLeague__club_status_id=1.json", "utf8")).elements;
  }
  const html = await (await fetch(ORIGIN + "/competitions-awbb/", { headers: { "User-Agent": UA } })).text();
  const nonce = html.match(/"rest_nonce":"([A-Za-z0-9]+)"/)[1];
  const url = `${ORIGIN}/wp-json/bpleagues/v1/proxy?_path=club/byMyLeague&club_status_id=1`;
  const res = await fetch(url, { headers: { "User-Agent": UA, "X-WP-Nonce": nonce } });
  return (await res.json()).elements;
}

async function loadImage(path) {
  const rel = path.replace(/^\/+/, "");
  if (fromFixtures) return readFile("fixtures/img/" + rel.replace(/\//g, "__")).catch(() => null);
  const res = await fetch(IMG + rel, { headers: { "User-Agent": UA } });
  if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("image/")) return null;
  return Buffer.from(await res.arrayBuffer());
}

const clubs = (await loadClubs()).filter((c) => c.logo_img_url && /^\/?uploads\d*\//.test(c.logo_img_url));
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

const done = [];
let failed = 0;
let bytes = 0;
const queue = [...clubs];
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    for (let c = queue.shift(); c; c = queue.shift()) {
      try {
        const input = await loadImage(c.logo_img_url);
        if (!input) throw new Error("no image");
        const out = await sharp(input, { failOn: "none" })
          .resize(SIZE, SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
          .webp({ quality: 82 })
          .toBuffer();
        await writeFile(`${OUT}/${c.id}.webp`, out);
        done.push(c.id);
        bytes += out.length;
      } catch {
        failed++;
      }
    }
  }),
);

done.sort((a, b) => a - b);
const version = new Date().toISOString().slice(0, 10);
await writeFile(`${OUT}/manifest.json`, JSON.stringify({ version, size: SIZE, bytes, ids: done }));
console.log(`logos: ${done.length} written (${(bytes / 1024).toFixed(0)} kB), ${failed} failed, ${(await readdir(OUT)).length - 1} files`);
