export interface PdfProof {
  bytes: number;
  pageCount: number;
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

export function pdfPageParity(expectedPages: number, actualPages: number) {
  if (expectedPages < 1 || actualPages < 1) return "unknown" as const;
  return expectedPages === actualPages ? "match" as const : "mismatch" as const;
}
