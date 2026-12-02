import { describe, expect, it } from "vitest";

import type { CatalogTemplate } from "@/services/focus-service";

import { nextUnlock, periodWindow, previewPick } from "./catalog";
import { BLOCK, bounds, project, shade } from "./iso";
import { rng } from "./prng";
import { buildScene, lotToWorld, unproject, worldToLot } from "./scene";
import { KNOWN_KEYS, drawBuilding } from "./templates";

const T = (key: string, tier: number, min: number, unlock = 0, w = 1): CatalogTemplate => ({
  key,
  group_key: "home",
  tier,
  min_minutes: min,
  width: w,
  depth: w,
  unlock_minutes: unlock,
  unlocked: unlock === 0,
});
const HOME = [T("hut", 1, 10), T("townhouse", 2, 25), T("apartment", 3, 45), T("tower", 5, 90, 1800, 2)];

describe("focus city", () => {
  it("previews what a session builds, like the server", () => {
    expect(previewPick(HOME, "home", 9, 0)).toBeNull();
    expect(previewPick(HOME, "home", 25, 0)?.key).toBe("townhouse");
    expect(previewPick(HOME, "home", 120, 0)?.key).toBe("apartment");
    expect(previewPick(HOME, "home", 120, 1800)?.key).toBe("tower");
    expect(nextUnlock(HOME, "home", 100)?.key).toBe("tower");
    expect(nextUnlock(HOME, "home", 1800)).toBeNull();
  });

  it("knows a design for every catalog key", () => {
    const catalog = ["hut", "townhouse", "apartment", "condo", "tower", "skyscraper", "bookstall", "bookshop", "kindergarten", "school", "library", "university", "pharmacy", "clinic", "health_center", "hospital", "medical_center", "research_institute", "food_cart", "cafe", "market", "cinema", "theatre", "stadium", "big_tree", "flower_garden", "pond", "park", "botanical_garden", "lake_park", "ruin"];
    for (const k of catalog) expect(KNOWN_KEYS).toContain(k);
  });

  it("draws the same building from the same seed, and something for unknown keys", () => {
    const spec = { template_key: "townhouse", group_key: "home", tier: 2, seed: 42, width: 1, depth: 1 };
    expect(drawBuilding(spec)).toEqual(drawBuilding(spec));
    expect(drawBuilding({ ...spec, seed: 43 })).not.toEqual(drawBuilding(spec));
    expect(drawBuilding({ ...spec, template_key: "castle_2099", tier: 4 }).length).toBeGreaterThan(5);
    const site = drawBuilding({ ...spec, tier: 4 }, { stage: 0.4 });
    expect(site.length).toBeGreaterThan(3);
    // A building fits on its lots on screen (with a little overhang for trees).
    const b = bounds(drawBuilding({ ...spec, template_key: "skyscraper", tier: 6, width: 2, depth: 2 }));
    expect(b.maxX - b.minX).toBeLessThanOrEqual(64 * 2 + 20);
  });

  it("maps lots, roads and screen points both ways", () => {
    expect(lotToWorld(0, 0)).toEqual([0, 0]);
    expect(lotToWorld(3, -1)).toEqual([4, -2]);
    for (const [x, y] of [[0, 0], [2, 5], [-4, 3], [7, -7]]) {
      const [wx, wy] = lotToWorld(x, y, BLOCK);
      const [sx, sy] = project(wx + 0.5, wy + 0.5);
      const [ux, uy] = unproject(sx, sy);
      expect(worldToLot(ux, uy)).toEqual([x, y]);
    }
    const scene = buildScene([
      { id: "a", x: 1, y: 1, template_key: "townhouse", group_key: "home", tier: 2, seed: 1, width: 1, depth: 1 },
      { id: "b", x: 0, y: 0, template_key: "hut", group_key: "home", tier: 1, seed: 2, width: 1, depth: 1 },
    ]);
    expect(scene.items.map((i) => i.id)).toEqual(["b", "a"]);
    expect(scene.ground.length).toBe(9 * 3);
  });

  it("works out period windows", () => {
    expect(periodWindow("day", "2026-12-02", -1)).toEqual({ from: "2026-12-01", to: "2026-12-01" });
    expect(periodWindow("week", "2026-12-02")).toEqual({ from: "2026-11-30", to: "2026-12-06" });
    expect(periodWindow("month", "2026-12-02", 1)).toEqual({ from: "2027-01-01", to: "2027-01-31" });
    expect(periodWindow("year", "2026-12-02")).toEqual({ from: "2026-01-01", to: "2026-12-31" });
    expect(periodWindow("all", "2026-12-02")).toBeNull();
    expect(shade("#808080", 0.5)).toBe("#404040");
    const r1 = rng(5);
    const r2 = rng(5);
    expect([r1(), r1()]).toEqual([r2(), r2()]);
  });
});

describe("seeds", () => {
  it("match the server's FNV-1a", async () => {
    const { seedOf } = await import("./prng");
    // Same values as focus/src/manager/biz/city.rs seed_of (computed there for "abc").
    expect(seedOf("abc")).toBe(0x1a47e90b);
    expect(seedOf("")).toBe(0x811c9dc5);
  });
});

describe("image assets", () => {
  it("picks a variant by seed, sites by stage, and falls back to drawings", async () => {
    const { assetFor, placeSprite } = await import("./assets");
    const v = (file: string) => ({ file, width: 128, height: 192 });
    const m = {
      version: 1,
      lotPx: 128,
      assets: {
        townhouse: { w: 1, d: 1, variants: { a: v("townhouse-a.webp"), b: v("townhouse-b.webp") } },
        "site-1x1": { w: 1, d: 1, variants: { "1": v("site-1x1-1.webp"), "3": v("site-1x1-3.webp") } },
      },
    };
    const spec = { template_key: "townhouse", group_key: "home", tier: 2, seed: 3, width: 1, depth: 1 };
    expect(assetFor(spec, 1, m)?.file).toBe("townhouse-b.webp");
    expect(assetFor({ ...spec, seed: 4 }, 1, m)?.file).toBe("townhouse-a.webp");
    expect(assetFor(spec, 0.1, m)?.file).toBe("site-1x1-1.webp");
    expect(assetFor(spec, 0.5, m)).toBeNull(); // stage 2 missing: draw it
    expect(assetFor({ ...spec, template_key: "cafe" }, 1, m)).toBeNull();
    expect(assetFor(spec, 1, null)).toBeNull();
    // Left, right and bottom corners of the footprint diamond.
    const s = placeSprite(0, 0, 2, 1, { file: "x", width: 192, height: 300 });
    expect(s.x).toBe(-32);
    expect(s.width).toBe(96);
    expect(s.y + s.height).toBe(48);
  });
});
