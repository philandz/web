"use client";

import { useState } from "react";
import { AtSign, KeyRound, LogOut } from "lucide-react";
import { useTranslations } from "next-intl";

import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminErrorMessage, notifyAdminError } from "@/lib/admin/errors";
import { isStepUpCancelled } from "@/lib/admin/step-up";
import { useChangeEmailMutation, useForceSignOutMutation, useSendPasswordResetMutation } from "@/modules/admin/hooks";
import type { AdminUser } from "@/services/admin-service";

type Pending = "signOut" | "reset" | null;

/** The account fixes support is asked for most: end sessions, send a reset link, correct the e-mail. */
export function UserSupportActions({ user, isSelf }: { user: AdminUser; isSelf: boolean }) {
  const t = useTranslations("admin.support");
  const tc = useTranslations("admin.common");
  const toast = useToast();
  const signOut = useForceSignOutMutation();
  const reset = useSendPasswordResetMutation();
  const changeEmail = useChangeEmailMutation();
  const [pending, setPending] = useState<Pending>(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);

  const disabled = user.status !== "active";

  function openEmail() {
    setEmail(user.email);
    setEmailError(null);
    setEmailOpen(true);
  }

  function submitEmail(e: React.FormEvent) {
    e.preventDefault();
    const next = email.trim().toLowerCase();
    if (!next || next === user.email.toLowerCase()) {
      setEmailOpen(false);
      return;
    }
    setEmailError(null);
    changeEmail.mutate(
      { userId: user.id, email: next },
      {
        onSuccess: () => {
          setEmailOpen(false);
          toast.success(t("emailChanged"));
        },
        onError: (err) => {
          if (isStepUpCancelled(err)) return;
          setEmailError(adminErrorMessage(err, t("emailError")));
        },
      },
    );
  }

  return (
    <section className="space-y-2">
      <h3 className="pt-4 text-sm font-semibold text-foreground">{t("title")}</h3>
      <div className="flex flex-col gap-2">
        <Button variant="outline" size="sm" className="justify-start" disabled={isSelf} title={isSelf ? t("notOnSelf") : undefined} onClick={() => setPending("signOut")}>
          <LogOut className="mr-1.5 h-4 w-4" aria-hidden />
          {t("signOut")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="justify-start"
          disabled={disabled}
          title={disabled ? t("enableFirst") : undefined}
          onClick={() => setPending("reset")}
        >
          <KeyRound className="mr-1.5 h-4 w-4" aria-hidden />
          {t("sendReset")}
        </Button>
        <Button variant="outline" size="sm" className="justify-start" onClick={openEmail}>
          <AtSign className="mr-1.5 h-4 w-4" aria-hidden />
          {t("changeEmail")}
        </Button>
      </div>

      <ConfirmDialog
        open={pending === "signOut"}
        onOpenChange={(open) => !open && setPending(null)}
        title={t("signOutTitle")}
        description={t("signOutDescription", { email: user.email })}
        confirmLabel={t("signOut")}
        cancelLabel={tc("cancel")}
        loading={signOut.isPending}
        onConfirm={() =>
          signOut.mutate(user.id, {
            onSuccess: () => {
              setPending(null);
              toast.success(t("signOutDone"));
            },
            onError: (err) => notifyAdminError(toast, err, t("signOutError")),
          })
        }
      />
      <ConfirmDialog
        open={pending === "reset"}
        onOpenChange={(open) => !open && setPending(null)}
        title={t("resetTitle")}
        description={t("resetDescription", { email: user.email })}
        confirmLabel={t("sendReset")}
        cancelLabel={tc("cancel")}
        loading={reset.isPending}
        onConfirm={() =>
          reset.mutate(user.id, {
            onSuccess: () => {
              setPending(null);
              toast.success(t("resetDone"));
            },
            onError: (err) => notifyAdminError(toast, err, t("resetError")),
          })
        }
      />
      <Dialog open={emailOpen} onOpenChange={(v) => !v && setEmailOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("changeEmail")}</DialogTitle>
            <DialogDescription>{t("emailDescription")}</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitEmail} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="support-email">{t("newEmail")}</Label>
              <Input
                id="support-email"
                type="email"
                required
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? "support-email-error" : undefined}
              />
              {emailError ? (
                <p id="support-email-error" role="alert" className="text-xs text-destructive">
                  {emailError}
                </p>
              ) : null}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEmailOpen(false)}>
                {tc("cancel")}
              </Button>
              <Button type="submit" disabled={changeEmail.isPending}>
                {changeEmail.isPending ? t("saving") : t("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
