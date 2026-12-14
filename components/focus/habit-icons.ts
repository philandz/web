import {
  Bike,
  BookOpen,
  Brain,
  Droplet,
  Dumbbell,
  Footprints,
  Heart,
  Leaf,
  Moon,
  Music,
  PenLine,
  PiggyBank,
  Sparkles,
  Sun,
  type LucideIcon,
} from "lucide-react";

/** Icons a habit can use, by the key stored in `icon`. */
export const HABIT_ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  water: Droplet,
  book: BookOpen,
  gym: Dumbbell,
  walk: Footprints,
  bike: Bike,
  sleep: Moon,
  sun: Sun,
  mind: Brain,
  write: PenLine,
  music: Music,
  heart: Heart,
  green: Leaf,
  save: PiggyBank,
};

export function habitIcon(key: string): LucideIcon {
  return HABIT_ICONS[key] ?? Sparkles;
}
