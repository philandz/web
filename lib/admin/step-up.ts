import { ApiError } from "@/lib/http/errors";

/** Header the gateway reads the step-up token from. */
export const STEP_UP_HEADER = "x-admin-step-up";

/** Refuse a token this close to expiry, so a request never lands just after it lapses. */
const EXPIRY_MARGIN_MS = 15_000;

interface StoredStepUp {
  token: string;
  expiresAt: number;
}

// Kept for this tab only (sessionStorage, mirrored in memory) so a page reload inside the
// five-minute window does not ask again; it never reaches other tabs or survives the tab.
const STORAGE_KEY = "philand.admin.stepUp";
let current: StoredStepUp | null = null;

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function load(): StoredStepUp | null {
  if (current) return current;
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredStepUp>;
    if (typeof parsed.token === "string" && typeof parsed.expiresAt === "number") {
      current = { token: parsed.token, expiresAt: parsed.expiresAt };
    }
  } catch {
    // Corrupt entry: treat as absent.
  }
  return current;
}

export function setStepUpToken(token: string, expiresAt: number) {
  current = { token, expiresAt };
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Storage full or blocked: memory copy still works for this page.
  }
}

export function clearStepUpToken() {
  current = null;
  try {
    storage()?.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

/** The token when still usable, else null (and the stale one is dropped). */
export function getStepUpToken(now: number = Date.now()): string | null {
  const stored = load();
  if (!stored) return null;
  if (stored.expiresAt - EXPIRY_MARGIN_MS <= now) {
    clearStepUpToken();
    return null;
  }
  return stored.token;
}

/** The gateway answers 428 STEP_UP_REQUIRED when a dangerous action needs the password again. */
export function isStepUpRequired(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 428 || error.code === "STEP_UP_REQUIRED");
}

export const STEP_UP_CANCELLED = "STEP_UP_CANCELLED";

export function stepUpCancelledError(): ApiError {
  return new ApiError({ status: 0, code: STEP_UP_CANCELLED, message: "Cancelled" });
}

export function isStepUpCancelled(error: unknown): boolean {
  return error instanceof ApiError && error.code === STEP_UP_CANCELLED;
}

/**
 * Run an admin action; when the gateway asks for a step-up, ask for the password once and
 * retry. `ask` resolves true when a fresh token was stored, false when the admin cancelled.
 */
export async function runWithStepUp<T>(action: () => Promise<T>, ask: () => Promise<boolean>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (!isStepUpRequired(error)) throw error;
    clearStepUpToken();
    const confirmed = await ask();
    if (!confirmed) throw stepUpCancelledError();
    return action();
  }
}
