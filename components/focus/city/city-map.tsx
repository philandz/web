"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Crosshair, Minus, Plus } from "lucide-react";

import { Polys, SpriteImage, useCityAssets } from "@/components/focus/city/building-svg";
import { BLOCK, project } from "@/lib/focus/city/iso";
import { buildScene, lotToWorld, unproject, worldToLot, type PlacedBuilding, type SceneItem } from "@/lib/focus/city/scene";
import { cn } from "@/lib/utils";

const MIN_ZOOM = 0.25;
/** Room around the buildings when the map opens, and its smallest size (scene units). */
const FIT_PAD = 48;
const FIT_MIN_W = 420;
const FIT_MIN_H = 240;
const MAX_ZOOM = 3;

interface View {
  scale: number;
  tx: number;
  ty: number;
}

const NIGHT_KEY = "philandz.city.night";

/**
 * Day or night for the city: follows the app's dark/light theme until the person picks one, then
 * remembers that pick (this browser).
 */
export function useCityNight(): [boolean, (night: boolean) => void] {
  const { resolvedTheme } = useTheme();
  const [pick, setPick] = useState<"day" | "night" | null>(null);
  useEffect(() => {
    try {
      const v = window.localStorage.getItem(NIGHT_KEY);
      if (v === "day" || v === "night") setPick(v);
    } catch {
      // Storage blocked: follow the theme.
    }
  }, []);
  const night = pick ? pick === "night" : resolvedTheme === "dark";
  const set = useCallback((n: boolean) => {
    const v = n ? "night" : "day";
    setPick(v);
    try {
      window.localStorage.setItem(NIGHT_KEY, v);
    } catch {
      // Kept for this visit.
    }
  }, []);
  return [night, set];
}

/** Lots taken by buildings other than `except`. */
function occupied(buildings: PlacedBuilding[], except?: string): Set<string> {
  const set = new Set<string>();
  for (const b of buildings) {
    if (b.id === except) continue;
    for (let i = 0; i < b.width; i++) for (let j = 0; j < b.depth; j++) set.add(`${b.x + i},${b.y + j}`);
  }
  return set;
}

/** Whether a `w`×`d` building fits at (x, y): free lots, inside one block (like the server). */
export function canPlace(taken: Set<string>, x: number, y: number, w: number, d: number, block = BLOCK): boolean {
  if (Math.floor(x / block) !== Math.floor((x + w - 1) / block) || Math.floor(y / block) !== Math.floor((y + d - 1) / block)) return false;
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) if (taken.has(`${x + i},${y + j}`)) return false;
  return true;
}

const Building = memo(function Building({
  item,
  dim,
  selected,
  label,
  onSelect,
  night,
}: {
  item: SceneItem;
  dim: boolean;
  night?: boolean;
  selected: boolean;
  label: string;
  onSelect: (id: string) => void;
}) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={selected}
      data-building={item.id}
      className="cursor-pointer outline-none [&:focus-visible>g]:opacity-80"
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(item.id);
        }
      }}
      style={selected ? { filter: "drop-shadow(0 0 6px rgba(37,99,235,0.85))" } : undefined}
    >
      {item.sprite ? <SpriteImage s={item.sprite} night={night} dim={dim} /> : <Polys polys={item.polys} dim={dim} />}
    </g>
  );
});

/**
 * The isometric city: drag to move, wheel or pinch to zoom, tap a building. In move mode the lot
 * under the pointer shows where the building would go (green: free, red: taken or across a road).
 */
export function CityMap({
  buildings,
  highlight,
  selectedId,
  onSelect,
  moving,
  onPlace,
  night,
  labelOf,
  className,
}: {
  buildings: PlacedBuilding[];
  /** Buildings of the chosen period; the rest are dimmed. Undefined: all bright. */
  highlight?: Set<string>;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  /** The building being moved, if any. */
  moving?: PlacedBuilding | null;
  onPlace?: (x: number, y: number) => void;
  night?: boolean;
  labelOf: (b: PlacedBuilding) => string;
  className?: string;
}) {
  const t = useTranslations("focus.city");
  const assets = useCityAssets();
  const scene = useMemo(() => buildScene(buildings, { night, assets }), [buildings, night, assets]);
  const byId = useMemo(() => new Map(buildings.map((b) => [b.id, b])), [buildings]);
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>({ scale: 1, tx: 0, ty: 0 });
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ moved: number; pinch?: number } | null>(null);

  // Open on the buildings, not on the whole ground: one house shouldn't be a speck in nine blocks.
  // A small city still gets some room around it (at least about two blocks wide).
  const viewBox = useMemo(() => {
    const c = scene.content;
    const cx = (c.minX + c.maxX) / 2;
    const cy = (c.minY + c.maxY) / 2;
    const w = Math.max(c.maxX - c.minX + 2 * FIT_PAD, FIT_MIN_W);
    const h = Math.max(c.maxY - c.minY + 2 * FIT_PAD, FIT_MIN_H);
    return `${cx - w / 2} ${cy - h / 2} ${w} ${h}`;
  }, [scene]);

  /** Client point → scene coordinates (before pan/zoom). */
  const toScene = useCallback(
    (cx: number, cy: number): [number, number] => {
      const svg = svgRef.current;
      const m = svg?.getScreenCTM();
      if (!svg || !m) return [0, 0];
      const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
      return [(p.x - view.tx) / view.scale, (p.y - view.ty) / view.scale];
    },
    [view],
  );

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    setView((v) => {
      const scale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.scale * factor));
      const svg = svgRef.current;
      const m = svg?.getScreenCTM();
      if (!svg || !m || cx == null || cy == null) return { ...v, scale };
      const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
      // Keep the point under the cursor still.
      return { scale, tx: p.x - ((p.x - v.tx) / v.scale) * scale, ty: p.y - ((p.y - v.ty) / v.scale) * scale };
    });
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const lotAt = (cx: number, cy: number) => {
    const [sx, sy] = toScene(cx, cy);
    const [wx, wy] = unproject(sx, sy);
    return worldToLot(wx, wy);
  };
  const taken = useMemo(() => occupied(buildings, moving?.id), [buildings, moving]);
  const ghostOk = ghost && moving ? canPlace(taken, ghost.x, ghost.y, moving.width, moving.depth) : false;

  function onPointerDown(e: React.PointerEvent) {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag.current = { moved: 0 };
  }
  function onPointerMove(e: React.PointerEvent) {
    if (moving) {
      const [x, y] = lotAt(e.clientX, e.clientY);
      // Centre the footprint on the pointer.
      setGhost({ x: x - Math.floor((moving.width - 1) / 2), y: y - Math.floor((moving.depth - 1) / 2) });
    }
    const prev = pointers.current.get(e.pointerId);
    if (!prev || !drag.current) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (drag.current.pinch) zoomAt(dist / drag.current.pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
      drag.current.pinch = dist;
      drag.current.moved += 10;
      return;
    }
    const m = svgRef.current?.getScreenCTM();
    if (!m) return;
    const dx = (cur.x - prev.x) / m.a;
    const dy = (cur.y - prev.y) / m.d;
    drag.current.moved += Math.abs(dx) + Math.abs(dy);
    setView((v) => ({ ...v, tx: v.tx + dx, ty: v.ty + dy }));
  }
  function onPointerUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    const d = drag.current;
    if (pointers.current.size === 0) drag.current = null;
    if (!d || d.moved > 6) return;
    // A tap: place, select or clear the selection.
    if (moving) {
      const [x, y] = lotAt(e.clientX, e.clientY);
      const gx = x - Math.floor((moving.width - 1) / 2);
      const gy = y - Math.floor((moving.depth - 1) / 2);
      if (canPlace(taken, gx, gy, moving.width, moving.depth)) onPlace?.(gx, gy);
      return;
    }
    const hit = (document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest("[data-building]");
    onSelect?.(hit?.getAttribute("data-building") ?? null);
  }

  const ghostPolys = useMemo(() => {
    if (!ghost || !moving) return null;
    const [wx, wy] = lotToWorld(ghost.x, ghost.y);
    const pts = [
      project(wx, wy),
      project(wx + moving.width, wy),
      project(wx + moving.width, wy + moving.depth),
      project(wx, wy + moving.depth),
    ];
    return pts.map(([x, y]) => `${x},${y}`).join(" ");
  }, [ghost, moving]);

  return (
    <div className={cn("relative overflow-hidden rounded-2xl", night ? "bg-[#1c2433]" : "bg-[#dfe9f2] dark:bg-[#243041]", className)}>
      <svg
        ref={svgRef}
        viewBox={viewBox}
        className={cn("h-full w-full touch-none select-none", moving ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => setGhost(null)}
        role="group"
        aria-label={t("mapLabel", { count: buildings.length })}
      >
        <g transform={`translate(${view.tx} ${view.ty}) scale(${view.scale})`}>
          <Polys polys={scene.ground} />
          {scene.groundSprites.map((g, i) => (
            <SpriteImage key={i} s={g} night={night} />
          ))}
          {ghostPolys ? (
            <polygon
              points={ghostPolys}
              fill={ghostOk ? "rgba(34,197,94,0.45)" : "rgba(239,68,68,0.45)"}
              stroke={ghostOk ? "#16a34a" : "#dc2626"}
              strokeWidth={1.5}
            />
          ) : null}
          {scene.items.map((item) => {
            const b = byId.get(item.id)!;
            return (
              <Building
                key={item.id}
                item={item}
                dim={(highlight ? !highlight.has(item.id) : false) || moving?.id === item.id}
                selected={selectedId === item.id}
                label={labelOf(b)}
                night={night}
                onSelect={(id) => onSelect?.(id)}
              />
            );
          })}
        </g>
      </svg>
      <div className="absolute bottom-3 right-3 flex flex-col gap-1">
        {[
          { icon: Plus, label: t("zoomIn"), run: () => zoomAt(1.25) },
          { icon: Minus, label: t("zoomOut"), run: () => zoomAt(1 / 1.25) },
          { icon: Crosshair, label: t("recenter"), run: () => setView({ scale: 1, tx: 0, ty: 0 }) },
        ].map(({ icon: Icon, label, run }) => (
          <button
            key={label}
            type="button"
            onClick={run}
            aria-label={label}
            title={label}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card/90 text-foreground shadow-sm hover:bg-muted"
          >
            <Icon className="h-4 w-4" />
          </button>
        ))}
      </div>
    </div>
  );
}

/** A small, static view of a few buildings (cards on Pomodoro and Review). */
export function CityThumbnail({ buildings, className, label }: { buildings: PlacedBuilding[]; className?: string; label: string }) {
  const assets = useCityAssets();
  const scene = useMemo(() => buildScene(buildings, { assets }), [buildings, assets]);
  // Framed on the buildings (at least about a block and a half), not on all the ground.
  const c = scene.content;
  const w = Math.max(c.maxX - c.minX + 24, 300);
  const h = Math.max(c.maxY - c.minY + 24, 150);
  const cx = (c.minX + c.maxX) / 2;
  const cy = (c.minY + c.maxY) / 2;
  return (
    <svg viewBox={`${cx - w / 2} ${cy - h / 2} ${w} ${h}`} className={className} role="img" aria-label={label}>
      <Polys polys={scene.ground} />
      {scene.groundSprites.map((g, i) => (
        <SpriteImage key={i} s={g} />
      ))}
      {scene.items.map((i) => (i.sprite ? <SpriteImage key={i.id} s={i.sprite} /> : <Polys key={i.id} polys={i.polys} />))}
    </svg>
  );
}
