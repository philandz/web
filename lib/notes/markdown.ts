/** Notes helpers (Life OS M7): tags typed by people, export to Markdown files. */

import type { Note } from "@/services/notes-service";

/** Tags typed in one box: commas and new lines separate them, and so does each "#". */
export function parseTags(input: string): string[] {
  const out: string[] = [];
  for (const part of input.split(/[,\n]|(?=#)/)) {
    const t = part.trim().replace(/^#+/, "").replace(/\s+/g, " ").trim();
    if (t && !out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t.slice(0, 40));
  }
  return out;
}

/** A file name from a title: no path or reserved characters, not empty, not too long. */
export function fileName(title: string, ext = "md"): string {
  const base = title
    .normalize("NFC")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/, "");
  return `${base || "note"}.${ext}`;
}

function frontMatter(n: Note): string {
  const lines = ["---", `title: ${JSON.stringify(n.title)}`];
  if (n.tags.length) lines.push(`tags: [${n.tags.map((t) => JSON.stringify(t)).join(", ")}]`);
  if (n.updated_at) lines.push(`updated: ${new Date(n.updated_at * 1000).toISOString()}`);
  lines.push("---", "");
  return lines.join("\n");
}

/** One note as a Markdown file (front matter + body; the title as a heading when the body has none). */
export function noteToMarkdown(n: Note): string {
  const body = n.body.trimEnd();
  const hasHeading = /^#\s/.test(body.trimStart());
  return `${frontMatter(n)}${hasHeading || !n.title ? "" : `# ${n.title}\n\n`}${body}\n`;
}

/** Several notes in one file, separated by rules. */
export function notesToMarkdown(notes: Note[]): string {
  return notes.map((n) => `# ${n.title || "—"}\n\n${n.body.trim()}\n`).join("\n---\n\n");
}

/** Starts a download of text in the browser. */
export function downloadText(name: string, text: string, type = "text/markdown;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Inserts a markdown snippet at the textarea's selection; returns the new text and cursor. */
export function insertAt(
  text: string,
  start: number,
  end: number,
  kind: "bold" | "italic" | "heading" | "list" | "check" | "link" | "code",
): { text: string; cursor: number } {
  const sel = text.slice(start, end);
  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const wrap = (l: string, r = l, placeholder = "") => {
    const inner = sel || placeholder;
    return { text: text.slice(0, start) + l + inner + r + text.slice(end), cursor: start + l.length + inner.length };
  };
  const prefix = (p: string) => ({
    text: text.slice(0, lineStart) + p + text.slice(lineStart),
    cursor: end + p.length,
  });
  switch (kind) {
    case "bold":
      return wrap("**");
    case "italic":
      return wrap("_");
    case "code":
      return wrap("`");
    case "link":
      return wrap("[", "](https://)");
    case "heading":
      return prefix("## ");
    case "list":
      return prefix("- ");
    case "check":
      return prefix("- [ ] ");
  }
}
