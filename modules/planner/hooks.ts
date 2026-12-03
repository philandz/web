import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { plannerKeys } from "@/lib/query-keys";
import {
  calendarService,
  plannerService,
  taskService,
  itemService,
  orphanService,
  type OrphanKind,
  type EventInput,
  type ItemInput,
  type EventScope,
  type ContactInput,
  type ImportantDateInput,
  type ProjectInput,
  type Task,
  type TaskInput,
  type TaskQuery,
} from "@/services/planner-service";

export function useDatesQuery(orgId: string | null, enabled = true) {
  return useQuery({
    queryKey: plannerKeys.dates(orgId ?? ""),
    queryFn: () => plannerService.listDates(orgId!),
    enabled: Boolean(orgId) && enabled,
  });
}

export function useOccurrencesQuery(orgId: string | null, from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: plannerKeys.occurrences(orgId ?? "", from, to),
    queryFn: () => plannerService.listOccurrences(orgId!, from, to),
    enabled: Boolean(orgId) && enabled,
  });
}

export function useContactsQuery(orgId: string | null, enabled = true) {
  return useQuery({
    queryKey: plannerKeys.contacts(orgId ?? ""),
    queryFn: () => plannerService.listContacts(orgId!),
    enabled: Boolean(orgId) && enabled,
  });
}

/** Any write changes lists, occurrences and Home: refresh the whole planner cache. */
function useInvalidatePlanner() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: plannerKeys.all });
}

export function useSaveDateMutation(orgId: string) {
  const invalidate = useInvalidatePlanner();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ImportantDateInput }) =>
      id ? plannerService.updateDate(id, input) : plannerService.createDate(orgId, input),
    onSuccess: invalidate,
  });
}

export function useDeleteDateMutation() {
  const invalidate = useInvalidatePlanner();
  return useMutation({ mutationFn: (id: string) => plannerService.deleteDate(id), onSuccess: invalidate });
}

export function useCreateContactMutation(orgId: string) {
  const invalidate = useInvalidatePlanner();
  return useMutation({
    mutationFn: (input: ContactInput) => plannerService.createContact(orgId, input),
    onSuccess: invalidate,
  });
}

// -- tasks and projects (M3) ---------------------------------------------------------------

export function useTasksQuery(orgId: string | null, q: TaskQuery, enabled = true) {
  return useQuery({
    queryKey: plannerKeys.tasks(orgId ?? "", { ...q }),
    queryFn: () => taskService.list(orgId!, q),
    enabled: Boolean(orgId) && enabled,
  });
}

/** One task by id (e.g. a task picked elsewhere and opened by link). */
export function useTaskQuery(id: string | null, enabled = true) {
  return useQuery({
    queryKey: [...plannerKeys.all, "task", id ?? ""] as const,
    queryFn: () => taskService.get(id!),
    enabled: Boolean(id) && enabled,
    retry: false,
  });
}

export function useProjectsQuery(orgId: string | null, includeArchived = false, enabled = true) {
  return useQuery({
    queryKey: plannerKeys.projects(orgId ?? "", includeArchived),
    queryFn: () => taskService.listProjects(orgId!, includeArchived),
    enabled: Boolean(orgId) && enabled,
  });
}

export function useSaveTaskMutation(orgId: string) {
  const invalidate = useInvalidatePlanner();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: TaskInput }) =>
      id ? taskService.update(id, input) : taskService.create(orgId, input),
    onSuccess: invalidate,
  });
}

/**
 * Creates a preparation checklist: the parent task first, then one subtask per step (M3.3).
 * Steps are created in order so they keep the order the user ticked them in.
 */
export function useCreateChecklistMutation(orgId: string) {
  const invalidate = useInvalidatePlanner();
  return useMutation({
    mutationFn: async ({ parent, steps }: { parent: TaskInput; steps: TaskInput[] }) => {
      const created = await taskService.create(orgId, parent);
      for (const step of steps) {
        await taskService.create(orgId, { ...step, parent_id: created.id });
      }
      return created;
    },
    onSettled: invalidate,
  });
}

/** Ticks a task; the row flips at once in every cached list, then the lists refresh. */
export function useCompleteTaskMutation() {
  const qc = useQueryClient();
  const invalidate = useInvalidatePlanner();
  return useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) => taskService.complete(id, done),
    onMutate: ({ id, done }) => {
      qc.setQueriesData<Task[]>({ queryKey: [...plannerKeys.all, "tasks"] }, (list) =>
        list?.map((t) => (t.id === id ? { ...t, status: done ? "done" : "open" } : t)),
      );
    },
    onSettled: invalidate,
  });
}

export function useDeleteTaskMutation() {
  const invalidate = useInvalidatePlanner();
  return useMutation({ mutationFn: (id: string) => taskService.remove(id), onSuccess: invalidate });
}

export function useReorderTasksMutation(orgId: string) {
  const invalidate = useInvalidatePlanner();
  return useMutation({ mutationFn: (ids: string[]) => taskService.reorder(orgId, ids), onSettled: invalidate });
}

export function useSaveProjectMutation(orgId: string) {
  const invalidate = useInvalidatePlanner();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ProjectInput }) =>
      id ? taskService.updateProject(id, input) : taskService.createProject(orgId, input),
    onSuccess: invalidate,
  });
}

export function useDeleteProjectMutation() {
  const invalidate = useInvalidatePlanner();
  return useMutation({ mutationFn: (id: string) => taskService.removeProject(id), onSuccess: invalidate });
}

// -- calendar (M4) ---------------------------------------------------------------------------

export function useCalendarsQuery(orgId: string | null, enabled = true) {
  return useQuery({
    queryKey: plannerKeys.calendars(orgId ?? ""),
    queryFn: () => calendarService.listCalendars(orgId!),
    enabled: Boolean(orgId) && enabled,
  });
}

export function useAgendaQuery(orgId: string | null, from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: plannerKeys.agenda(orgId ?? "", from, to),
    queryFn: () => calendarService.agenda(orgId!, from, to),
    enabled: Boolean(orgId) && Boolean(from) && Boolean(to) && enabled,
    placeholderData: (prev) => prev,
  });
}

export function useSaveEventMutation(orgId: string) {
  const invalidate = useInvalidatePlanner();
  return useMutation({
    mutationFn: ({
      id,
      input,
      scope,
      occurrenceDate,
    }: {
      id?: string;
      input: EventInput;
      scope?: EventScope;
      occurrenceDate?: string;
    }) =>
      id
        ? calendarService.updateEvent(id, input, scope ?? "all", occurrenceDate ?? "")
        : calendarService.createEvent(orgId, input),
    onSuccess: invalidate,
  });
}

export function useDeleteEventMutation() {
  const invalidate = useInvalidatePlanner();
  return useMutation({
    mutationFn: ({ id, scope, occurrenceDate }: { id: string; scope?: EventScope; occurrenceDate?: string }) =>
      calendarService.deleteEvent(id, scope ?? "all", occurrenceDate ?? ""),
    onSuccess: invalidate,
  });
}

export function useSaveCalendarMutation(orgId: string) {
  const invalidate = useInvalidatePlanner();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: { name: string; color: string } }) =>
      id ? calendarService.updateCalendar(id, input) : calendarService.createCalendar(orgId, input),
    onSuccess: invalidate,
  });
}

export function useDeleteCalendarMutation() {
  const invalidate = useInvalidatePlanner();
  return useMutation({ mutationFn: (id: string) => calendarService.deleteCalendar(id), onSuccess: invalidate });
}

export function useIcsTokensQuery(orgId: string | null, enabled = true) {
  return useQuery({
    queryKey: plannerKeys.icsTokens(orgId ?? ""),
    queryFn: () => calendarService.listIcsTokens(orgId!),
    enabled: Boolean(orgId) && enabled,
  });
}

export function useCreateIcsTokenMutation(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (label: string) => calendarService.createIcsToken(orgId, label),
    onSuccess: () => qc.invalidateQueries({ queryKey: plannerKeys.icsTokens(orgId) }),
  });
}

export function useRevokeIcsTokenMutation(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => calendarService.revokeIcsToken(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: plannerKeys.icsTokens(orgId) }),
  });
}

export function useItemsQuery(orgId: string | null, q: string, category: string, enabled = true) {
  return useQuery({
    queryKey: plannerKeys.items(orgId ?? "", q, category),
    queryFn: () => itemService.list(orgId!, q, category),
    enabled: Boolean(orgId) && enabled,
    placeholderData: (prev) => prev,
  });
}

/** Items change dates and tasks too: refresh the whole planner cache. */
export function useSaveItemMutation(orgId: string) {
  const invalidate = useInvalidatePlanner();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ItemInput }) =>
      id ? itemService.update(id, input) : itemService.create(orgId, input),
    onSuccess: invalidate,
  });
}

export function useDeleteItemMutation() {
  const invalidate = useInvalidatePlanner();
  return useMutation({ mutationFn: (id: string) => itemService.remove(id), onSuccess: invalidate });
}

/** What the caller holds personally in the org (shown before leaving it). Errors (module off) → no data. */
export function useHoldingsQuery(orgId: string | null, enabled = true) {
  return useQuery({
    queryKey: plannerKeys.holdings(orgId ?? ""),
    queryFn: () => orphanService.myHoldings(orgId!),
    enabled: Boolean(orgId) && enabled,
    retry: false,
  });
}

/** Ownerless things left by members who left (owner/admin). */
export function useOrphansQuery(orgId: string | null, enabled = true) {
  return useQuery({
    queryKey: plannerKeys.orphans(orgId ?? ""),
    queryFn: () => orphanService.list(orgId!),
    enabled: Boolean(orgId) && enabled,
    retry: false,
  });
}

export function useAssignOrphanMutation(orgId: string) {
  const invalidate = useInvalidatePlanner();
  return useMutation({
    mutationFn: ({ kind, id, userId }: { kind: OrphanKind; id: string; userId: string }) =>
      orphanService.assign(orgId, kind, id, userId),
    onSuccess: invalidate,
  });
}
