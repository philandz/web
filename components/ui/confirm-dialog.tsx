"use client";

import { useEffect, useState, type ReactNode } from "react";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** Extra content under the description (e.g. a list of what will be affected). */
  children?: ReactNode;
  destructive?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Replaces the busy label shown on the confirm button while `loading`. */
  loadingLabel?: string;
  onConfirm: () => void;
  loading?: boolean;
  /**
   * When set, the confirm button stays disabled until the admin types exactly this text.
   * Used for deletes that cannot be undone.
   */
  requireText?: string;
  /** Label above the typed-confirmation input. */
  requireTextLabel?: string;
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  destructive = false,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  loadingLabel = "Loading...",
  onConfirm,
  loading = false,
  requireText,
  requireTextLabel,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState("");

  // A fresh dialog never starts with an old answer in the box.
  useEffect(() => {
    if (!open) setTyped("");
  }, [open]);

  const blocked = Boolean(requireText) && typed.trim() !== requireText;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
        {requireText ? (
          <div className="space-y-1.5">
            <Label htmlFor="confirm-dialog-typed">
              {requireTextLabel ?? `Type "${requireText}" to confirm`}
            </Label>
            <Input
              id="confirm-dialog-typed"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoFocus
            />
          </div>
        ) : null}
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? "outline" : "default"}
            className={destructive ? "border-red-200 text-red-700 hover:bg-red-50 hover:text-red-700 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950" : undefined}
            onClick={onConfirm}
            disabled={loading || blocked}
          >
            {loading ? loadingLabel : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
