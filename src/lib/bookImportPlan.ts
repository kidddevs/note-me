import type { ImportedMarkdownBook, ImportedBookSection } from "./bookMarkdownImport";
import type { Book, BookInput, Chapter } from "./types";

export type ImportDestinationKind = "create" | "update" | "insert";

export interface ImportDestination {
  kind: ImportDestinationKind;
  bookId?: number;
}

export interface ImportSectionComparison {
  added: string[];
  changed: string[];
  unchanged: string[];
  preserved: string[];
  details: { title: string; status: "added" | "changed" | "unchanged" | "preserved"; before?: string; after?: string }[];
}

export interface ImportRequest extends ImportDestination { input: BookInput; sections: ImportedBookSection[] }
export interface ImportResult { bookIds: number[]; created: number; updated: number; inserted: number; checkpoints: number }

export function importPlanError(imported: ImportedMarkdownBook[], destinations: ImportDestination[], books: Pick<Book, "id" | "title">[]): string | null {
  const targets = new Map<number, ImportDestinationKind>();
  for (const [index, book] of imported.entries()) {
    if (!book.sections.length) return `“${book.input.title}” has no sections to import.`;
    const destination = destinations[index] ?? defaultImportDestination(book, books);
    if (destination.kind !== "create" && !books.some((item) => item.id === destination.bookId)) return `Choose an existing destination for “${book.input.title}”.`;
    if (destination.kind !== "create" && destination.bookId !== undefined) {
      const previous = targets.get(destination.bookId);
      if (previous && (previous === "update" || destination.kind === "update")) return "Multiple sources share an Update destination. Choose separate destinations, or Insert for every source targeting this manuscript.";
      targets.set(destination.bookId, destination.kind);
    }
  }
  return null;
}

function sectionKey(section: Pick<ImportedBookSection, "title" | "chapterKind"> | Pick<Chapter, "title" | "chapter_kind">) {
  const kind = "chapterKind" in section ? section.chapterKind : section.chapter_kind;
  return `${section.title.trim().toLowerCase()}::${kind}`;
}

export function defaultImportDestination(imported: ImportedMarkdownBook, books: Pick<Book, "id" | "title">[]): ImportDestination {
  const matches = books.filter((book) => book.title.trim().toLowerCase() === imported.input.title.trim().toLowerCase());
  return matches.length === 1 ? { kind: "update", bookId: matches[0].id } : { kind: "create" };
}

export function compareImportedSections(imported: ImportedMarkdownBook, existing: Chapter[], kind: ImportDestinationKind = "update"): ImportSectionComparison {
  const used = new Set<number>();
  const added: string[] = [];
  const changed: string[] = [];
  const unchanged: string[] = [];
  const details: ImportSectionComparison["details"] = [];

  imported.sections.forEach((section) => {
    const current = kind === "update" ? existing.find((item) => !used.has(item.id) && sectionKey(item) === sectionKey(section)) : undefined;
    if (!current) {
      added.push(section.title);
      details.push({ title: section.title, status: "added", after: section.content });
      return;
    }
    used.add(current.id);
    const different = current.content !== section.content || current.toc_include !== section.tocInclude || current.title !== section.title;
    (different ? changed : unchanged).push(section.title);
    details.push({ title: section.title, status: different ? "changed" : "unchanged", before: current.content, after: section.content });
  });

  const preserved = existing.filter((section) => !used.has(section.id));
  details.push(...preserved.map((section) => ({ title: section.title, status: "preserved" as const, before: section.content })));

  return {
    added,
    changed,
    unchanged,
    preserved: preserved.map((section) => section.title),
    details,
  };
}
