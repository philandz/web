#!/usr/bin/env node
/**
 * Focus City assets (Life OS M6b): turns the generated images in public/focus-city/raw/ into the
 * files the app draws, and writes public/focus-city/manifest.json.
 *
 *   node scripts/focus-city-assets.mjs
 *
 * Each raw image is trimmed of its transparent border, so its left, right and bottom edges are the
 * corners of the footprint diamond (see infra/.ai/tasks/plans/2026-12-02-focus-city-asset-prompts.md). It is then scaled to
 * LOT_PX per lot of diamond width and saved as WebP. Names follow the prompt file:
 * `<key>-<a|b|c>.png`, `ruin-<a|b>.png`, `site-<w>x<d>-<1..3>.png`, `sprout-<w>x<d>-<1..3>.png`,
 * `ground-*.png`, `road-*.png`.
 */
import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "focus-city");
const RAW = path.join(ROOT, "raw");
/** Output pixels per lot of diamond width (2× the 64 px the map draws, for sharp screens). */
const LOT_PX = 128;

/** Footprint (lots) of every catalog key; others come from their name. */
const FOOTPRINT = {
  condo: [2, 1], school: [2, 1], hospital: [2, 1], cinema: [2, 1], park: [2, 1],
  tower: [2, 2], skyscraper: [2, 2], library: [2, 2], university: [2, 2], medical_center: [2, 2],
  research_institute: [2, 2], theatre: [2, 2], stadium: [2, 2], botanical_garden: [2, 2], lake_park: [2, 2],
};

function parse(file) {
  const name = file.replace(/\.(png|webp)$/i, "");
  let m = name.match(/^(site|sprout)-(\d)x(\d)-([123])$/);
  if (m) return { name, group: `${m[1]}-${m[2]}x${m[3]}`, variant: m[4], w: +m[2], d: +m[3] };
  m = name.match(/^(ground|road)-([a-z]+)$/);
  if (m) return { name, group: name, variant: "", w: 1, d: 1, flat: true };
  m = name.match(/^([a-z_]+)-([a-c])$/);
  if (m) {
    const [w, d] = FOOTPRINT[m[1]] ?? [1, 1];
    return { name, group: m[1], variant: m[2], w, d };
  }
  return null;
}

const files = (await readdir(RAW).catch(() => [])).filter((f) => /\.(png|webp)$/i.test(f)).sort();
if (!files.length) {
  console.log(`No images in ${RAW}. Put the generated PNGs there first.`);
  process.exit(0);
}
await mkdir(ROOT, { recursive: true });
const manifest = { version: 1, lotPx: LOT_PX, assets: {} };
for (const file of files) {
  const a = parse(file);
  if (!a) {
    console.warn(`skip ${file}: unknown name`);
    continue;
  }
  const trimmed = await sharp(path.join(RAW, file)).trim({ threshold: 4 }).png().toBuffer();
  const width = (a.w + a.d) * (LOT_PX / 2);
  const out = await sharp(trimmed).resize({ width }).webp({ quality: 86, alphaQuality: 90 }).toBuffer({ resolveWithObject: true });
  await writeFile(path.join(ROOT, `${a.name}.webp`), out.data);
  const entry = (manifest.assets[a.group] ??= { w: a.w, d: a.d, variants: {} });
  entry.variants[a.variant || "default"] = { file: `${a.name}.webp`, width: out.info.width, height: out.info.height };
  console.log(`${file} → ${a.name}.webp ${out.info.width}×${out.info.height}`);
}
await writeFile(path.join(ROOT, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`manifest.json: ${Object.keys(manifest.assets).length} assets`);
