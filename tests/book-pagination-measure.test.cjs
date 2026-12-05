const test = require("node:test");
const assert = require("node:assert/strict");
const {
  paginationPageNumber,
  paginationSectionRange,
  paginationSectionRanges,
  saveBookPaginationMeasurement,
  readBookPaginationMeasurement,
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

test("browser measurements stay scoped to the manuscript edition and proof choices", () => {
  const previousWindow = global.window;
  const values = new Map();
  global.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  };
  const book = { id: 42, title: "Measured edition", updated_at: "2026-11-30" };
  const chapters = [{
    id: 7,
    title: "North light",
    content: "Measured copy.",
    position: 1,
    chapter_kind: "feature",
    toc_include: true,
    toc_heading_exclusions: [],
    layout_json: "{}",
  }];

  try {
    const saved = saveBookPaginationMeasurement(book, chapters, {
      interiorPageCount: 7,
      includesCover: true,
      includesContents: true,
      sections: [{ id: "chapter:7", startPage: 2, endPage: 7 }],
    });
    assert.equal(saved.interiorPageCount, 7);
    assert.equal(saved.engineVersion, 2);
    assert.equal(readBookPaginationMeasurement(book, chapters)?.interiorPageCount, 7);
    assert.equal(readBookPaginationMeasurement(book, chapters, { includesCover: false }), null);
    assert.equal(readBookPaginationMeasurement({ ...book, updated_at: "2026-12-01" }, chapters), null);
    const key = Array.from(values.keys())[0];
    values.set(key, JSON.stringify({ ...saved, engineVersion: 1 }));
    assert.equal(readBookPaginationMeasurement(book, chapters), null);
  } finally {
    if (previousWindow === undefined) delete global.window;
    else global.window = previousWindow;
  }
});
