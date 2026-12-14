"use client";

import { useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";

import { usePathname, useRouter } from "@/i18n/navigation";
import {
  applyUrlPatch,
  buildUrlQuery,
  readUrlState,
  type UrlSpec,
  type UrlValues,
} from "@/lib/admin/url-state";

// Opening a detail panel or a create dialog must not send the list back to page 1.
const DEFAULT_KEEP_PAGE = ["new", "user", "detail"] as const;

/** List-view state (filters, sort, page) kept in the address bar. */
export function useUrlState<S extends UrlSpec>(spec: S, options: { keepPage?: readonly string[] } = {}) {
  const keepPage = options.keepPage ?? DEFAULT_KEEP_PAGE;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  const values = useMemo(
    () => readUrlState(spec, (key) => new URLSearchParams(queryString).get(key)),
    // The spec is a module-level constant in every caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryString],
  );

  const update = useCallback(
    (patch: Partial<UrlValues<S>>) => {
      const next = applyUrlPatch(spec, values, patch, "page", keepPage);
      const qs = buildUrlQuery(spec, next);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [values, pathname, router],
  );

  const reset = useCallback(() => {
    router.replace(pathname, { scroll: false });
  }, [pathname, router]);

  return { values, update, reset } as const;
}
