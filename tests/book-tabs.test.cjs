const { test, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { useBookTabs } = require("./.compiled/src/store/bookTabs.js");

afterEach(() => useBookTabs.getState().closeAllTabs());

test("returning to an active Library tab restores its library screen", () => {
  const library = useBookTabs.getState().openLibrary();
  useBookTabs.getState().setScreen(library.id, "import");
  const reopened = useBookTabs.getState().openLibrary();
  assert.equal(reopened.id, library.id);
  assert.equal(reopened.screen, "library");
  assert.equal(useBookTabs.getState().tabs.length, 1);
  assert.equal(useBookTabs.getState().tabs[0].screen, "library");
});

test("returning to Library preserves the manuscript tab and its last screen", () => {
  const library = useBookTabs.getState().openLibrary();
  const book = useBookTabs.getState().openBook(7, "Synthetic manuscript");
  useBookTabs.getState().setScreen(book.id, "cover");
  useBookTabs.getState().openLibrary();
  assert.equal(useBookTabs.getState().activeId, library.id);
  assert.equal(useBookTabs.getState().openBook(7).screen, "cover");
  assert.equal(useBookTabs.getState().tabs.length, 2);
});
