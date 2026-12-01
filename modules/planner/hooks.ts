import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { plannerKeys } from "@/lib/query-keys";
import { plannerService, type ContactInput, type ImportantDateInput } from "@/services/planner-service";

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
