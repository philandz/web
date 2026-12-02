/** Starting points for a new note; texts live in `notes.templates.<key>` (vi/en). */
export const NOTE_TEMPLATES = ["blank", "journal", "meeting", "decision", "book"] as const;
export type NoteTemplate = (typeof NOTE_TEMPLATES)[number];
