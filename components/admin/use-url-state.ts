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

/** List-view state (filters, sort, page) kept in the address bar. */
export function useUrlState<S extends UrlSpec>(spec: S) {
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
      const next = applyUrlPatch(spec, values, patch);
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
