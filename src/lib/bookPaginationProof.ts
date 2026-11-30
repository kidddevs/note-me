import type { Book, Chapter } from "./types";
import type { PdfFontEmbedding, PdfPageContent, PdfPageSize } from "./bookPdfProof";

export interface BookPaginationProof {
  filename: string;
  bytes: number;
  totalPageCount: number;
  interiorPageCount: number;
  includesCover: boolean;
  includesContents: boolean;
  sourceKey: string;
  savedAt: string;
  /** Literal PDF MediaBox sizes when the selected proof exposed them. */
  pageSizes?: PdfPageSize[];
  /** Literal font-descriptor signal when the selected proof exposed it. */
  fontEmbedding?: PdfFontEmbedding;
  /** Literal page content/resource coverage when the selected proof exposed it. */
  pageContent?: PdfPageContent;
}
export interface BookPaginationProofInput {
  filename: string;
  bytes: number;
  totalPageCount: number;
  includesCover: boolean;
  includesContents: boolean;
  pageSizes?: PdfPageSize[];
  fontEmbedding?: PdfFontEmbedding;
  pageContent?: PdfPageContent;
}

const PROOF_VERSION = "v1";
const STORAGE_PREFIX = "note-me.books.pagination-proof.";

function hashSource(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `${PROOF_VERSION}-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

/** Identify the exact manuscript state that a saved print proof measured. */
export function bookPaginationSourceKey(book: Book, chapters: Chapter[]) {
  return hashSource(JSON.stringify({
    book,
    chapters: chapters.map((chapter) => ({
      id: chapter.id,
      title: chapter.title,
      content: chapter.content,
      position: chapter.position,
      chapter_kind: chapter.chapter_kind,
      toc_include: chapter.toc_include,
      toc_heading_exclusions: chapter.toc_heading_exclusions,
      layout_json: chapter.layout_json,
    })),
  }));
}

/** Remove the optional full-wrap cover page from a saved PDF's count. */
export function interiorPageCount(totalPageCount: number, includesCover: boolean) {
  const total = Math.max(0, Math.round(totalPageCount));
  return Math.max(0, total - (includesCover ? 1 : 0));
}

function storageKey(bookId: number) {
  return `${STORAGE_PREFIX}${bookId}`;
}

function hasMatchingEdition(proof: BookPaginationProof, options?: { includesCover?: boolean; includesContents?: boolean }) {
  return (options?.includesCover === undefined || proof.includesCover === options.includesCover)
    && (options?.includesContents === undefined || proof.includesContents === options.includesContents);
}

function validProof(value: unknown): value is BookPaginationProof {
  if (!value || typeof value !== "object") return false;
  const proof = value as Partial<BookPaginationProof>;
  const fontEmbedding = proof.fontEmbedding;
  const validFontEmbedding = fontEmbedding === undefined || (typeof fontEmbedding === "object"
    && fontEmbedding !== null
    && ["embedded", "mixed", "unembedded", "unknown"].includes(fontEmbedding.status)
    && Number.isInteger(fontEmbedding.fontCount)
    && fontEmbedding.fontCount >= 0
    && Number.isInteger(fontEmbedding.embeddedFontCount)
    && fontEmbedding.embeddedFontCount >= 0
    && Number.isInteger(fontEmbedding.unembeddedFontCount)
    && fontEmbedding.unembeddedFontCount >= 0
    && Array.isArray(fontEmbedding.families)
    && fontEmbedding.families.every((family) => typeof family === "string"));
  const pageContent = proof.pageContent;
  const validPageContent = pageContent === undefined || (typeof pageContent === "object"
    && pageContent !== null
    && ["complete", "partial", "unknown"].includes(pageContent.status)
    && Number.isInteger(pageContent.pageCount)
    && pageContent.pageCount >= 0
    && Number.isInteger(pageContent.contentPageCount)
    && pageContent.contentPageCount >= 0
    && Number.isInteger(pageContent.resourcesPageCount)
    && pageContent.resourcesPageCount >= 0
    && pageContent.contentPageCount <= pageContent.pageCount
    && pageContent.resourcesPageCount <= pageContent.pageCount);
  return typeof proof.filename === "string"
    && proof.filename.length > 0
    && typeof proof.bytes === "number"
    && Number.isFinite(proof.bytes)
    && proof.bytes >= 0
    && typeof proof.totalPageCount === "number"
    && Number.isInteger(proof.totalPageCount)
    && proof.totalPageCount > 0
    && typeof proof.interiorPageCount === "number"
    && Number.isInteger(proof.interiorPageCount)
    && proof.interiorPageCount > 0
    && typeof proof.includesCover === "boolean"
    && typeof proof.includesContents === "boolean"
    && typeof proof.sourceKey === "string"
    && proof.sourceKey.startsWith(`${PROOF_VERSION}-`)
    && typeof proof.savedAt === "string"
    && (proof.pageSizes === undefined || Array.isArray(proof.pageSizes) && proof.pageSizes.every((page) => page
      && typeof page.widthPoints === "number"
      && Number.isFinite(page.widthPoints)
      && page.widthPoints > 0
      && typeof page.heightPoints === "number"
      && Number.isFinite(page.heightPoints)
      && page.heightPoints > 0))
    && validFontEmbedding
    && validPageContent;
}

/** Save the last locally verified print proof without uploading or touching SQLite. */
export function saveBookPaginationProof(book: Book, chapters: Chapter[], input: BookPaginationProofInput) {
  const proof: BookPaginationProof = {
    ...input,
    filename: input.filename.trim() || "Saved PDF",
    bytes: Math.max(0, Math.round(input.bytes)),
    totalPageCount: Math.max(1, Math.round(input.totalPageCount)),
    interiorPageCount: interiorPageCount(input.totalPageCount, input.includesCover),
    sourceKey: bookPaginationSourceKey(book, chapters),
    savedAt: new Date().toISOString(),
    ...(input.pageSizes ? { pageSizes: input.pageSizes.map((page) => ({ widthPoints: page.widthPoints, heightPoints: page.heightPoints })) } : {}),
    ...(input.fontEmbedding ? { fontEmbedding: { ...input.fontEmbedding, families: [...input.fontEmbedding.families] } } : {}),
    ...(input.pageContent ? { pageContent: { ...input.pageContent } } : {}),
  };
  try {
    window.localStorage.setItem(storageKey(book.id), JSON.stringify(proof));
  } catch {
    // The in-memory proof remains usable when local browser storage is unavailable.
  }
  return proof;
}

/** Read a proof only when it still describes the current manuscript state. */
export function readBookPaginationProof(book: Book, chapters: Chapter[], options?: { includesCover?: boolean; includesContents?: boolean }) {
  try {
    const raw = window.localStorage.getItem(storageKey(book.id));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!validProof(parsed) || parsed.sourceKey !== bookPaginationSourceKey(book, chapters) || !hasMatchingEdition(parsed, options)) return null;
    return parsed;
  } catch {
    return null;
  }
}
