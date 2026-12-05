const test = require("node:test");
const assert = require("node:assert/strict");
const { noteMarkdownExportFiles } = require("./.compiled/src/lib/noteMarkdownExport.js");

const note = (id, title, extra = {}) => ({ id, title, content: "**A thought**\n\nAnother paragraph.", created_at: "2026-12-01", updated_at: "2026-12-05", trashed: false, ...extra });

test("Notes Markdown exports retain identically named notes, deduplicate ids and exclude Trash", () => {
  const files = noteMarkdownExportFiles([note(1, "Draft"), note(2, "Draft"), note(3, "Research", { archived: true }), note(1, "Draft"), note(4, "Deleted", { trashed: true })]);
  assert.equal(files.length, 3);
  assert.equal(new Set(files.map(file => file.filename.toLowerCase())).size, 3);
  assert.match(files[0].content, /^# Draft\n\n\*\*A thought\*\*/);
  assert.match(files[0].content, /Created 2026-12-01 · Updated 2026-12-05/);
});

test("Notes exports produce bounded, portable filenames without changing manuscript text", () => {
  const files = noteMarkdownExportFiles([note(1, '../CON/:bad\u0000?'), note(2, '  '), note(3, 'Écriture '.repeat(100)), note(4, '📚'.repeat(100))]);
  for (const file of files) {
    assert.ok(file.filename.startsWith('NoteMe-'));
    assert.ok(Buffer.byteLength(file.filename) <= 210);
    assert.doesNotMatch(file.filename, /\ufffd/);
    assert.doesNotMatch(file.filename, /[\\/:*?"<>|\u0000-\u001f]/);
    assert.ok(file.filename.endsWith('.md'));
  }
  assert.match(files[1].content, /^# Untitled/);
  assert.match(files[2].content, /^# Écriture/);
});
