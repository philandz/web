"use client";

import { memo, useEffect, useMemo, useState } from "react";

import { assetFor, loadManifest, placeSprite, type AssetManifest, type Sprite } from "@/lib/focus/city/assets";
import { bounds, type Poly } from "@/lib/focus/city/iso";
import { pointsAttr } from "@/lib/focus/city/scene";
import { drawBuilding, type BuildingSpec } from "@/lib/focus/city/templates";

export const EDGE = "rgba(0,0,0,0.18)";

/** Polygons as SVG (shared by every Focus City view). */
export const Polys = memo(function Polys({ polys, dim }: { polys: Poly[]; dim?: boolean }) {
  return (
    <g opacity={dim ? 0.32 : undefined}>
      {polys.map((p, i) => (
        <polygon
          key={i}
          points={pointsAttr(p)}
          fill={p.fill}
          fillOpacity={p.opacity}
          stroke={p.edge ? EDGE : undefined}
          strokeWidth={p.edge ? 0.6 : undefined}
          strokeLinejoin="round"
        />
      ))}
    </g>
  );
});

/** The asset manifest (null until loaded, or when there are no assets yet). */
export function useCityAssets(): AssetManifest | null {
  const [m, setM] = useState<AssetManifest | null>(null);
  useEffect(() => {
    let live = true;
    void loadManifest().then((x) => live && setM(x));
    return () => {
      live = false;
    };
  }, []);
  return m;
}

/** An image asset, darker at night. */
export function SpriteImage({ s, night, dim }: { s: Sprite; night?: boolean; dim?: boolean }) {
  return (
    <image
      href={s.href}
      x={s.x}
      y={s.y}
      width={s.width}
      height={s.height}
      preserveAspectRatio="none"
      opacity={dim ? 0.32 : undefined}
      style={night ? { filter: "brightness(0.62) saturate(0.85)" } : undefined}
    />
  );
}

/**
 * One building on its own. With `stage` < 1 it is a construction site framed like the finished
 * building, so it grows in place instead of jumping in size.
 */
export function BuildingSvg({
  spec,
  stage = 1,
  night,
  className,
  label,
}: {
  spec: BuildingSpec;
  stage?: number;
  night?: boolean;
  className?: string;
  label?: string;
}) {
  const assets = useCityAssets();
  const asset = assetFor(spec, stage, assets);
  const polys = useMemo(() => (asset ? [] : drawBuilding(spec, { stage, night })), [asset, spec, stage, night]);
  const frame = useMemo(() => {
    if (asset) {
      // Frame by the finished building's image, so a site grows in place.
      const done = assetFor(spec, 1, assets) ?? asset;
      const s = placeSprite(0, 0, spec.width, spec.depth, done);
      const cur = placeSprite(0, 0, spec.width, spec.depth, asset);
      const minY = Math.min(s.y, cur.y) - 4;
      return `${s.x - 4} ${minY} ${s.width + 8} ${s.y + s.height - minY + 4}`;
    }
    const a = bounds(drawBuilding(spec, { stage: 1 }));
    const b = bounds(drawBuilding(spec, { stage: 0.5 }));
    const pad = 6;
    const minX = Math.min(a.minX, b.minX) - pad;
    const minY = Math.min(a.minY, b.minY) - pad;
    return `${minX} ${minY} ${Math.max(a.maxX, b.maxX) + pad - minX} ${Math.max(a.maxY, b.maxY) + pad - minY}`;
  }, [spec, asset, assets]);
  return (
    <svg viewBox={frame} className={className} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {asset ? <SpriteImage s={placeSprite(0, 0, spec.width, spec.depth, asset)} night={night} /> : <Polys polys={polys} />}
    </svg>
  );
}
