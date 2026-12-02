import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { plannerKeys } from "@/lib/query-keys";
import {
  plannerService,
  taskService,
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
