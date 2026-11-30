const test = require("node:test");
const assert = require("node:assert/strict");
const {
  paginationPageNumber,
  paginationSectionRange,
  paginationSectionRanges,
} = require("./.compiled/src/lib/bookPaginationMeasure.js");

const geometry = { pageLeft: 100, pageWidth: 600 };

test("browser pagination maps column fragments to one-based page numbers", () => {
  assert.equal(paginationPageNumber({ left: 100, width: 600, height: 40 }, geometry), 1);
  assert.equal(paginationPageNumber({ left: 700.2, width: 600, height: 40 }, geometry), 2);
  assert.equal(paginationPageNumber({ left: 1300, width: 600, height: 40 }, geometry), 3);
  assert.equal(paginationPageNumber({ left: 1300, width: 0, height: 40 }, geometry), null);
});

test("browser pagination collapses a fragmented section to its first and last page", () => {
  assert.deepEqual(
    paginationSectionRange("chapter:12", [
      { left: 100, width: 600, height: 840 },
      { left: 700, width: 600, height: 840 },
      { left: 1300, width: 600, height: 240 },
    ], geometry),
    { id: "chapter:12", startPage: 1, endPage: 3 },
  );
  assert.equal(paginationSectionRange("empty", [], geometry), null);
});

test("browser pagination preserves section order and skips invalid fragments", () => {
  assert.deepEqual(
    paginationSectionRanges([
      ["matter:title-page", [{ left: 100, width: 600, height: 840 }]],
      ["contents", [{ left: 700, width: 600, height: 640 }]],
      ["chapter:12", [{ left: 1300, width: 600, height: 0 }, { left: 1900, width: 600, height: 240 }]],
      ["missing", []],
    ], geometry),
    [
      { id: "matter:title-page", startPage: 1, endPage: 1 },
      { id: "contents", startPage: 2, endPage: 2 },
      { id: "chapter:12", startPage: 4, endPage: 4 },
    ],
  );
});
