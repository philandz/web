/**
 * Filter / sort / page state that lives in the URL, so a reload, a shared link and the back
 * button all keep the admin's view. Values are plain strings; a value equal to its default is
 * left out of the URL to keep links short.
 */
export type UrlSpec = Record<string, string>;

export type UrlValues<S extends UrlSpec> = { [K in keyof S]: string };

/** Read every key of the spec from a getter, falling back to the spec's default. */
export function readUrlState<S extends UrlSpec>(spec: S, get: (key: string) => string | null): UrlValues<S> {
  const out = {} as UrlValues<S>;
  for (const key of Object.keys(spec) as (keyof S & string)[]) {
    const raw = get(key);
    out[key] = raw === null || raw === "" ? spec[key] : raw;
  }
  return out;
}

/** Query string (without "?") for the values that differ from the defaults. */
export function buildUrlQuery<S extends UrlSpec>(spec: S, values: UrlValues<S>): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(spec) as (keyof S & string)[]) {
    const value = values[key];
    if (value !== undefined && value !== "" && value !== spec[key]) params.set(key, value);
  }
  return params.toString();
}

/** Positive integer from a string, else the fallback. */
export function toPositiveInt(value: string, fallback: number): number {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Apply a patch. Changing anything except the page itself sends the view back to page 1, because
 * the old page may no longer exist under the new filter.
 */
export function applyUrlPatch<S extends UrlSpec>(
  spec: S,
  current: UrlValues<S>,
  patch: Partial<UrlValues<S>>,
  pageKey = "page",
  /** Keys that only open or close something (a detail panel, a dialog) and keep the page. */
  keepPageKeys: readonly string[] = [],
): UrlValues<S> {
  const next = { ...current, ...patch } as UrlValues<S>;
  const touchedOther = Object.keys(patch).some((k) => k !== pageKey && !keepPageKeys.includes(k));
  if (touchedOther && !(pageKey in patch) && pageKey in spec) {
    (next as UrlSpec)[pageKey] = spec[pageKey];
  }
  return next;
}
