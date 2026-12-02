/**
 * Isometric geometry for Focus City (Life OS M6b). World units are lots; z is height in lots.
 * Pure: shapes come out as polygons that any renderer (SVG here) can draw.
 */

/** Screen size of one lot. */
export const TILE_W = 64;
export const TILE_H = 32;
/** Lots per city block (the server's `block`); roads of ROAD lots run between blocks. */
export const BLOCK = 3;
export const ROAD = 1;

export type Pt = [number, number];

export interface Poly {
  pts: Pt[];
  fill: string;
  /** 0..1, default 1. */
  opacity?: number;
  /** Outline (thin, darker) — off for small details. */
  edge?: boolean;
}

/** World position of a lot, with the roads between blocks. */
export function worldOf(lot: number, block = BLOCK): number {
  return lot + Math.floor(lot / block) * ROAD;
}

export function project(x: number, y: number, z = 0): Pt {
  return [((x - y) * TILE_W) / 2, ((x + y) * TILE_H) / 2 - z * TILE_H];
}

export function poly(points: [number, number, number][], fill: string, opacity?: number, edge = true): Poly {
  return { pts: points.map(([x, y, z]) => project(x, y, z)), fill, opacity, edge };
}

/** "#rrggbb" darker (f < 1) or lighter (f > 1). */
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => {
    const out = f <= 1 ? v * f : v + (255 - v) * (f - 1);
    return Math.max(0, Math.min(255, Math.round(out)));
  };
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(ch);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** The three visible faces of a box: right (x + w side), left (y + d side), top. */
export function box(x: number, y: number, z: number, w: number, d: number, h: number, color: string): Poly[] {
  const z1 = z + h;
  return [
    poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z1], [x + w, y, z1]], shade(color, 0.78)),
    poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z1], [x, y + d, z1]], shade(color, 0.9)),
    poly([[x, y, z1], [x + w, y, z1], [x + w, y + d, z1], [x, y + d, z1]], shade(color, 1.08)),
  ];
}

/** A gable roof with its ridge along x. */
export function gable(x: number, y: number, z: number, w: number, d: number, rh: number, color: string): Poly[] {
  const m = y + d / 2;
  return [
    poly([[x, y, z], [x + w, y, z], [x + w, m, z + rh], [x, m, z + rh]], shade(color, 1.1)),
    poly([[x + w, y, z], [x + w, y + d, z], [x + w, m, z + rh]], shade(color, 0.75)),
    poly([[x, y + d, z], [x + w, y + d, z], [x + w, m, z + rh], [x, m, z + rh]], shade(color, 0.92)),
  ];
}

/** A four-sided pyramid (roofs, tree crowns, spires). */
export function pyramid(x: number, y: number, z: number, w: number, d: number, h: number, color: string): Poly[] {
  const a: [number, number, number] = [x + w / 2, y + d / 2, z + h];
  return [
    poly([[x + w, y, z], [x + w, y + d, z], a], shade(color, 0.78)),
    poly([[x, y + d, z], [x + w, y + d, z], a], shade(color, 0.95)),
  ];
}

/** A flat shape lying on the ground or a roof (water, lawn, paths). */
export function flat(x: number, y: number, z: number, w: number, d: number, color: string, opacity?: number): Poly {
  return poly([[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]], color, opacity, false);
}

/** Window rows on the two visible faces of a box. */
export function windows(
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  floors: number,
  floorH: number,
  color: string,
  perLot = 3,
): Poly[] {
  const out: Poly[] = [];
  const colsX = Math.max(1, Math.round(w * perLot));
  const colsY = Math.max(1, Math.round(d * perLot));
  for (let f = 0; f < floors; f++) {
    const za = z + (f + 0.3) * floorH;
    const zb = z + (f + 0.75) * floorH;
    for (let j = 0; j < colsX; j++) {
      const xa = x + ((j + 0.25) / colsX) * w;
      const xb = x + ((j + 0.7) / colsX) * w;
      out.push(poly([[xa, y + d, za], [xb, y + d, za], [xb, y + d, zb], [xa, y + d, zb]], color, undefined, false));
    }
    for (let j = 0; j < colsY; j++) {
      const ya = y + ((j + 0.25) / colsY) * d;
      const yb = y + ((j + 0.7) / colsY) * d;
      out.push(poly([[x + w, ya, za], [x + w, yb, za], [x + w, yb, zb], [x + w, ya, zb]], shade(color, 0.85), undefined, false));
    }
  }
  return out;
}

/** Painter's order: things further back (smaller x + y of the front corner) first. */
export function depthKey(x: number, y: number, w: number, d: number): number {
  return x + w + y + d;
}

/** Bounding box of polygons, for viewBoxes. */
export function bounds(polys: Poly[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of polys)
    for (const [x, y] of p.pts) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  return { minX, minY, maxX, maxY };
}
