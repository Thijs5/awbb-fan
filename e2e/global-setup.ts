// Warms the backend cache once, like a running production server, so parallel
// tests don't all start on a cold cache.
export default async function globalSetup() {
  const base = process.env.E2E_BASE_URL ?? "http://localhost:8080";
  for (const path of ["/api/meta", "/api/clubs", "/api/series", "/api/clubs/1223", "/api/series/6291", "/api/teams/51626"]) {
    const res = await fetch(base + path);
    if (!res.ok) throw new Error(`warm-up ${path} → ${res.status}`);
  }
  // The VBL competition index is built from club details fetched after each response (ADR 0011).
  for (let i = 0; i < 60; i++) {
    const series = (await (await fetch(base + "/api/series")).json()) as { id: number | string }[];
    if (series.some((s) => s.id === "BVBL26279120LIHSE21A") && series.some((s) => s.id === "BVBL26279180NAHSE21A")) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("warm-up: VBL competitions never appeared");
}
