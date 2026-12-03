"use client";

import { useEffect, useState } from "react";

import { isSkinId } from "@/lib/themes/registry";
import type { SkinId } from "@/lib/themes/tokens";

export interface SkinState {
  /** null when no ADR-0006 skin is applied (UI refresh off) */
  skin: SkinId | null;
  dark: boolean;
}

function read(): SkinState {
  if (typeof document === "undefined") return { skin: null, dark: false };
  const root = document.documentElement;
  const v = root.getAttribute("data-skin") ?? "";
  return { skin: isSkinId(v) ? v : null, dark: root.classList.contains("dark") };
}

/** The skin and light/dark currently on <html>, kept in sync as AppearanceSync and next-themes change them. */
export function useSkin(): SkinState {
  const [state, setState] = useState<SkinState>({ skin: null, dark: false });
  useEffect(() => {
    setState(read());
    const observer = new MutationObserver(() => {
      const next = read();
      setState((prev) => (prev.skin === next.skin && prev.dark === next.dark ? prev : next));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-skin", "class"] });
    return () => observer.disconnect();
  }, []);
  return state;
}
