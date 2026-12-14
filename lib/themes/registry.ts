import { SKINS, type PackId, type SkinGroup, type SkinId, type SkinTokens } from "./tokens";

/** ADR-0005 theme ids, still accepted by identity and still saved by web clients built without the UI refresh. */
export type LegacyThemeId = "light" | "dark" | "neon-lime" | "cotton-candy" | "ocean" | "sunset";

export const SKIN_IDS: SkinId[] = SKINS.map((s) => s.id);
export const DEFAULT_SKIN: SkinId = "almanac";

/** ADR-0006 §3: what an old id becomes when the UI refresh is on. */
export const LEGACY_SKIN: Record<LegacyThemeId, SkinId> = {
  light: "almanac",
  dark: "almanac",
  "neon-lime": "neon",
  "cotton-candy": "candy",
  ocean: "celadon",
  sunset: "deep-night",
};

export const SKIN_GROUPS: SkinGroup[] = ["professional", "playful", "minimal", "seasonal", "access"];

export function isSkinId(v: string): v is SkinId {
  return (SKIN_IDS as string[]).includes(v);
}

export function skinOf(theme: string): SkinId {
  if (isSkinId(theme)) return theme;
  return LEGACY_SKIN[theme as LegacyThemeId] ?? DEFAULT_SKIN;
}

export function getSkin(id: SkinId): SkinTokens {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}

/** Deep night has no light version: it always renders dark. */
export function isDarkOnly(id: SkinId): boolean {
  return getSkin(id).light === null;
}

export function packOf(id: SkinId): PackId | null {
  return getSkin(id).pack;
}

/** Swatch for the picker: page, card, primary, mark. */
export function swatchOf(id: SkinId, dark: boolean): [string, string, string, string] {
  const s = getSkin(id);
  const p = dark || !s.light ? s.dark : s.light;
  return [p.bg, p.surf, p.pri, p.acc];
}
