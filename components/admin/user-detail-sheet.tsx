"use client";

import { Pencil, Power, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { StatusChip, TypeChip } from "@/components/philand/data-table";
import { Button } from "@/components/ui/button";
import { Sheet, SheetBody, SheetClose, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatDateTime } from "@/lib/format";
import type { AdminUser } from "@/services/admin-service";

interface UserDetailSheetProps {
  user: AdminUser | null;
  isSelf: boolean;
  busy?: boolean;
  onClose: () => void;
  onEdit: (user: AdminUser) => void;
  onToggleStatus: (user: AdminUser) => void;
  onDelete: (user: AdminUser) => void;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem,1fr] items-start gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-foreground">{children}</dd>
    </div>
  );
}

/** Everything the platform knows about one account, with its actions, without leaving the list. */
export function UserDetailSheet({ user, isSelf, busy, onClose, onEdit, onToggleStatus, onDelete }: UserDetailSheetProps) {
  const t = useTranslations("admin.users");
  const locale = useLocale();
  return (
    <Sheet open={Boolean(user)} onOpenChange={(open) => !open && onClose()}>
      {user ? (
        <SheetContent aria-label={t("detailTitle")}>
          <SheetHeader>
            <SheetTitle>{t("detailTitle")}</SheetTitle>
            <SheetClose onClose={onClose} />
          </SheetHeader>
          <SheetBody>
            <div className="mb-3">
              <p className="text-lg font-semibold text-foreground">
                {user.displayName}
                {isSelf ? <span className="ml-2 text-xs font-normal text-muted-foreground">({t("you")})</span> : null}
              </p>
              <p className="text-sm text-muted-foreground">{user.email}</p>
            </div>
            <dl className="divide-y divide-border/40">
              <Row label={t("userType")}>
                <TypeChip value={user.userType} label={user.userType === "super_admin" ? t("typeSuperAdmin") : t("typeNormal")} />
              </Row>
              <Row label={t("status")}>
                <StatusChip value={user.status} label={user.status === "active" ? t("statusActive") : t("statusDisabled")} />
              </Row>
              <Row label={t("createdAt")}>{user.createdAt ? formatDateTime(user.createdAt, locale) : "—"}</Row>
              <Row label={t("userId")}><code className="text-xs">{user.id}</code></Row>
            </dl>
          </SheetBody>
          <SheetFooter className="flex-wrap justify-between">
            <Button
              variant="outline"
              className="border-destructive text-destructive hover:bg-destructive/10"
              disabled={isSelf || busy}
              title={isSelf ? t("cannotDeleteSelf") : undefined}
              onClick={() => onDelete(user)}
            >
              <Trash2 className="mr-1.5 h-4 w-4" />{t("delete")}
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" disabled={isSelf || busy} onClick={() => onToggleStatus(user)}>
                <Power className="mr-1.5 h-4 w-4" />{user.status === "active" ? t("disable") : t("enable")}
              </Button>
              <Button onClick={() => onEdit(user)}><Pencil className="mr-1.5 h-4 w-4" />{t("edit")}</Button>
            </div>
          </SheetFooter>
        </SheetContent>
      ) : null}
    </Sheet>
  );
}
