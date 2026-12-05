import type { Note } from "./types";

/** Build one portable Markdown file per active or archived note; never include Trash. */
export function noteMarkdownExportFiles(notes: Note[]) {
  const seen = new Set<number>();
  return notes.flatMap((note) => {
    if (note.trashed || seen.has(note.id)) return [];
    seen.add(note.id);
    const title = note.title.trim() || "Untitled";
    const clean = title.normalize("NFC").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_");
    let stem = "";
    const encoder = new TextEncoder();
    for (const character of clean) {
      if (encoder.encode(stem + character).length > 180) break;
      stem += character;
    }
    stem = stem.replace(/[. ]+$/, "") || "Untitled";
    return [{
      filename: `NoteMe-${note.id}-${stem}.md`,
      content: `# ${title}\n\n${note.content}\n\n---\n_Created ${note.created_at} · Updated ${note.updated_at}_`,
    }];
  });
}
