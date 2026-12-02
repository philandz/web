import { describe, expect, it } from "vitest";

import { normalizeNote } from "@/services/notes-service";

import { fileName, insertAt, noteToMarkdown, notesToMarkdown, parseTags } from "./markdown";

describe("notes markdown helpers", () => {
  it("parses typed tags", () => {
    expect(parseTags("nhà, #Tết #du  lịch, NHÀ,,")).toEqual(["nhà", "Tết", "du lịch"]);
    expect(parseTags("   ")).toEqual([]);
  });

  it("makes safe file names", () => {
    expect(fileName("Họp: kế hoạch / 2027?")).toBe("Họp kế hoạch 2027.md");
    expect(fileName("  ...  ")).toBe("note.md");
    expect(fileName("a".repeat(200)).length).toBe(83);
  });

  it("exports notes", () => {
    const n = normalizeNote({ title: "Đi Đà Lạt", body: "- Đặt vé\n", tags: ["du lịch"], updated_at: 0 });
    expect(noteToMarkdown(n)).toBe('---\ntitle: "Đi Đà Lạt"\ntags: ["du lịch"]\n---\n# Đi Đà Lạt\n\n- Đặt vé\n');
    const withHeading = normalizeNote({ title: "X", body: "# X\nbody" });
    expect(noteToMarkdown(withHeading).endsWith("---\n# X\nbody\n")).toBe(true);
    expect(notesToMarkdown([n, withHeading])).toBe("# Đi Đà Lạt\n\n- Đặt vé\n\n---\n\n# X\n\n# X\nbody\n");
  });

  it("inserts markdown at the cursor", () => {
    expect(insertAt("hello world", 6, 11, "bold")).toEqual({ text: "hello **world**", cursor: 13 });
    expect(insertAt("a\nb", 2, 2, "check")).toEqual({ text: "a\n- [ ] b", cursor: 8 });
    expect(insertAt("x", 1, 1, "link").text).toBe("x[](https://)");
  });
});
