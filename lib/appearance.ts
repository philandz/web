/**
 * Appearance preferences (ADR-0005, ADR-0006): theme, light/dark mode, module
 * colours and font size. Stored per user by identity (`/api/identity/me/preferences`)
 * and cached in localStorage so the theme applies before the request returns.
 *
 * With the UI refresh flag on, the theme is one of the 13 ADR-0006 skins (old ids
 * map to the nearest one) and is applied as `data-skin`. With the flag off the
 * ADR-0005 palettes apply as `data-theme`, as before.
 */

import { isFeatureEnabled } from "./features";
import { isDarkOnly, SKIN_IDS, skinOf, type LegacyThemeId } from "./themes/registry";
import type { SkinId } from "./themes/tokens";

export type ThemeId = LegacyThemeId | SkinId;
export type ColorMode = "system" | "light" | "dark";
export type FontScale = "sm" | "md" | "lg";
export type ModuleKey = "finance" | "planner" | "focus" | "notes" | "tools" | "review";

export interface Preferences {
  theme: ThemeId;
  colorMode: ColorMode;
  moduleColors: boolean;
  fontScale: FontScale;
  hiddenModules: ModuleKey[];
}

export interface ThemeInfo {
  id: ThemeId;
  /** Light/dark is fixed for the youthful themes; the default theme follows colorMode. */
  mode: "light" | "dark" | "any";
  /** Preview swatch: background, surface, accent. */
  swatch: [string, string, string];
}

/** Display order of the theme picker. "dark" is not listed: the default theme covers it. */
export const THEMES: ThemeInfo[] = [
  { id: "light", mode: "any", swatch: ["#F5F6F8", "#FFFFFF", "#2F62D9"] },
  { id: "neon-lime", mode: "dark", swatch: ["#0E0F12", "#17191F", "#C8F04B"] },
  { id: "cotton-candy", mode: "light", swatch: ["#FFF4F9", "#FFFFFF", "#D63A72"] },
  { id: "ocean", mode: "light", swatch: ["#EEF9F8", "#FFFFFF", "#0B7F72"] },
  { id: "sunset", mode: "dark", swatch: ["#1A1220", "#241A2C", "#FF8A4C"] },
];

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "light",
  colorMode: "system",
  moduleColors: true,
  fontScale: "md",
  hiddenModules: [],
};

/** What to put on <html>: next-themes mode, data-theme (ADR-0005) or data-skin (ADR-0006), data-font-scale. */
export interface ResolvedAppearance {
  mode: ColorMode;
  palette: ThemeId | null;
  skin?: SkinId | null;
  fontScale: FontScale;
}

export function resolveAppearance(p: Preferences, refresh: boolean = isFeatureEnabled("uiRefresh")): ResolvedAppearance {
  if (refresh) {
    const skin = skinOf(p.theme);
    // A saved ADR-0005 "dark" theme meant dark mode.
    const followed: ColorMode = p.theme === "dark" && p.colorMode === "system" ? "dark" : p.colorMode;
    return { mode: isDarkOnly(skin) ? "dark" : followed, palette: null, skin, fontScale: p.fontScale };
  }
  const info = THEMES.find((t) => t.id === p.theme);
  if (!info || p.theme === "light" || p.theme === "dark") {
    // Default palette: "dark" saved by older clients means the default theme in dark mode.
    const mode: ColorMode = p.theme === "dark" && p.colorMode === "system" ? "dark" : p.colorMode;
    return { mode, palette: null, fontScale: p.fontScale };
  }
  return { mode: info.mode === "dark" ? "dark" : "light", palette: info.id, fontScale: p.fontScale };
}

const THEME_IDS: ThemeId[] = ["light", "dark", "neon-lime", "cotton-candy", "ocean", "sunset", ...SKIN_IDS];
const MODES: ColorMode[] = ["system", "light", "dark"];
const SCALES: FontScale[] = ["sm", "md", "lg"];
const MODULES: ModuleKey[] = ["finance", "planner", "focus", "notes", "tools", "review"];

/** Accepts the API's snake_case shape (or a cached object) and fills gaps with defaults. */
export function parsePreferences(raw: unknown): Preferences {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const pick = <T extends string>(v: unknown, allowed: T[], fallback: T): T =>
    typeof v === "string" && (allowed as string[]).includes(v) ? (v as T) : fallback;
  const hidden = Array.isArray(r.hidden_modules ?? r.hiddenModules) ? ((r.hidden_modules ?? r.hiddenModules) as unknown[]) : [];
  return {
    theme: pick(r.theme, THEME_IDS, DEFAULT_PREFERENCES.theme),
    colorMode: pick(r.color_mode ?? r.colorMode, MODES, DEFAULT_PREFERENCES.colorMode),
    moduleColors: typeof (r.module_colors ?? r.moduleColors) === "boolean" ? Boolean(r.module_colors ?? r.moduleColors) : true,
    fontScale: pick(r.font_scale ?? r.fontScale, SCALES, DEFAULT_PREFERENCES.fontScale),
    hiddenModules: hidden.filter((m): m is ModuleKey => typeof m === "string" && MODULES.includes(m as ModuleKey) && m !== "finance"),
  };
}

export function toWire(p: Preferences) {
  return {
    theme: p.theme,
    color_mode: p.colorMode,
    module_colors: p.moduleColors,
    font_scale: p.fontScale,
    hidden_modules: p.hiddenModules,
  };
}

export const APPEARANCE_STORAGE_KEY = "philandz-appearance";

export function readCachedPreferences(): Preferences | null {
  try {
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    return raw ? parsePreferences(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function writeCachedPreferences(p: Preferences) {
  try {
    window.localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // storage may be unavailable (private mode); the server copy still applies
  }
}

/** Writes data-theme / data-font-scale / data-module-colors on <html>. Light/dark is next-themes' job. */
export function applyAppearanceAttributes(r: ResolvedAppearance, moduleColors: boolean, root: HTMLElement = document.documentElement) {
  if (r.palette) root.setAttribute("data-theme", r.palette);
  else root.removeAttribute("data-theme");
  if (r.skin) root.setAttribute("data-skin", r.skin);
  else root.removeAttribute("data-skin");
  if (r.fontScale === "md") root.removeAttribute("data-font-scale");
  else root.setAttribute("data-font-scale", r.fontScale);
  root.setAttribute("data-module-colors", moduleColors ? "on" : "off");
}
