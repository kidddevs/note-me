const test = require("node:test");
const assert = require("node:assert/strict");
const { interiorPageCount, readBookPaginationProof, saveBookPaginationProof } = require("./.compiled/src/lib/bookPaginationProof.js");

function manuscript() {
  return {
    id: 42,
    title: "North Light",
    author: "A. Writer",
    layout_json: "{}",
  };
}

function chapters() {
  return [{
    id: 7,
    title: "The coast remembers",
    content: "A short reader-facing section.",
    position: 0,
    chapter_kind: "chapter",
    toc_include: true,
    toc_heading_exclusions: "",
    layout_json: "{}",
  }];
}

function withLocalStorage(run) {
  const previousWindow = globalThis.window;
  const values = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
  };
  try {
    return run();
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
}

test("interior page counts exclude only an optional full-wrap cover", () => {
  assert.equal(interiorPageCount(12, true), 11);
  assert.equal(interiorPageCount(12, false), 12);
  assert.equal(interiorPageCount(1, true), 0);
});

test("pagination proofs round-trip locally and reject stale manuscript or edition state", () => {
  withLocalStorage(() => {
    const book = manuscript();
    const sectionList = chapters();
    const proof = saveBookPaginationProof(book, sectionList, {
      filename: "North Light.pdf",
      bytes: 2048,
      totalPageCount: 12,
      includesCover: true,
      includesContents: true,
      pageSizes: [{ widthPoints: 432, heightPoints: 648 }],
      fontEmbedding: { status: "embedded", fontCount: 2, embeddedFontCount: 2, unembeddedFontCount: 0, families: ["Georgia"] },
      pageContent: { status: "complete", pageCount: 1, contentPageCount: 1, resourcesPageCount: 1 },
    });

    assert.equal(proof.totalPageCount, 12);
    assert.equal(proof.interiorPageCount, 11);
    assert.deepEqual(proof.pageSizes, [{ widthPoints: 432, heightPoints: 648 }]);
    assert.deepEqual(proof.fontEmbedding, { status: "embedded", fontCount: 2, embeddedFontCount: 2, unembeddedFontCount: 0, families: ["Georgia"] });
    assert.deepEqual(proof.pageContent, { status: "complete", pageCount: 1, contentPageCount: 1, resourcesPageCount: 1 });
    assert.deepEqual(readBookPaginationProof(book, sectionList, { includesCover: true, includesContents: true }).pageSizes, [{ widthPoints: 432, heightPoints: 648 }]);
    assert.equal(readBookPaginationProof(book, sectionList, { includesCover: false }), null);
    assert.equal(readBookPaginationProof(book, [{ ...sectionList[0], content: "Edited after the proof." }]), null);
  });
});

test("saving remains usable without browser storage while reading stays fail-closed", () => {
  const previousWindow = globalThis.window;
  delete globalThis.window;
  try {
    const proof = saveBookPaginationProof(manuscript(), chapters(), {
      filename: "memory-only.pdf",
      bytes: 128,
      totalPageCount: 8,
      includesCover: false,
      includesContents: false,
    });
    assert.equal(proof.interiorPageCount, 8);
    assert.equal(readBookPaginationProof(manuscript(), chapters()), null);
  } finally {
    if (previousWindow !== undefined) globalThis.window = previousWindow;
  }
});
