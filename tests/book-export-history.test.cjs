const test = require("node:test");
const assert = require("node:assert/strict");
const { clearBookExportHistory, readBookExportHistory, recordBookExport } = require("./.compiled/src/lib/bookExportHistory.js");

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
    return run(values);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
}

function receipt(filename, bytes, path = null) {
  return { filename, path, bytes };
}

test("export history stores newest file handoffs per manuscript and caps the trail", () => {
  withLocalStorage(() => {
    for (let index = 0; index < 10; index += 1) {
      recordBookExport(7, "html", receipt(`edition-${index}.html`, index * 10), `2026-11-${String(index + 1).padStart(2, "0")}T12:00:00.000Z`);
    }
    const history = readBookExportHistory(7);
    assert.equal(history.length, 8);
    assert.equal(history[0].filename, "edition-9.html");
    assert.equal(history.at(-1).filename, "edition-2.html");
    assert.equal(history.every((entry) => entry.format === "html"), true);
  });
});

test("export history rejects malformed stored entries and can be cleared", () => {
  withLocalStorage((values) => {
    values.set("note-me.books.export-history.8", JSON.stringify([
      { filename: "bad.html", format: "html" },
      { id: "good", format: "docx", filename: "book.docx", path: "/tmp/book.docx", bytes: 42, exportedAt: "2026-11-30T12:00:00.000Z" },
    ]));
    assert.deepEqual(readBookExportHistory(8).map((entry) => entry.filename), ["book.docx"]);
    clearBookExportHistory(8);
    assert.deepEqual(readBookExportHistory(8), []);
  });
});

test("export history remains usable when local storage is unavailable", () => {
  const previousWindow = globalThis.window;
  delete globalThis.window;
  try {
    const history = recordBookExport(9, "epub", receipt("book.epub", 128), "2026-11-30T12:00:00.000Z");
    assert.equal(history.length, 1);
    assert.equal(history[0].filename, "book.epub");
    assert.deepEqual(readBookExportHistory(9), []);
  } finally {
    if (previousWindow !== undefined) globalThis.window = previousWindow;
  }
});

