import type { ReactNode } from "react";

import { ThemeArt } from "@/components/theme/theme-art";
import type { ArtScene } from "@/lib/themes/art";

export function EmptyState({
  title,
  description,
  action,
  scene
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  /** illustration shown when the user's theme has one for this moment (ADR-0006) */
  scene?: ArtScene;
}) {
  return (
    <section className="surface-panel ui-card rounded-2xl p-6 text-center" role="status" aria-live="polite">
      {scene ? <ThemeArt scene={scene} className="mx-auto mb-3 max-w-[180px]" /> : null}
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </section>
  );
}
