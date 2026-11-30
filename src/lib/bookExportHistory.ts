import type { BookExportFormat } from "./bookPublishing";
import type { BookExportReceipt } from "./bookExport";

export interface BookExportHistoryEntry {
  id: string;
  format: BookExportFormat;
  filename: string;
  path: string | null;
  bytes: number;
  exportedAt: string;
}

const STORAGE_PREFIX = "note-me.books.export-history.";
const MAX_ENTRIES = 8;

function storageKey(bookId: number) {
  return `${STORAGE_PREFIX}${bookId}`;
}

function validFormat(value: unknown): value is BookExportFormat {
  return value === "epub" || value === "docx" || value === "html" || value === "markdown" || value === "txt";
}

function validEntry(value: unknown): value is BookExportHistoryEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Partial<BookExportHistoryEntry>;
  return typeof entry.id === "string"
    && entry.id.length > 0
    && validFormat(entry.format)
    && typeof entry.filename === "string"
    && entry.filename.length > 0
    && (entry.path === null || typeof entry.path === "string")
    && typeof entry.bytes === "number"
    && Number.isFinite(entry.bytes)
    && entry.bytes >= 0
    && typeof entry.exportedAt === "string"
    && !Number.isNaN(Date.parse(entry.exportedAt));
}

function readStoredHistory(bookId: number) {
  try {
    const raw = window.localStorage.getItem(storageKey(bookId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(validEntry).slice(0, MAX_ENTRIES);
  } catch {
    return [];
  }
}

function entryId(exportedAt: string) {
  return `${exportedAt}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Read the most recent file handoffs for one manuscript from local storage. */
export function readBookExportHistory(bookId: number) {
  return readStoredHistory(bookId);
}

/** Add one successful file handoff without storing manuscript contents. */
export function recordBookExport(bookId: number, format: BookExportFormat, receipt: BookExportReceipt, exportedAt = new Date().toISOString()) {
  const entry: BookExportHistoryEntry = {
    id: entryId(exportedAt),
    format,
    filename: receipt.filename.trim() || "Export",
    path: receipt.path,
    bytes: Math.max(0, Math.round(receipt.bytes)),
    exportedAt,
  };
  const history = [entry, ...readStoredHistory(bookId)].slice(0, MAX_ENTRIES);
  try {
    window.localStorage.setItem(storageKey(bookId), JSON.stringify(history));
  } catch {
    // The new entry remains usable in the caller when browser storage is unavailable.
  }
  return history;
}

/** Remove the local handoff trail for one manuscript. */
export function clearBookExportHistory(bookId: number) {
  try {
    window.localStorage.removeItem(storageKey(bookId));
  } catch {
    // Local storage is optional; clearing the visible state still succeeds.
  }
}

