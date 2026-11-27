"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { UserPicker } from "@/components/admin/user-picker";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select";
import { adminErrorMessage } from "@/lib/admin/errors";
import { isStepUpCancelled } from "@/lib/admin/step-up";
import { useAddOrgMemberMutation } from "@/modules/admin/hooks";
import type { AssignableRole } from "@/services/admin-support-service";

/** Add an existing account to an organization directly (no invitation e-mail). */
export function AddOrgMemberDialog({ orgId, open, onClose }: { orgId: string; open: boolean; onClose: () => void }) {
  const t = useTranslations("admin.orgSupport");
  const tc = useTranslations("admin.common");
  const toast = useToast();
  const mutation = useAddOrgMemberMutation(orgId);
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState<AssignableRole>("member");
  const [error, setError] = useState<string | null>(null);

  function close() {
    setUserId("");
    setRole("member");
    setError(null);
    onClose();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    setError(null);
    mutation.mutate(
      { userId, role },
      {
        onSuccess: () => {
          toast.success(t("memberAdded"));
          close();
        },
        onError: (err) => {
          if (isStepUpCancelled(err)) return;
          setError(adminErrorMessage(err, t("memberAddError")));
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("addMember")}</DialogTitle>
          <DialogDescription>{t("addMemberDescription")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("account")}</Label>
            <UserPicker value={userId} onChange={setUserId} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("role")}</Label>
            <SelectNative aria-label={t("role")} value={role} onValueChange={(v) => setRole(v as AssignableRole)}>
              <option value="member">{t("roleMember")}</option>
              <option value="admin">{t("roleAdmin")}</option>
            </SelectNative>
          </div>
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={!userId || mutation.isPending}>
              {mutation.isPending ? t("adding") : t("add")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
