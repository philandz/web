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

const AVATAR_PALETTES = [
  "bg-violet-500/20 text-violet-600 dark:text-violet-400",
  "bg-info/20 text-info",
  "bg-good/20 text-good",
  "bg-warn/20 text-warn",
  "bg-bad/20 text-bad",
  "bg-cyan-500/20 text-cyan-600 dark:text-cyan-400",
  "bg-warn/20 text-warn",
  "bg-good/20 text-good",
  "bg-pink-500/20 text-pink-700 dark:text-pink-400",
  "bg-indigo-500/20 text-indigo-600 dark:text-indigo-400",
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
