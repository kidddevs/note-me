const test = require("node:test");
const assert = require("node:assert/strict");
const { unzipSync } = require("fflate");
const { buildCoverPackageZip, coverPdfProofText, coverPreflightText, coverSpecsText } = require("./.compiled/src/lib/bookCoverPackage.js");

const book = { title: "The Quiet Hour", author: "Amelia Hart", trim_size: "6x9" };
const cover = {
  pageCount: 320,
  paperStock: "cream-60",
  spineWidthOverride: 0,
  bleed: 0.125,
  isbn: "978-0-306-40615-7",
  publisher: "Quiet Press",
};

test("spec sheet captures print, colour, and handoff details", () => {
  const text = coverSpecsText(book, cover, { pdfx: true });
  assert.match(text, /The Quiet Hour/);
  assert.match(text, /Amelia Hart/);
  assert.match(text, /Spine width\s+0\.8 in/);
  assert.match(text, /Cream 60#/);
  assert.match(text, /PDF\/X-4/);
  assert.match(text, /978-0-306-40615-7/);
  assert.match(text, /Cover Studio/);
  assert.match(text, /PREFLIGHT/);
  assert.match(text, /errors · \d+ warnings/);
  assert.match(text, /preflight\.txt/);
});

test("spec sheet and proof report capture generated PDF validation", () => {
  const proof = {
    filename: "quiet-hour-full-wrap-print.pdf",
    bytes: 123456,
    pageCount: 1,
    version: "1.6",
    expectedPdfx: true,
    hasMediaBox: true,
    hasTrimBox: true,
    hasBleedBox: true,
    hasArtBox: true,
    hasOutputIntent: true,
    hasPdfxInfo: true,
    hasPdfxXmp: true,
    valid: true,
    issues: [],
  };
  const specs = coverSpecsText(book, cover, { pdfx: true, pdfProof: proof });
  assert.match(specs, /PDF PROOF/);
  assert.match(specs, /Verified\s+1 page · 123,456 bytes/);
  assert.match(specs, /printer's PDF\/X preflight/);

  const report = coverPdfProofText(proof);
  assert.match(report, /Status\s+VERIFIED/);
  assert.match(report, /quiet-hour-full-wrap-print\.pdf/);
  assert.match(report, /PDF\/X geometry\s+trim · bleed · art boxes present/);
  assert.match(report, /Output intent\s+sRGB \+ markers present/);
  assert.match(coverPdfProofText(null), /Status\s+FAILED/);
});

test("preflight report records the production output profile", () => {
  const text = coverPreflightText(book, { ...cover, doc: { layers: [], groups: [], guides: [], palette: [], background: { type: "solid", color: "#ffffff", gradient: { type: "linear", angle: 0, stops: [] } } } }, { dpi: 150, pdfx: true, marks: false });
  assert.match(text, /\[WARNING\] Print resolution/);
  assert.match(text, /150 DPI is suitable for a proof/);
  assert.match(text, /\[WARNING\] Printer marks/);
  assert.match(text, /\[PASS\] PDF profile/);
});

test("preflight report lists findings by severity with counts", () => {
  const text = coverPreflightText(book, { ...cover, doc: { layers: [], groups: [], guides: [], palette: [], background: { type: "solid", color: "#ffffff", gradient: { type: "linear", angle: 0, stops: [] } } } });
  assert.match(text, /The Quiet Hour/);
  assert.match(text, /Amelia Hart/);
  assert.match(text, /Errors: \d+/);
  assert.match(text, /\[ERROR\] ISBN barcode/);
  assert.match(text, /\[WARNING\] Front title/);
  assert.match(text, /\[WARNING\] Cover inclusion/);
});

test("production ZIP contains named cover assets", () => {
  const zip = buildCoverPackageZip([
    { name: "front.png", bytes: new Uint8Array([1, 2, 3]) },
    { name: "specs.txt", bytes: new TextEncoder().encode("hello") },
  ]);
  const entries = unzipSync(zip);
  assert.ok(entries["cover/front.png"]);
  assert.deepEqual(Array.from(entries["cover/front.png"]), [1, 2, 3]);
  assert.equal(new TextDecoder().decode(entries["cover/specs.txt"]), "hello");
});

const { coverImageCreditsText } = require("./.compiled/src/lib/bookCoverPackage.js");
const { emptyCoverDocument, imageLayer } = require("./.compiled/src/lib/bookCoverDoc.js");

test("production image credits report covers visible sources and preserves private source notes", () => {
  const photo = (id, patch = {}) => imageLayer({ id, name: id, src: "data:image/png,secret-source", panel: "front", x: 0, y: 0, width: 1, height: 1, ...patch });
  const doc = { ...emptyCoverDocument(), backgroundImage: { src: "data:image/png,background", credit: "Background photographer", license: "Archive permission" }, groups: [{ id: "hidden-group", name: "Hidden", visible: false, locked: false, collapsed: false }], layers: [photo("Visible photo", { credit: "A & B", license: "Personal collection" }), photo("Uncredited"), photo("Hidden photo", { visible: false }), photo("Hidden by group", { groupId: "hidden-group" })] };
  const report = coverImageCreditsText(book, { ...cover, doc });
  assert.match(report, /Background photographer/);
  assert.match(report, /Archive permission/);
  assert.match(report, /Visible photo \(front\)/);
  assert.match(report, /A & B/);
  assert.match(report, /Personal collection/);
  assert.match(report, /Credit: Not supplied/);
  assert.doesNotMatch(report, /Hidden photo|Hidden by group|data:image/);
  assert.match(coverImageCreditsText(book, cover), /No image sources/);
});
