const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { zipSync, strToU8 } = require("fflate");
const { parseImportDocument, parseImportBookFolder, parseImportBookFolders, parseNotesWorkspaceDocuments } = require("./.compiled/src/lib/bookImport.js");
const { compareImportedSections, defaultImportDestination, importPlanError } = require("./.compiled/src/lib/bookImportPlan.js");

const dom = new JSDOM();
global.DOMParser = dom.window.DOMParser;

test("all sources give short drafts a native-valid word goal without changing prose counts", () => {
  const sources = [
    parseImportDocument({ name: "draft.md", content: "Two words." }),
    parseImportDocument({ name: "draft.txt", content: "Two words." }),
    parseImportDocument({ name: "draft.html", content: "<p>Two words.</p>" }),
    parseNotesWorkspaceDocuments([{ id: 1, title: "Draft", content: "Two words." }])[0],
    parseImportBookFolder({ folderName: "Draft", files: [{ name: "draft.md", content: "Two words." }] }),
  ];
  for (const source of sources) {
    assert.equal(source.input.wordGoal, 100);
    assert.ok(source.wordCount < 100);
    assert.match(source.sections[0].content, /Two words/);
  }
});

test("plain text stays one literal section while HTML retains document structure", () => {
  const text = parseImportDocument({ name: "literal.txt", content: "# A literal heading\n\n## Still literal\n\n*not emphasis*" });
  assert.equal(text.sections.length, 1);
  assert.match(text.sections[0].content, /\\# A literal heading/);
  assert.match(text.sections[0].content, /\\\*not emphasis\\\*/);
  const html = parseImportDocument({ name: "portable.html", content: "<h1>Portable</h1><h2>Opening</h2><p><strong>Bold</strong> and <em>italic</em>, <a href='https://example.com'>a link</a>.</p>" });
  assert.equal(html.input.title, "Portable");
  assert.equal(html.sections[0].title, "Opening");
  assert.match(html.sections[0].content, /\*\*Bold\*\*/);
  assert.match(html.sections[0].content, /\[a link\]\(https:\/\/example.com\)/);
});

test("Word intake preserves common writing structures and embedded images", () => {
  const xml = `<w:document xmlns:w="word" xmlns:r="rel" xmlns:a="drawing"><w:body>
    <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Portable draft</w:t></w:r></w:p>
    <w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>Opening</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Bold words</w:t></w:r><w:r><w:t xml:space="preserve"> and </w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>italic</w:t></w:r><w:hyperlink r:id="link"><w:r><w:t>Website</w:t></w:r></w:hyperlink></w:p>
    <w:p><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>First item</w:t></w:r></w:p>
    <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Item</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Value</w:t></w:r></w:p></w:tc></w:tr><w:tr><w:tc><w:p><w:r><w:t>One</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Two</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
    <w:p><w:r><w:drawing><a:blip r:embed="image"/></w:drawing></w:r></w:p>
    <w:del><w:p><w:r><w:t>Deleted prose</w:t></w:r></w:p></w:del>
    </w:body></w:document>`;
  const bytes = zipSync({
    "word/document.xml": strToU8(xml),
    "word/_rels/document.xml.rels": strToU8('<Relationships xmlns="rels"><Relationship Id="link" Target="https://example.com" TargetMode="External"/><Relationship Id="image" Target="media/image.png"/></Relationships>'),
    "word/numbering.xml": strToU8('<w:numbering xmlns:w="word"><w:abstractNum w:abstractNumId="0"><w:lvl><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>'),
    "word/media/image.png": new Uint8Array([137, 80, 78, 71]),
  });
  const parsed = parseImportDocument({ name: "draft.docx", content: bytes });
  const content = parsed.sections[0].content;
  assert.match(content, /\*\*Bold words\*\*/);
  assert.match(content, /\*italic\*/);
  assert.match(content, /\[Website\]\(https:\/\/example.com\)/);
  assert.match(content, /1\. First item/);
  assert.match(content, /\| Item \| Value \|/);
  assert.match(content, /data:image\/png;base64,/);
  assert.doesNotMatch(content, /Deleted prose/);
  assert.throws(() => parseImportDocument({ name: "bad.docx", content: zipSync({ "word/document.xml": strToU8("<broken>") }) }), /invalid XML/);
});

test("comparison consumes repeated titles once and Insert never reports replacements", () => {
  const imported = parseNotesWorkspaceDocuments([{ id: 1, title: "Draft", content: "## Scene\n\nNew first\n\n## Scene\n\nSecond\n\n## Scene\n\nThird" }])[0];
  const existing = [{ id: 1, title: "Scene", chapter_kind: "chapter", content: "First", toc_include: true }, { id: 2, title: "Scene", chapter_kind: "chapter", content: "Second", toc_include: true }];
  const update = compareImportedSections(imported, existing);
  assert.equal(update.changed.length, 1); assert.equal(update.unchanged.length, 1); assert.equal(update.added.length, 1);
  assert.equal(update.details[0].before, "First");
  const insert = compareImportedSections(imported, existing, "insert");
  assert.equal(insert.added.length, 3); assert.equal(insert.changed.length, 0); assert.equal(insert.preserved.length, 2);
});

test("ambiguous title matches and conflicting destinations require explicit review", () => {
  const imported = parseNotesWorkspaceDocuments([{ id: 1, title: "Draft", content: "Text." }])[0];
  const books = [{ id: 1, title: "Draft" }, { id: 2, title: "Draft" }];
  assert.deepEqual(defaultImportDestination(imported, books), { kind: "create" });
  assert.match(importPlanError([imported, imported], [{ kind: "update", bookId: 1 }, { kind: "update", bookId: 1 }], books), /Multiple sources/);
  assert.equal(importPlanError([imported, imported], [{ kind: "insert", bookId: 1 }, { kind: "insert", bookId: 1 }], books), null);
  assert.match(importPlanError([imported, imported], [{ kind: "insert", bookId: 1 }, { kind: "update", bookId: 1 }], books), /Multiple sources/);
  assert.match(importPlanError([imported], [{ kind: "insert", bookId: 3 }], books), /Choose an existing/);
  assert.throws(() => parseImportBookFolder({ folderName: "Empty", files: [] }), /supported manuscript/);
  assert.throws(() => parseImportBookFolders([]), /one or more/);
});
