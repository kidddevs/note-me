export interface PdfProof {
  bytes: number;
  pageCount: number;
}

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
