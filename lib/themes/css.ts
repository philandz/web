import { SKINS, type FontKey, type Palette, type SkinTokens } from "./tokens";

/**
 * Builds `styles/themes.css` from the tokens (ADR-0006). Each theme sets the same
 * variables on `html[data-skin]` (light) and `html.dark[data-skin]` (dark), and on
 * `body` too so they win over the next/font variables set by body's class.
 */

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

/** "H S% L%" as the shadcn-style variables expect. */
export function hexToHslTriplet(hex: string): string {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  const round = (v: number) => Math.round(v * 10) / 10;
  return `${round(h)} ${round(s * 100)}% ${round(l * 100)}%`;
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/**
 * Dark and light ink for text on a colour the user or the data picked (calendar events). Pure
 * black and white: on any colour one of them reaches at least 4.58:1 (a softer dark ink does not,
 * e.g. #D63A72 gives 4.46:1 with white and 4.05:1 with #111827).
 */
export const INK_ON_COLOUR = { dark: "#000000", light: "#FFFFFF" } as const;

/**
 * The ink that reads best on `background` (a `#rgb` / `#rrggbb` colour): one of the two always
 * clears 4.5:1. Returns undefined for anything else (CSS variables), leaving the default.
 */
export function inkOnColour(background: string | null | undefined): string | undefined {
  const m = background?.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return undefined;
  const hex = m[1].length === 3 ? `#${[...m[1]].map((c) => c + c).join("")}` : `#${m[1]}`;
  const { dark, light } = INK_ON_COLOUR;
  return contrast(dark, hex) >= contrast(light, hex) ? dark : light;
}

/** Status colours: the same for every theme, one set on light grounds and one on dark. */
export const STATUS = {
  light: { good: "#047857", warn: "#B45309", bad: "#B91C1C", info: "#0369A1" },
  dark: { good: "#34D399", warn: "#FBBF24", bad: "#F87171", info: "#38BDF8" },
} as const;

/** Family names of the self-hosted theme fonts (app/theme-fonts.ts). */
export const FONT_FAMILY: Record<FontKey, string> = {
  "be-vietnam": "Be Vietnam Pro",
  "source-serif": "Source Serif 4",
  inter: "Inter",
  jetbrains: "JetBrains Mono",
  lexend: "Lexend",
  quicksand: "Quicksand",
  nunito: "Nunito",
  bricolage: "Bricolage Grotesque",
  "patrick-hand": "Patrick Hand",
  baloo: "Baloo 2",
  literata: "Literata",
  playfair: "Playfair Display",
};

export function fontVar(key: FontKey): string {
  return `"${FONT_FAMILY[key]}"`;
}

export function mixHex(a: string, b: string, share: number): string {
  const [x, y] = [hexToRgb(a), hexToRgb(b)];
  const c = x.map((v, i) => Math.round(v * share + y[i] * (1 - share)));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** Strongest tint a coloured label sits on (`bg-primary/20`, `bg-good/20`). */
export const LABEL_TINT = 0.2;

/** Text contrast a theme promises: 7:1 for high-contrast (ADR-0006 §8), 4.5:1 otherwise. */
export function textMin(skinId: string): number {
  return skinId === "high-contrast" ? 7 : 4.5;
}

/**
 * `color` used as text: moved toward the theme's ink, in small steps, until it reads at `min`:1
 * on the card, the page, the wash and its own tint over both. Fills keep the original colour;
 * only `text-*` uses this (tailwind `textColor`).
 */
export function readableText(color: string, p: Palette, min: number): string {
  const grounds = (c: string) => [
    p.surf,
    p.bg,
    p.wash,
    mixHex(color, p.surf, LABEL_TINT),
    mixHex(color, p.bg, LABEL_TINT),
  ];
  for (let i = 0; i <= 40; i++) {
    const c = mixHex(p.ink, color, i / 40);
    if (grounds(c).every((g) => contrast(c, g) >= min)) return c;
  }
  return p.ink;
}

/** WCAG 1.4.11: the edge that marks an input or a select reads at 3:1 next to its grounds. */
export const CONTROL_EDGE_MIN = 3;

/**
 * Border of inputs and selects (`--input`): the theme's rule line, moved toward the ink until it
 * reaches 3:1 against the card and the page. Cards and dialogs keep the lighter rule (`--border`).
 */
export function controlBorder(p: Palette): string {
  for (let i = 0; i <= 40; i++) {
    const c = mixHex(p.ink, p.rule, i / 40);
    if (contrast(c, p.surf) >= CONTROL_EDGE_MIN && contrast(c, p.bg) >= CONTROL_EDGE_MIN) return c;
  }
  return p.ink;
}

function inkOn(bg: string, palette: Palette): string {
  return contrast(palette.ink, bg) >= contrast(palette.surf, bg) ? palette.ink : palette.surf;
}

/** Hover, skeleton and secondary-button ground: the page colour, or the tint when page and card are the same. */
export function neutralOf(p: Palette): string {
  return p.bg.toLowerCase() === p.surf.toLowerCase() ? p.wash : p.bg;
}

/** Colours used as text on the grounds above (see `readableText`). */
export function textTokens(p: Palette, dark: boolean, min: number) {
  const status = dark ? STATUS.dark : STATUS.light;
  return {
    primary: readableText(p.pri, p, min),
    good: readableText(status.good, p, min),
    warn: readableText(status.warn, p, min),
    bad: readableText(status.bad, p, min),
    info: readableText(status.info, p, min),
  };
}

function paletteVars(p: Palette, dark: boolean, min: number): string[] {
  const status = dark ? STATUS.dark : STATUS.light;
  const hsl = hexToHslTriplet;
  const neutral = neutralOf(p);
  const text = textTokens(p, dark, min);
  return [
    `--background: ${hsl(p.bg)};`,
    `--foreground: ${hsl(p.ink)};`,
    `--card: ${hsl(p.surf)};`,
    `--card-foreground: ${hsl(p.ink)};`,
    `--primary: ${hsl(p.pri)};`,
    `--primary-foreground: ${hsl(p.priInk)};`,
    `--secondary: ${hsl(neutral)};`,
    `--secondary-foreground: ${hsl(p.ink)};`,
    `--muted: ${hsl(neutral)};`,
    `--muted-foreground: ${hsl(p.muted)};`,
    `--accent: ${hsl(p.acc)};`,
    `--accent-foreground: ${hsl(inkOn(p.acc, p))};`,
    `--border: ${hsl(p.rule)};`,
    `--input: ${hsl(controlBorder(p))};`,
    `--ring: ${hsl(p.pri)};`,
    `--highlight: ${hsl(p.acc)};`,
    `--mark: ${hsl(p.acc)};`,
    `--wash: ${hsl(p.wash)};`,
    `--good: ${hsl(status.good)};`,
    `--warn: ${hsl(status.warn)};`,
    `--bad: ${hsl(status.bad)};`,
    `--info: ${hsl(status.info)};`,
    `--income: ${hsl(status.good)};`,
    `--expense: ${hsl(status.bad)};`,
    `--destructive: ${hsl(status.bad)};`,
    `--destructive-foreground: ${hsl(inkOn(status.bad, p))};`,
    `--primary-text: ${hsl(text.primary)};`,
    `--good-text: ${hsl(text.good)};`,
    `--warn-text: ${hsl(text.warn)};`,
    `--bad-text: ${hsl(text.bad)};`,
    `--info-text: ${hsl(text.info)};`,
  ];
}

function shapeVars(t: SkinTokens): string[] {
  const c = t.radius.control;
  const card = t.radius.card;
  const small = Math.min(c, 8);
  return [
    `--radius: ${card}px;`,
    `--radius-control: ${c}px;`,
    `--radius-card: ${card}px;`,
    `--r-sm: ${Math.min(small, 4)}px;`,
    `--r-md: ${small}px;`,
    `--r-lg: ${Math.min(c, 12)}px;`,
    `--r-xl: ${card}px;`,
    `--r-2xl: ${card}px;`,
    `--r-3xl: ${card === 0 ? 0 : card + 4}px;`,
    `--card-border: ${t.borderWidth}px;`,
    `--shadow-card: ${t.shadow};`,
    `--font-heading: ${fontVar(t.fonts.heading)};`,
    `--font-body: ${fontVar(t.fonts.body)};`,
    `--font-num: ${fontVar(t.fonts.num)};`,
    `--base-size: ${t.baseSize}px;`,
  ];
}

function block(selectors: string[], lines: string[]): string {
  return `${selectors.join(",\n")} {\n${lines.map((l) => `  ${l}`).join("\n")}\n}`;
}

export function buildThemeCss(skins: SkinTokens[] = SKINS): string {
  const parts: string[] = [
    "/* Generated from lib/themes/tokens.ts by `npm run gen:themes` (ADR-0006). Do not edit. */",
  ];
  for (const t of skins) {
    const sel = `html[data-skin="${t.id}"]`;
    const light = t.light ?? t.dark;
    const min = textMin(t.id);
    parts.push(block([sel, `${sel} body`], [...shapeVars(t), ...paletteVars(light, t.light === null, min)]));
    parts.push(block([`html.dark${sel.slice(4)}`, `html.dark${sel.slice(4)} body`], paletteVars(t.dark, true, min)));
  }
  // A "rule" card is a sheet under a top rule: heavy ink when the theme has borders, a hairline when it has none.
  for (const t of skins.filter((s) => s.cardStyle === "rule")) {
    const heavy = t.radius.card === 0 && t.id !== "paper";
    parts.push(
      block([`html[data-skin="${t.id}"] .ui-card`], [
        "border-width: 0;",
        heavy ? "border-top: 2px solid hsl(var(--foreground));" : "border-top: 1px solid hsl(var(--border));",
        "border-radius: 0;",
        "box-shadow: none;",
      ]),
    );
  }
  for (const t of skins.filter((s) => s.cardStyle === "flat")) {
    parts.push(block([`html[data-skin="${t.id}"] .ui-card`], ["border-color: transparent;"]));
  }
  return `${parts.join("\n\n")}\n`;
}
