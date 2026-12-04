import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { buildThemeCss, CONTROL_EDGE_MIN, contrast, controlBorder, hexToHslTriplet, LABEL_TINT, mixHex, neutralOf, STATUS, textMin, textTokens } from "./css";
import { LEGACY_SKIN, skinOf } from "./registry";
import { RADIUS_MIN, SKINS } from "./tokens";

const CSS_PATH = join(__dirname, "../../styles/themes.css");

describe("styles/themes.css", () => {
  it("is generated from the tokens (run `npm run gen:themes` after editing tokens.ts)", () => {
    const css = buildThemeCss();
    if (process.env.GEN_THEMES) writeFileSync(CSS_PATH, css);
    expect(readFileSync(CSS_PATH, "utf8")).toBe(css);
  });
  it("converts hex to the HSL triplet the variables use", () => {
    expect(hexToHslTriplet("#FFFFFF")).toBe("0 0% 100%");
    expect(hexToHslTriplet("#9C1B5B")).toBe("330.2 70.5% 35.9%");
  });
});

describe("theme shape", () => {
  it.each(SKINS.map((t) => [t.id, t] as const))("%s rounds controls and cards at least a little", (_id, t) => {
    expect(t.radius.control).toBeGreaterThanOrEqual(RADIUS_MIN.control);
    expect(t.radius.card).toBeGreaterThanOrEqual(RADIUS_MIN.card);
  });
});

describe("theme contrast (WCAG, ADR-0006 §8)", () => {
  for (const t of SKINS) {
    // High-contrast promises 7:1 for every text/ground pair; the others 4.5:1.
    const min = textMin(t.id);
    for (const [mode, p] of [["light", t.light], ["dark", t.dark]] as const) {
      if (!p) continue;
      const dark = mode === "dark" || !t.light;
      const status = dark ? STATUS.dark : STATUS.light;
      const text = textTokens(p, dark, min);
      it(`${t.id} ${mode}`, () => {
        const pairs: [string, string, string, number][] = [
          ["ink on page", p.ink, p.bg, min],
          ["ink on card", p.ink, p.surf, min],
          ["muted on card", p.muted, p.surf, min],
          ["muted on page", p.muted, p.bg, min],
          ["button text", p.priInk, p.pri, min],
          ["ink on tint", p.ink, p.wash, min],
          ["muted on neutral", p.muted, neutralOf(p), min],
          ["mark on card", p.acc, p.surf, 3],
          // Inputs and selects: the edge is what shows there is a field (QA: Candy 1.16–1.37:1).
          ["field edge on card", controlBorder(p), p.surf, CONTROL_EDGE_MIN],
          ["field edge on page", controlBorder(p), p.bg, CONTROL_EDGE_MIN],
        ];
        // Coloured labels: card, page, wash, and their own tint over card and page.
        for (const [name, fill] of [
          ["primary", p.pri],
          ["good", status.good],
          ["warn", status.warn],
          ["bad", status.bad],
          ["info", status.info],
        ] as const) {
          const c = text[name];
          pairs.push([`${name} text on card`, c, p.surf, min]);
          pairs.push([`${name} text on page`, c, p.bg, min]);
          pairs.push([`${name} text on wash`, c, p.wash, min]);
          pairs.push([`${name} text on its tint`, c, mixHex(fill, p.surf, LABEL_TINT), min]);
        }
        const failing = pairs
          .filter(([, a, b, need]) => contrast(a, b) < need)
          .map(([name, a, b]) => `${name} ${contrast(a, b).toFixed(2)}`);
        expect(failing).toEqual([]);
      });
    }
  }
});

describe("registry", () => {
  it("maps every ADR-0005 id to a skin", () => {
    for (const [old, skin] of Object.entries(LEGACY_SKIN)) expect(skinOf(old)).toBe(skin);
    expect(skinOf("nope")).toBe("almanac");
    expect(SKINS).toHaveLength(13);
  });
});
