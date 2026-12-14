/**
 * Image assets for Focus City (Life OS M6b). When `public/focus-city/manifest.json` lists an image
 * for a building, the app draws it; otherwise it falls back to the SVG designs in `templates.ts`.
 * Images are made by `scripts/focus-city-assets.mjs`: their left, right and bottom edges are the
 * corners of the footprint diamond.
 */

import { project, TILE_W } from "./iso";
import type { BuildingSpec } from "./templates";

export interface AssetVariant {
  file: string;
  width: number;
  height: number;
}

export interface AssetManifest {
  version: number;
  lotPx: number;
  assets: Record<string, { w: number; d: number; variants: Record<string, AssetVariant> }>;
}

export interface Sprite {
  href: string;
  /** Scene coordinates of the image's top-left corner, and its size. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export const ASSET_BASE = "/focus-city";

/** The image for a building at a construction stage, or null (draw the SVG design). */
export function assetFor(spec: BuildingSpec, stage: number, m: AssetManifest | null | undefined): AssetVariant | null {
  if (!m) return null;
  const fp = `${spec.width}x${spec.depth}`;
  if (stage < 1) {
    const step = String(stage < 1 / 3 ? 1 : stage < 2 / 3 ? 2 : 3);
    const group = spec.group_key === "nature" ? `sprout-${fp}` : `site-${fp}`;
    return m.assets[group]?.variants[step] ?? null;
  }
  const entry = m.assets[spec.template_key];
  if (!entry) return null;
  const keys = Object.keys(entry.variants).sort();
  if (!keys.length) return null;
  return entry.variants[keys[spec.seed % keys.length]];
}

/** Where an asset goes for a building whose back corner stands at world (wx, wy). */
export function placeSprite(wx: number, wy: number, w: number, d: number, a: AssetVariant): Sprite {
  const [left] = project(wx, wy + d);
  const [, bottom] = project(wx + w, wy + d);
  const width = ((w + d) * TILE_W) / 2;
  const height = (width * a.height) / a.width;
  return { href: `${ASSET_BASE}/${a.file}`, x: left, y: bottom - height, width, height };
}

let cached: Promise<AssetManifest | null> | null = null;

/** The manifest, fetched once (null when missing or empty). */
export function loadManifest(): Promise<AssetManifest | null> {
  if (typeof fetch !== "function") return Promise.resolve(null);
  cached ??= Promise.resolve()
    .then(() => fetch(`${ASSET_BASE}/manifest.json`))
    .then((r) => (r.ok ? (r.json() as Promise<AssetManifest>) : null))
    .then((m) => (m && Object.keys(m.assets ?? {}).length ? m : null))
    .catch(() => null);
  return cached;
}
