"use client";

import type React from "react";
import { useLocale } from "next-intl";

import { useSkin } from "@/hooks/use-skin";
import { cn } from "@/lib/utils";
import { ART, artSrc, type ArtScene } from "@/lib/themes/art";
import { packOf } from "@/lib/themes/registry";

/**
 * A theme's illustration for a moment in the app (ADR-0006): empty lists, a settled
 * group, a finished focus session. Renders nothing when the theme has no pack or the
 * pack doesn't draw that scene, so callers can drop it in unconditionally.
 */
export function ThemeArt({ scene, className, fallback = null }: { scene: ArtScene; className?: string; fallback?: React.ReactNode }) {
  const { skin, dark } = useSkin();
  const locale = useLocale();
  const pack = skin ? packOf(skin) : null;
  const info = pack ? ART[pack][scene] : undefined;
  if (!pack || !info) return <>{fallback}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static WebP sized by the manifest; no optimisation needed
    <img
      src={artSrc(pack, scene, dark)}
      alt={locale === "vi" ? info.vi : info.en}
      width={info.w}
      height={info.h}
      loading="lazy"
      decoding="async"
      className={cn("h-auto w-full max-w-[200px] object-contain", className)}
    />
  );
}

/**
 * The theme's pattern as wallpaper behind the page (ADR-0006). Faded so text that sits straight
 * on the page (titles, side lists) keeps its contrast; the dark tiles are brighter, so they fade more.
 * Decorative.
 */
export function ThemePattern({ className }: { className?: string }) {
  const { skin, dark } = useSkin();
  const pack = skin ? packOf(skin) : null;
  if (!pack) return null;
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none fixed inset-0 -z-10 bg-repeat", className)}
      style={{ backgroundImage: `url(${artSrc(pack, "pattern", dark)})`, backgroundSize: "384px 384px", opacity: dark ? 0.22 : 0.6 }}
    />
  );
}
