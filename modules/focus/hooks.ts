import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { focusKeys } from "@/lib/query-keys";
import {
  focusService,
  habitService,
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
        | { action: "pause" | "resume" | "cancel"; id: string }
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
