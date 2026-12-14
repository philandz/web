import { CalendarDays, ClipboardCheck, NotebookPen, Timer, Wallet, Wrench, type LucideIcon } from "lucide-react";

import type { ModuleKey } from "@/lib/appearance";

/** Module catalogue for the web (ADR-0002). Colour vars are defined in globals.css (--module-*). */
export const MODULE_META: Record<ModuleKey, { icon: LucideIcon; colorVar: string }> = {
  finance: { icon: Wallet, colorVar: "--module-finance" },
  planner: { icon: CalendarDays, colorVar: "--module-planner" },
  focus: { icon: Timer, colorVar: "--module-focus" },
  notes: { icon: NotebookPen, colorVar: "--module-notes" },
  tools: { icon: Wrench, colorVar: "--module-tools" },
  review: { icon: ClipboardCheck, colorVar: "--module-review" },
};
