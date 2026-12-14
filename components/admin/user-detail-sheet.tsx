"use client";

import { Pencil, Power, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { AuditLogList } from "@/components/admin/audit-log-list";
import { UserSupportActions } from "@/components/admin/user-support-actions";
import { IdWithCopy } from "@/components/admin/copy-button";
import { RelativeTime } from "@/components/admin/relative-time";
import { StatusChip, TypeChip } from "@/components/philand/data-table";
import { Skeleton } from "@/components/ui/skeleton";
import { routes } from "@/constants/routes";
import { Link } from "@/i18n/navigation";
import { useUserMembershipsQuery } from "@/modules/admin/hooks";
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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1">
      <h3 className="pt-4 text-sm font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Memberships({ userId }: { userId: string }) {
  const t = useTranslations("admin.users");
  const query = useUserMembershipsQuery(userId);
  if (query.isLoading) return <Skeleton className="h-10 w-full" />;
  const items = query.data ?? [];
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{t("noMemberships")}</p>;
  const roleLabel = { owner: t("roleOwner"), admin: t("roleAdmin"), member: t("roleMember"), "": "—" } as const;
  return (
    <ul className="divide-y divide-border/40 rounded-lg border border-border/60">
      {items.map((m) => (
        <li key={m.orgId} className="flex items-center gap-3 px-3 py-2 text-sm">
          <Link href={routes.adminOrgDetail(m.orgId)} className="min-w-0 flex-1 truncate font-medium text-foreground hover:underline">
            {m.orgName}
          </Link>
          {m.status !== "active" ? <StatusChip value="disabled" label={t("membershipDisabled")} /> : null}
          <TypeChip value={m.role || "member"} label={roleLabel[m.role]} />
        </li>
      ))}
    </ul>
  );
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
              <Row label={t("userId")}><IdWithCopy id={user.id} /></Row>
            </dl>
            <Section title={t("activity")}>
              <dl className="divide-y divide-border/40">
                <Row label={t("lastLogin")}><RelativeTime value={user.lastLoginAt} fallback={t("never")} /></Row>
                <Row label={t("lastSeen")}><RelativeTime value={user.lastSeenAt} fallback={t("never")} /></Row>
                <Row label={t("loginCount")}>{user.loginCount}</Row>
                <Row label={t("failedLogins")}>
                  <span className={user.failedLoginCount >= 5 ? "font-semibold text-destructive" : undefined}>{user.failedLoginCount}</span>
                </Row>
                <Row label={t("signInMethod")}>{user.hasPassword ? t("methodPassword") : t("methodGoogle")}</Row>
              </dl>
            </Section>
            <UserSupportActions user={user} isSelf={isSelf} />
            <Section title={t("memberships")}>
              <Memberships userId={user.id} />
            </Section>
            <div className="pt-4">
              <AuditLogList targetType="user" targetId={user.id} />
            </div>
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
