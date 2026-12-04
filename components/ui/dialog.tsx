"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/** False during server rendering and the first client render, so portals never mismatch. */
function useMounted() {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  return mounted;
}

interface DialogProps {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
}

function Dialog({ open, onOpenChange, children }: DialogProps) {
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onOpenChange?.(false);
    }
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  // Rendered into <body>: a transformed ancestor (page enter animations) would otherwise
  // become the containing block of `position: fixed` and leave part of the screen uncovered.
  const mounted = useMounted();
  if (!open || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={() => onOpenChange?.(false)}
        aria-hidden
      />
      {/* Inject onClose into DialogContent children */}
      {React.Children.map(children, (child) => {
        if (React.isValidElement(child) && (child.type as { displayName?: string }).displayName === "DialogContent") {
          return React.cloneElement(child as React.ReactElement<{ onClose?: () => void }>, {
            onClose: () => onOpenChange?.(false),
          });
        }
        return child;
      })}
    </div>,
    document.body
  );
}

const DialogContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { onClose?: () => void }
>(({ className, children, onClose, ...props }, ref) => (
  <div
    ref={ref}
    role="dialog"
    aria-modal
    className={cn(
      // Never taller than the screen (320×568 cut Create Budget off): the body scrolls inside,
      // the close button and the footer stay in reach.
      "relative z-10 max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-6 shadow-float animate-fade-in-up",
      className
    )}
    {...props}
  >
    {onClose ? (
      // Zero-height sticky row: stays at the top while the body scrolls, takes no space.
      <div className="pointer-events-none sticky top-0 z-20 -mr-2 -mt-2 flex h-0 justify-end">
        <button
          onClick={onClose}
          className="pointer-events-auto rounded-lg bg-card p-1 opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    ) : null}
    {children}
  </div>
));
DialogContent.displayName = "DialogContent";

function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mb-4 flex flex-col space-y-1.5 pr-6", className)} {...props} />;
}

function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  // Sticks to the bottom of a scrolling dialog so its actions stay reachable.
  return (
    <div
      className={cn("sticky bottom-0 z-10 mt-4 flex flex-col-reverse gap-2 bg-card pt-2 sm:flex-row sm:justify-end", className)}
      {...props}
    />
  );
}

function DialogTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn("text-lg font-semibold leading-none tracking-tight", className)} {...props} />;
}

function DialogDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

export { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle };
