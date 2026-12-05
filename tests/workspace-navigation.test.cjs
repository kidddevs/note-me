const test = require("node:test");
const assert = require("node:assert/strict");
const { notesPanelForSelection, notesPanelSelection } = require("./.compiled/src/lib/workspaceNavigation.js");
const { useWorkspace } = require("./.compiled/src/store/workspace.js");
const { api } = require("./.compiled/src/lib/api.js");

test("Notes collection tabs resolve to their destination rail without inventing group ids", () => {
  assert.equal(notesPanelForSelection({ kind: "category" }), "categories");
  assert.equal(notesPanelForSelection({ kind: "tag" }), "tags");
  assert.equal(notesPanelForSelection({ kind: "search" }), "all");
  for (const kind of ["all", "favorites", "tasks", "archived", "trash"]) assert.equal(notesPanelForSelection({ kind }), kind);
  assert.equal(notesPanelSelection("categories", { kind: "all" }), null);
  assert.equal(notesPanelSelection("tags", { kind: "category", id: 3 }), null);
  assert.deepEqual(notesPanelSelection("categories", { kind: "category", id: 3 }), { kind: "category", id: 3 });
  assert.deepEqual(notesPanelSelection("tags", { kind: "tag", id: 4 }), { kind: "tag", id: 4 });
  assert.deepEqual(notesPanelSelection("favorites", { kind: "tag", id: 4 }), { kind: "favorites" });
});

test("opening the Books panel clears both collapse states and keeps each workspace's destination", async () => {
  const previous = api.setSetting;
  const writes = [];
  api.setSetting = async (...args) => { writes.push(args); };
  try {
    useWorkspace.setState({ booksSidebarCollapsed: true, booksSidebarAutoCollapsed: true, booksPanel: "workspace", notesPanel: "favorites" });
    useWorkspace.getState().setBooksPanel("sections");
    useWorkspace.getState().expandBooksSidebar();
    const state = useWorkspace.getState();
    assert.equal(state.booksSidebarCollapsed, false);
    assert.equal(state.booksSidebarAutoCollapsed, false);
    assert.equal(state.booksPanel, "sections");
    assert.equal(state.notesPanel, "favorites");
    assert.deepEqual(writes, [["ui.booksSidebarCollapsed", "0"]]);
  } finally { api.setSetting = previous; }
});
