import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/http/errors";
import { notesService, type Note, type NoteInput } from "@/services/notes-service";

import { dropDraft, keepDraft, keptDraft, queueNoteUpdate, rememberVersion, resetSaveQueue } from "./save-queue";

const input = (body: string): NoteInput => ({ title: "A", body, tags: [], pinned: false, archived: false, links: [] }) as unknown as NoteInput;

/** A fake server with optimistic versions, each save taking `delay` ms. */
function fakeServer(delay: Record<string, number> = {}) {
  let version = 3;
  let body = "v3";
  const update = vi.spyOn(notesService, "update").mockImplementation(async (id, inp, expected) => {
    await new Promise((r) => setTimeout(r, delay[inp.body] ?? 1));
    if (expected !== 0 && expected !== version) throw new ApiError({ message: "version conflict", code: "aborted", status: 409 });
    version += 1;
    body = inp.body;
    return { id, version, ...inp } as unknown as Note;
  });
  return { update, state: () => ({ version, body }) };
}

beforeEach(() => resetSaveQueue());
afterEach(() => vi.restoreAllMocks());

describe("note save queue (QA 2026-12-04)", () => {
  it("a save sent while another is in flight uses the version that one returns", async () => {
    const s = fakeServer({ "first edit": 40 });
    rememberVersion("a", 3);
    // Autosave of A is slow; the user types more and switches to B, which flushes A.
    const first = queueNoteUpdate("a", input("first edit"), 3);
    const flush = queueNoteUpdate("a", input("first edit + more"), 3); // the editor still holds v3
    await expect(first).resolves.toMatchObject({ version: 4 });
    await expect(flush).resolves.toMatchObject({ version: 5 });
    expect(s.state()).toEqual({ version: 5, body: "first edit + more" });
  });

  it("still answers 409 when someone else saved in between", async () => {
    const s = fakeServer();
    rememberVersion("a", 3);
    await queueNoteUpdate("a", input("theirs"), 3); // another device: server now v4
    resetSaveQueue();
    rememberVersion("a", 3); // this tab never saw v4
    await expect(queueNoteUpdate("a", input("mine"), 3)).rejects.toMatchObject({ status: 409 });
    expect(s.state().body).toBe("theirs");
  });

  it("keeps the text on this device until a save lands", () => {
    keepDraft("a", input("unsaved"));
    expect(keptDraft("a")?.body).toBe("unsaved");
    dropDraft("a");
    expect(keptDraft("a")).toBeNull();
  });
});
