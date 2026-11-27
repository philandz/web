"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { UserPicker } from "@/components/admin/user-picker";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select";
import { useCreateOrgMutation, useUpdateOrgMutation } from "@/modules/admin/hooks";
import type { AdminOrg } from "@/services/admin-service";

export function CreateOrgDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("admin.orgs");
  const toast = useToast();
  const mutation = useCreateOrgMutation();
  const [name, setName] = useState("");
  const [ownerId, setOwnerId] = useState("");

  function close() {
    setName("");
    setOwnerId("");
    mutation.reset();
    onClose();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ownerId) return;
    mutation.mutate(
      { name: name.trim(), ownerUserId: ownerId },
      {
        onSuccess: () => {
          close();
          toast.success(t("createSuccess"));
        },
        onError: () => toast.error(t("createError")),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{t("createTitle")}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="co-name">{t("name")}</Label>
            <Input id="co-name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("owner")}</Label>
            <UserPicker value={ownerId} onChange={setOwnerId} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>{t("cancel")}</Button>
            <Button type="submit" disabled={mutation.isPending || !ownerId || !name.trim()}>
              {mutation.isPending ? t("creating") : t("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditOrgDialog({ org, onClose }: { org: AdminOrg; onClose: () => void }) {
  const t = useTranslations("admin.orgs");
  const toast = useToast();
  const mutation = useUpdateOrgMutation();
  const [name, setName] = useState(org.name);
  const [status, setStatus] = useState<AdminOrg["status"]>(org.status);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    mutation.mutate(
      { orgId: org.id, input: { name: name.trim(), status } },
      {
        onSuccess: () => {
          onClose();
          toast.success(t("updateSuccess"));
        },
        onError: () => toast.error(t("updateError")),
      },
    );
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{t("editTitle")}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="eo-name">{t("name")}</Label>
            <Input id="eo-name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("status")}</Label>
            <SelectNative value={status} onValueChange={(v) => setStatus(v as AdminOrg["status"])}>
              <option value="active">{t("statusActive")}</option>
              <option value="disabled">{t("statusDisabled")}</option>
            </SelectNative>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t("cancel")}</Button>
            <Button type="submit" disabled={mutation.isPending || !name.trim()}>{mutation.isPending ? t("saving") : t("save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
