"use client";

import { useTheme } from "next-themes";
import { useEffect } from "react";

import { applyAppearanceAttributes, readCachedPreferences, resolveAppearance, type Preferences } from "@/lib/appearance";
import { usePreferencesQuery } from "@/modules/workspace/hooks";

/**
 * Applies the user's appearance preferences (ADR-0005) to <html>. The cached copy applies first so a
 * reload doesn't flash the default theme; the server copy wins once loaded. Signed-out pages keep the
 * cached look.
 */
export function AppearanceSync() {
  const { data } = usePreferencesQuery();
  const { setTheme } = useTheme();

  useEffect(() => {
    const prefs: Preferences | null = data ?? readCachedPreferences();
    if (!prefs) return;
    const resolved = resolveAppearance(prefs);
    applyAppearanceAttributes(resolved, prefs.moduleColors);
    setTheme(resolved.mode);
  }, [data, setTheme]);

  return null;
}
