import type { Book, Chapter } from "./types";
import { bookPaginationSourceKey } from "./bookPaginationProof";

export interface BookPaginationSectionRange {
  id: string;
  startPage: number;
  endPage: number;
}

export interface BookPaginationMeasurement {
  engine: "browser";
  engineVersion: 2;
  interiorPageCount: number;
  includesCover: boolean;
  includesContents: boolean;
  sections: BookPaginationSectionRange[];
  sourceKey: string;
  savedAt: string;
}

export interface BookPaginationMeasurementInput {
  interiorPageCount: number;
  includesCover: boolean;
  includesContents: boolean;
  sections: BookPaginationSectionRange[];
}

export interface PaginationRectLike {
  left: number;
  width?: number;
  height?: number;
}

export interface PaginationGeometry {
  pageLeft: number;
  pageWidth: number;
}

const PROOF_VERSION = "v1";
const STORAGE_PREFIX = "note-me.books.browser-pagination-proof.";

function storageKey(bookId: number) {
  return `${STORAGE_PREFIX}${bookId}`;
}

function validRange(value: unknown): value is BookPaginationSectionRange {
  if (!value || typeof value !== "object") return false;
  const range = value as Partial<BookPaginationSectionRange>;
  return typeof range.id === "string"
    && range.id.length > 0
    && typeof range.startPage === "number"
    && Number.isInteger(range.startPage)
    && range.startPage > 0
    && typeof range.endPage === "number"
    && Number.isInteger(range.endPage)
    && range.endPage >= range.startPage;
}

function normalizeRange(value: BookPaginationSectionRange) {
  return {
    id: value.id,
    startPage: Math.max(1, Math.round(value.startPage)),
    endPage: Math.max(Math.round(value.startPage), Math.round(value.endPage)),
  };
}

function matchingEdition(proof: BookPaginationMeasurement, options?: { includesCover?: boolean; includesContents?: boolean }) {
  return (options?.includesCover === undefined || proof.includesCover === options.includesCover)
    && (options?.includesContents === undefined || proof.includesContents === options.includesContents);
}

function validMeasurement(value: unknown): value is BookPaginationMeasurement {
  if (!value || typeof value !== "object") return false;
  const proof = value as Partial<BookPaginationMeasurement>;
  return proof.engine === "browser"
    && proof.engineVersion === 2
    && typeof proof.interiorPageCount === "number"
    && Number.isInteger(proof.interiorPageCount)
    && proof.interiorPageCount > 0
    && typeof proof.includesCover === "boolean"
    && typeof proof.includesContents === "boolean"
    && Array.isArray(proof.sections)
    && proof.sections.length > 0
    && proof.sections.every(validRange)
    && typeof proof.sourceKey === "string"
    && proof.sourceKey.startsWith(`${PROOF_VERSION}-`)
    && typeof proof.savedAt === "string";
}

/** Convert a browser fragment's horizontal position into an interior page number. */
export function paginationPageNumber(rect: PaginationRectLike, geometry: PaginationGeometry) {
  if (!Number.isFinite(rect.left) || !Number.isFinite(geometry.pageLeft) || !Number.isFinite(geometry.pageWidth) || geometry.pageWidth <= 0) return null;
  if (rect.width !== undefined && (!Number.isFinite(rect.width) || rect.width <= 0)) return null;
  if (rect.height !== undefined && (!Number.isFinite(rect.height) || rect.height <= 0)) return null;
  const column = Math.max(0, Math.round((rect.left - geometry.pageLeft) / geometry.pageWidth));
  return column + 1;
}

/** Collapse one section's fragmented DOM rects into its first and last page. */
export function paginationSectionRange(id: string, rects: PaginationRectLike[], geometry: PaginationGeometry) {
  const pages = rects
    .map((rect) => paginationPageNumber(rect, geometry))
    .filter((page): page is number => page !== null);
  if (!id || pages.length === 0) return null;
  return { id, startPage: Math.min(...pages), endPage: Math.max(...pages) } satisfies BookPaginationSectionRange;
}

/** Build ordered ranges from a map of section ids to browser fragments. */
export function paginationSectionRanges(rectsById: Iterable<[string, PaginationRectLike[]]>, geometry: PaginationGeometry) {
  return Array.from(rectsById)
    .map(([id, rects]) => paginationSectionRange(id, rects, geometry))
    .filter((range): range is BookPaginationSectionRange => range !== null);
}

/** Return a browser measurement for the currently laid-out print content. */
export function measurePaginationContent(content: HTMLElement) {
  const contentRect = content.getBoundingClientRect();
  const computed = window.getComputedStyle(content);
  const computedColumnWidth = Number.parseFloat(computed.columnWidth);
  const pageWidth = Number.isFinite(computedColumnWidth) && computedColumnWidth > 0 ? computedColumnWidth : contentRect.width;
  const elements = Array.from(content.querySelectorAll<HTMLElement>("[data-pagination-section]"));
  const rectsById = elements.map((element) => [element.dataset.paginationSection ?? "", Array.from(element.getClientRects())] as [string, PaginationRectLike[]]);
  for (const element of content.querySelectorAll<HTMLElement>('[id^="section-"], [id^="matter-"]')) rectsById.push([`toc:${element.id}`, Array.from(element.getClientRects())]);
  return {
    pageWidth,
    pageLeft: contentRect.left,
    sections: paginationSectionRanges(rectsById, { pageLeft: contentRect.left, pageWidth }),
  };
}

/** Save the browser's section ranges locally, keyed to the exact manuscript edition. */
export function saveBookPaginationMeasurement(book: Book, chapters: Chapter[], input: BookPaginationMeasurementInput) {
  const sections = input.sections.map(normalizeRange);
  const measurement: BookPaginationMeasurement = {
    engineVersion: 2,
    engine: "browser",
    interiorPageCount: Math.max(1, Math.round(input.interiorPageCount)),
    includesCover: Boolean(input.includesCover),
    includesContents: Boolean(input.includesContents),
    sections,
    sourceKey: bookPaginationSourceKey(book, chapters),
    savedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(storageKey(book.id), JSON.stringify(measurement));
  } catch {
    // The in-memory measurement remains usable when local browser storage is unavailable.
  }
  return measurement;
}

/** Read a measurement only when it still describes the current manuscript edition. */
export function readBookPaginationMeasurement(book: Book, chapters: Chapter[], options?: { includesCover?: boolean; includesContents?: boolean }) {
  try {
    const raw = window.localStorage.getItem(storageKey(book.id));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!validMeasurement(parsed) || parsed.sourceKey !== bookPaginationSourceKey(book, chapters) || !matchingEdition(parsed, options)) return null;
    return parsed;
  } catch {
    return null;
  }
}
