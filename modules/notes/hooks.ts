import { queueNoteUpdate } from "@/modules/notes/save-queue";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { notesKeys } from "@/lib/query-keys";
import { notesService, type Note, type NoteInput, type NoteQuery } from "@/services/notes-service";

export function useNotesQuery(orgId: string | null, q: NoteQuery, enabled = true) {
  return useQuery({
    queryKey: notesKeys.list(orgId ?? "", { ...q }),
    queryFn: () => notesService.list(orgId!, q),
    enabled: Boolean(orgId) && enabled,
    placeholderData: (prev) => prev,
  });
}

export function useNoteQuery(id: string | null) {
  return useQuery({
    queryKey: notesKeys.note(id ?? ""),
    queryFn: () => notesService.get(id!),
    enabled: Boolean(id),
    // The editor holds the draft; don't swap it under the cursor on focus.
    refetchOnWindowFocus: false,
  });
}

export function useNoteTagsQuery(orgId: string | null, enabled = true) {
  return useQuery({
    queryKey: notesKeys.tags(orgId ?? ""),
    queryFn: () => notesService.tags(orgId!),
    enabled: Boolean(orgId) && enabled,
  });
}

export function useNoteVersionsQuery(id: string | null) {
  return useQuery({
    queryKey: notesKeys.versions(id ?? ""),
    queryFn: () => notesService.versions(id!),
    enabled: Boolean(id),
  });
}

export function useNoteVersionQuery(id: string | null, version: number | null) {
  return useQuery({
    queryKey: notesKeys.version(id ?? "", version ?? 0),
    queryFn: () => notesService.version(id!, version!),
    enabled: Boolean(id) && Boolean(version),
  });
}

/** After a save: the note's cache is the answer; lists and tags refresh. */
function useAfterSave() {
  const qc = useQueryClient();
  return (n: Note) => {
    qc.setQueryData(notesKeys.note(n.id), n);
    qc.invalidateQueries({ queryKey: notesKeys.all, predicate: (q) => q.queryKey[1] !== "note" });
  };
}

export function useSaveNoteMutation(orgId: string) {
  const after = useAfterSave();
  return useMutation({
    mutationFn: ({ id, input, expectedVersion }: { id?: string; input: NoteInput; expectedVersion?: number }) =>
      id ? queueNoteUpdate(id, input, expectedVersion ?? 0) : notesService.create(orgId, input),
    onSuccess: after,
  });
}

export function useRestoreNoteMutation() {
  const after = useAfterSave();
  return useMutation({
    mutationFn: ({ id, version, expectedVersion }: { id: string; version: number; expectedVersion: number }) =>
      notesService.restore(id, version, expectedVersion),
    onSuccess: after,
  });
}

export function useDeleteNoteMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notesService.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: notesKeys.all }),
  });
}
