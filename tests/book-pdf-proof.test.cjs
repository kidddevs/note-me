const test = require("node:test");
const assert = require("node:assert/strict");
const { inspectPdfProof, pdfPageParity } = require("./.compiled/src/lib/bookPdfProof.js");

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
