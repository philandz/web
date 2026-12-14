/** A whole city as drawable layers (Life OS M6b): ground with roads, then buildings back to front. */

import { assetFor, placeSprite, type AssetManifest, type Sprite } from "./assets";
import { BLOCK, ROAD, bounds, depthKey, flat, project, type Poly } from "./iso";
import { drawBuilding, type BuildingSpec } from "./templates";

export interface PlacedBuilding extends BuildingSpec {
  id: string;
  x: number;
  y: number;
}

export interface SceneItem {
  id: string;
  /** SVG design (empty when an image asset is drawn instead). */
  polys: Poly[];
  sprite?: Sprite;
  /** Screen point at the building's front-bottom (labels, selection). */
  anchor: [number, number];
}

export interface Scene {
  ground: Poly[];
  /** Ground tiles from assets (drawn over the SVG ground when present). */
  groundSprites: Sprite[];
  items: SceneItem[];
  box: { minX: number; minY: number; maxX: number; maxY: number };
  /** Just the buildings (the whole ground when there are none): what a map first zooms to. */
  content: { minX: number; minY: number; maxX: number; maxY: number };
}

const ASPHALT = "#8d9196";
const PAVEMENT = "#e4ddcc";
const GREEN = "#a8d08d";

/** World position of a lot (roads between blocks). */
export function lotToWorld(x: number, y: number, block = BLOCK): [number, number] {
  return [x + Math.floor(x / block) * ROAD, y + Math.floor(y / block) * ROAD];
}

function shift(polys: Poly[], dx: number, dy: number): Poly[] {
  return polys.map((p) => ({ ...p, pts: p.pts.map(([a, b]) => [a + dx, b + dy] as [number, number]) }));
}

/** Blocks with buildings, plus one ring around them so the city has an edge. */
export function blocksOf(buildings: PlacedBuilding[], block = BLOCK): [number, number][] {
  const set = new Set<string>();
  const add = (bx: number, by: number) => set.add(`${bx},${by}`);
  if (!buildings.length) add(0, 0);
  for (const b of buildings) {
    const bx = Math.floor(b.x / block);
    const by = Math.floor(b.y / block);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) add(bx + i, by + j);
  }
  return [...set].map((k) => k.split(",").map(Number) as [number, number]);
}

export function buildScene(
  buildings: PlacedBuilding[],
  opts: { night?: boolean; block?: number; stageOf?: (id: string) => number; assets?: AssetManifest | null } = {},
): Scene {
  const block = opts.block ?? BLOCK;
  const blocks = blocksOf(buildings, block);
  const span = block + ROAD;
  const ground: Poly[] = [];
  // Asphalt under every block (the roads show between them), then the blocks.
  for (const [bx, by] of blocks) {
    const [wx, wy] = lotToWorld(bx * block, by * block, block);
    ground.push(flat(wx - ROAD / 2, wy - ROAD / 2, 0, span, span, ASPHALT));
  }
  for (const [bx, by] of blocks) {
    const [wx, wy] = lotToWorld(bx * block, by * block, block);
    ground.push(flat(wx, wy, 0, block, block, PAVEMENT));
    ground.push(flat(wx + 0.06, wy + 0.06, 0, block - 0.12, block - 0.12, GREEN, 0.55));
  }
  const groundSprites = groundTiles(blocks, block, opts.assets);
  const items = buildings
    .map((b) => {
      const [wx, wy] = lotToWorld(b.x, b.y, block);
      const stage = opts.stageOf?.(b.id) ?? 1;
      const asset = assetFor(b, stage, opts.assets);
      const anchor = project(wx + b.width, wy + b.depth, 0);
      if (asset) {
        const sprite = placeSprite(wx, wy, b.width, b.depth, asset);
        return { id: b.id, polys: [], sprite, anchor, key: depthKey(wx, wy, b.width, b.depth) };
      }
      const [dx, dy] = project(wx, wy, 0);
      const polys = shift(drawBuilding(b, { night: opts.night, stage }), dx, dy);
      return { id: b.id, polys, anchor, key: depthKey(wx, wy, b.width, b.depth) };
    })
    .sort((a, b) => a.key - b.key)
    .map(({ key: _key, ...item }) => item);
  const spriteCorners: Poly[] = items
    .filter((i) => i.sprite)
    .map((i) => ({ pts: [[i.sprite!.x, i.sprite!.y], [i.sprite!.x + i.sprite!.width, i.sprite!.y + i.sprite!.height]], fill: "none" }));
  const box = bounds([...ground, ...items.flatMap((i) => i.polys), ...spriteCorners]);
  const content = items.length ? bounds([...items.flatMap((i) => i.polys), ...spriteCorners]) : box;
  return { ground, groundSprites, items, box, content };
}

/**
 * Ground tiles meet edge to edge, and their anti-aliased diamond edges let the background show
 * through as faint lines. Growing each tile by half a scene pixel (keeping its shape) closes them.
 */
const BLEED = 0.5;
function bleed(s: Sprite): Sprite {
  const dy = (BLEED * s.height) / s.width;
  return { ...s, x: s.x - BLEED, y: s.y - dy, width: s.width + 2 * BLEED, height: s.height + 2 * dy };
}

/** Ground tiles (grass lots, roads, crossings) when the assets have them. */
function groundTiles(blocks: [number, number][], block: number, m?: AssetManifest | null): Sprite[] {
  const tile = (name: string) => m?.assets[name]?.variants.default ?? null;
  const grass = tile("ground-grass");
  if (!grass) return [];
  const roadX = tile("road-ns") ?? grass;
  const roadY = tile("road-ew") ?? grass;
  const cross = tile("road-cross") ?? grass;
  const out: { key: number; s: Sprite }[] = [];
  const seen = new Set<string>();
  const put = (wx: number, wy: number, a: typeof grass) => {
    const k = `${wx},${wy}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ key: wx + wy, s: bleed(placeSprite(wx, wy, 1, 1, a)) });
  };
  const span = block + ROAD;
  for (const [bx, by] of blocks) {
    const ox = bx * span;
    const oy = by * span;
    for (let i = 0; i < block; i++)
      for (let j = 0; j < block; j++) put(ox + i, oy + j, grass);
    // The road ring around the block: along x on the far sides, crossings at the corners.
    for (let i = 0; i < block; i++) {
      put(ox + i, oy - 1, roadX);
      put(ox + i, oy + block, roadX);
      put(ox - 1, oy + i, roadY);
      put(ox + block, oy + i, roadY);
    }
    for (const [cx, cy] of [[-1, -1], [block, -1], [-1, block], [block, block]]) put(ox + cx, oy + cy, cross);
  }
  return out.sort((a, b) => a.key - b.key).map((x) => x.s);
}

/** The lot under a world point (inverse of lotToWorld; road points snap to the nearest lot). */
export function worldToLot(wx: number, wy: number, block = BLOCK): [number, number] {
  const one = (w: number) => {
    const span = block + ROAD;
    const b = Math.floor(w / span);
    const inside = Math.min(block - 1, Math.max(0, Math.floor(w - b * span)));
    return b * block + inside;
  };
  return [one(wx), one(wy)];
}

/** Screen point → world (ground level), the inverse of `project`. */
export function unproject(sx: number, sy: number, tileW = 64, tileH = 32): [number, number] {
  const a = sx / (tileW / 2);
  const b = sy / (tileH / 2);
  return [(a + b) / 2, (b - a) / 2];
}

export function pointsAttr(p: Poly): string {
  return p.pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}
