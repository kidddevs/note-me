export type NotesTemplateKey = "daily" | "meeting" | "journal";

export type BooksNotesAction =
  | { type: "template"; template: NotesTemplateKey }
  | { type: "import-files"; paths?: string[] }
  | { type: "export-all" };

export function isBooksNotesAction(value: unknown): value is BooksNotesAction {
  if (!value || typeof value !== "object") return false;
  const action = value as { type?: unknown; template?: unknown; paths?: unknown };
  if (action.type === "export-all") return true;
  if (action.type === "template") {
    return action.template === "daily" || action.template === "meeting" || action.template === "journal";
  }
  if (action.type !== "import-files") return false;
  return action.paths === undefined || (Array.isArray(action.paths) && action.paths.every((path) => typeof path === "string"));
}
