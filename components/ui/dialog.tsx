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

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.tabIndex >= 0 && !el.closest("[inert]") && el.getClientRects().length > 0,
  );
}

/** Lets DialogTitle name the dialog it sits in (aria-labelledby). */
const DialogTitleId = React.createContext<string | undefined>(undefined);

const DialogContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { onClose?: () => void }
>(({ className, children, onClose, onKeyDown, ...props }, ref) => {
  const inner = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(ref, () => inner.current as HTMLDivElement);
  const titleId = React.useId();
  // Read at the first render, before autoFocus or the effect below moves focus into the dialog.
  const [opener] = React.useState(() =>
    typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null),
  );

  // Modal focus (WAI-ARIA dialog): move focus in on open, back to the opener on close.
  React.useEffect(() => {
    const root = inner.current;
    if (!root) return;
    if (!root.contains(document.activeElement)) {
      // An autoFocus field or a checked radio wins; then the first field; the close button last.
      const all = focusables(root);
      const pick =
        root.querySelector<HTMLElement>("[data-autofocus], [role=radio][aria-checked=true]") ??
        all.find((el) => el.getAttribute("aria-label") !== "Close") ??
        all[0];
      (pick ?? root).focus({ preventScroll: true });
    }
    return () => {
      if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
    };
  }, [opener]);

  function trapTab(e: React.KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(e);
    if (e.key !== "Tab" || e.defaultPrevented || !inner.current) return;
    const all = focusables(inner.current);
    if (all.length === 0) {
      e.preventDefault();
      return;
    }
    const first = all[0];
    const last = all[all.length - 1];
    const at = document.activeElement;
    if (e.shiftKey && (at === first || !inner.current.contains(at))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (at === last || !inner.current.contains(at))) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <DialogTitleId.Provider value={titleId}>
      <div
        ref={inner}
        role="dialog"
        aria-modal
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={trapTab}
        className={cn(
          // Never taller than the screen (320×568 cut Create Budget off): the body scrolls inside,
          // the close button and the footer stay in reach.
          "relative z-10 max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-6 shadow-float outline-none animate-fade-in-up",
          className
        )}
        {...props}
      >
        {onClose ? (
          // Zero-height sticky row: stays at the top while the body scrolls, takes no space.
          // items-start keeps the button its own size (a stretched item would be 0 + padding tall).
          <div className="pointer-events-none sticky top-0 z-20 -mr-2 -mt-2 flex h-0 items-start justify-end">
            <button
              type="button"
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
    </DialogTitleId.Provider>
  );
});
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
  const id = React.useContext(DialogTitleId);
  return <h2 id={id} className={cn("text-lg font-semibold leading-none tracking-tight", className)} {...props} />;
}

function DialogDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

export { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle };
