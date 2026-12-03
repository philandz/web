import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { isFeatureEnabled } from "@/lib/features";
import { focusKeys } from "@/lib/query-keys";
import {
  focusService,
  habitService,
  type FocusPrefs,
  type Habit,
  type HabitInput,
  type LiveSession,
  type StartSessionInput,
} from "@/services/focus-service";

/**
 * The caller's running or paused session (any org). Polled every 30 s and on focus so another
 * tab or device stays in step; the countdown itself ticks locally from `fetched_at`.
 */
export function useCurrentSessionQuery(enabled = true) {
  return useQuery({
    queryKey: focusKeys.current(),
    queryFn: () => focusService.current(),
    enabled,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    staleTime: 5_000,
  });
}

/**
 * A focus session that ended while you weren't watching it (on another page or device, with the
 * app closed, or given up by strict mode). Read on start, on focus, and after any session change.
 */
export function useUnseenSessionQuery(enabled = true) {
  return useQuery({
    queryKey: focusKeys.unseen(),
    queryFn: () => focusService.unseen(),
    enabled,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
  });
}

export function useMarkSeenMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => focusService.markSeen(id),
    onMutate: () => qc.setQueryData(focusKeys.unseen(), null),
    onSettled: () => qc.invalidateQueries({ queryKey: focusKeys.unseen() }),
  });
}

export function useFocusStatsQuery(orgId: string | null, from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: focusKeys.stats(orgId ?? "", from, to),
    queryFn: () => focusService.stats(orgId!, from, to),
    enabled: Boolean(orgId) && enabled,
  });
}

export function useSessionsQuery(orgId: string | null, from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: focusKeys.sessions(orgId ?? "", from, to),
    queryFn: () => focusService.list(orgId!, from, to),
    enabled: Boolean(orgId) && enabled,
  });
}

/** Every session action: the answer becomes the current session; stats and history refresh. */
export function useSessionActionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      a:
        | { action: "start"; orgId: string; input: StartSessionInput }
        | { action: "pause" | "resume" | "cancel" | "abandon"; id: string }
        | { action: "finish"; id: string; note?: string },
    ): Promise<LiveSession> => {
      switch (a.action) {
        case "start":
          return focusService.start(a.orgId, a.input);
        case "pause":
          return focusService.pause(a.id);
        case "resume":
          return focusService.resume(a.id);
        case "cancel":
          return focusService.cancel(a.id);
        case "abandon":
          return focusService.abandon(a.id);
        case "finish":
          return focusService.finish(a.id, a.note);
      }
    },
    onSuccess: (s) => {
      qc.setQueryData(focusKeys.current(), s.status === "running" || s.status === "paused" ? s : null);
      qc.invalidateQueries({ queryKey: focusKeys.all, predicate: (q) => q.queryKey[1] !== "current" });
    },
    // Someone else changed it (another tab): reload the truth.
    onError: () => qc.invalidateQueries({ queryKey: focusKeys.current() }),
  });
}

export function useHabitsQuery(orgId: string | null, includeArchived = false, enabled = true) {
  return useQuery({
    queryKey: focusKeys.habits(orgId ?? "", includeArchived),
    queryFn: () => habitService.list(orgId!, includeArchived),
    enabled: Boolean(orgId) && enabled,
  });
}

export function useHabitHistoryQuery(id: string | null, from: string, to: string) {
  return useQuery({
    queryKey: focusKeys.history(id ?? "", from, to),
    queryFn: () => habitService.history(id!, from, to),
    enabled: Boolean(id),
  });
}

function useInvalidateHabits() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: focusKeys.all, predicate: (q) => q.queryKey[1] !== "current" });
}

export function useSaveHabitMutation(orgId: string) {
  const invalidate = useInvalidateHabits();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: HabitInput }) =>
      id ? habitService.update(id, input) : habitService.create(orgId, input),
    onSuccess: invalidate,
  });
}

export function useDeleteHabitMutation() {
  const invalidate = useInvalidateHabits();
  return useMutation({ mutationFn: (id: string) => habitService.remove(id), onSuccess: invalidate });
}

/** Optimistic: the card moves at once, the server's numbers (streaks) replace it after. */
export function useCheckinMutation(orgId: string) {
  const qc = useQueryClient();
  const invalidate = useInvalidateHabits();
  return useMutation({
    mutationFn: ({ id, date, value }: { id: string; date: string; value: number; today: boolean }) =>
      habitService.checkin(id, date, value),
    onMutate: ({ id, value, today }) => {
      if (!today) return;
      for (const archived of [false, true]) {
        qc.setQueryData<Habit[]>(focusKeys.habits(orgId, archived), (old) =>
          old?.map((h) => (h.id === id ? { ...h, today_value: value, last7: [...h.last7.slice(0, 6), value] } : h)),
        );
      }
    },
    onSettled: invalidate,
  });
}

/** Focus City is on when the build flag is set and the server says so. */
export function useFocusPrefsQuery(enabled = true) {
  return useQuery({ queryKey: focusKeys.prefs(), queryFn: () => focusService.prefs(), enabled, staleTime: 60_000 });
}

export function useCityEnabled(): boolean {
  const flag = isFeatureEnabled("focusCity");
  const { data } = useFocusPrefsQuery(flag);
  return flag && Boolean(data?.city_enabled);
}

export function useUpdatePrefsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: Pick<FocusPrefs, "strict_mode" | "default_group">) => focusService.updatePrefs(p),
    onSuccess: (p) => qc.setQueryData(focusKeys.prefs(), { ...p, city_enabled: p.city_enabled ?? true }),
  });
}

export function useCatalogQuery(orgId: string | null, enabled = true) {
  return useQuery({
    queryKey: focusKeys.catalog(orgId ?? ""),
    queryFn: () => focusService.catalog(orgId!),
    enabled: Boolean(orgId) && enabled,
    staleTime: 60_000,
  });
}

export function useCityQuery(orgId: string | null, q: { userId?: string; from?: string; to?: string }, enabled = true) {
  return useQuery({
    queryKey: focusKeys.city(orgId ?? "", q.userId ?? "", q.from ?? "", q.to ?? ""),
    queryFn: () => focusService.city(orgId!, q),
    enabled: Boolean(orgId) && enabled,
    placeholderData: (prev) => prev,
  });
}

export function useMoveBuildingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, x, y }: { id: string; x: number; y: number }) => focusService.moveBuilding(id, x, y),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...focusKeys.all, "city"] }),
  });
}

export function useClearRuinMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => focusService.clearRuin(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...focusKeys.all, "city"] }),
  });
}
