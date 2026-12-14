/**
 * Feature flags, read at **run time** so one image serves every combination.
 *
 * The server reads `FEATURE_<NAME>` (or the older `NEXT_PUBLIC_FEATURE_<NAME>`) from its environment
 * on every request; the root layout writes the result into the page as `window.__PHILANDZ_FLAGS__`
 * before the app starts, and the browser reads that. On the homelab the values come from the
 * `web-flags` ConfigMap in `infra/deploy/web`. Unset means off. Remove a flag once its release is
 * stable.
 */
export type FeatureFlag =
  | "transfers"
  | "savingFund"
  | "periodPlanning"
  | "sharingV2"
  | "debtV2"
  | "uiRefresh"
  | "notifications"
  | "focusCity";

export type FeatureFlags = Record<FeatureFlag, boolean>;

/** Environment name of each flag, without the `FEATURE_` / `NEXT_PUBLIC_FEATURE_` prefix. */
const ENV_NAME: Record<FeatureFlag, string> = {
  transfers: "TRANSFERS",
  savingFund: "SAVING_FUND",
  periodPlanning: "PERIOD_PLANNING",
  sharingV2: "SHARING_V2",
  debtV2: "DEBT_V2",
  uiRefresh: "UI_REFRESH",
  notifications: "NOTIFICATIONS",
  focusCity: "FOCUS_CITY",
};

export const FEATURE_FLAGS = Object.keys(ENV_NAME) as FeatureFlag[];

declare global {
  interface Window {
    __PHILANDZ_FLAGS__?: Partial<FeatureFlags>;
  }
}

export function parseFlag(v: string | undefined): boolean {
  return v === "1" || v?.toLowerCase() === "true";
}

/** Reads the flags from the environment of the running process (server, tests). */
export function readEnvFlags(env: Record<string, string | undefined> = process.env): FeatureFlags {
  const out = {} as FeatureFlags;
  for (const flag of FEATURE_FLAGS) {
    const name = ENV_NAME[flag];
    // Dynamic lookups on purpose: Next must not inline a build-time value.
    out[flag] = parseFlag(env[`FEATURE_${name}`] ?? env[`NEXT_PUBLIC_FEATURE_${name}`]);
  }
  return out;
}

/** The script the root layout puts in <head>; keys and values are fixed, so the JSON is safe. */
export function flagsScript(flags: FeatureFlags): string {
  return `window.__PHILANDZ_FLAGS__=${JSON.stringify(flags)};`;
}

export function isFeatureEnabled(flag: FeatureFlag): boolean {
  if (typeof window !== "undefined" && window.__PHILANDZ_FLAGS__) {
    return Boolean(window.__PHILANDZ_FLAGS__[flag]);
  }
  return readEnvFlags()[flag];
}
