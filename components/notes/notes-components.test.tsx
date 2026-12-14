import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApiError } from "@/lib/http/errors";
import enNotes from "@/locales/en/notes.json";
import viNotes from "@/locales/vi/notes.json";
import { normalizeNote, type Note } from "@/services/notes-service";

import { MarkdownView } from "./markdown-view";
import { NoteEditor } from "./note-editor";

type Opts = { onSuccess?: (n: Note) => void; onError?: (e: unknown) => void };
const mutate = vi.fn<(vars: unknown, opts: Opts) => void>();
let loaded: Note | undefined;
vi.mock("@/modules/notes/hooks", () => ({
  useNoteQuery: () => ({ data: loaded, isLoading: false, isError: false, refetch: vi.fn() }),
  useSaveNoteMutation: () => ({ mutate, isPending: false }),
  useDeleteNoteMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useNoteVersionsQuery: () => ({ data: [] }),
  useNoteVersionQuery: () => ({ data: undefined }),
  useRestoreNoteMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/modules/planner/hooks", () => ({ useTaskQuery: () => ({ data: undefined }), useTasksQuery: () => ({ data: [] }) }));
vi.mock("@/modules/workspace/hooks", () => ({ useVisibleModules: () => new Set(["notes"]) }));
vi.mock("@/components/state/toast-provider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

const wrap = (ui: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale="en" messages={{ notes: enNotes }} timeZone="UTC">
      {ui}
    </NextIntlClientProvider>,
  );

beforeEach(() => {
  vi.useFakeTimers();
  mutate.mockReset();
  loaded = undefined;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("NoteEditor", () => {
  it("creates a new note once typing pauses", () => {
    const onCreated = vi.fn();
    wrap(<NoteEditor orgId="o1" noteId={null} canEdit={() => true} onCreated={onCreated} onDeleted={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Đi Đà Lạt" } });
    fireEvent.change(screen.getByLabelText("Content"), { target: { value: "- Đặt vé" } });
    expect(mutate).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1300));
    expect(mutate).toHaveBeenCalledTimes(1);
    const [vars, opts] = mutate.mock.calls[0];
    expect(vars).toMatchObject({ id: undefined, input: { title: "Đi Đà Lạt", body: "- Đặt vé" } });
    act(() => opts.onSuccess?.(normalizeNote({ id: "n1", title: "Đi Đà Lạt", body: "- Đặt vé", version: 1 })));
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: "n1" }));
  });

  it("saves edits with the version they started from and stops on a conflict", () => {
    loaded = normalizeNote({ id: "n1", title: "Plan", body: "", version: 4, created_by: "u1" });
    wrap(<NoteEditor orgId="o1" noteId="n1" canEdit={() => true} onCreated={vi.fn()} onDeleted={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Content"), { target: { value: "new text" } });
    act(() => void vi.advanceTimersByTime(1300));
    const [vars, opts] = mutate.mock.calls[0];
    expect(vars).toMatchObject({ id: "n1", expectedVersion: 4 });
    act(() => opts.onError?.(createApiError(409, { code: "aborted", message: "changed" })));
    expect(screen.getByText("Someone else just changed this note. What should happen?")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Content"), { target: { value: "new text 2" } });
    act(() => void vi.advanceTimersByTime(5000));
    expect(mutate).toHaveBeenCalledTimes(1); // autosave waits for a decision
    fireEvent.click(screen.getByText("Keep mine"));
    expect(mutate.mock.calls[1][0]).toMatchObject({ id: "n1", expectedVersion: 0, input: { body: "new text 2" } });
  });

  it("shows other people's notes read-only", () => {
    loaded = normalizeNote({ id: "n2", title: "Owner's", body: "**hello**", version: 1, created_by: "boss" });
    wrap(<NoteEditor orgId="o1" noteId="n2" canEdit={() => false} onCreated={vi.fn()} onDeleted={vi.fn()} />);
    expect(screen.getByText("Read only")).toBeTruthy();
    expect(screen.queryByLabelText("Content")).toBeNull();
    expect(screen.getByText("hello").tagName).toBe("STRONG");
  });
});

describe("MarkdownView", () => {
  it("renders GFM but never raw HTML or script links", () => {
    vi.useRealTimers();
    const { container } = render(
      <MarkdownView source={'- [x] done\n\n<img src=x onerror="alert(1)">\n\n[bad](javascript:alert(1))'} />,
    );
    expect(container.querySelector("input[type=checkbox]")).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("a")?.getAttribute("href") ?? "").not.toContain("javascript");
  });
});

describe("notes messages", () => {
  it("has the same keys in both languages", () => {
    const keys = (o: object, p = ""): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    expect(keys(viNotes).sort()).toEqual(keys(enNotes).sort());
  });
});
