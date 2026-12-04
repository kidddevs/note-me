const test = require("node:test");
const assert = require("node:assert/strict");
const {
  BOOK_TEMPLATES,
  bookTemplate,
  bookTemplateInput,
  bookTemplateLayout,
  bookTemplateSections,
  bookTemplateForBook,
  defaultBookTemplateSectionIds,
  suggestedBookTemplateSections,
  selectedBookTemplateSections,
} = require("./.compiled/src/lib/bookTemplates.js");
const { CHAPTER_KIND_OPTIONS, chapterIsOpeningPage, chapterIsHalfTitlePage, chapterIsTitlePage } = require("./.compiled/src/lib/chapterKinds.js");
const { parseBookLayout } = require("./.compiled/src/lib/bookLayout.js");
const { orderBookChapters } = require("./.compiled/src/lib/bookToc.js");
const { bookHtml } = require("./.compiled/src/lib/bookPublishing.js");
const { parseMarkdownBookFile } = require("./.compiled/src/lib/bookMarkdownImport.js");
const { parseImportBookFolder, parseImportBookFolders, parseImportDocument, parseNotesWorkspaceDocuments } = require("./.compiled/src/lib/bookImport.js");
const { compareImportedSections, defaultImportDestination } = require("./.compiled/src/lib/bookImportPlan.js");
const { strToU8, zipSync } = require("fflate");

function bookFromInput(input) {
  return {
    id: 1,
    title: input.title,
    subtitle: input.subtitle,
    author: input.author,
    description: input.description,
    genre: input.genre,
    status: input.status,
    trim_size: input.trimSize,
    font_family: input.fontFamily,
    font_size: input.fontSize,
    line_height: input.lineHeight,
    paragraph_spacing: input.paragraphSpacing,
    margin: input.margin,
    word_goal: input.wordGoal,
    cover_color: input.coverColor,
    dedication: input.dedication,
    epigraph: input.epigraph,
    copyright_text: input.copyrightText,
    acknowledgements: input.acknowledgements,
    toc_enabled: input.tocEnabled,
    toc_title: input.tocTitle,
    toc_depth: input.tocDepth,
    toc_include_front_matter: input.tocIncludeFrontMatter,
    toc_include_back_matter: input.tocIncludeBackMatter,
    layout_json: input.layoutJson,
    created_at: "",
    updated_at: "",
  };
}

function chaptersForTemplate(template) {
  return template.chapters.map((chapter, index) => ({
    id: index + 1,
    book_id: 1,
    chapter_kind: chapter.kind,
    title: chapter.title,
    content: chapter.content,
    position: index,
    toc_include: true,
    toc_heading_exclusions: [],
    created_at: "",
    updated_at: "",
  }));
}

test("every starter template uses the shared section vocabulary", () => {
  const validKinds = new Set(CHAPTER_KIND_OPTIONS.map((option) => option.value));
  assert.ok(BOOK_TEMPLATES.length >= 6);
  for (const template of BOOK_TEMPLATES) {
    assert.ok(template.chapters.length > 0, `${template.id} should seed at least one section`);
    for (const chapter of template.chapters) {
      assert.ok(validKinds.has(chapter.kind), `${template.id} uses an unknown section kind: ${chapter.kind}`);
      assert.ok(chapter.title.trim().length > 0, `${template.id} chapter should have a title`);
    }
  }
});

test("starter templates expose genre-aware core and optional section plans", () => {
  const novel = bookTemplate("novel");
  const novelSections = bookTemplateSections(novel);
  const novelDefaults = selectedBookTemplateSections(novel).map((section) => section.kind);
  assert.deepEqual(novelDefaults, ["title_page", "copyright", "chapter"]);
  assert.ok(novelSections.find((section) => section.kind === "prologue")?.optional);
  assert.ok(novelSections.find((section) => section.kind === "epilogue")?.optional);
  assert.ok(novelSections.find((section) => section.kind === "extras")?.optional);

  const nonfiction = bookTemplate("nonfiction");
  assert.deepEqual(selectedBookTemplateSections(nonfiction).map((section) => section.kind), ["title_page", "copyright", "introduction", "chapter"]);

  const prologue = novelSections.find((section) => section.kind === "prologue");
  const copyright = novelSections.find((section) => section.kind === "copyright");
  assert.ok(prologue);
  assert.ok(copyright);
  assert.deepEqual(selectedBookTemplateSections(novel, [copyright.id, prologue.id]).map((section) => section.kind), ["title_page", "copyright", "prologue", "chapter"]);
  assert.deepEqual(defaultBookTemplateSectionIds(novel), novelSections.filter((section) => section.defaultEnabled).map((section) => section.id));
});

test("template section ids are stable and unique within every starter", () => {
  for (const template of BOOK_TEMPLATES) {
    const sections = bookTemplateSections(template);
    assert.equal(new Set(sections.map((section) => section.id)).size, sections.length, `${template.id} section ids should be unique`);
    for (const section of sections.filter((item) => item.optional)) {
      assert.ok(section.description?.trim(), `${template.id} optional ${section.kind} should explain its purpose`);
    }
  }
});

test("genre plans can restore optional sections after a writer removes them", () => {
  const novelPlan = bookTemplateForBook({ genre: "Literary fiction" });
  assert.equal(novelPlan.id, "novel");
  const suggestions = suggestedBookTemplateSections({ genre: "Literary fiction" }, [{ title: "Untitled novel" }]);
  assert.ok(suggestions);
  assert.ok(suggestions.sections.some((section) => section.kind === "prologue"));
  assert.ok(suggestions.sections.some((section) => section.kind === "epilogue"));
  assert.equal(bookTemplateForBook({ genre: "Nonfiction" }).id, "nonfiction");
  assert.equal(bookTemplateForBook({ genre: "Independent magazine" }).id, "magazine");
  assert.equal(bookTemplateForBook({ genre: "Cookbook" }).id, "recipe-book");
  assert.equal(bookTemplateForBook({ genre: "Unknown format" }), null);
});

test("the magazine template starts with a cover, masthead, editorial and feature", () => {
  const magazine = bookTemplate("magazine");
  const kinds = magazine.chapters.map((chapter) => chapter.kind);
  assert.deepEqual(kinds.slice(0, 3), ["cover", "masthead", "editorial"]);
  assert.ok(kinds.includes("feature"));
  assert.ok(kinds.includes("department"));
  assert.ok(kinds.includes("colophon"));
  assert.equal(magazine.chapters[0].pageMaster, "cover");
  assert.equal(magazine.chapters.find((chapter) => chapter.kind === "feature").pageMaster, "feature");
  assert.equal(magazine.chapters.find((chapter) => chapter.kind === "department").pageMaster, "department");
  assert.equal(magazine.trimSize, "8.5x11");
  assert.equal(magazine.presetId, "magazine");
});

test("editorial presets carry magazine paragraph styles into the serialized layout", () => {
  const magazine = bookTemplate("magazine");
  const input = bookTemplateInput(magazine, "Field Notes");
  assert.equal(input.title, "Field Notes");
  assert.equal(input.trimSize, "8.5x11");
  assert.equal(input.tocTitle, "In this issue");
  const layout = parseBookLayout(input.layoutJson);
  const styleIds = new Set(layout.paragraphStyles.map((style) => style.id));
  for (const id of ["editorial-kicker", "editorial-standfirst", "editorial-byline", "editorial-folio", "editorial-cover-line"]) {
    assert.ok(styleIds.has(id), `magazine template should include ${id}`);
  }
  assert.equal(layout.typography.paragraph.fontFamily, "serif");
  assert.equal(layout.typography.paragraph.fontSize, 10.5);
  assert.equal(layout.accentColor, "#b04a31");
  assert.equal(layout.pageMargins.top, 0.55);
  assert.equal(layout.publication.issue, "04");
  assert.equal(layout.publication.season, "Summer");
});

test("opening pages sort before story and closing sections in every template", () => {
  for (const template of BOOK_TEMPLATES) {
    const chapters = template.chapters.map((chapter, index) => ({
      id: index + 1,
      book_id: 1,
      chapter_kind: chapter.kind,
      title: chapter.title,
      content: chapter.content,
      position: index,
      toc_include: true,
      toc_heading_exclusions: [],
      created_at: "",
      updated_at: "",
    }));
    const ordered = orderBookChapters(chapters);
    const groups = ordered.map((chapter) => CHAPTER_KIND_OPTIONS.find((option) => option.value === chapter.chapter_kind).group);
    const rank = { front: 0, story: 1, back: 2 };
    const sorted = groups.every((group, index) => index === 0 || rank[groups[index - 1]] <= rank[group]);
    assert.ok(sorted, `${template.id} should sort front, story, back`);
  }
});

test("covers behave like title pages for opening-page detection", () => {
  assert.equal(chapterIsOpeningPage("cover"), true);
  assert.equal(chapterIsOpeningPage("title_page"), true);
  assert.equal(chapterIsOpeningPage("half_title"), true);
  assert.equal(chapterIsHalfTitlePage("half_title"), true);
  assert.equal(chapterIsTitlePage("half_title"), false);
  assert.equal(chapterIsOpeningPage("feature"), false);
  assert.ok(bookTemplateLayout(bookTemplate("photo-book")).typography);
});

test("a magazine template exports a cover-led issue with editorial CSS", () => {
  const template = bookTemplate("magazine");
  const input = bookTemplateInput(template, "Field Notes");
  const html = bookHtml(bookFromInput(input), chaptersForTemplate(template));
  assert.match(html, /@page \{ size: 8\.5in 11in/);
  assert.match(html, /The Slow Issue/);
  assert.match(html, /Masthead/);
  assert.match(html, /book-style-editorial-kicker/);
  assert.match(html, /--document-accent: #b04a31/);
  assert.match(html, /class="title-page book-page-1"/);
});

test("single Markdown imports expose safe metadata, sections, and explicit transformations", () => {
  const imported = parseMarkdownBookFile("north-light.md", `---
title: North light
author: Etuge Anselm E.
genre: Literary fiction
trim-size: 5x8
---

# North light

## Prologue

The seam remembers.

## Chapter 1

The coast remembers.`);
  assert.equal(imported.sourceKind, "file");
  assert.equal(imported.input.title, "North light");
  assert.equal(imported.input.author, "Etuge Anselm E.");
  assert.equal(imported.input.trimSize, "5x8");
  assert.deepEqual(imported.sections.map((section) => [section.title, section.chapterKind]), [["Prologue", "prologue"], ["Chapter 1", "chapter"]]);
  assert.match(imported.sections[0].content, /The seam remembers/);
  assert.ok(imported.transformations.some((item) => /YAML front matter/i.test(item)));
  assert.ok(imported.transformations.some((item) => /H2\/H3/i.test(item)));
  assert.ok(imported.transformations.some((item) => /authored prose/i.test(item)));
});

test("multiple-book folders accept more than five generic book directories", () => {
  const imported = parseImportBookFolder({
    folderName: "book-6-afterlight",
    files: [
      { name: "01-opening.md", content: "# Afterlight\n\n## Opening\n\nThe first page." },
      { name: "02-chapter.md", content: "## Chapter 1\n\nThe next page." },
    ],
  });
  assert.equal(imported.sourceKind, "multiple-folder");
  assert.equal(imported.input.title, "Afterlight");
  assert.deepEqual(imported.sections.map((section) => section.title), ["Opening", "Chapter 1"]);
  assert.ok(imported.transformations.some((item) => /Combined 2 Markdown documents/i.test(item)));
});

test("multiple-book folders treat series-shaped demo files as ordinary manuscripts", () => {
  const front = "# Front Matter\n\n---\n\n## Afterlight\n\n---\n\nCopyright 2026.\n\n---\n\nFor the people who keep the light.\n\n---\n\nA line to carry forward.";
  const back = "# Back Matter — Afterlight\n\n## About the author\n\nA short biography.";
  const imported = parseImportBookFolder({
    folderName: "Afterlight manuscript",
    files: [
      { name: "00-front-matter.md", content: front },
      { name: "01-chapter.md", content: "## Chapter 1\n\nThe first scene." },
      { name: "99-back-matter.md", content: back },
    ],
  });
  assert.equal(imported.sourceKind, "multiple-folder");
  assert.equal(imported.input.title, "Afterlight manuscript");
  assert.equal(imported.input.subtitle, "");
  assert.ok(imported.transformations.some((item) => /Combined 3 Markdown documents/i.test(item)));
});

test("multiple-book folders accept real-world child names without a demo prefix", () => {
  const imported = parseImportBookFolders([
    { folderName: "The river atlas", files: [{ name: "draft.md", content: "# The river atlas\n\n## Chapter 1\n\nA map begins." }] },
    { folderName: "Notes to self", files: [{ name: "manuscript.txt", content: "An unheaded draft." }] },
  ]);
  assert.deepEqual(imported.map((book) => book.input.title), ["Notes to self", "The river atlas"]);
  assert.deepEqual(imported.map((book) => book.sourceKind), ["multiple-folder", "multiple-folder"]);
});

test("multiple-book folder parsing returns every numbered child in natural order", () => {
  const imported = parseImportBookFolders([
    { folderName: "book-10-last-light", files: [{ name: "manuscript.md", content: "# Last light\n\n## Chapter 10\n\nThe tenth scene." }] },
    { folderName: "book-2-second-light", files: [{ name: "manuscript.md", content: "# Second light\n\n## Chapter 2\n\nThe second scene." }] },
    { folderName: "book-1-first-light", files: [{ name: "manuscript.md", content: "# First light\n\n## Chapter 1\n\nThe first scene." }] },
  ]);
  assert.deepEqual(imported.map((book) => book.input.title), ["First light", "Second light", "Last light"]);
  assert.equal(imported.length, 3);
});

test("multiple-book folders keep a usable title when the folder is named only book-1", () => {
  const imported = parseImportBookFolder({
    folderName: "book-1",
    files: [
      { name: "00-front-matter.md", content: "Introductory material." },
      { name: "01-chapter.md", content: "## Chapter 1\n\nThe first scene." },
    ],
  });
  assert.equal(imported.input.title, "Book 1");
  assert.deepEqual(imported.sections.map((section) => section.title), ["00 Front Matter", "Chapter 1"]);
});

test("Notes workspace imports keep each selected Note as a separate manuscript", () => {
  const imported = parseNotesWorkspaceDocuments([
    { id: 41, title: "Field notes", content: "# Field notes\n\n## Opening\n\nA seam remembers.\n\n## Chapter 1\n\nThe first page." },
    { id: 42, title: "Loose draft", content: "A standalone draft from the Notes workspace." },
  ]);
  assert.deepEqual(imported.map((book) => book.input.title), ["Field notes", "Loose draft"]);
  assert.deepEqual(imported.map((book) => book.sourceKind), ["notes", "notes"]);
  assert.deepEqual(imported.map((book) => book.sourcePath), ["note:41", "note:42"]);
  assert.deepEqual(imported[0].sections.map((section) => section.title), ["Opening", "Chapter 1"]);
  assert.equal(imported[1].sections[0].title, "Loose draft");
  assert.ok(imported[0].transformations.some((item) => /Notes workspace/i.test(item)));
});

test("import planning defaults to create or detected update and exposes section diffs", () => {
  const imported = parseNotesWorkspaceDocuments([{ id: 51, title: "River atlas", content: "## Opening\n\nNew opening.\n\n## Chapter 1\n\nChanged scene.\n\n## Chapter 2\n\nNew scene." }])[0];
  const existingBook = { id: 7, title: "River atlas" };
  assert.deepEqual(defaultImportDestination(imported, [existingBook]), { kind: "update", bookId: 7 });
  assert.deepEqual(defaultImportDestination(imported, []), { kind: "create" });
  const comparison = compareImportedSections(imported, [
    { id: 1, title: "Opening", chapter_kind: "chapter", content: "Old opening.", toc_include: true },
    { id: 2, title: "Chapter 1", chapter_kind: "chapter", content: "Changed scene.", toc_include: true },
    { id: 3, title: "Author note", chapter_kind: "extras", content: "Keep me.", toc_include: false },
  ]);
  assert.deepEqual(comparison.added, ["Chapter 2"]);
  assert.deepEqual(comparison.changed, ["Opening"]);
  assert.deepEqual(comparison.unchanged, ["Chapter 1"]);
  assert.deepEqual(comparison.preserved, ["Author note"]);
});

test("Import Studio extracts headings from Word documents without writing a file", () => {
  const docx = zipSync({
    "word/document.xml": strToU8("<w:document xmlns:w='x'><w:body><w:p><w:pPr><w:pStyle w:val='Heading1'/></w:pPr><w:r><w:t>Portable draft</w:t></w:r></w:p><w:p><w:r><w:t>The first paragraph.</w:t></w:r></w:p><w:p><w:pPr><w:pStyle w:val='Heading2'/></w:pPr><w:r><w:t>Chapter 1</w:t></w:r></w:p><w:p><w:r><w:t>The second paragraph.</w:t></w:r></w:p></w:body></w:document>"),
  });
  const imported = parseImportDocument({ name: "portable.docx", content: docx });
  assert.equal(imported.input.title, "Portable draft");
  assert.deepEqual(imported.sections.map((section) => section.title), ["Introduction", "Chapter 1"]);
  assert.match(imported.sections[1].content, /The second paragraph/);
  assert.ok(imported.transformations.some((item) => /Word document/i.test(item)));
});
