"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { runWithStepUp, setStepUpToken } from "@/lib/admin/step-up";
import { ApiError } from "@/lib/http/errors";
import { adminAuditService } from "@/services/admin-audit-service";

interface StepUpContextValue {
  /** Ask for the password; resolves true once a fresh step-up token is stored. */
  ask: () => Promise<boolean>;
}

const StepUpContext = createContext<StepUpContextValue | null>(null);

/**
 * Hosts the "confirm your password" dialog for the whole admin console. Dangerous actions
 * (deleting a user or organization, changing an account type, changing platform settings)
 * are refused by the gateway until the admin re-enters their password; the token lasts five
 * minutes, so a burst of work asks only once.
 */
export function StepUpProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("admin.stepUp");
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Every caller waiting on the dialog; all resolve together.
  const waiters = useRef<Array<(ok: boolean) => void>>([]);

  const settle = useCallback((ok: boolean) => {
    const list = waiters.current;
    waiters.current = [];
    list.forEach((resolve) => resolve(ok));
  }, []);

  const ask = useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        waiters.current.push(resolve);
        setPassword("");
        setError(null);
        setOpen(true);
      }),
    [],
  );

  function cancel() {
    if (pending) return;
    setOpen(false);
    setPassword("");
    settle(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!password || pending) return;
    setPending(true);
    setError(null);
    try {
      const { token, expiresAt } = await adminAuditService.createStepUp(password);
      setStepUpToken(token, expiresAt);
      setOpen(false);
      setPassword("");
      settle(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) setError(t("wrongPassword"));
      else if (err instanceof ApiError && err.status === 412) setError(t("noPassword"));
      else if (err instanceof ApiError && err.status === 429) setError(t("tooMany"));
      else setError(t("failed"));
    } finally {
      setPending(false);
    }
  }

  const value = useMemo(() => ({ ask }), [ask]);

  return (
    <StepUpContext.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={(v) => !v && cancel()}>
        <DialogContent className="sm:max-w-sm" aria-labelledby="step-up-title">
          <DialogHeader>
            <div className="mb-1 flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
              <ShieldCheck className="h-5 w-5" aria-hidden />
            </div>
            <DialogTitle id="step-up-title">{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="step-up-password">{t("password")}</Label>
              <Input
                id="step-up-password"
                type="password"
                autoComplete="current-password"
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "step-up-error" : undefined}
              />
              {error ? (
                <p id="step-up-error" role="alert" className="text-xs text-destructive">
                  {error}
                </p>
              ) : null}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={cancel} disabled={pending}>
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={!password || pending}>
                {pending ? t("checking") : t("confirm")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </StepUpContext.Provider>
  );
}

/**
 * `run(action)` performs an admin action and, if the gateway asks for a password re-check,
 * shows the dialog and retries once. Outside the provider (tests, other screens) it simply
 * runs the action.
 */
export function useStepUp() {
  const ctx = useContext(StepUpContext);
  return useMemo(
    () => ({
      run: <T,>(action: () => Promise<T>) =>
        ctx ? runWithStepUp(action, ctx.ask) : action(),
    }),
    [ctx],
  );
}
