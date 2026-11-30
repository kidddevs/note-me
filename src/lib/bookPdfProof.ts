export interface PdfProof {
  bytes: number;
  pageCount: number;
}

export interface PdfPageSize {
  widthPoints: number;
  heightPoints: number;
}

export type PdfFontEmbeddingStatus = "embedded" | "mixed" | "unembedded" | "unknown";

export interface PdfFontEmbedding {
  status: PdfFontEmbeddingStatus;
  fontCount: number;
  embeddedFontCount: number;
  unembeddedFontCount: number;
  families: string[];
}

export type PdfPageContentStatus = "complete" | "partial" | "unknown";

/** Literal page-dictionary coverage available to the local PDF preflight. */
export interface PdfPageContent {
  status: PdfPageContentStatus;
  pageCount: number;
  contentPageCount: number;
  resourcesPageCount: number;
}

export type PdfPageSizeParity = "match" | "mismatch" | "unknown";

export interface CoverPdfProof extends PdfProof {
  version: string;
  expectedPdfx: boolean;
  hasMediaBox: boolean;
  hasTrimBox: boolean;
  hasBleedBox: boolean;
  hasArtBox: boolean;
  hasOutputIntent: boolean;
  hasPdfxInfo: boolean;
  hasPdfxXmp: boolean;
  valid: boolean;
  issues: string[];
}

/**
 * Read the lightweight page-tree signal that is present in ordinary PDFs.
 *
 * This deliberately does not try to validate a PDF renderer's full output or
 * replace a print-shop preflight tool. It only answers the local question the
 * publishing desk needs: how many page objects did the saved proof contain?
 */
export function inspectPdfProof(bytes: Uint8Array): PdfProof | null {
  if (bytes.length < 8) return null;
  const header = new TextDecoder("latin1").decode(bytes.slice(0, 8));
  if (!header.startsWith("%PDF-")) return null;

  const source = new TextDecoder("latin1").decode(bytes);
  const pageCount = (source.match(/\/Type\s*\/Page\b/g) ?? []).length;
  if (pageCount < 1) return null;
  return { bytes: bytes.byteLength, pageCount };
}

/** Read literal MediaBox dimensions from uncompressed page dictionaries when available. */
export function inspectPdfPageSizes(bytes: Uint8Array): PdfPageSize[] {
  if (bytes.length < 8) return [];
  const header = new TextDecoder("latin1").decode(bytes.slice(0, 8));
  if (!header.startsWith("%PDF-")) return [];

  const source = new TextDecoder("latin1").decode(bytes);
  const pageSizes: PdfPageSize[] = [];
  const objectPattern = /(?:\d+\s+\d+\s+obj\b)([\s\S]*?)endobj\b/g;
  let object: RegExpExecArray | null;
  while ((object = objectPattern.exec(source))) {
    const dictionary = object[1];
    if (!/\/Type\s*\/Page\b/.test(dictionary)) continue;
    const box = /\/MediaBox\s*\[\s*([-+]?\d*\.?\d+)\s+([-+]?\d*\.?\d+)\s+([-+]?\d*\.?\d+)\s+([-+]?\d*\.?\d+)\s*\]/.exec(dictionary);
    if (!box) continue;
    const left = Number.parseFloat(box[1]);
    const bottom = Number.parseFloat(box[2]);
    const right = Number.parseFloat(box[3]);
    const top = Number.parseFloat(box[4]);
    const widthPoints = right - left;
    const heightPoints = top - bottom;
    if (Number.isFinite(widthPoints) && widthPoints > 0 && Number.isFinite(heightPoints) && heightPoints > 0) {
      pageSizes.push({ widthPoints, heightPoints });
    }
  }
  return pageSizes;
}

function pdfObjects(source: string) {
  const objects = new Map<number, string>();
  const objectPattern = /(\d+)\s+\d+\s+obj\b([\s\S]*?)endobj\b/g;
  let object: RegExpExecArray | null;
  while ((object = objectPattern.exec(source))) objects.set(Number.parseInt(object[1], 10), object[2]);
  return objects;
}

function referencedObjectId(value: string, key: string) {
  const reference = new RegExp(`/${key}\\s+(\\d+)\\s+\\d+\\s+R`).exec(value);
  return reference ? Number.parseInt(reference[1], 10) : null;
}

function descendantObjectId(value: string) {
  const reference = /\/DescendantFonts\s*\[\s*(\d+)\s+\d+\s+R/.exec(value);
  return reference ? Number.parseInt(reference[1], 10) : null;
}

function pdfFontFamily(value: string) {
  return value.replace(/^[A-Z]{6}\+/, "").replace(/^[^/\s]+\+/, "");
}

function hasEmbeddedFontProgram(value: string) {
  return /\/FontFile(?:2|3)?\s+\d+\s+\d+\s+R\b/.test(value);
}

function hasPdfDictionaryEntry(value: string, key: string) {
  return new RegExp(`/${key}\\s+(?:\\d+\\s+\\d+\\s+R|\\[|<<)`).test(value);
}

/**
 * Inspect whether literal page dictionaries expose content and resource
 * entries. Inherited page-tree entries and compressed object streams remain
 * explicitly unknown instead of being treated as empty pages.
 */
export function inspectPdfPageContent(bytes: Uint8Array): PdfPageContent {
  const unknown = { status: "unknown" as const, pageCount: 0, contentPageCount: 0, resourcesPageCount: 0 };
  if (bytes.length < 8) return unknown;
  const header = new TextDecoder("latin1").decode(bytes.slice(0, 8));
  if (!header.startsWith("%PDF-")) return unknown;

  const source = new TextDecoder("latin1").decode(bytes);
  const pages = [...pdfObjects(source).values()].filter((value) => /\/Type\s*\/Page\b/.test(value));
  if (pages.length === 0) return unknown;
  const contentPageCount = pages.filter((page) => hasPdfDictionaryEntry(page, "Contents")).length;
  const resourcesPageCount = pages.filter((page) => hasPdfDictionaryEntry(page, "Resources")).length;
  return {
    status: contentPageCount === pages.length ? "complete" : contentPageCount > 0 ? "partial" : "unknown",
    pageCount: pages.length,
    contentPageCount,
    resourcesPageCount,
  };
}

/** Inspect literal PDF font descriptors without pretending to replace a printer's full preflight. */
export function inspectPdfFontEmbedding(bytes: Uint8Array): PdfFontEmbedding {
  const unknown = { status: "unknown" as const, fontCount: 0, embeddedFontCount: 0, unembeddedFontCount: 0, families: [] as string[] };
  if (bytes.length < 8) return unknown;
  const header = new TextDecoder("latin1").decode(bytes.slice(0, 8));
  if (!header.startsWith("%PDF-")) return unknown;

  const source = new TextDecoder("latin1").decode(bytes);
  const objects = pdfObjects(source);
  const fontObjects = [...objects.entries()].filter(([, value]) => /\/Type\s*\/Font\b/.test(value));
  if (fontObjects.length === 0) return unknown;

  const descendantIds = new Set(fontObjects.map(([, value]) => descendantObjectId(value)).filter((id): id is number => id !== null));
  const fontResources = fontObjects.filter(([id]) => !descendantIds.has(id));
  const resources = fontResources.length > 0 ? fontResources : fontObjects;
  const families = [...new Set(resources.map(([, value]) => /\/BaseFont\s*\/([^\s/]+)/.exec(value)?.[1]).filter((family): family is string => Boolean(family)).map(pdfFontFamily))];
  let embeddedFontCount = 0;
  for (const [, value] of resources) {
    const related = [value];
    const descriptorId = referencedObjectId(value, "FontDescriptor");
    if (descriptorId !== null) related.push(objects.get(descriptorId) ?? "");
    const descendantId = descendantObjectId(value);
    if (descendantId !== null) {
      const descendant = objects.get(descendantId) ?? "";
      related.push(descendant);
      const descendantDescriptorId = referencedObjectId(descendant, "FontDescriptor");
      if (descendantDescriptorId !== null) related.push(objects.get(descendantDescriptorId) ?? "");
    }
    if (related.some(hasEmbeddedFontProgram)) embeddedFontCount += 1;
  }
  const fontCount = resources.length;
  const unembeddedFontCount = fontCount - embeddedFontCount;
  return {
    status: embeddedFontCount === fontCount ? "embedded" : embeddedFontCount === 0 ? "unembedded" : "mixed",
    fontCount,
    embeddedFontCount,
    unembeddedFontCount,
    families,
  };
}

function trimPoints(trimSize: string) {
  const [rawWidth, rawHeight] = (trimSize || "6x9").split("x").map((part) => Number.parseFloat(part));
  return {
    widthPoints: (Number.isFinite(rawWidth) && rawWidth > 0 ? rawWidth : 6) * 72,
    heightPoints: (Number.isFinite(rawHeight) && rawHeight > 0 ? rawHeight : 9) * 72,
  };
}

/** Compare interior PDF MediaBoxes with the book's selected trim size. */
export function pdfPageSizeParity(pageSizes: PdfPageSize[], trimSize: string, includesCover = false): PdfPageSizeParity {
  const interior = includesCover ? pageSizes.slice(1) : pageSizes;
  if (interior.length === 0) return "unknown";
  const expected = trimPoints(trimSize);
  const tolerance = 1;
  return interior.every((page) => Math.abs(page.widthPoints - expected.widthPoints) <= tolerance && Math.abs(page.heightPoints - expected.heightPoints) <= tolerance)
    ? "match"
    : "mismatch";
}

/**
 * Inspect NoteMe's generated cover artifact without claiming full PDF/X
 * conformance. The optional PDF/X checks only apply to PDFs generated with
 * that mode enabled; saved system-print PDFs remain page-count-only proofs.
 */
export function inspectCoverPdfProof(bytes: Uint8Array, options: { pdfx?: boolean } = {}): CoverPdfProof | null {
  const proof = inspectPdfProof(bytes);
  if (!proof) return null;

  const source = new TextDecoder("latin1").decode(bytes);
  const version = source.slice(0, 32).match(/^%PDF-([0-9.]+)/)?.[1] ?? "unknown";
  const expectedPdfx = Boolean(options.pdfx);
  const hasMediaBox = /\/MediaBox\s*\[[^\]]+\]/.test(source);
  const hasTrimBox = /\/TrimBox\s*\[[^\]]+\]/.test(source);
  const hasBleedBox = /\/BleedBox\s*\[[^\]]+\]/.test(source);
  const hasArtBox = /\/ArtBox\s*\[[^\]]+\]/.test(source);
  const hasOutputIntent = /\/OutputIntents\s*\[[^\]]+\]/.test(source);
  const hasPdfxInfo = /\/GTS_PDFXVersion\s*\(PDF\/X-4\)/.test(source);
  const hasPdfxXmp = /<pdfxid:GTS_PDFXVersion>PDF\/X-4<\/pdfxid:GTS_PDFXVersion>/.test(source);
  const issues: string[] = [];

  if (proof.pageCount !== 1) issues.push(`expected one page object, found ${proof.pageCount}`);
  if (!hasMediaBox) issues.push("missing MediaBox");
  if (expectedPdfx) {
    if (version !== "1.6") issues.push(`expected PDF 1.6, found PDF ${version}`);
    if (!hasTrimBox) issues.push("missing TrimBox");
    if (!hasBleedBox) issues.push("missing BleedBox");
    if (!hasArtBox) issues.push("missing ArtBox");
    if (!hasOutputIntent) issues.push("missing output intent");
    if (!hasPdfxInfo) issues.push("missing PDF/X info marker");
    if (!hasPdfxXmp) issues.push("missing PDF/X XMP marker");
  }

  return {
    ...proof,
    version,
    expectedPdfx,
    hasMediaBox,
    hasTrimBox,
    hasBleedBox,
    hasArtBox,
    hasOutputIntent,
    hasPdfxInfo,
    hasPdfxXmp,
    valid: issues.length === 0,
    issues,
  };
}

export function pdfPageParity(expectedPages: number, actualPages: number) {
  if (expectedPages < 1 || actualPages < 1) return "unknown" as const;
  return expectedPages === actualPages ? "match" as const : "mismatch" as const;
}
