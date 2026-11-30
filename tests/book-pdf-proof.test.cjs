const test = require("node:test");
const assert = require("node:assert/strict");
const { buildCoverPdf } = require("./.compiled/src/lib/bookCoverPdf.js");
const { inspectCoverPdfProof, inspectPdfFontEmbedding, inspectPdfPageContent, inspectPdfPageSizes, inspectPdfProof, pdfPageParity, pdfPageSizeParity } = require("./.compiled/src/lib/bookPdfProof.js");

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

test("PDF proof inspection reads literal page geometry when it is available", () => {
  const pdf = new TextEncoder().encode([
    "%PDF-1.7",
    "1 0 obj << /Type /Page /MediaBox [0 0 900 1200] >> endobj",
    "2 0 obj << /Type /Page /MediaBox [0 0 432 648] >> endobj",
    "3 0 obj << /Type /Page /MediaBox [0 0 432 648] >> endobj",
    "%%EOF",
  ].join("\n"));
  assert.deepEqual(inspectPdfPageSizes(pdf), [
    { widthPoints: 900, heightPoints: 1200 },
    { widthPoints: 432, heightPoints: 648 },
    { widthPoints: 432, heightPoints: 648 },
  ]);
  assert.equal(pdfPageSizeParity(inspectPdfPageSizes(pdf), "6x9", true), "match");
  assert.equal(pdfPageSizeParity([{ widthPoints: 400, heightPoints: 648 }], "6x9"), "mismatch");
  assert.equal(pdfPageSizeParity([], "6x9"), "unknown");
});

test("PDF preflight reports literal page content coverage without guessing inherited entries", () => {
  const complete = new TextEncoder().encode([
    "%PDF-1.7",
    "1 0 obj << /Type /Pages /Count 2 /Kids [2 0 R 3 0 R] >> endobj",
    "2 0 obj << /Type /Page /Parent 1 0 R /Resources 4 0 R /Contents 5 0 R >> endobj",
    "3 0 obj << /Type /Page /Parent 1 0 R /Resources 4 0 R /Contents 6 0 R >> endobj",
    "4 0 obj << /Font << >> >> endobj",
    "5 0 obj << /Length 0 >> stream endstream endobj",
    "6 0 obj << /Length 0 >> stream endstream endobj",
    "%%EOF",
  ].join("\n"));
  assert.deepEqual(inspectPdfPageContent(complete), {
    status: "complete", pageCount: 2, contentPageCount: 2, resourcesPageCount: 2,
  });

  const partial = new TextEncoder().encode([
    "%PDF-1.7",
    "1 0 obj << /Type /Page /Contents 2 0 R >> endobj",
    "2 0 obj << /Length 0 >> stream endstream endobj",
    "3 0 obj << /Type /Page /Parent 1 0 R >> endobj",
    "%%EOF",
  ].join("\n"));
  assert.equal(inspectPdfPageContent(partial).status, "partial");
  assert.equal(inspectPdfPageContent(partial).contentPageCount, 1);

  const inherited = new TextEncoder().encode("%PDF-1.7\n1 0 obj << /Type /Page /Parent 2 0 R >> endobj\n%%EOF");
  assert.deepEqual(inspectPdfPageContent(inherited), {
    status: "unknown", pageCount: 1, contentPageCount: 0, resourcesPageCount: 0,
  });
});

test("PDF proof inspection reports embedded, mixed, and unembedded font resources", () => {
  const embedded = new TextEncoder().encode([
    "%PDF-1.7",
    "1 0 obj << /Type /Font /Subtype /Type0 /BaseFont /AAAAAA+Georgia /DescendantFonts [2 0 R] >> endobj",
    "2 0 obj << /Type /Font /Subtype /CIDFontType2 /BaseFont /AAAAAA+Georgia /FontDescriptor 3 0 R >> endobj",
    "3 0 obj << /Type /FontDescriptor /FontName /AAAAAA+Georgia /FontFile2 4 0 R >> endobj",
    "4 0 obj << /Length 12 >> stream embedded endstream endobj",
    "%%EOF",
  ].join("\n"));
  assert.deepEqual(inspectPdfFontEmbedding(embedded), {
    status: "embedded",
    fontCount: 1,
    embeddedFontCount: 1,
    unembeddedFontCount: 0,
    families: ["Georgia"],
  });

  const mixed = new TextEncoder().encode([
    "%PDF-1.7",
    "1 0 obj << /Type /Font /Subtype /TrueType /BaseFont /AAAAAA+Georgia /FontDescriptor 2 0 R >> endobj",
    "2 0 obj << /Type /FontDescriptor /FontFile2 3 0 R >> endobj",
    "3 0 obj << /Length 12 >> stream embedded endstream endobj",
    "4 0 obj << /Type /Font /Subtype /TrueType /BaseFont /BAAAAA+Helvetica >> endobj",
    "%%EOF",
  ].join("\n"));
  assert.equal(inspectPdfFontEmbedding(mixed).status, "mixed");
  assert.equal(inspectPdfFontEmbedding(mixed).embeddedFontCount, 1);
  assert.equal(inspectPdfFontEmbedding(mixed).unembeddedFontCount, 1);

  const unembedded = new TextEncoder().encode("%PDF-1.7\n1 0 obj << /Type /Font /Subtype /TrueType /BaseFont /AAAAAA+Georgia >> endobj\n%%EOF");
  assert.equal(inspectPdfFontEmbedding(unembedded).status, "unembedded");
  assert.equal(inspectPdfFontEmbedding(new TextEncoder().encode("%PDF-1.7\n%%EOF")).status, "unknown");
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
