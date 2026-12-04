import type { ImportedMarkdownBook, ImportedBookSection } from "./bookMarkdownImport";
import type { Book, Chapter } from "./types";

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
}

function sectionKey(section: Pick<ImportedBookSection, "title" | "chapterKind"> | Pick<Chapter, "title" | "chapter_kind">) {
  const kind = "chapterKind" in section ? section.chapterKind : section.chapter_kind;
  return `${section.title.trim().toLocaleLowerCase()}::${kind}`;
}

export function defaultImportDestination(imported: ImportedMarkdownBook, books: Pick<Book, "id" | "title">[]): ImportDestination {
  const match = books.find((book) => book.title.trim().toLocaleLowerCase() === imported.input.title.trim().toLocaleLowerCase());
  return match ? { kind: "update", bookId: match.id } : { kind: "create" };
}

export function compareImportedSections(imported: ImportedMarkdownBook, existing: Chapter[]): ImportSectionComparison {
  const existingByKey = new Map(existing.map((section) => [sectionKey(section), section]));
  const importedKeys = new Set<string>();
  const added: string[] = [];
  const changed: string[] = [];
  const unchanged: string[] = [];

  imported.sections.forEach((section) => {
    const key = sectionKey(section);
    importedKeys.add(key);
    const current = existingByKey.get(key);
    if (!current) {
      added.push(section.title);
      return;
    }
    if (current.content !== section.content || current.toc_include !== section.tocInclude || current.title !== section.title) changed.push(section.title);
    else unchanged.push(section.title);
  });

  return {
    added,
    changed,
    unchanged,
    preserved: existing.filter((section) => !importedKeys.has(sectionKey(section))).map((section) => section.title),
  };
}
