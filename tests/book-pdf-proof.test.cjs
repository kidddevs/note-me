const test = require("node:test");
const assert = require("node:assert/strict");
const { buildCoverPdf } = require("./.compiled/src/lib/bookCoverPdf.js");
const { inspectCoverPdfProof, inspectPdfProof, pdfPageParity } = require("./.compiled/src/lib/bookPdfProof.js");

test("PDF proof inspection counts page objects without counting the page tree", () => {
  const pdf = new TextEncoder().encode([
    "%PDF-1.7",
    "1 0 obj << /Type /Pages /Count 2 /Kids [2 0 R 3 0 R] >> endobj",
    "2 0 obj << /Type /Page /Parent 1 0 R >> endobj",
    "3 0 obj << /Type /Page /Parent 1 0 R >> endobj",
    "%%EOF",
  ].join("\n"));
  assert.deepEqual(inspectPdfProof(pdf), { bytes: pdf.byteLength, pageCount: 2 });
  assert.equal(pdfPageParity(2, 2), "match");
  assert.equal(pdfPageParity(2, 3), "mismatch");
});

test("PDF proof inspection rejects non-PDF and page-less bytes", () => {
  assert.equal(inspectPdfProof(new TextEncoder().encode("not a PDF")), null);
  assert.equal(inspectPdfProof(new TextEncoder().encode("%PDF-1.7\n%%EOF")), null);
  assert.equal(pdfPageParity(0, 1), "unknown");
});

test("cover PDF proof checks geometry and optional PDF/X metadata", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
  const standard = buildCoverPdf(jpeg, { pageWidth: 13.75, pageHeight: 9.75, imageWidth: 1000, imageHeight: 700 });
  const standardProof = inspectCoverPdfProof(standard);
  assert.equal(standardProof.valid, true);
  assert.equal(standardProof.hasMediaBox, true);
  assert.equal(standardProof.expectedPdfx, false);
  assert.equal(standardProof.hasTrimBox, false);

  const pdfx = buildCoverPdf(jpeg, {
    pageWidth: 13.75,
    pageHeight: 9.75,
    imageWidth: 1000,
    imageHeight: 700,
    pdfx: true,
    trimBox: { x: 0.375, y: 0.375, width: 13, height: 9 },
    bleedBox: { x: 0.25, y: 0.25, width: 13.25, height: 9.25 },
  });
  const pdfxProof = inspectCoverPdfProof(pdfx, { pdfx: true });
  assert.equal(pdfxProof.valid, true);
  assert.equal(pdfxProof.version, "1.6");
  assert.equal(pdfxProof.hasTrimBox, true);
  assert.equal(pdfxProof.hasBleedBox, true);
  assert.equal(pdfxProof.hasArtBox, true);
  assert.equal(pdfxProof.hasOutputIntent, true);
  assert.equal(pdfxProof.hasPdfxInfo, true);
  assert.equal(pdfxProof.hasPdfxXmp, true);

  const incomplete = inspectCoverPdfProof(new TextEncoder().encode([
    "%PDF-1.6",
    "1 0 obj << /Type /Pages /Count 1 >> endobj",
    "2 0 obj << /Type /Page /Parent 1 0 R /MediaBox [0 0 10 10] >> endobj",
    "%%EOF",
  ].join("\n")), { pdfx: true });
  assert.equal(incomplete.valid, false);
  assert.match(incomplete.issues.join(" "), /missing TrimBox/);
});
