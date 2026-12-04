import { notesService, type Note, type NoteInput } from "@/services/notes-service";

/**
 * Saves of one note run one after the other, each with the version the previous one returned.
 * Switching notes while an autosave is still in flight used to send the last edits with the old
 * version: the server answered 409 and the edits were dropped (QA 2026-12-04).
 */
const chains = new Map<string, Promise<unknown>>();
const versions = new Map<string, number>();

/** Version the server last gave us for a note (from a load or a save). */
export function rememberVersion(id: string, version: number) {
  versions.set(id, Math.max(versions.get(id) ?? 0, version));
}

/**
 * Updates a note after any save of it still in flight. `expectedVersion` 0 overwrites ("keep
 * mine" after a conflict); otherwise the newer of it and the last version we saw is sent, so a
 * real change by someone else still answers 409.
 */
export function queueNoteUpdate(id: string, input: NoteInput, expectedVersion: number): Promise<Note> {
  const before = chains.get(id) ?? Promise.resolve();
  const run = before
    .catch(() => undefined)
    .then(async () => {
      const version = expectedVersion === 0 ? 0 : Math.max(expectedVersion, versions.get(id) ?? 0);
      const saved = await notesService.update(id, input, version);
      rememberVersion(id, saved.version);
      return saved;
    });
  chains.set(id, run);
  void run
    .catch(() => undefined)
    .finally(() => {
      if (chains.get(id) === run) chains.delete(id);
    });
  return run;
}

// ---------------------------------------------------------------------------
// Unsaved text kept on this device when a save could not land
// ---------------------------------------------------------------------------

const KEY = (id: string) => `philandz.note-draft:${id}`;

export function keepDraft(id: string, input: NoteInput) {
  try {
    localStorage.setItem(KEY(id), JSON.stringify({ input, at: Date.now() }));
  } catch {
    /* storage full or blocked: nothing more we can do */
  }
}

export function keptDraft(id: string): NoteInput | null {
  try {
    const raw = localStorage.getItem(KEY(id));
    return raw ? (JSON.parse(raw).input as NoteInput) : null;
  } catch {
    return null;
  }
}

export function dropDraft(id: string) {
  try {
    localStorage.removeItem(KEY(id));
  } catch {
    /* ignore */
  }
}

/** Test helper. */
export function resetSaveQueue() {
  chains.clear();
  versions.clear();
}
