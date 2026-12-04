/**
 * Theme tokens (ADR-0006). One entry per theme; every value here comes from the
 * "Bộ theme" page of the Philandz design canvas. `styles/themes.css` is generated
 * from this file by `npm run gen:themes` and checked by `themes.test.ts`, so edit
 * here, never in the CSS.
 */

export type SkinId =
  | "almanac"
  | "private-bank"
  | "ledger-blue"
  | "celadon"
  | "deep-night"
  | "candy"
  | "neon"
  | "notebook"
  | "tropical"
  | "paper"
  | "zen"
  | "tet"
  | "high-contrast";

export type SkinGroup = "professional" | "playful" | "minimal" | "seasonal" | "access";
export type FontKey =
  | "be-vietnam"
  | "source-serif"
  | "inter"
  | "jetbrains"
  | "lexend"
  | "quicksand"
  | "nunito"
  | "bricolage"
  | "patrick-hand"
  | "baloo"
  | "literata"
  | "playfair";
export type PackId = "candy" | "neon" | "notebook" | "tropical" | "zen" | "tet";

/** bg page, surf card, ink text, muted secondary text, rule lines, pri primary, priInk text on primary, acc mark, wash tint. */
export interface Palette {
  bg: string;
  surf: string;
  ink: string;
  muted: string;
  rule: string;
  pri: string;
  priInk: string;
  acc: string;
  wash: string;
}

export interface SkinTokens {
  id: SkinId;
  group: SkinGroup;
  fonts: { heading: FontKey; body: FontKey; num: FontKey };
  /** px; 999 = pill. Floors: control ≥ RADIUS_MIN.control, card ≥ RADIUS_MIN.card. */
  radius: { control: number; card: number };
  /** px; 0 = no borders, blocks are separated by space */
  borderWidth: number;
  shadow: string;
  /** rule: a top rule instead of a box; box: border and radius; flat: no border */
  cardStyle: "rule" | "box" | "flat";
  /** root font size, px */
  baseSize: number;
  pack: PackId | null;
  /** null = this theme has no light version */
  light: Palette | null;
  dark: Palette;
}

/** Every skin rounds its corners at least this much (px), so no theme looks sharp-edged. */
export const RADIUS_MIN = { control: 6, card: 8 } as const;

export const SKINS: SkinTokens[] = [
  {
    id: "almanac",
    group: "professional",
    fonts: { heading: "be-vietnam", body: "be-vietnam", num: "be-vietnam" },
    radius: { control: 6, card: 8 },
    borderWidth: 1,
    shadow: "none",
    cardStyle: "box",
    baseSize: 16,
    pack: null,
    light: { bg: "#DCE1E8", surf: "#F5F7FA", ink: "#141C26", muted: "#55606E", rule: "#CBD2DC", pri: "#9C1B5B", priInk: "#FFF7FA", acc: "#9C1B5B", wash: "#F6E1EA" },
    dark: { bg: "#161C24", surf: "#1D242D", ink: "#E8ECF1", muted: "#9AA5B3", rule: "#2E3742", pri: "#E37AA6", priInk: "#2A0C1A", acc: "#E37AA6", wash: "#3A2430" },
  },
  {
    id: "private-bank",
    group: "professional",
    fonts: { heading: "source-serif", body: "be-vietnam", num: "source-serif" },
    radius: { control: 6, card: 8 },
    borderWidth: 1,
    shadow: "0 1px 2px rgba(31,42,36,.08)",
    cardStyle: "box",
    baseSize: 16,
    pack: null,
    light: { bg: "#F4EFE6", surf: "#FBF8F2", ink: "#1F2A24", muted: "#5E675F", rule: "#E2DACB", pri: "#1E4D3B", priInk: "#F6F1E6", acc: "#B07A3B", wash: "#EAE3D3" },
    dark: { bg: "#121A16", surf: "#18221D", ink: "#ECE6DA", muted: "#A3AA9F", rule: "#2A3630", pri: "#6FB394", priInk: "#0E1A14", acc: "#D6A566", wash: "#243329" },
  },
  {
    id: "ledger-blue",
    group: "professional",
    fonts: { heading: "inter", body: "inter", num: "jetbrains" },
    radius: { control: 6, card: 8 },
    borderWidth: 1,
    shadow: "none",
    cardStyle: "box",
    baseSize: 16,
    pack: null,
    light: { bg: "#F4F7FB", surf: "#FFFFFF", ink: "#10233F", muted: "#506079", rule: "#D6E0EE", pri: "#1F4FD1", priInk: "#FFFFFF", acc: "#1F4FD1", wash: "#E3EBFB" },
    dark: { bg: "#0D1626", surf: "#13203A", ink: "#E3EAF6", muted: "#93A3BF", rule: "#22314F", pri: "#7FA2FF", priInk: "#0A1530", acc: "#7FA2FF", wash: "#1B2B4F" },
  },
  {
    id: "celadon",
    group: "professional",
    fonts: { heading: "lexend", body: "lexend", num: "lexend" },
    radius: { control: 10, card: 10 },
    borderWidth: 1,
    shadow: "0 2px 8px rgba(35,48,45,.08)",
    cardStyle: "box",
    baseSize: 16,
    pack: null,
    light: { bg: "#E9ECE8", surf: "#F7F8F5", ink: "#23302D", muted: "#5C6965", rule: "#D7DDD7", pri: "#2F7D73", priInk: "#FFFFFF", acc: "#B5562E", wash: "#DCEBE7" },
    dark: { bg: "#161D1B", surf: "#1E2725", ink: "#E5EBE7", muted: "#9AA7A2", rule: "#2D3835", pri: "#74C2B5", priInk: "#0E1F1C", acc: "#E08A62", wash: "#233733" },
  },
  {
    id: "deep-night",
    group: "professional",
    fonts: { heading: "be-vietnam", body: "be-vietnam", num: "be-vietnam" },
    radius: { control: 8, card: 8 },
    borderWidth: 1,
    shadow: "none",
    cardStyle: "box",
    baseSize: 16,
    pack: null,
    light: null,
    dark: { bg: "#0B1020", surf: "#121A2E", ink: "#EDE6D6", muted: "#8C96AD", rule: "#23304D", pri: "#F2B24C", priInk: "#1E1404", acc: "#F2B24C", wash: "#2A2A2E" },
  },
  {
    id: "candy",
    group: "playful",
    fonts: { heading: "quicksand", body: "nunito", num: "nunito" },
    radius: { control: 999, card: 16 },
    borderWidth: 1,
    shadow: "0 6px 16px rgba(255,138,101,.16)",
    cardStyle: "box",
    baseSize: 16,
    pack: "candy",
    light: { bg: "#FFF5EF", surf: "#FFFFFF", ink: "#3A2E3F", muted: "#76687A", rule: "#F3E3DA", pri: "#B9432A", priInk: "#FFFFFF", acc: "#24946F", wash: "#EFE9FD" },
    dark: { bg: "#231B2A", surf: "#2E2436", ink: "#F5EAF2", muted: "#B9A9BC", rule: "#3D3147", pri: "#FFA585", priInk: "#2A1410", acc: "#8FE3CB", wash: "#3A2F4F" },
  },
  {
    id: "neon",
    group: "playful",
    fonts: { heading: "bricolage", body: "bricolage", num: "jetbrains" },
    radius: { control: 6, card: 8 },
    borderWidth: 1.5,
    shadow: "none",
    cardStyle: "box",
    baseSize: 16,
    pack: "neon",
    light: { bg: "#F6F3FF", surf: "#FFFFFF", ink: "#1B1430", muted: "#5E5677", rule: "#E1DAF5", pri: "#C81C72", priInk: "#FFFFFF", acc: "#0E8FA0", wash: "#FBE3F0" },
    dark: { bg: "#0E0B1A", surf: "#18132B", ink: "#F1ECFF", muted: "#A79FC2", rule: "#3A2F63", pri: "#FF4FA3", priInk: "#1A0612", acc: "#3FE0F0", wash: "#2B1A3D" },
  },
  {
    id: "notebook",
    group: "playful",
    fonts: { heading: "patrick-hand", body: "nunito", num: "nunito" },
    radius: { control: 6, card: 8 },
    borderWidth: 1,
    shadow: "0 2px 0 rgba(36,64,142,.12)",
    cardStyle: "box",
    baseSize: 16,
    pack: "notebook",
    light: { bg: "#FBF8F1", surf: "#FFFFFF", ink: "#24408E", muted: "#5D6A8F", rule: "#DCE6F2", pri: "#24408E", priInk: "#FFFFFF", acc: "#C27400", wash: "#FFF1C9" },
    dark: { bg: "#1E2A24", surf: "#24332C", ink: "#EDEFE6", muted: "#AEB8AE", rule: "#3A4A41", pri: "#F5D76E", priInk: "#1E2A24", acc: "#F5D76E", wash: "#33453B" },
  },
  {
    id: "tropical",
    group: "playful",
    fonts: { heading: "baloo", body: "be-vietnam", num: "be-vietnam" },
    radius: { control: 14, card: 14 },
    borderWidth: 1,
    shadow: "0 4px 12px rgba(46,139,87,.12)",
    cardStyle: "box",
    baseSize: 16,
    pack: "tropical",
    light: { bg: "#FFFBEF", surf: "#FFFFFF", ink: "#1E2B1F", muted: "#5B6A5C", rule: "#F0E8CF", pri: "#24764A", priInk: "#FFFFFF", acc: "#E0601F", wash: "#FFF0C2" },
    dark: { bg: "#0F1E17", surf: "#16291F", ink: "#F3F7EC", muted: "#A6B8A8", rule: "#25402F", pri: "#5FCB8C", priInk: "#0C1D13", acc: "#FF955F", wash: "#2A3A22" },
  },
  {
    id: "paper",
    group: "minimal",
    fonts: { heading: "be-vietnam", body: "be-vietnam", num: "be-vietnam" },
    radius: { control: 6, card: 8 },
    borderWidth: 1,
    shadow: "none",
    cardStyle: "box",
    baseSize: 17,
    pack: null,
    light: { bg: "#FFFFFF", surf: "#FFFFFF", ink: "#111111", muted: "#6B6B6B", rule: "#E6E6E6", pri: "#2F6FED", priInk: "#FFFFFF", acc: "#2F6FED", wash: "#F2F2F2" },
    dark: { bg: "#0F0F0F", surf: "#0F0F0F", ink: "#F2F2F2", muted: "#9A9A9A", rule: "#262626", pri: "#6E9BFF", priInk: "#0A0F1E", acc: "#6E9BFF", wash: "#1C1C1C" },
  },
  {
    id: "zen",
    group: "minimal",
    fonts: { heading: "literata", body: "be-vietnam", num: "be-vietnam" },
    radius: { control: 12, card: 12 },
    borderWidth: 0,
    shadow: "none",
    cardStyle: "flat",
    baseSize: 16,
    pack: "zen",
    light: { bg: "#F3EFE7", surf: "#FAF7F1", ink: "#3B3631", muted: "#6E655C", rule: "#E7E0D4", pri: "#5F7055", priInk: "#FAF7F1", acc: "#7A8B6F", wash: "#E8EBE0" },
    dark: { bg: "#1C1A17", surf: "#24211D", ink: "#E9E3D8", muted: "#A59C8F", rule: "#322E28", pri: "#A7B69A", priInk: "#1C1A17", acc: "#A7B69A", wash: "#2E3129" },
  },
  {
    id: "tet",
    group: "seasonal",
    fonts: { heading: "playfair", body: "be-vietnam", num: "be-vietnam" },
    radius: { control: 6, card: 8 },
    borderWidth: 1,
    shadow: "0 2px 6px rgba(200,16,46,.10)",
    cardStyle: "box",
    baseSize: 16,
    pack: "tet",
    light: { bg: "#FFF6E8", surf: "#FFFFFF", ink: "#3A1410", muted: "#7A5A50", rule: "#F2DFC4", pri: "#C8102E", priInk: "#FFFFFF", acc: "#B88A0E", wash: "#FCE6C0" },
    dark: { bg: "#1E0C0A", surf: "#2A1210", ink: "#F8E9D6", muted: "#C4A592", rule: "#43201B", pri: "#FF5A5F", priInk: "#2A0607", acc: "#F2C14E", wash: "#3A1A14" },
  },
  {
    id: "high-contrast",
    group: "access",
    fonts: { heading: "be-vietnam", body: "be-vietnam", num: "be-vietnam" },
    radius: { control: 6, card: 8 },
    borderWidth: 2,
    shadow: "none",
    cardStyle: "box",
    baseSize: 18,
    pack: null,
    light: { bg: "#FFFFFF", surf: "#FFFFFF", ink: "#000000", muted: "#2B2B2B", rule: "#000000", pri: "#0040C1", priInk: "#FFFFFF", acc: "#0040C1", wash: "#FFF1B3" },
    dark: { bg: "#000000", surf: "#000000", ink: "#FFFFFF", muted: "#E0E0E0", rule: "#FFFFFF", pri: "#8AB4FF", priInk: "#000000", acc: "#8AB4FF", wash: "#2E2A00" },
  },
];
