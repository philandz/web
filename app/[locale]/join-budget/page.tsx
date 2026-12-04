"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { Loader2, ShieldAlert, Check, ArrowRight } from "lucide-react";

import { useAuthStore } from "@/lib/auth-store";
import { sanitizeReturnTo } from "@/modules/auth/return-to";
import { useAcceptJoinLinkMutation, usePreviewJoinLinkMutation, useJoinAsGuestMutation } from "@/modules/sharing/hooks";
import type { JoinLinkPreview } from "@/services/sharing-service";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type PageState =
  | "loading"
  | "missing-token"
  | "invalid"
  | "form";

// ---------------------------------------------------------------------------
// Shared card wrapper
// ---------------------------------------------------------------------------

function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-soft ${className}`}
    >
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 1 — Loading spinner
// ---------------------------------------------------------------------------

function LoadingState() {
  const t = useTranslations("sharing.join");
  return (
    <Card>
      <div className="flex flex-col items-center gap-4 py-4 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-good" />
        <p className="text-sm text-muted-foreground">{t("verifying")}</p>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Step 2 — Invalid / expired link
// ---------------------------------------------------------------------------

function InvalidState() {
  const router = useRouter();
  const t = useTranslations("sharing.join");

  return (
    <Card>
      <div className="flex flex-col items-center gap-4 py-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-bad/10 text-bad">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-foreground">
            {t("invalidTitle")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("invalidBody")}
          </p>
        </div>
        <button
          onClick={() => router.push("/")}
          className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition hover:bg-muted/70"
        >
          {t("goHome")}
        </button>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Step 3 — Valid form
// ---------------------------------------------------------------------------

function ValidFormState({
  preview,
  token,
  locale,
  returnTo,
}: {
  preview: JoinLinkPreview;
  token: string;
  locale: string;
  returnTo: string | null;
}) {
  const router = useRouter();
  const t = useTranslations("sharing.join");
  const joinMutation = useJoinAsGuestMutation();

  const [displayName, setDisplayName] = useState("");
  const [touched, setTouched] = useState(false);

  const nameLen = displayName.trim().length;
  const nameError =
    touched && (nameLen < 2 || nameLen > 60)
      ? t("nameError")
      : null;

  const isValid = nameLen >= 2 && nameLen <= 60;
  const isJoining = joinMutation.status === "pending";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!isValid) return;

    joinMutation.mutate(
      { token, displayName: displayName.trim() },
      {
        onSuccess: (result) => {
          // Redirect after brief success display
          setTimeout(() => {
            // Prefer the explicit return_to (preserved across the
            // signup/login round-trip) when present; otherwise land
            // on the canonical sharing detail page for the budget.
            router.push(returnTo ?? `/${locale}/sharing/${result.budgetId}`);
          }, 800);
        },
      }
    );
  }

  // Success state — shown after join mutation succeeds
  if (joinMutation.isSuccess) {
    return (
      <Card>
        <div className="flex flex-col items-center gap-4 py-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-good/10 text-good">
            <Check className="h-8 w-8 animate-in fade-in zoom-in duration-300" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-foreground">
              {t("welcome", { name: displayName.trim() })}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("redirecting")}
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Preserve return_to through signup → login round-trip */}
        {returnTo ? (
          <input type="hidden" name="return_to" value={returnTo} />
        ) : null}

        {/* Budget info pill */}
        <div className="flex items-center justify-center gap-2">
          <span className="inline-flex items-center rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground">
            {preview.currency} · {t("members", { count: preview.memberCount })}
          </span>
        </div>

        {/* Display name input */}
        <div className="space-y-1.5">
          <label
            htmlFor="display-name"
            className="text-sm font-medium text-foreground"
          >
            {t("nameLabel")}
          </label>
          <div className="relative">
            <input
              id="display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              onBlur={() => setTouched(true)}
              disabled={isJoining}
              placeholder={t("namePlaceholder")}
              maxLength={60}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 pr-12 text-sm text-foreground placeholder:text-muted-foreground focus:border-good/60 focus:outline-none focus:ring-2 focus:ring-good/20 disabled:cursor-not-allowed disabled:opacity-50"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
              {nameLen} / 60
            </span>
          </div>
          {nameError && (
            <p className="text-xs text-bad">{nameError}</p>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={!isValid || isJoining}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-gradient text-sm font-semibold text-primary-foreground shadow-soft transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]"
        >
          {isJoining ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {t("joining")}
            </>
          ) : (
            <>
              {t("join")}
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Step 3b — Signed-in user: join with the account, no guest name needed
// ---------------------------------------------------------------------------

function MemberJoinState({
  preview,
  token,
  locale,
  returnTo,
}: {
  preview: JoinLinkPreview;
  token: string;
  locale: string;
  returnTo: string | null;
}) {
  const router = useRouter();
  const t = useTranslations("sharing.join");
  const accept = useAcceptJoinLinkMutation();
  const isJoining = accept.status === "pending";

  return (
    <Card>
      <div className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-foreground">{t("title")}</h2>
          <p className="text-sm text-muted-foreground">
            {preview.currency} · {t("members", { count: preview.memberCount })}
          </p>
          <p className="text-sm text-muted-foreground">{t("memberBody")}</p>
        </div>
        {accept.isError ? (
          <p role="alert" className="text-sm text-bad">
            {t("memberError")}
          </p>
        ) : null}
        <button
          type="button"
          data-testid="join-as-member"
          disabled={isJoining}
          onClick={() =>
            accept.mutate(
              { token, budgetId: preview.budgetId },
              { onSuccess: ({ budgetId }) => router.push(returnTo ?? `/${locale}/sharing/${budgetId}`) },
            )
          }
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:brightness-105 disabled:opacity-60"
        >
          {isJoining ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          {isJoining ? t("joining") : t("memberCta")}
        </button>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Page root
// ---------------------------------------------------------------------------

export default function JoinBudgetPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const locale = (params.locale as string) ?? "en";
  const token = searchParams.get("token");
  const returnTo = sanitizeReturnTo(searchParams.get("return_to"));

  const authToken = useAuthStore((state) => state.token);

  const [state, setState] = useState<PageState>("loading");
  const [preview, setPreview] = useState<JoinLinkPreview | null>(null);

  const previewMutation = usePreviewJoinLinkMutation();

  useEffect(() => {
    if (!token) {
      setState("missing-token");
      return;
    }

    setState("loading"); // reset to loading while validating

    previewMutation.mutate(token, {
      onSuccess: (data) => {
        setPreview(data);
        setState(data.valid ? "form" : "invalid");
      },
      onError: () => {
        setState("invalid");
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (state === "loading" || !token) {
    return <LoadingState />;
  }

  if (state === "invalid") {
    return <InvalidState />;
  }

  // Signed-in users join with their account (no guest name).
  if (state === "form" && preview && authToken) {
    return <MemberJoinState preview={preview} token={token} locale={locale} returnTo={returnTo} />;
  }

  if (state === "form" && preview) {
    return (
      <ValidFormState
        preview={preview}
        token={token}
        locale={locale}
        returnTo={returnTo}
      />
    );
  }

  return null;
}
