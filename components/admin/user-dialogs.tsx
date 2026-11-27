"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { useToast } from "@/components/state/toast-provider";
import { notifyAdminError } from "@/lib/admin/errors";
import { isStepUpCancelled } from "@/lib/admin/step-up";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select";
import { useCreateUserMutation, useUpdateUserMutation } from "@/modules/admin/hooks";
import type { AdminUser } from "@/services/admin-service";

const EMPTY = { email: "", password: "", displayName: "", userType: "normal" as "normal" | "super_admin" };

export function CreateUserDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("admin.users");
  const toast = useToast();
  const mutation = useCreateUserMutation();
  const [form, setForm] = useState(EMPTY);

  function close() {
    setForm(EMPTY);
    mutation.reset();
    onClose();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    mutation.mutate(
      {
        email: form.email.trim(),
        password: form.password,
        displayName: form.displayName.trim(),
        // Only sent for a super admin: the gateway asks for a password re-check in that case.
        userType: form.userType === "super_admin" ? "super_admin" : undefined,
      },
      {
        onSuccess: () => {
          close();
          toast.success(t("createSuccess"));
        },
        onError: (err) => notifyAdminError(toast, err, t("createError")),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{t("createTitle")}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="cu-email">{t("email")}</Label>
            <Input id="cu-email" type="email" required autoComplete="off" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cu-name">{t("displayName")}</Label>
            <Input id="cu-name" required value={form.displayName} onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cu-pass">{t("password")}</Label>
            <Input id="cu-pass" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} />
            <p className="text-xs text-muted-foreground">{t("passwordHint")}</p>
          </div>
          <div className="space-y-1.5">
            <Label>{t("userType")}</Label>
            <SelectNative value={form.userType} onValueChange={(v) => setForm((p) => ({ ...p, userType: v as "normal" | "super_admin" }))}>
              <option value="normal">{t("typeNormal")}</option>
              <option value="super_admin">{t("typeSuperAdmin")}</option>
            </SelectNative>
          </div>
          {mutation.isError && !isStepUpCancelled(mutation.error) ? <p role="alert" className="text-xs text-destructive">{t("createError")}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>{t("cancel")}</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? t("creating") : t("create")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditUserDialog({ user, isSelf, onClose }: { user: AdminUser; isSelf?: boolean; onClose: () => void }) {
  const t = useTranslations("admin.users");
  const toast = useToast();
  const mutation = useUpdateUserMutation();
  const [form, setForm] = useState({ displayName: user.displayName, userType: user.userType, status: user.status });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    mutation.mutate(
      {
        userId: user.id,
        input: {
          displayName: form.displayName.trim(),
          // A role change needs a password re-check, so only send the type when it changed.
          userType: form.userType !== user.userType ? form.userType : undefined,
          status: form.status !== user.status ? form.status : undefined,
        },
      },
      {
        onSuccess: () => {
          onClose();
          toast.success(t("updateSuccess"));
        },
        onError: (err) => notifyAdminError(toast, err, t("updateError")),
      },
    );
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{t("editTitle")}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4 py-2">
          <p className="text-sm text-muted-foreground">{user.email}</p>
          <div className="space-y-1.5">
            <Label htmlFor="eu-name">{t("displayName")}</Label>
            <Input id="eu-name" required value={form.displayName} onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("userType")}</Label>
            <SelectNative disabled={isSelf} value={form.userType} onValueChange={(v) => setForm((p) => ({ ...p, userType: v as "normal" | "super_admin" }))}>
              <option value="normal">{t("typeNormal")}</option>
              <option value="super_admin">{t("typeSuperAdmin")}</option>
            </SelectNative>
          </div>
          <div className="space-y-1.5">
            <Label>{t("status")}</Label>
            <SelectNative disabled={isSelf} value={form.status} onValueChange={(v) => setForm((p) => ({ ...p, status: v as "active" | "disabled" }))}>
              <option value="active">{t("statusActive")}</option>
              <option value="disabled">{t("statusDisabled")}</option>
            </SelectNative>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t("cancel")}</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? t("saving") : t("save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
