import { describe, expect, it } from "vitest";
import { countEndpoint, deviceSize, optedOut, pagePath, pageTitle } from "../src/analytics";

describe("analytics", () => {
  it("counts public page paths without view state and skips the gallery", () => {
    expect(pagePath("/")).toBe("/");
    expect(pagePath("/club/1223")).toBe("/club/1223");
    expect(pagePath("/match/6291/123")).toBe("/match/6291/123");
    expect(pagePath("/club/BVBL1049")).toBe("/club/BVBL1049");
    expect(pagePath("/match/BVBL26279180ORBBSH/BVBL26279180ORBBSH__Za")).toBe("/match/BVBL26279180ORBBSH/BVBL26279180ORBBSH__Za");
    expect(pagePath("/club/BVBL1049/x")).toBe("/not-found");
    expect(pagePath("/components")).toBeNull();
    expect(pagePath("/someone@example.com")).toBe("/not-found");
    expect(pagePath("/club/abc")).toBe("/not-found");
  });

  it("sends the page's own title, not the app name or the loading title", () => {
    expect(pageTitle("RBC Auderghem · BBS")).toBe("RBC Auderghem");
    expect(pageTitle("BBS · Belgium Basket Scores")).toBe("");
    expect(pageTitle("")).toBe("");
  });

  it("sends a device class, never the exact screen size", () => {
    expect(deviceSize(390)).toBe("360,0,1");
    expect(deviceSize(759)).toBe("360,0,1");
    expect(deviceSize(820)).toBe("1280,0,1");
    expect(deviceSize(1199)).toBe("1280,0,1");
    expect(deviceSize(1440)).toBe("1920,0,1");
    expect(deviceSize(3840)).toBe("1920,0,1");
  });

  it("only enables an https endpoint", () => {
    expect(countEndpoint("https://code.goatcounter.com/count")?.href).toBe("https://code.goatcounter.com/count");
    for (const value of ["", "%VITE_GOATCOUNTER_URL%", "http://code.goatcounter.com/count", "javascript:alert(1)",
      "https://code.goatcounter.com/count?p=x", null, undefined]) {
      expect(countEndpoint(value)).toBeNull();
    }
  });

  it("respects Do Not Track, Global Privacy Control and automation", () => {
    const nav = (extra: object) => ({ doNotTrack: null, webdriver: false, ...extra }) as unknown as Navigator;
    expect(optedOut(nav({}), {})).toBe(false);
    expect(optedOut(nav({ doNotTrack: "1" }), {})).toBe(true);
    expect(optedOut(nav({}), { doNotTrack: "1" })).toBe(true);
    expect(optedOut(nav({ globalPrivacyControl: true }), {})).toBe(true);
    expect(optedOut(nav({ webdriver: true }), {})).toBe(true);
  });
});
