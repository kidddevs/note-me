const test = require("node:test");
const assert = require("node:assert/strict");
const { isBooksNotesAction } = require("./.compiled/src/lib/workspaceActions.js");

test("Books Notes actions accept templates, imports and export-all", () => {
  assert.equal(isBooksNotesAction({ type: "template", template: "daily" }), true);
  assert.equal(isBooksNotesAction({ type: "import-files", paths: ["/tmp/story.md"] }), true);
  assert.equal(isBooksNotesAction({ type: "import-files" }), true);
  assert.equal(isBooksNotesAction({ type: "export-all" }), true);
});

test("Books Notes actions reject malformed event payloads", () => {
  assert.equal(isBooksNotesAction({ type: "template", template: "weekly" }), false);
  assert.equal(isBooksNotesAction({ type: "import-files", paths: ["/tmp/story.md", 42] }), false);
  assert.equal(isBooksNotesAction({ type: "unknown" }), false);
  assert.equal(isBooksNotesAction(null), false);
});
