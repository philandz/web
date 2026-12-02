/**
 * Building designs of Focus City (Life OS M6b). Every catalog key maps to a parametric design;
 * the seed picks colours, floors and details, so no two buildings look the same. All designs are
 * our own simple geometric shapes — no real landmark or brand.
 */

import { box, flat, gable, poly, pyramid, shade, windows, type Poly } from "./iso";
import { between, pickOf, rng } from "./prng";

export type GroupKey = "home" | "learning" | "health" | "culture" | "nature";

interface Palette {
  walls: string[];
  roofs: string[];
  accent: string;
}

const PALETTES: Record<GroupKey, Palette> = {
  home: { walls: ["#f2d6b3", "#e9b8a2", "#f0e2c4", "#d8c0a4", "#f5cfa0"], roofs: ["#c0583b", "#9c4a3a", "#b86b3e", "#7d5a4a"], accent: "#e0a03c" },
  learning: { walls: ["#c9dcf2", "#dfe9f5", "#bcd0ea", "#e6dfc9"], roofs: ["#3d6fa8", "#2f5b8a", "#4a7fb8"], accent: "#f2b53c" },
  health: { walls: ["#f4f6f6", "#e6f1ec", "#ecf3f8"], roofs: ["#2e8b6f", "#3a9e7e", "#5aa38f"], accent: "#d9473f" },
  culture: { walls: ["#ead6f1", "#f3d2dd", "#e3d8f6", "#f6e1c8"], roofs: ["#8a4fb3", "#b2457a", "#6a4fb3"], accent: "#f0b03a" },
  nature: { walls: ["#cfe3b8"], roofs: ["#4c9a3f", "#5aa64b", "#3f8a3a"], accent: "#f28fb1" },
};

const GLASS = "#a9c8e8";
const GLASS_NIGHT = "#ffd76a";
const CONCRETE = "#c9c4bb";
const GRASS = "#8fc46e";
const WATER = "#6fb7e3";
const TRUNK = "#8a5a3b";

export interface DrawOptions {
  /** 0..1 construction progress; 1 = finished. */
  stage?: number;
  night?: boolean;
}

interface Ctx {
  r: () => number;
  pal: Palette;
  w: number;
  d: number;
  win: string;
}

type Design = (c: Ctx) => { polys: Poly[]; height: number };

// --- small parts --------------------------------------------------------------------------

function tree(x: number, y: number, s: number, r: () => number): Poly[] {
  const leaf = pickOf(r, ["#4c9a3f", "#5aa64b", "#3f8a3a", "#6cb85a"]);
  return [
    ...box(x - 0.04 * s, y - 0.04 * s, 0, 0.08 * s, 0.08 * s, 0.25 * s, TRUNK),
    ...pyramid(x - 0.22 * s, y - 0.22 * s, 0.18 * s, 0.44 * s, 0.44 * s, 0.45 * s, leaf),
    ...pyramid(x - 0.16 * s, y - 0.16 * s, 0.42 * s, 0.32 * s, 0.32 * s, 0.38 * s, shade(leaf, 1.12)),
  ];
}

function lawn(w: number, d: number, color = GRASS): Poly[] {
  return box(0.05, 0.05, 0, w - 0.1, d - 0.1, 0.04, color);
}

function door(x: number, y: number, color: string): Poly {
  return poly([[x, y, 0], [x + 0.16, y, 0], [x + 0.16, y, 0.2], [x, y, 0.2]], shade(color, 0.5), undefined, false);
}

/** A red/green cross on the visible left face (health). */
function cross(x: number, y: number, z: number, color: string): Poly[] {
  return [
    poly([[x - 0.06, y, z - 0.18], [x + 0.06, y, z - 0.18], [x + 0.06, y, z + 0.18], [x - 0.06, y, z + 0.18]], color, undefined, false),
    poly([[x - 0.18, y, z - 0.06], [x + 0.18, y, z - 0.06], [x + 0.18, y, z + 0.06], [x - 0.18, y, z + 0.06]], color, undefined, false),
  ];
}

/** A striped awning band on the left face. */
function awning(x: number, y: number, z: number, w: number, color: string): Poly[] {
  const out: Poly[] = [];
  const n = Math.max(3, Math.round(w * 6));
  for (let i = 0; i < n; i++) {
    const xa = x + (i / n) * w;
    const xb = x + ((i + 1) / n) * w;
    out.push(poly([[xa, y, z], [xb, y, z], [xb, y + 0.12, z - 0.1], [xa, y + 0.12, z - 0.1]], i % 2 ? "#ffffff" : color, undefined, false));
  }
  return out;
}

// --- designs ------------------------------------------------------------------------------

const small = (kind: "hut" | "cart" | "stall"): Design => ({ r, pal, win }) => {
  const wall = pickOf(r, pal.walls);
  const roof = pickOf(r, pal.roofs);
  if (kind === "cart") {
    return {
      height: 0.6,
      polys: [
        flat(0.1, 0.1, 0.01, 0.8, 0.8, "#d9d2c3"),
        ...box(0.3, 0.35, 0.05, 0.4, 0.3, 0.25, wall),
        ...awning(0.28, 0.65, 0.5, 0.44, pal.accent),
        ...box(0.3, 0.35, 0.45, 0.4, 0.3, 0.04, roof),
        ...tree(0.85, 0.2, 0.6, r),
      ],
    };
  }
  const h = kind === "hut" ? 0.38 : 0.32;
  return {
    height: h + 0.3,
    polys: [
      flat(0.1, 0.1, 0.01, 0.8, 0.8, "#d9d2c3"),
      ...box(0.25, 0.25, 0, 0.5, 0.5, h, wall),
      door(0.42, 0.75, wall),
      ...windows(0.25, 0.25, 0, 0.5, 0.5, 1, h, win, 2),
      ...(kind === "hut" ? gable(0.2, 0.22, h, 0.6, 0.56, 0.25, roof) : awning(0.25, 0.75, h * 0.9, 0.5, pal.accent)),
      ...(kind === "stall" ? box(0.22, 0.22, h, 0.56, 0.56, 0.05, roof) : []),
      ...tree(0.12, 0.85, 0.5, r),
    ],
  };
};

const house: Design = ({ r, pal, win }) => {
  const floors = between(r, 2, 3);
  const fh = 0.28;
  const h = floors * fh;
  const wall = pickOf(r, pal.walls);
  const roof = pickOf(r, pal.roofs);
  const balcony = r() < 0.4;
  return {
    height: h + 0.3,
    polys: [
      flat(0.05, 0.05, 0.01, 0.9, 0.9, "#d9d2c3"),
      ...box(0.2, 0.15, 0, 0.6, 0.65, h, wall),
      door(0.42, 0.8, wall),
      ...windows(0.2, 0.15, 0, 0.6, 0.65, floors, fh, win, 2),
      ...(balcony ? box(0.25, 0.8, fh, 0.5, 0.08, 0.06, shade(wall, 0.7)) : []),
      ...(r() < 0.5 ? gable(0.16, 0.12, h, 0.68, 0.71, 0.28, roof) : pyramid(0.16, 0.12, h, 0.68, 0.71, 0.3, roof)),
      ...tree(0.1, 0.9, 0.45, r),
    ],
  };
};

const shop =
  (sign: "book" | "cross" | "cup"): Design =>
  ({ r, pal, win }) => {
    const wall = pickOf(r, pal.walls);
    const roof = pickOf(r, pal.roofs);
    const floors = between(r, 1, 2);
    const fh = 0.3;
    const h = floors * fh;
    return {
      height: h + 0.1,
      polys: [
        flat(0.05, 0.05, 0.01, 0.9, 0.9, "#d9d2c3"),
        ...box(0.15, 0.2, 0, 0.7, 0.6, h, wall),
        ...windows(0.15, 0.2, 0, 0.7, 0.6, floors, fh, win, 3),
        door(0.42, 0.8, wall),
        ...awning(0.15, 0.8, fh * 0.95, 0.7, sign === "cross" ? pal.roofs[0] : pal.accent),
        ...box(0.13, 0.18, h, 0.74, 0.64, 0.05, roof),
        ...(sign === "cross" ? cross(0.68, 0.8, h - 0.12, pal.accent) : []),
        ...(sign === "book" ? box(0.2, 0.82, 0.02, 0.18, 0.06, 0.12, pal.accent) : []),
        ...(sign === "cup" ? [poly([[0.62, 0.81, h - 0.2], [0.75, 0.81, h - 0.2], [0.73, 0.81, h - 0.08], [0.64, 0.81, h - 0.08]], "#7b4a2e", undefined, false)] : []),
      ],
    };
  };

const block =
  (opts: { minF: number; maxF: number; cross?: boolean; flagpole?: boolean; market?: boolean }): Design =>
  ({ r, pal, win }) => {
    const floors = between(r, opts.minF, opts.maxF);
    const fh = 0.26;
    const h = floors * fh;
    const wall = pickOf(r, pal.walls);
    const roof = pickOf(r, pal.roofs);
    const polys: Poly[] = [
      flat(0.03, 0.03, 0.01, 0.94, 0.94, "#d9d2c3"),
      ...box(0.12, 0.12, 0, 0.76, 0.76, h, wall),
      ...windows(0.12, 0.12, 0, 0.76, 0.76, floors, fh, win, 3),
      door(0.42, 0.88, wall),
      ...box(0.1, 0.1, h, 0.8, 0.8, 0.04, roof),
      ...box(0.55, 0.25, h + 0.04, 0.18, 0.18, 0.12, shade(wall, 0.85)),
    ];
    if (opts.market) polys.push(...awning(0.12, 0.88, fh, 0.76, pal.accent));
    if (opts.cross) polys.push(...cross(0.7, 0.88, h - 0.15, pal.accent));
    if (opts.flagpole) polys.push(...box(0.2, 0.2, h, 0.02, 0.02, 0.35, "#777777"), poly([[0.21, 0.21, h + 0.35], [0.36, 0.21, h + 0.3], [0.21, 0.21, h + 0.25]], pal.accent, undefined, false));
    return { height: h + 0.2, polys };
  };

const wide =
  (opts: { minF: number; maxF: number; cross?: boolean; flag?: boolean; marquee?: boolean; glassy?: boolean }): Design =>
  ({ r, pal, win, w, d }) => {
    const floors = between(r, opts.minF, opts.maxF);
    const fh = 0.25;
    const h = floors * fh;
    const wall = opts.glassy ? pickOf(r, ["#b9cfe0", "#c8d6e3", "#aec4d8"]) : pickOf(r, pal.walls);
    const roof = pickOf(r, pal.roofs);
    const polys: Poly[] = [
      flat(0.03, 0.03, 0.01, w - 0.06, d - 0.06, "#d9d2c3"),
      ...box(0.12, 0.15, 0, w - 0.24, d - 0.3, h, wall),
      ...windows(0.12, 0.15, 0, w - 0.24, d - 0.3, floors, fh, win, 3),
      ...box(0.1, 0.13, h, w - 0.2, d - 0.26, 0.05, roof),
      door(w / 2 - 0.08, d - 0.15, wall),
    ];
    if (opts.cross) polys.push(...box(w / 2 - 0.25, 0.3, h + 0.05, 0.5, 0.4, 0.2, shade(wall, 0.95)), ...cross(w / 2, 0.7, h + 0.15, pal.accent));
    if (opts.flag) polys.push(...box(0.25, 0.3, h + 0.05, 0.02, 0.02, 0.4, "#777777"), poly([[0.26, 0.31, h + 0.45], [0.46, 0.31, h + 0.4], [0.26, 0.31, h + 0.34]], pal.accent, undefined, false));
    if (opts.marquee) polys.push(...box(0.2, d - 0.18, fh * 1.1, w - 0.4, 0.05, 0.14, pal.accent));
    polys.push(...tree(0.1, d - 0.08, 0.5, r), ...tree(w - 0.1, d - 0.08, 0.5, r));
    return { height: h + 0.4, polys };
  };

const tower =
  (opts: { minF: number; maxF: number; cross?: boolean; spire?: boolean; crown?: boolean }): Design =>
  ({ r, pal, win, w, d }) => {
    const podiumF = 2;
    const fh = 0.24;
    const floors = between(r, opts.minF, opts.maxF);
    const wall = pickOf(r, pal.walls);
    const roof = pickOf(r, pal.roofs);
    const glass = pickOf(r, ["#9fbfdc", "#b4cbe0", "#8fb0cf"]);
    const pod = podiumF * fh;
    const tw = w * 0.5;
    const tx = (w - tw) / 2;
    const th = floors * fh;
    const polys: Poly[] = [
      flat(0.03, 0.03, 0.01, w - 0.06, d - 0.06, "#d9d2c3"),
      ...box(0.15, 0.15, 0, w - 0.3, d - 0.3, pod, wall),
      ...windows(0.15, 0.15, 0, w - 0.3, d - 0.3, podiumF, fh, win, 3),
      ...box(tx, tx, pod, tw, tw, th, glass),
      ...windows(tx, tx, pod, tw, tw, floors, fh, win, 4),
      ...box(tx - 0.03, tx - 0.03, pod + th, tw + 0.06, tw + 0.06, 0.06, roof),
    ];
    let top = pod + th + 0.06;
    if (opts.crown) {
      polys.push(...box(tx + 0.1, tx + 0.1, top, tw - 0.2, tw - 0.2, 0.3, shade(glass, 1.1)));
      top += 0.3;
    }
    if (opts.spire) {
      polys.push(...pyramid(tx + tw / 2 - 0.08, tx + tw / 2 - 0.08, top, 0.16, 0.16, 0.9, "#9aa3ad"));
      top += 0.9;
    }
    if (opts.cross) polys.push(...cross(tx + tw / 2, tx + tw, pod + th - 0.3, pal.accent));
    polys.push(...tree(0.12, d - 0.1, 0.55, r), ...tree(w - 0.12, d - 0.1, 0.55, r), ...tree(0.12, 0.5, 0.5, r));
    return { height: top, polys };
  };

const dome: Design = ({ r, pal, win, w, d }) => {
  const wall = pickOf(r, pal.walls);
  const roof = pickOf(r, pal.roofs);
  const fh = 0.28;
  const h = 3 * fh;
  const polys: Poly[] = [
    flat(0.03, 0.03, 0.01, w - 0.06, d - 0.06, "#d9d2c3"),
    ...box(0.2, 0.2, 0, w - 0.4, d - 0.4, h, wall),
    ...windows(0.2, 0.2, 0, w - 0.4, d - 0.4, 3, fh, win, 2),
  ];
  // A stepped dome.
  let z = h;
  for (let i = 0; i < 5; i++) {
    const inset = 0.35 + i * 0.12;
    polys.push(...box(inset, inset, z, w - 2 * inset, d - 2 * inset, 0.12, shade(roof, 1 + i * 0.04)));
    z += 0.12;
  }
  polys.push(...box(w / 2 - 0.04, d / 2 - 0.04, z, 0.08, 0.08, 0.25, pal.accent));
  // Columns at the front.
  for (let i = 0; i < 5; i++) polys.push(...box(0.35 + i * ((w - 0.8) / 4), d - 0.22, 0, 0.06, 0.06, h, shade(wall, 1.05)));
  polys.push(...tree(0.1, d - 0.08, 0.5, r), ...tree(w - 0.1, 0.1, 0.5, r));
  return { height: z + 0.25, polys };
};

const campus: Design = ({ r, pal, win, w, d }) => {
  const wall = pickOf(r, pal.walls);
  const roof = pickOf(r, pal.roofs);
  const fh = 0.26;
  const polys: Poly[] = [
    ...lawn(w, d),
    flat(w / 2 - 0.1, 0.1, 0.05, 0.2, d - 0.2, "#d9d2c3"),
    ...box(0.15, 0.15, 0.04, w - 0.3, 0.55, 3 * fh, wall),
    ...windows(0.15, 0.15, 0.04, w - 0.3, 0.55, 3, fh, win, 3),
    ...gable(0.12, 0.12, 0.04 + 3 * fh, w - 0.24, 0.61, 0.3, roof),
    ...box(w / 2 - 0.15, 0.25, 0.04 + 3 * fh, 0.3, 0.3, 0.7, shade(wall, 0.95)),
    ...pyramid(w / 2 - 0.17, 0.23, 0.74 + 3 * fh, 0.34, 0.34, 0.35, roof),
    ...box(0.15, d - 0.7, 0.04, 0.5, 0.5, 2 * fh, wall),
    ...windows(0.15, d - 0.7, 0.04, 0.5, 0.5, 2, fh, win, 2),
    ...tree(w - 0.35, d - 0.4, 0.7, r),
    ...tree(w - 0.7, d - 0.25, 0.6, r),
  ];
  return { height: 1.9, polys };
};

const stadium: Design = ({ r, pal, w, d }) => {
  const wall = pickOf(r, pal.walls);
  const roof = pickOf(r, pal.roofs);
  const polys: Poly[] = [flat(0.03, 0.03, 0.01, w - 0.06, d - 0.06, "#d9d2c3")];
  // Stands: four sides, back first.
  polys.push(...box(0.15, 0.15, 0, w - 0.3, 0.3, 0.55, roof));
  polys.push(...box(0.15, 0.45, 0, 0.3, d - 0.9, 0.55, roof));
  polys.push(flat(0.45, 0.45, 0.06, w - 0.9, d - 0.9, "#5fae4e"));
  polys.push(flat(w / 2 - 0.02, 0.5, 0.07, 0.04, d - 1, "#ffffff", 0.8));
  polys.push(...box(w - 0.45, 0.45, 0, 0.3, d - 0.9, 0.45, shade(wall, 0.9)));
  polys.push(...box(0.15, d - 0.45, 0, w - 0.3, 0.3, 0.45, wall));
  for (const [x, y] of [[0.15, 0.15], [w - 0.2, 0.15], [0.15, d - 0.2], [w - 0.2, d - 0.2]] as const)
    polys.push(...box(x, y, 0, 0.05, 0.05, 1.1, "#8d9297"), ...box(x - 0.05, y - 0.05, 1.1, 0.15, 0.15, 0.06, "#fff3b0"));
  return { height: 1.2, polys };
};

const garden =
  (kind: "flowers" | "pond" | "park" | "botanical" | "lake"): Design =>
  ({ r, pal, w, d }) => {
    const polys: Poly[] = [...lawn(w, d)];
    if (kind === "flowers") {
      for (let i = 0; i < 9; i++)
        polys.push(...box(0.15 + (i % 3) * 0.25, 0.15 + Math.floor(i / 3) * 0.25, 0.04, 0.12, 0.12, 0.06, pickOf(r, ["#f28fb1", "#f6c445", "#e8735a", "#b98ce8"])));
      polys.push(...tree(0.85, 0.85, 0.5, r));
    }
    if (kind === "pond" || kind === "lake") {
      const m = kind === "lake" ? 0.3 : 0.2;
      polys.push(flat(m, m, 0.045, w - 2 * m, d - 2 * m, WATER));
      polys.push(flat(m + 0.08, m + 0.08, 0.05, w - 2 * m - 0.3, 0.06, "#ffffff", 0.5));
      if (kind === "lake") {
        polys.push(...box(w - 0.55, 0.15, 0.04, 0.35, 0.35, 0.25, "#e9dcc5"), ...pyramid(w - 0.6, 0.1, 0.29, 0.45, 0.45, 0.3, pickOf(r, pal.roofs)));
        for (let i = 0; i < 5; i++) polys.push(...tree(0.15 + r() * (w - 0.3), d - 0.12, 0.6, r));
      } else polys.push(...tree(0.12, 0.88, 0.45, r), ...tree(0.88, 0.12, 0.4, r));
    }
    if (kind === "park") {
      polys.push(flat(0.1, d / 2 - 0.08, 0.045, w - 0.2, 0.16, "#e3d9c2"));
      for (let i = 0; i < 4; i++) polys.push(...tree(0.3 + i * 0.45, 0.25, 0.6, r), ...tree(0.3 + i * 0.45, d - 0.25, 0.55, r));
      polys.push(...box(w / 2 - 0.15, d / 2 + 0.1, 0.04, 0.3, 0.08, 0.06, "#8a5a3b"));
    }
    if (kind === "botanical") {
      polys.push(flat(0.1, d / 2 - 0.08, 0.045, w - 0.2, 0.16, "#e3d9c2"));
      polys.push(...box(0.4, 0.3, 0.04, 1.0, 0.8, 0.45, GLASS));
      polys.push(...gable(0.38, 0.28, 0.49, 1.04, 0.84, 0.35, shade(GLASS, 1.05)));
      for (let i = 0; i < 6; i++) polys.push(...tree(0.2 + r() * (w - 0.4), d - 0.3 + r() * 0.15, 0.55, r));
    }
    return { height: kind === "botanical" ? 1 : 0.8, polys };
  };

const bigTree: Design = ({ r }) => ({ height: 1.2, polys: [...lawn(1, 1), ...tree(0.5, 0.5, 1.6, r), ...tree(0.2, 0.85, 0.5, r)] });

const ruin: Design = ({ r }) => {
  const polys: Poly[] = [flat(0.1, 0.1, 0.01, 0.8, 0.8, "#b9b2a4")];
  polys.push(...box(0.2, 0.25, 0, 0.08, 0.5, 0.35, "#a39d93"));
  polys.push(...box(0.28, 0.67, 0, 0.35, 0.08, 0.2, "#a39d93"));
  for (let i = 0; i < 6; i++) polys.push(...box(0.3 + r() * 0.45, 0.3 + r() * 0.4, 0, 0.1 + r() * 0.08, 0.1, 0.05 + r() * 0.06, pickOf(r, ["#9a948a", "#b0a99d", "#8a847b"])));
  polys.push(...box(0.7, 0.2, 0, 0.03, 0.03, 0.5, "#c58a3a"), poly([[0.715, 0.215, 0.5], [0.95, 0.215, 0.5], [0.715, 0.215, 0.46]], "#c58a3a", undefined, false));
  return { height: 0.5, polys };
};

/** Catalog key → design. Keys missing here (a newer catalog) fall back by tier. */
const DESIGNS: Record<string, Design> = {
  hut: small("hut"),
  townhouse: house,
  apartment: block({ minF: 3, maxF: 5 }),
  condo: wide({ minF: 4, maxF: 6 }),
  tower: tower({ minF: 8, maxF: 12 }),
  skyscraper: tower({ minF: 14, maxF: 18, spire: true, crown: true }),
  bookstall: small("stall"),
  bookshop: shop("book"),
  kindergarten: block({ minF: 2, maxF: 3, flagpole: true }),
  school: wide({ minF: 3, maxF: 4, flag: true }),
  library: dome,
  university: campus,
  pharmacy: shop("cross"),
  clinic: shop("cross"),
  health_center: block({ minF: 3, maxF: 4, cross: true }),
  hospital: wide({ minF: 4, maxF: 6, cross: true }),
  medical_center: tower({ minF: 7, maxF: 10, cross: true }),
  research_institute: tower({ minF: 10, maxF: 13, crown: true }),
  food_cart: small("cart"),
  cafe: shop("cup"),
  market: block({ minF: 1, maxF: 2, market: true }),
  cinema: wide({ minF: 2, maxF: 3, marquee: true, glassy: true }),
  theatre: dome,
  stadium,
  big_tree: bigTree,
  flower_garden: garden("flowers"),
  pond: garden("pond"),
  park: garden("park"),
  botanical_garden: garden("botanical"),
  lake_park: garden("lake"),
  ruin,
};

const BY_TIER: Design[] = [ruin, small("hut"), house, block({ minF: 3, maxF: 5 }), wide({ minF: 4, maxF: 6 }), tower({ minF: 8, maxF: 12 }), tower({ minF: 14, maxF: 18, spire: true })];

export interface BuildingSpec {
  template_key: string;
  group_key: string;
  tier: number;
  seed: number;
  width: number;
  depth: number;
}

/**
 * The polygons of one building in its own lots (origin at its back corner). With `stage` < 1 it
 * is a construction site: foundation, a rising concrete frame, scaffolding and a crane.
 */
export function drawBuilding(b: BuildingSpec, opts: DrawOptions = {}): Poly[] {
  const stage = Math.max(0, Math.min(1, opts.stage ?? 1));
  const pal = PALETTES[(b.group_key as GroupKey) in PALETTES ? (b.group_key as GroupKey) : "home"];
  const design = DESIGNS[b.template_key] ?? BY_TIER[Math.max(0, Math.min(6, b.tier))];
  const ctx: Ctx = { r: rng(b.seed), pal, w: b.width, d: b.depth, win: opts.night ? GLASS_NIGHT : GLASS };
  const done = design(ctx);
  if (stage >= 1) return done.polys;

  const { width: w, depth: d } = b;
  if (b.group_key === "nature") {
    // Nature grows instead: a lawn and a sapling getting bigger.
    const r = rng(b.seed);
    return [...lawn(w, d), ...tree(w / 2, d / 2, 0.3 + stage * 1.2, r)];
  }
  const polys: Poly[] = [flat(0.03, 0.03, 0.01, w - 0.06, d - 0.06, "#cfc6b4"), ...box(0.12, 0.12, 0, w - 0.24, d - 0.24, 0.05, CONCRETE)];
  const target = Math.max(0.5, done.height);
  const h = target * Math.min(1, stage / 0.9);
  if (stage > 0.12) polys.push(...box(0.15, 0.15, 0.05, w - 0.3, d - 0.3, h, shade(CONCRETE, 1.05)));
  // Scaffolding poles at the visible corners, as tall as the finished building.
  const pole = "#d08a2e";
  for (const [x, y] of [[0.1, d - 0.12], [w - 0.12, d - 0.12], [w - 0.12, 0.1]] as const) polys.push(...box(x, y, 0, 0.03, 0.03, Math.min(target, h + 0.3), pole));
  for (let z = 0.3; z < h + 0.3 && z < target; z += 0.3) {
    polys.push(poly([[0.1, d - 0.1, z], [w - 0.1, d - 0.1, z], [w - 0.1, d - 0.08, z + 0.02], [0.1, d - 0.08, z + 0.02]], pole, undefined, false));
    polys.push(poly([[w - 0.1, 0.1, z], [w - 0.1, d - 0.1, z], [w - 0.08, d - 0.1, z + 0.02], [w - 0.08, 0.1, z + 0.02]], shade(pole, 0.85), undefined, false));
  }
  if (b.tier >= 3) {
    // A crane over the site.
    const top = target + 0.4;
    polys.push(...box(0.05, 0.05, 0, 0.06, 0.06, top, "#e2b43a"));
    polys.push(poly([[0.08, 0.08, top], [w * 0.9, 0.08, top], [w * 0.9, 0.08, top + 0.05], [0.08, 0.08, top + 0.05]], "#e2b43a", undefined, false));
    polys.push(poly([[w * 0.7, 0.08, top], [w * 0.71, 0.08, top], [w * 0.71, 0.08, h + 0.2], [w * 0.7, 0.08, h + 0.2]], "#555555", undefined, false));
  }
  return polys;
}

/** Every key the renderer knows (tests check the catalog against it). */
export const KNOWN_KEYS = Object.keys(DESIGNS);
