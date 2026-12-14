"use client";

import { useEffect, useMemo, useState } from "react";

import { safeDisplayName } from "@/lib/safe-display-name";
import { cn } from "@/lib/utils";

type UserAvatarProps = {
  name?: string;
  src?: string | null;
  size?: number;
  className?: string;
  fallbackClassName?: string;
  title?: string;
};

// The tint tells people apart; the initials use the theme's ink so they read at any tint
// (small text needs 4.5:1, 7:1 on high-contrast).
const AVATAR_PALETTES = [
  "bg-violet-500/20 text-foreground",
  "bg-info/20 text-foreground",
  "bg-good/20 text-foreground",
  "bg-warn/20 text-foreground",
  "bg-bad/20 text-foreground",
  "bg-cyan-500/20 text-foreground",
  "bg-warn/25 text-foreground",
  "bg-good/25 text-foreground",
  "bg-pink-500/20 text-foreground",
  "bg-indigo-500/20 text-foreground",
];

function hashName(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function UserAvatar({ name, src, size = 32, className, fallbackClassName, title }: UserAvatarProps) {
  const [hasError, setHasError] = useState(false);
  useEffect(() => {
    setHasError(false);
  }, [src]);

  const initials = useMemo(() => {
    const label = safeDisplayName(name, "U");
    return label
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U";
  }, [name]);

  const colorClass = useMemo(() => {
    const seed = safeDisplayName(name, "U");
    return AVATAR_PALETTES[hashName(seed) % AVATAR_PALETTES.length];
  }, [name]);

  const showImage = Boolean(src && src.trim().length > 0 && !hasError);

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold",
        !showImage && colorClass,
        className,
      )}
      style={{ width: size, height: size }}
      title={title ?? safeDisplayName(name, "Unknown user")}
    >
      {showImage ? (
        <img
          src={src ?? ""}
          alt={name ?? "User avatar"}
          className="h-full w-full object-cover"
          onError={() => setHasError(true)}
        />
      ) : (
        <span className={cn("leading-none", fallbackClassName)}>{initials}</span>
      )}
    </span>
  );
}
