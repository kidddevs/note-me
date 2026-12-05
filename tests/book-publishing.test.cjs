const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { unzipSync, strFromU8 } = require("fflate");
const {
  bookExportPayload,
  bookDocx,
  bookEpub,
  bookHtml,
  bookMarkdown,
  bookPrintHtml,
  bookText,
  canvasBlocks,
  canvasBlockInsertion,
  canvasTextSource,
  CANVAS_SOFT_BREAK,
  formatUpdated,
  imageMarkdown,
  markdownToHtml,
  manuscriptTitleHtml,
  paragraphStylesCss,
  typographyCss,
  restyleCanvasTextSource,
  richPresentationLeft,
  richAlignForLeft,
  alignedCanvasBox,
  wordCount,
  hasManuscriptContent,
  canvasParagraphBreak,
  chapterUsesFreeLayout,
  setChapterFreeLayout,
  EMPTY_CANVAS_PARAGRAPH,
  DEFAULT_RICH_PRESENTATION,
  fontCss,
  normalizeFontFamily,
  bookTrimDimensions,
  bookTrimAspectRatio,
  trimCssSize,
  openingSpreadPaginationCss,
  paginationBoundaryCss,
  paginationBreakRule,
} = require("./.compiled/src/lib/bookPublishing.js");
const { DEFAULT_BOOK_LAYOUT, DEFAULT_BOOK_TYPOGRAPHY, parseBookLayout, serializeBookLayout, sectionTitlePositionY, setSectionTitlePositionY, sectionTitleFrame, setSectionTitleFrame, preserveSectionTitleGeometry, hasSectionPageLayoutOverride } = require("./.compiled/src/lib/bookLayout.js");

test("title frames persist independently of typography and survive page-master changes", () => {
  const saved = setSectionTitleFrame('{"titlePositionY":12,"header":"custom"}', { x: 20, width: 60, height: 18 });
  assert.deepEqual(sectionTitleFrame(saved), { x: 20, width: 60, height: 18 });
  const reset = preserveSectionTitleGeometry("{}", saved);
  assert.equal(sectionTitlePositionY(reset), 12);
  assert.deepEqual(sectionTitleFrame(reset), { x: 20, width: 60, height: 18 });
  assert.equal(hasSectionPageLayoutOverride(reset), false);
  assert.deepEqual(sectionTitleFrame('{"titleFrame":{"x":90,"width":80,"height":-2}}'), { x: 80, width: 20, height: 4 });
  assert.deepEqual(sectionTitleFrame("broken"), { x: 0, width: 100 });
});

test("resetting inner text presentation keeps semantic content without applying frame geometry twice", () => {
  for (const prose of ["A paragraph with **emphasis**.", "## A heading", "> A quotation"]) {
    const source = canvasTextSource(prose, { ...DEFAULT_RICH_PRESENTATION, width: 45, x: 25, y: 10, height: 15 });
    const insideFrame = markdownToHtml(canvasTextSource(source, DEFAULT_RICH_PRESENTATION));
    assert.doesNotMatch(insideFrame, /(?:width|height|margin-left|position):/);
    assert.match(insideFrame, /book-(?:paragraph|heading-2|quote)/);
  }
});
const { fontAssetMatches } = require("./.compiled/src/lib/fontEmbedding.js");
const { canvasTextEdit } = require("./.compiled/src/lib/bookPublishing.js");
const { bookReaderSections } = require("./.compiled/src/lib/bookToc.js");

test("multi-paragraph canvas edits hand typing to the new frame without repeating pasted text", () => {
  const source = "## Heading\n\nOriginal paragraph.\n\nAn unchanged ending.";
  const original = canvasBlocks(source).find((block) => block.display === "Original paragraph.");
  const value = "First pasted paragraph.\n\nSecond **pasted** paragraph.";
  const pasted = canvasTextEdit(source, original, value, value.length);
  assert.equal(pasted.split, true);
  const last = canvasBlocks(pasted.content).find((block) => block.start === pasted.focus.start);
  assert.match(last.source, /Second \*\*pasted\*\* paragraph/);
  const continued = canvasTextEdit(pasted.content, last, "Second **pasted** paragraph. Continued.", 36);
  assert.equal((continued.content.match(/First pasted paragraph/g) || []).length, 1);
  assert.equal((continued.content.match(/Second \*\*pasted\*\* paragraph/g) || []).length, 1);
  assert.match(continued.content, /An unchanged ending\.$/);
  assert.match(continued.content, /^## Heading/);
});

test("contents placement and duplicate markers share one reader order across exports", async () => {
  const chapters = [
    chapter(31, "The title", "", "title_page", { toc_include: false }),
    chapter(32, "A preface", "Before the map.", "preface"),
    chapter(33, "A map marker", "Old marker text is retained in source.", "contents_page"),
    chapter(34, "Duplicate map marker", "", "contents_page"),
    chapter(35, "The main text", "## A subheading\n\nReading copy."),
  ];
  const manuscript = book({ dedication: "", epigraph: "", copyright_text: "", acknowledgements: "", layout_json: JSON.stringify({ contents: { placement: "section" } }) });
  assert.deepEqual(bookReaderSections(manuscript, chapters).map((section) => section.id), ["chapter:31", "chapter:32", "contents", "chapter:35"]);
  const ids = bookReaderSections(manuscript, chapters).map((section) => section.id);
  assert.equal(ids.filter((id) => id === "contents").length, 1);
  assert.ok(ids.indexOf("chapter:32") < ids.indexOf("contents"));
  assert.ok(ids.indexOf("contents") < ids.indexOf("chapter:35"));
  const html = bookHtml(manuscript, chapters);
  assert.ok(html.indexOf('id="section-32"') < html.indexOf('data-pagination-section="contents"'));
  assert.ok(html.indexOf('data-pagination-section="contents"') < html.indexOf('id="section-35"'));
  assert.equal((html.match(/data-pagination-section="contents"/g) || []).length, 1);
  assert.doesNotMatch(bookMarkdown(manuscript, chapters), /Old marker text/);
  const afterTitle = book({ ...manuscript, layout_json: JSON.stringify({ contents: { placement: "after-title" } }) });
  assert.equal(bookReaderSections(afterTitle, chapters)[1].kind, "contents");
  const epub = textFiles(await bookEpub(manuscript, chapters));
  assert.match(epub["OEBPS/contents.xhtml"], /A subheading/);
  const spine = epub["OEBPS/content.opf"].match(/<spine>([\s\S]*?)<\/spine>/)[1];
  assert.ok(spine.indexOf('idref="chapter-32"') < spine.indexOf('idref="contents"'));
  assert.ok(spine.indexOf('idref="contents"') < spine.indexOf('idref="chapter-35"'));
});

test("Word exports carry matter restarts, linked contents, heading page fields and all relationships", async () => {
  const manuscript = book({ dedication: "", epigraph: "", copyright_text: "", acknowledgements: "", layout_json: JSON.stringify({ contents: { placement: "before-story", pageNumbers: true }, pageNumbering: { enabled: true, mode: "multiple", sequences: { back: { enabled: true, style: "custom", start: 7, customFormat: "B-{n}" } } } }) });
  const chapters = [chapter(41, "The title", "By the writer", "title_page", { toc_include: false }), chapter(42, "A preface", "Opening copy.", "preface"), chapter(43, "The story", "## A heading\n\nStory copy."), chapter(44, "Appendix", "Closing copy.", "appendix")];
  const files = textFiles(await bookDocx(manuscript, chapters));
  const xml = files["word/document.xml"];
  assert.match(xml, /w:fmt="lowerRoman" w:start="1"/);
  assert.match(xml, /w:fmt="decimal" w:start="1"/);
  assert.match(xml, /w:fmt="decimal" w:start="7"/);
  assert.match(xml, /PAGEREF nm_section_43_heading_1/);
  const bookmarks = new Set(Array.from(xml.matchAll(/<w:bookmarkStart[^>]*w:name="([^"]+)"/g), (match) => match[1]));
  for (const match of xml.matchAll(/<w:hyperlink w:anchor="([^"]+)"/g)) assert.ok(bookmarks.has(match[1]), `Missing bookmark ${match[1]}`);
  const relationships = files["word/_rels/document.xml.rels"];
  for (const match of xml.matchAll(/(?:header|footer)Reference[^>]*r:id="([^"]+)"/g)) assert.ok(relationships.includes(`Id="${match[1]}"`));
  assert.match(files["word/settings.xml"], /updateFields w:val="true"/);
  assert.ok(Object.entries(files).some(([name, value]) => /word\/footer\d+\.xml/.test(name) && /B-/.test(value) && /PAGE/.test(value)));
  assert.equal((xml.match(/<w:sectPr>/g) || []).length, bookReaderSections(manuscript, chapters).length);
});

const TINY_PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

test("system font family stacks stay usable in publishing CSS", () => {
  assert.equal(normalizeFontFamily('  Avenir Next, "Helvetica Neue", sans-serif; '), "Avenir Next, Helvetica Neue, sans-serif");
  assert.equal(fontCss("Avenir Next, Helvetica Neue, sans-serif"), "Avenir Next, Helvetica Neue, sans-serif");
  assert.equal(fontCss("<>{};"), "Georgia, 'Times New Roman', serif");
});

test("trim geometry stays consistent across editor and publishing surfaces", () => {
  assert.deepEqual(bookTrimDimensions("6x9"), { width: 6, height: 9 });
  assert.deepEqual(bookTrimDimensions("8.5x11"), { width: 8.5, height: 11 });
  assert.equal(bookTrimAspectRatio("6x9"), "6 / 9");
  assert.equal(trimCssSize("8.5x11"), "8.5in 11in");
  assert.deepEqual(bookTrimDimensions("not-a-trim"), { width: 6, height: 9 });
  assert.equal(bookTrimAspectRatio("not-a-trim"), "6 / 9");
});

test("half-title pages precede full title pages across reader exports", async () => {
  const halfTitle = chapter(20, "A Memory of Gods", "", "half_title", {
    toc_include: false,
    layout_json: JSON.stringify({ titlePositionY: 88 }),
  });
  const titlePage = chapter(21, "A Memory of Gods", "THE VEIL\n\nBOOK ONE OF FIVE\n\nBY ETUGE ANSELM E.", "title_page", { toc_include: false });
  const manuscript = book({ title: "A Memory of Gods", author: "Etuge Anselm E." });
  const html = bookHtml(manuscript, [titlePage, halfTitle]);
  assert.ok(html.indexOf('class="title-page half-title-page book-page-20"') < html.indexOf('class="title-page book-page-21"'));
  const halfStart = html.indexOf('class="title-page half-title-page');
  const halfTitleHtml = html.slice(halfStart, html.indexOf("</section>", halfStart));
  assert.match(halfTitleHtml, /A Memory of Gods/);
  assert.doesNotMatch(halfTitleHtml, /ETUGE ANSELM|THE VEIL|BOOK ONE/);
  assert.match(halfTitleHtml, /margin-top:88cqw/);

  const epub = textFiles(await bookEpub(manuscript, [titlePage, halfTitle]));
  assert.ok(epub["OEBPS/half-title-20.xhtml"]);
  assert.ok(epub["OEBPS/title-page.xhtml"]);
  assert.ok(epub["OEBPS/content.opf"].indexOf("half-title-20") < epub["OEBPS/content.opf"].indexOf("title-page"));
  assert.doesNotMatch(epub["OEBPS/nav.xhtml"], /half-title-20/);

  const docx = textFiles(await bookDocx(manuscript, [titlePage, halfTitle]));
  assert.match(docx["word/document.xml"], /A Memory of Gods/);
  assert.match(docx["word/document.xml"], /<w:type w:val="nextPage"\/>/);
  assert.equal(sectionTitlePositionY(halfTitle.layout_json), 88);
  assert.deepEqual(JSON.parse(setSectionTitlePositionY("{}", 89)), { titlePositionY: 89 });
  assert.equal(sectionTitlePositionY(setSectionTitlePositionY("{}", 180)), 160);
});

test("licensed font embedding travels through HTML, EPUB, and Word packages", async () => {
  const embeddedBytes = Uint8Array.from({ length: 40 }, (_, index) => index);
  const embeddedFonts = [
    { family: "Avenir Next", format: "ttf", bytes: embeddedBytes, weight: 400, style: "normal" },
    { family: "Avenir Next", format: "ttf", bytes: embeddedBytes, weight: 700, style: "normal" },
    { family: "Avenir Next", format: "ttf", bytes: embeddedBytes, weight: 400, style: "italic" },
  ];
  const manuscript = book({ font_family: "Avenir Next, Georgia, serif" });
  const sections = [chapter(1, "The Arrival", "A complete opening chapter.")];
  const html = bookHtml(manuscript, sections, { embeddedFonts });
  assert.match(html, /@font-face/);
  assert.match(html, /data:font\/ttf;base64/);
  assert.match(html, /font-style:italic;font-weight:400/);
  assert.match(html, /font-style:normal;font-weight:700/);

  const epub = unzipSync(await bookEpub(manuscript, sections, { embeddedFonts }));
  assert.ok(epub["OEBPS/fonts/font1.ttf"]);
  assert.ok(epub["OEBPS/fonts/font2.ttf"]);
  assert.match(strFromU8(epub["OEBPS/content.opf"]), /font-1/);
  assert.match(strFromU8(epub["OEBPS/title-page.xhtml"]), /fonts\/font1\.ttf/);

  const docx = unzipSync(await bookDocx(manuscript, sections, { embeddedFonts }));
  assert.ok(docx["word/fonts/font1.odttf"]);
  assert.ok(docx["word/fonts/font2.odttf"]);
  assert.match(strFromU8(docx["word/fontTable.xml"]), /Avenir Next/);
  assert.match(strFromU8(docx["word/fontTable.xml"]), /embedBold/);
  assert.match(strFromU8(docx["word/fontTable.xml"]), /embedItalic/);
  assert.match(strFromU8(docx["word/_rels/fontTable.xml.rels"]), /font1\.odttf/);
  assert.match(strFromU8(docx["word/_rels/document.xml.rels"]), /fontTable/);
  assert.match(strFromU8(docx["[Content_Types].xml"]), /obfuscatedFont/);
});

test("installed font matching prefers exact weight and italic variants", () => {
  const assets = [
    { family: "Avenir Next", path: "/fonts/regular.ttf", extension: "ttf", bytes: 10, weight: 400, style: "normal" },
    { family: "Avenir Next", path: "/fonts/bold.ttf", extension: "ttf", bytes: 11, weight: 700, style: "normal" },
    { family: "Avenir Next", path: "/fonts/italic.ttf", extension: "ttf", bytes: 12, weight: 400, style: "italic" },
    { family: "Avenir Next", path: "/fonts/collection.ttc", extension: "ttc", bytes: 13, weight: 700, style: "italic" },
  ];
  const matches = fontAssetMatches([
    { family: "Avenir Next, Georgia, serif", weight: 700, style: "normal" },
    { family: "Avenir Next", weight: 400, style: "italic" },
  ], assets);
  assert.equal(matches.length, 2);
  assert.equal(matches.every((match) => match.exact), true);
  assert.deepEqual(matches.map((match) => match.asset.path), ["/fonts/bold.ttf", "/fonts/italic.ttf"]);
  assert.equal(fontAssetMatches([{ family: "Avenir Next", weight: 700, style: "italic" }], assets)[0].exact, false);
});

test("variable font axes cover requested weights and italic styles", () => {
  const assets = [{
    family: "Variable Sans",
    path: "/fonts/variable-sans.ttf",
    extension: "ttf",
    bytes: 80,
    weight: 400,
    style: "normal",
    axes: [
      { tag: "wght", min: 100, default: 400, max: 900 },
      { tag: "ital", min: 0, default: 0, max: 1 },
    ],
  }];
  const matches = fontAssetMatches([
    { family: "Variable Sans", weight: 700, style: "normal" },
    { family: "Variable Sans", weight: 600, style: "italic" },
  ], assets);
  assert.equal(matches.length, 2);
  assert.equal(matches.every((match) => match.exact), true);
  assert.equal(matches.every((match) => match.asset.path === "/fonts/variable-sans.ttf"), true);
});

function book(overrides = {}) {
  return {
    id: 7,
    title: "The Shape of Morning",
    subtitle: "A small study in light",
    author: "A. Writer",
    description: "A concise reader-facing description.",
    genre: "Literary fiction",
    status: "ready",
    trim_size: "6x9",
    font_family: "serif",
    font_size: 12,
    line_height: 1.5,
    paragraph_spacing: 0.4,
    margin: 1,
    word_goal: 50000,
    cover_color: "#a56b3e",
    dedication: "For the early risers.",
    epigraph: "The day begins before we name it.",
    copyright_text: "Copyright 2026 A. Writer.",
    acknowledgements: "Thanks to every careful reader.",
    toc_enabled: true,
    toc_title: "Contents",
    toc_depth: 3,
    toc_include_front_matter: true,
    toc_include_back_matter: true,
    layout_json: JSON.stringify({
      header: { left: "{{title}}", center: "{{section}}", right: "{{page}}" },
      footer: { left: "", center: "A. Writer", right: "" },
      pageNumbering: { enabled: true, placement: "right", style: "roman-lower", start: 1, startSection: "story", customFormat: "Page {n}", rules: {} },
      typography: { paragraph: { nestedStyle: "small-caps", nestedWords: 2, dropCap: true, dropCapLines: 3, nestedColor: "#a56b3e" } },
    }),
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
    ...overrides,
  };
}

function chapter(id, title, content, chapterKind = "chapter", overrides = {}) {
  return {
    id,
    book_id: 7,
    chapter_kind: chapterKind,
    title,
    content,
    position: id,
    toc_include: true,
    toc_heading_exclusions: [],
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
    ...overrides,
  };
}

function chapters() {
  return [
    chapter(1, "The Shape of Morning", "By A. Writer", "title_page"),
    chapter(2, "The Arrival", `A **quiet** beginning.

## The Door

The first light found the room before she did.

> The day is already waiting.

![A tiny image](data:image/png;base64,${TINY_PNG}){radius=soft align=center width=30}`),
    chapter(3, "A Pause", "A short interlude between movements.", "interlude"),
    chapter(4, "About the author", "A. Writer writes about rooms, weather, and patient beginnings.", "about_author"),
  ];
}

function textFiles(bytes) {
  return Object.fromEntries(Object.entries(unzipSync(bytes)).map(([path, value]) => [path, strFromU8(value)]));
}

function visibleText(markup) {
  return markup.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

function findCommand(candidates, args = ["--version"]) {
  const commands = candidates.filter(Boolean);
  return commands.find((candidate) => {
    try {
      execFileSync(candidate, args, { stdio: "ignore" });
      return true;
    } catch {
      return false;
    }
  }) ?? null;
}

function findSoffice() {
  return findCommand([process.env.NOTEME_SOFFICE, "soffice", "libreoffice"]);
}

function findPdfinfo() {
  return findCommand([process.env.NOTEME_PDFINFO, "pdfinfo"]);
}

function findPdftotext() {
  return findCommand([process.env.NOTEME_PDFTOTEXT, "pdftotext"]);
}

test("Markdown export preserves portable metadata, anchors, and contents", () => {
  const output = bookMarkdown(book(), chapters());
  assert.match(output, /^---\ntitle: "The Shape of Morning"/);
  assert.match(output, /## Contents/);
  assert.match(output, /\[The Arrival\]\(#section-2\)/);
  assert.match(output, /<a id="section-2"><\/a>\n# Chapter 1: The Arrival/);
  assert.match(output, /<a id="section-2-heading-1"><\/a>\n## The Door/);
});

test("HTML export includes print geometry, book chrome, rich blocks, and embedded media", () => {
  const output = bookHtml(book(), chapters());
  assert.match(output, /^<!doctype html>/);
  assert.match(output, /@page \{ size: 6in 9in; margin: 1in 1in 1in 1in; \}/);
  assert.match(output, /class="book-toc"/);
  assert.match(output, /class="book-chrome"/);
  assert.match(output, /class="book-figure align-center" style="width:30%"/);
  assert.match(output, /class="book-image-frame radius-soft aspect-auto fit-contain"/);
  assert.ok(output.includes(`data:image/png;base64,${TINY_PNG}`));
  assert.match(visibleText(output), /The first light found the room/);
});

test("text frames can opt into full-bleed margins", () => {
  const source = canvasTextSource("A wide editorial note.", { ...DEFAULT_RICH_PRESENTATION, bleed: true });
  assert.match(source, /bleed=1/);
  const block = canvasBlocks(source).find((item) => item.kind === "text");
  assert.equal(block.presentation.bleed, true);
  const roundTrip = canvasTextSource(block.source, block.presentation);
  assert.match(roundTrip, /bleed=1/);
});

test("artwork backgrounds and full-bleed presentation round trip", () => {
  const markdown = imageMarkdown("Wide plate", `data:image/png;base64,${TINY_PNG}`, {
    radius: "none",
    align: "left",
    width: 100,
    aspect: "auto",
    fit: "contain",
    frame: "none",
    caption: "",
    bleed: true,
    backgroundColor: "#f3eadc",
  });
  assert.match(markdown, /bleed=1/);
  assert.match(markdown, /bg=%23f3eadc/);
  const html = markdownToHtml(markdown, undefined, DEFAULT_BOOK_TYPOGRAPHY);
  assert.match(html, /class="book-figure align-left bleed"/);
  assert.match(html, /style="background-color:#f3eadc"/);
});

test("full-bleed artwork expands through the configured page margins in exports", async () => {
  const manuscript = book({ layout_json: JSON.stringify({ pageMargins: { top: 0.6, right: 0.75, bottom: 0.8, left: 0.9 } }) });
  const sections = [chapter(1, "The Arrival", imageMarkdown("Wide plate", "https://example.com/plate.png", {
    radius: "none", align: "left", width: 100, aspect: "wide", fit: "cover", frame: "none", caption: "", bleed: true,
  }))];
  const html = bookHtml(manuscript, sections);
  assert.match(html, /--book-page-margin-left:0\.9in/);
  assert.match(html, /width:calc\(100% \+ var\(--book-page-margin-left,0px\) \+ var\(--book-page-margin-right,0px\)\)/);
  assert.match(html, /margin-left:calc\(-1 \* var\(--book-page-margin-left,0px\)\)/);
  assert.match(bookPrintHtml(manuscript, sections), /width:calc\(100% \+ var\(--book-page-margin-left,0px\) \+ var\(--book-page-margin-right,0px\)\)/);
  const epub = unzipSync(await bookEpub(manuscript, sections));
  assert.match(strFromU8(epub["OEBPS/chapter-1.xhtml"]), /margin-left:calc\(-1 \* var\(--book-page-margin-left,0px\)\)/);
});

test("paper patterns travel into HTML and print exports", () => {
  const patterned = book({ layout_json: JSON.stringify({ pagePattern: "dotted", pagePatternColor: "#6f7f6d", pagePatternSpacing: 0.3, pageColor: "#fffaf3" }) });
  const html = bookHtml(patterned, chapters());
  assert.match(html, /background-color: #fffaf3/);
  assert.match(html, /radial-gradient\(circle,#6f7f6d/);
  assert.match(html, /background-size:0\.3in 0\.3in/);
  const print = bookPrintHtml(patterned, chapters());
  assert.match(print, /print-color-adjust: exact/);
  assert.match(print, /background-color: #fffaf3/);
});

test("plain-text export removes presentation markup while retaining reader content", () => {
  const output = bookText(book(), chapters());
  assert.match(output, /The Shape of Morning/);
  assert.match(output, /Chapter 1: The Arrival/);
  assert.match(output, /The Door/);
  assert.match(output, /\[Image: A tiny image\]/);
  assert.doesNotMatch(output, /data:image\/png/);
  assert.doesNotMatch(output, /note-me:layout/);
});

test("section page masters travel into HTML, EPUB, and named print pages", async () => {
  const featureLayout = JSON.stringify({
    pageColor: "#f3eadc",
    accentColor: "#356b5b",
    pageMargins: { top: 0.5, right: 0.6, bottom: 0.7, left: 0.8 },
  });
  const bookWithCover = book({ trim_size: "8.5x11" });
  const sectionChapters = [
    chapter(1, "The Slow Issue", "Issue 04 · Summer 2026", "cover", { layout_json: featureLayout }),
    chapter(2, "The Arrival", "Feature copy for the well."),
  ];
  const html = bookHtml(bookWithCover, sectionChapters);
  assert.match(html, /class="title-page book-page-1" style="--book-page-margin-top:0\.5in;--book-page-margin-right:0\.6in;--book-page-margin-bottom:0\.7in;--book-page-margin-left:0\.8in;--document-accent:#356b5b;background-color:#f3eadc;/);
  assert.match(html, /@page book-page-1\{size:8\.5in 11in;margin:0\.5in 0\.6in 0\.7in 0\.8in;\}/);
  assert.match(html, /\.book-page-1\{page:book-page-1;\}/);
  assert.match(html, /class="chapter book-page-2/);

  const files = textFiles(await bookEpub(bookWithCover, sectionChapters));
  assert.match(files["OEBPS/title-page.xhtml"], /<body style="--book-page-margin-top:0\.5in;--book-page-margin-right:0\.6in;--book-page-margin-bottom:0\.7in;--book-page-margin-left:0\.8in;margin:0\.5in 0\.6in 0\.7in 0\.8in;background-color:#f3eadc;--document-accent:#356b5b;/);
});

test("per-section running furniture overrides book chrome in HTML, EPUB, and print", async () => {
  const sectionLayout = JSON.stringify({
    header: { left: "Field Notes", center: "{{section}}", right: "" },
    footer: { left: "", center: "", right: "" },
    pageNumbering: { enabled: true, placement: "center", style: "roman-lower", start: 7, startSection: "story", customFormat: "Page {n}", rules: {} },
  });
  const sectionChapters = [
    chapter(1, "The Shape of Morning", "By A. Writer", "title_page"),
    chapter(2, "The Arrival", "Feature copy for the well.", "chapter", { layout_json: sectionLayout }),
    chapter(3, "A Pause", "A short interlude between movements.", "interlude"),
  ];
  const html = bookHtml(book(), sectionChapters);
  const feature = html.match(/<section id="section-2"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(feature, /class="book-chrome"/);
  assert.match(feature, /Field Notes/);
  assert.match(feature, /The Arrival/);
  assert.match(feature, /vii/);
  assert.doesNotMatch(feature, /A\. Writer/);
  const following = html.match(/<section id="section-3"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(following, /The Shape of Morning/);
  assert.match(following, /A\. Writer/);
  assert.match(bookPrintHtml(book(), sectionChapters), /Field Notes/);

  const files = textFiles(await bookEpub(book(), sectionChapters));
  assert.match(files["OEBPS/chapter-2.xhtml"], /Field Notes/);
  assert.doesNotMatch(files["OEBPS/chapter-2.xhtml"], /vii/);
  assert.doesNotMatch(files["OEBPS/chapter-2.xhtml"], /A\. Writer/);
  assert.match(files["OEBPS/chapter-3.xhtml"], /A\. Writer/);
});

test("designed covers travel into HTML and EPUB when enabled", async () => {
  const coverLayout = JSON.stringify({
    publication: { volume: "02", issue: "04", season: "Summer", year: "2026" },
    cover: {
      enabled: true,
      template: "masthead",
      masthead: "Field Notes",
      kicker: "The attention issue",
      headline: "The Slow Issue",
      issueLine: "Volume 02 · Issue 04 · Summer 2026",
      coverLines: [{ label: "Feature", text: "A case for slow looking" }],
      price: "$12",
      showBarcode: true,
      accentColor: "#f2c6a0",
    },
  });
  const coverBook = book({ layout_json: coverLayout, trim_size: "8.5x11", cover_color: "#7c2f24" });
  const html = bookHtml(coverBook, chapters());
  assert.match(html, /class="book-cover-page"/);
  assert.match(html, /Field Notes/);
  assert.match(html, /A case for slow looking/);
  assert.match(html, /@page book-cover/);
  assert.ok(html.indexOf('<section class="book-cover-page"') < html.indexOf('class="title-page', html.indexOf("</style>")));

  const files = textFiles(await bookEpub(coverBook, chapters()));
  assert.ok(files["OEBPS/cover.xhtml"]);
  assert.match(files["OEBPS/cover.xhtml"], /Field Notes/);
  assert.match(files["OEBPS/cover.xhtml"], /book-cover-bars/);
});

test("cover pages stay out of the export unless enabled", () => {
  const html = bookHtml(book(), chapters());
  assert.doesNotMatch(html, /class="book-cover-page"/);
});

test("print HTML adds an explicit print contract to the styled book document", () => {
  const output = bookPrintHtml(book(), chapters());
  assert.match(output, /id="noteme-print-contract"/);
  assert.match(output, /@media print/);
  assert.match(output, /\.title-page \{ break-after: page; page-break-after: always; \}/);
  assert.match(output, /\.page-break \{ break-before: page; page-break-before: always; \}/);
  assert.match(output, /@page \{ size: 6in 9in/);
});

test("pagination boundary rules share page and browser-column contracts", () => {
  assert.equal(paginationBreakRule(".page-break", "before"), ".page-break { break-before: page; page-break-before: always; }");
  const measured = paginationBreakRule(".proof .page-break", "before", "column", true);
  assert.match(measured, /break-before: column !important/);
  assert.match(measured, /page-break-before: auto !important/);
  assert.match(measured, /column-break-before: always !important/);
  assert.match(measured, /-webkit-column-break-before: always !important/);
});

test("pagination surfaces share semantic section boundary hooks", () => {
  const html = bookHtml(book(), [chapter(1, "The Arrival", "A complete opening chapter.")]);
  assert.match(html, /data-pagination-role="title"/);
  assert.match(html, /data-pagination-role="contents"/);
  assert.match(html, /data-pagination-role="chapter"/);
  assert.match(paginationBoundaryCss(".proof", "column", true), /\.proof \[data-pagination-role="title"\] \{ break-after: column !important/);
  assert.match(paginationBoundaryCss(".proof", "column", true), /data-pagination-role="chapter".*break-before: column !important/);
});

test("opening spreads carry a left-page print contract", () => {
  const chapters = [
    chapter(1, "Title matter", "The title page.", "title_page"),
    chapter(2, "Before the opener", "A short section."),
    chapter(3, "The opening", "A visual opener.", "chapter", { layout_json: JSON.stringify({ pageComposition: "opening-spread" }) }),
  ];
  const html = bookHtml(book({ toc_enabled: false }), chapters);
  const print = bookPrintHtml(book({ toc_enabled: false }), chapters);
  assert.match(html, /data-page-composition="opening-spread"/);
  assert.match(html, /class="chapter opening-spread book-page-3/);
  assert.match(print, /\.opening-spread\{break-before:left;page-break-before:left;min-height:18in;break-inside:auto;page-break-inside:auto;\}/);
  assert.equal(openingSpreadPaginationCss("6x9", { reserveTwoPages: true }), ".opening-spread{break-before:left;page-break-before:left;min-height:18in;break-inside:auto;page-break-inside:auto;}");
});

test("EPUB export is a readable EPUB 3 package with navigation and media", async () => {
  const files = textFiles(await bookEpub(book(), chapters()));
  assert.ok(files.mimetype);
  assert.equal(files.mimetype, "application/epub+zip");
  assert.ok(files["META-INF/container.xml"]);
  assert.ok(files["OEBPS/content.opf"]);
  assert.ok(files["OEBPS/nav.xhtml"]);
  assert.ok(files["OEBPS/title-page.xhtml"]);
  assert.ok(files["OEBPS/chapter-2.xhtml"]);
  assert.ok(files["OEBPS/chapter-3.xhtml"]);
  assert.ok(files["OEBPS/chapter-4.xhtml"]);
  assert.ok(files["OEBPS/images/image1.png"]);
  assert.match(files["OEBPS/content.opf"], /version="3\.0"/);
  assert.match(files["OEBPS/content.opf"], /properties="nav"/);
  assert.match(files["OEBPS/content.opf"], /image-1/);
  assert.match(files["OEBPS/nav.xhtml"], /The Arrival/);
  assert.match(visibleText(files["OEBPS/chapter-2.xhtml"]), /The first light found the room/);
  assert.match(files["OEBPS/chapter-2.xhtml"], /src="images\/image1\.png"/);
});

test("DOCX export is a readable Word package with styles, chrome, and media", async () => {
  const files = textFiles(await bookDocx(book(), chapters()));
  assert.ok(files["[Content_Types].xml"]);
  assert.ok(files["word/document.xml"]);
  assert.ok(files["word/styles.xml"]);
  assert.ok(files["word/header1.xml"]);
  assert.ok(files["word/footer1.xml"]);
  assert.ok(files["word/media/image1.png"]);
  assert.match(visibleText(files["word/document.xml"]), /The first light found the room/);
  assert.match(files["word/document.xml"], /Chapter 1: The Arrival/);
  assert.match(files["word/styles.xml"], /Heading1/);
  assert.match(files["word/footer1.xml"], /A\. Writer/);
  assert.match(files["word/_rels/document.xml.rels"], /relationships\/image/);
  assert.match(files["word/_rels/document.xml.rels"], /relationships\/styles" Target="styles\.xml"/);
});

test("DOCX preserves inline emphasis and makes chart SVGs standalone and page-safe", async () => {
  const chart = JSON.stringify({ type: "bar", title: "A considered comparison", labels: ["First", "Second"], series: [{ name: "Value", values: [28, 42] }] });
  const content = `A **bold** note with *italic*, ~~struck~~, ++underlined++ and \`code\`.\n\n:::chart\n${chart}\n:::`;
  const files = textFiles(await bookDocx(book(), [chapter(1, "Styled handoff", content)]));
  const document = files["word/document.xml"];
  const svg = files["word/media/image1.svg"];
  assert.doesNotMatch(document, /\*\*bold\*\*|\*italic\*|~~struck~~|\+\+underlined\+\+|`code`/);
  assert.match(document, /<w:r><w:rPr><w:b\/>[\s\S]*?<\/w:rPr><w:t[^>]*>bold<\/w:t>/);
  assert.match(document, /<w:rPr><w:i\/><\/w:rPr><w:t[^>]*>italic<\/w:t>/);
  assert.match(document, /<w:rPr><w:strike\/><\/w:rPr><w:t[^>]*>struck<\/w:t>/);
  assert.match(document, /<w:rPr><w:u w:val="single"\/><\/w:rPr><w:t[^>]*>underlined<\/w:t>/);
  assert.match(svg, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(svg, /<rect x="0" y="0" width="620" height="330" fill="#fffaf3"\/>/);
  assert.match(svg, /font-family="Arial,Helvetica,sans-serif"/);
  assert.match(document, /cx="4800000" cy="2556000"/);
});

test("formatted exports retain both a cover section and a separate title section", async () => {
  const sections = [chapter(30, "Jacket", "Opening jacket copy.", "cover"), ...chapters()];
  const manuscript = book();
  const html = bookHtml(manuscript, sections);
  assert.match(html, /id="section-30"/);
  assert.match(html, /id="section-1"/);
  assert.match(visibleText(bookPrintHtml(manuscript, sections)), /By A\. Writer/);
  const epub = textFiles(await bookEpub(manuscript, sections));
  assert.match(visibleText(epub["OEBPS/title-page.xhtml"]), /Opening jacket copy/);
  assert.match(visibleText(epub["OEBPS/chapter-1.xhtml"]), /By A\. Writer/);
  for (const [, filename, id] of epub["OEBPS/nav.xhtml"].matchAll(/href="([^"#]+)#([^"]+)"/g)) {
    assert.ok(epub["OEBPS/" + filename]?.includes('id="' + id + '"'), filename + "#" + id);
  }
  const word = textFiles(await bookDocx(manuscript, sections));
  const readerText = visibleText(word["word/document.xml"]);
  assert.match(readerText, /Opening jacket copy/);
  assert.match(readerText, /By A\. Writer/);
});

test("EPUB links reach legacy matter when the title page is generated", async () => {
  const files = textFiles(await bookEpub(book(), chapters().filter((section) => section.chapter_kind !== "title_page")));
  const nav = files["OEBPS/nav.xhtml"];
  assert.match(nav, /href="front-matter\.xhtml#matter-dedication"/);
  assert.match(nav, /href="back-matter\.xhtml#matter-acknowledgements"/);
  for (const [, filename, id] of nav.matchAll(/href="([^"#]+)#([^"]+)"/g)) {
    assert.ok(files["OEBPS/" + filename]?.includes('id="' + id + '"'), filename + "#" + id);
  }
});

test("an EPUB with generated contents disabled still has a valid start destination", async () => {
  const files = textFiles(await bookEpub(book({ toc_enabled: false }), chapters()));
  assert.match(files["OEBPS/nav.xhtml"], /<ol><li><a href="title-page\.xhtml">Start reading<\/a><\/li><\/ol>/);
  assert.ok(files["OEBPS/title-page.xhtml"]);
  assert.doesNotMatch(files["OEBPS/nav.xhtml"], /The Arrival/);
});

test("standalone HTML and EPUB carry bundled template artwork with the edition", async (t) => {
  const photo = fs.readFileSync(path.join(__dirname, "..", "public", "cover-templates", "coast.jpg"));
  const fetchPhoto = t.mock.method(globalThis, "fetch", async (source) => {
    assert.equal(source, "/cover-templates/coast.jpg");
    return new Response(photo);
  });
  const manuscript = book({
    layout_json: JSON.stringify({ cover: { enabled: true, image: "/cover-templates/coast.jpg" } }),
  });
  const html = await bookExportPayload(manuscript, chapters(), "html");
  assert.ok(html.includes("data:image/jpeg;base64," + photo.toString("base64")));
  assert.doesNotMatch(html, /\/cover-templates\//);
  const files = unzipSync(await bookExportPayload(manuscript, chapters(), "epub"));
  assert.deepEqual(Buffer.from(files["OEBPS/images/image1.jpg"]), photo);
  assert.match(strFromU8(files["OEBPS/cover.xhtml"]), /url\('images\/image1\.jpg'\)/);
  assert.equal(fetchPhoto.mock.callCount(), 2);
});

test("Word describes unsupported artwork with its credit rather than emitting a source URL", async () => {
  const source = "![Coastal portrait](https://example.com/photo.webp){credit=Coastal%20Archive}";
  const files = textFiles(await bookDocx(book(), [chapter(1, "Art", source)]));
  assert.match(files["word/document.xml"], /Coastal portrait/);
  assert.match(files["word/document.xml"], /Coastal Archive/);
  assert.doesNotMatch(files["word/document.xml"], /example\.com|data:image/);
  assert.match(bookText(book(), [chapter(1, "Art", "![Relative photo](art/photo.jpg)")]), /\[Image: Relative photo\]/);
});

test("Markdown front matter keeps quotes and line breaks inside metadata strings", () => {
  const title = 'The "coast" \\ archival notes\nVolume Two';
  const metadata = bookMarkdown(book({ title }), chapters()).split("\n");
  assert.equal(JSON.parse(metadata[1].slice("title: ".length)), title);
  assert.ok(metadata[2].startsWith("subtitle: "));
});

test("export dispatcher writes every file-level reader format", async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "noteme-book-export-"));
  const formats = [
    ["markdown", ".md"],
    ["html", ".html"],
    ["txt", ".txt"],
    ["epub", ".epub"],
    ["docx", ".docx"],
  ];
  try {
    for (const [format, extension] of formats) {
      const payload = await bookExportPayload(book(), chapters(), format);
      const outputPath = path.join(tempDir, `shape-of-morning${extension}`);
      fs.writeFileSync(outputPath, payload);
      const output = fs.readFileSync(outputPath);
      assert.ok(output.length > 0, `${format} should produce a non-empty file`);
      if (format === "markdown") assert.match(output.toString("utf8"), /^---\ntitle:/);
      if (format === "html") assert.match(output.toString("utf8"), /^<!doctype html>/);
      if (format === "txt") assert.match(output.toString("utf8"), /The Shape of Morning/);
      if (format === "epub") assert.equal(strFromU8(unzipSync(output).mimetype), "application/epub+zip");
      if (format === "docx") assert.ok(unzipSync(output)["word/document.xml"]);
    }
    const printPath = path.join(tempDir, "shape-of-morning-print.html");
    fs.writeFileSync(printPath, bookPrintHtml(book(), chapters()), "utf8");
    const printOutput = fs.readFileSync(printPath, "utf8");
    assert.match(printOutput, /id="noteme-print-contract"/);
    assert.match(printOutput, /@page \{ size: 6in 9in/);
    const soffice = findSoffice();
    if (soffice) {
      execFileSync(soffice, ["--headless", "--convert-to", "pdf", "--outdir", tempDir, printPath], { stdio: "ignore" });
      const pdfPath = path.join(tempDir, "shape-of-morning-print.pdf");
      assert.match(fs.readFileSync(pdfPath).subarray(0, 5).toString(), /^%PDF-/);
      const pdfinfo = findPdfinfo();
      if (pdfinfo) assert.match(execFileSync(pdfinfo, [pdfPath], { encoding: "utf8" }), /Pages:\s+[1-9]/);
      const pdftotext = findPdftotext();
      if (pdftotext) assert.match(execFileSync(pdftotext, [pdfPath, "-"], { encoding: "utf8" }), /The first light found the room/);
    } else {
      assert.equal(process.env.NOTEME_REQUIRE_PDF, undefined, "LibreOffice is required for PDF output verification");
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("canvas style changes preserve presentation and convert block roles", () => {
  const source = canvasTextSource("A small opening line.", { width: 60, align: "center" });
  const heading = restyleCanvasTextSource(source, "heading2", { width: 60, align: "center" });
  assert.match(heading, /^## A small opening line\./);
  assert.match(heading, /note-me:layout width=60 align=center/);
  assert.equal(canvasBlocks(heading)[0].role, "heading2");

  const quote = restyleCanvasTextSource(heading, "quote", { width: 60, align: "center" });
  assert.match(quote, /^> A small opening line\./);
  assert.equal(canvasBlocks(quote)[0].role, "quote");

  const paragraph = restyleCanvasTextSource(quote, "paragraph", { width: 100, align: "left" });
  assert.equal(paragraph, "A small opening line.");
});

test("canvas blocks keep a free horizontal offset inside the safe margins", () => {
  const source = canvasTextSource("A placed line.", { width: 60, align: "left", x: 23 });
  assert.match(source, /note-me:layout width=60 align=left x=23/);
  const block = canvasBlocks(source)[0];
  assert.equal(block.presentation.x, 23);
  assert.equal(block.presentation.width, 60);
  assert.equal(richPresentationLeft(block.presentation), 23);
  assert.equal(richAlignForLeft(0, 60), "left");
  assert.equal(richAlignForLeft(20, 60), "center");
  assert.equal(richAlignForLeft(40, 60), "right");
  assert.equal(richAlignForLeft(0, 100), "left");

  const clamped = canvasBlocks(canvasTextSource("Too far right.", { width: 60, align: "right", x: 95 }))[0];
  assert.equal(clamped.presentation.x, 40);

  const legacy = canvasBlocks(`${source.replace(" x=23", "")}\n`);
  assert.equal(legacy[0].presentation.x, undefined);
});

test("canvas paragraph breaks split blocks, keep styles, and create a typing target", () => {
  const source = canvasTextSource("A first line with more words.", { width: 60, align: "left", x: 12 });
  const block = canvasBlocks(source)[0];
  const split = canvasParagraphBreak(block, block.display.indexOf("more"), block.display.indexOf("more"));
  const parts = canvasBlocks(split.source);
  assert.equal(parts.length, 2);
  assert.equal(parts[0].role, "paragraph");
  assert.equal(parts[1].role, "paragraph");
  assert.equal(parts[1].presentation.width, 60);
  assert.equal(parts[1].presentation.x, 12);

  const atEnd = canvasParagraphBreak(block, block.display.length, block.display.length);
  const endParts = canvasBlocks(atEnd.source);
  assert.equal(endParts.length, 2);
  assert.equal(endParts[1].display, EMPTY_CANVAS_PARAGRAPH);

  const heading = canvasBlocks("## A heading")[0];
  const headingParts = canvasBlocks(canvasParagraphBreak(heading, heading.display.length, heading.display.length).source);
  assert.equal(headingParts[0].role, "heading2");
  assert.equal(headingParts[1].role, "paragraph");

  const quote = canvasBlocks("> A quoted line")[0];
  const quoteParts = canvasBlocks(canvasParagraphBreak(quote, 3, 3).source);
  assert.equal(quoteParts[0].role, "quote");
  assert.equal(quoteParts[1].role, "quote");

  const removed = canvasParagraphBreak(canvasBlocks("Alpha beta gamma")[0], 6, 10);
  assert.deepEqual(canvasBlocks(removed.source).map((part) => part.display), ["Alpha", "gamma"]);
});

test("heading line breaks stay inside one canvas block and export as breaks", async () => {
  const source = `## The Veil Speaks${CANVAS_SOFT_BREAK}(before Chapter 1)`;
  const blocks = canvasBlocks(source);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].role, "heading2");
  assert.equal(blocks[0].display, `The Veil Speaks${CANVAS_SOFT_BREAK}(before Chapter 1)`);

  const html = markdownToHtml(source);
  assert.equal((html.match(/<h2\b/g) ?? []).length, 1);
  assert.doesNotMatch(html, /<p\b/);
  assert.match(html, /The Veil Speaks<br \/>\(before Chapter 1\)/);
  assert.match(html, /The Veil Speaks/);
  assert.match(html, /before Chapter 1/);

  const normalizedHtml = markdownToHtml(`## The Veil Speaks${CANVAS_SOFT_BREAK}${CANVAS_SOFT_BREAK}(before Chapter 1)`);
  assert.equal((normalizedHtml.match(/<br \/>/g) ?? []).length, 1);

  const docx = textFiles(await bookDocx(book(), [chapter(1, "Prologue", source)]));
  assert.match(docx["word/document.xml"], /Speaks<\/w:t><\/w:r><w:br\/>/);
  assert.match(visibleText(docx["word/document.xml"]), /The Veil Speaks.*before Chapter 1/);
});

test("structured canvas insertion keeps rich blocks and prose on separate lines", () => {
  const block = ":::chart\n{\"type\":\"bar\",\"title\":\"Signals\"}\n:::";
  const content = "## The coast remembers\n\nAn archive of places.";
  const insertion = canvasBlockInsertion(content, content.length, content.length, block);
  const next = content.slice(0, content.length) + insertion.replacement;
  const blocks = canvasBlocks(next);
  assert.equal(blocks.at(-1).kind, "chart");
  assert.equal(blocks.at(-1).chart.title, "Signals");
  assert.match(next, /\n\n:::chart\n[\s\S]+\n:::\s*$/);

  const between = canvasBlockInsertion("Before\n\nAfter", 6, 6, block);
  const separated = "Before" + between.replacement + "\n\nAfter";
  assert.deepEqual(canvasBlocks(separated).map((item) => item.kind), ["text", "chart", "text"]);
});

test("attached rich-block boundaries still render as assets instead of prose", async () => {
  const chart = JSON.stringify({ type: "bar", title: "Signals", labels: ["A"], series: [{ name: "Value", values: [42] }] });
  const malformed = `## North light\n\n:::chart\n${chart}\n:::## The coast remembers\n\nAn archive of places.`;
  const blocks = canvasBlocks(malformed);
  assert.deepEqual(blocks.map((item) => item.kind), ["text", "chart", "text", "text"]);
  assert.equal(blocks[1].source.endsWith(":::"), true);
  assert.equal(malformed.slice(blocks[1].end, blocks[1].end + 2), "##");

  const html = markdownToHtml(malformed);
  assert.match(html, /class="rich-chart rich-chart-bar/);
  assert.match(html, /class="book-heading-2"/);
  assert.doesNotMatch(html, /rich-block-fallback/);

  const exportedHtml = bookHtml(book(), [chapter(1, "North light", malformed)]);
  assert.match(exportedHtml, /\.rich-chart figcaption\{display:flex;flex-direction:column;gap:\.35em/);
  assert.match(exportedHtml, /\.rich-chart-svg\{display:block;width:100%;height:auto/);

  const word = textFiles(await bookDocx(book(), [chapter(1, "North light", malformed)]));
  assert.doesNotMatch(word["word/document.xml"], /:::chart/);
  assert.ok(word["word/media/image1.svg"]);
});

test("editor rich-block previews hide malformed portable source behind a repair card", () => {
  const malformed = ":::chart\nnot valid chart data\n:::";
  const editorPreview = markdownToHtml(malformed, undefined, undefined, [], { richBlockFallback: "placeholder" });
  assert.match(editorPreview, /class="rich-block-placeholder rich-block-placeholder-chart"/);
  assert.match(editorPreview, /Chart preview unavailable/);
  assert.match(editorPreview, /repair its data in the inspector/);
  assert.doesNotMatch(editorPreview, /not valid chart data/);

  const exportPreview = markdownToHtml(malformed);
  assert.match(exportPreview, /class="rich-block-fallback"/);
  assert.match(exportPreview, /not valid chart data/);
});

test("invalid table blocks recover quietly in the editor and preserve source in exports", () => {
  const malformed = ":::table\n| Name |\nnot a separator\n:::";
  const editorPreview = markdownToHtml(malformed, undefined, undefined, [], { richBlockFallback: "placeholder" });
  assert.match(editorPreview, /class="rich-block-placeholder rich-block-placeholder-table"/);
  assert.match(editorPreview, /Table preview unavailable/);
  assert.doesNotMatch(editorPreview, /not a separator/);

  const exportPreview = markdownToHtml(malformed);
  assert.match(exportPreview, /class="rich-block-fallback"/);
  assert.match(exportPreview, /not a separator/);
});

test("chart labels wrap and truncate inside bounded SVG cells", () => {
  const chart = JSON.stringify({
    type: "bar",
    title: "Long labels",
    labels: ["A long editorial label for charts now", "Second", "Third", "Fourth"],
    series: [{ name: "Value", values: [28, 42, 35, 54] }],
  });
  const html = markdownToHtml(`:::chart\n${chart}\n:::`);
  assert.match(html, /aria-label="A long editorial label for charts now"/);
  assert.match(html, /<tspan[^>]*>A long editorial<\/tspan>[\s\S]*<tspan[^>]*>label for chart…<\/tspan>/);
});

test("word count ignores empty-paragraph markers and hidden layout metadata", () => {
  const content = `A considered line. <!-- note-me:layout width=60 align=left x=18 -->\n\n\u200B <!-- note-me:layout width=40 align=right -->`;
  assert.equal(wordCount(content), 3);
  assert.equal(hasManuscriptContent(content), true);
  assert.equal(hasManuscriptContent("\u200B <!-- note-me:layout width=40 align=right -->"), false);
});

test("free layout positions and paragraph style references round trip", () => {
  const source = canvasTextSource("Feature copy", { width: 60, align: "left", x: 12, y: 24, height: 18, z: 5, styleId: "feature-opening" });
  const block = canvasBlocks(source)[0];
  assert.equal(block.presentation.x, 12);
  assert.equal(block.presentation.y, 24);
  assert.equal(block.presentation.height, 18);
  assert.equal(block.presentation.z, 5);
  assert.equal(block.presentation.styleId, "feature-opening");
  assert.match(source, /y=24/);
  assert.match(source, /height=18/);
  assert.match(source, /z=5/);
  assert.match(source, /style=feature-opening/);

  const free = setChapterFreeLayout(`${source}\n\nA second paragraph.`, true);
  assert.equal(chapterUsesFreeLayout(free), true);
  assert.equal(canvasBlocks(free).length, 2);
  const rendered = markdownToHtml(free);
  assert.doesNotMatch(rendered, /free-layout/);
  assert.match(rendered, /position:absolute/);
  assert.match(rendered, /top:24cqw/);
  assert.match(rendered, /left:12%/);
  assert.match(rendered, /width:60%/);
  assert.match(rendered, /min-height:18cqw/);
  assert.doesNotMatch(rendered, /(?:;|\")height:18cqw/);
  assert.match(markdownToHtml(source), /min-height:18cqw/);
  assert.match(rendered, /z-index:105/);
  const html = bookHtml(book(), [chapter(10, "Feature", free)]);
  assert.match(html, /class="book-free-layout" style="aspect-ratio:6 \/ 9"/);
  assert.match(html, /top:24cqw/);
  assert.equal(chapterUsesFreeLayout(setChapterFreeLayout(free, false)), false);
});

test("free-layout rich blocks travel through HTML, print, and EPUB while DOCX stays reflowable", async () => {
  const chart = JSON.stringify({ type: "bar", title: "Feature chart", labels: ["A", "B"], series: [{ name: "Value", values: [28, 42] }], width: 60, align: "left", x: 12, y: 24, height: 34, z: 5 });
  const content = setChapterFreeLayout(`:::chart\n${chart}\n:::\n\nA portable feature note.`, true);
  const manuscript = book({ layout_json: JSON.stringify({ ...DEFAULT_BOOK_LAYOUT, cover: { ...DEFAULT_BOOK_LAYOUT.cover, enabled: false } }) });
  const sections = [chapter(21, "Feature", content)];
  const html = bookHtml(manuscript, sections);
  const print = bookPrintHtml(manuscript, sections);
  for (const output of [html, print]) {
    assert.match(output, /class="book-free-layout"/);
    assert.match(output, /class="rich-chart rich-chart-bar align-left" style="position:absolute;top:24cqw;left:12%;width:60%;max-width:none;margin:0;height:34cqw;z-index:105"/);
    assert.match(output, /Feature chart/);
  }
  const epub = unzipSync(await bookEpub(manuscript, sections));
  const xhtml = strFromU8(epub["OEBPS/chapter-21.xhtml"]);
  assert.match(xhtml, /class="book-free-layout"/);
  assert.match(xhtml, /top:24cqw/);
  assert.match(xhtml, /Feature chart/);

  const docx = textFiles(await bookDocx(manuscript, sections));
  assert.match(visibleText(docx["word/document.xml"]), /A portable feature note/);
  assert.doesNotMatch(docx["word/document.xml"], /position:absolute|cqw|note-me:free-layout/);
});

test("canvas typography carries drop caps and nested openings into preview markup", () => {
  const typography = {
    ...DEFAULT_BOOK_TYPOGRAPHY,
    paragraph: {
      ...DEFAULT_BOOK_TYPOGRAPHY.paragraph,
      dropCap: true,
      nestedStyle: "small-caps",
      nestedWords: 2,
    },
  };
  const html = markdownToHtml("First light crossed the room.", undefined, typography);
  assert.match(html, /class="book-paragraph has-drop-cap"/);
  assert.match(html, /<span class="book-nested-style nested-small-caps">First<\/span> <span class="book-nested-style nested-small-caps">light<\/span>/);
});

test("named paragraph styles survive into exported HTML and print CSS", () => {
  const source = canvasTextSource("A standfirst for the feature.", { styleId: "body-modern" });
  const html = markdownToHtml(source, undefined, DEFAULT_BOOK_TYPOGRAPHY, DEFAULT_BOOK_LAYOUT.paragraphStyles);
  assert.match(html, /class="book-paragraph book-style-body-modern"/);
  assert.doesNotMatch(html, /note-me:layout/);

  const css = paragraphStylesCss(DEFAULT_BOOK_LAYOUT);
  assert.match(css, /\.book-style-body-modern\{/);
  assert.match(css, /\.book-style-feature-opening\.has-drop-cap::first-letter/);

  const exportCss = paragraphStylesCss({ ...DEFAULT_BOOK_LAYOUT, paragraphStyles: [{ id: "folio", name: "Folio", style: { ...DEFAULT_BOOK_TYPOGRAPHY.paragraph, textAlign: "center", textCase: "uppercase", widows: 3 } }] }, ".book-print-content");
  assert.match(exportCss, /\.book-print-content \.book-style-folio\{/);
  assert.match(exportCss, /widows:3/);
  assert.match(exportCss, /text-transform:uppercase/);
});

test("role typography carries pagination rules into HTML, EPUB, and scoped print CSS", async () => {
  const typography = {
    ...DEFAULT_BOOK_TYPOGRAPHY,
    paragraph: {
      ...DEFAULT_BOOK_TYPOGRAPHY.paragraph,
      keepLines: true,
      keepWithNext: true,
      breakBefore: true,
      widows: 3,
      orphans: 4,
    },
  };
  const manuscript = book({ layout_json: JSON.stringify({ typography }) });
  const html = bookHtml(manuscript, [chapter(1, "The Arrival", "A complete opening chapter.")]);
  assert.match(html, /\.book-paragraph\{[^}]*widows:3;orphans:4;break-inside:avoid;break-after:avoid;break-before:page/);
  assert.match(markdownToHtml("A complete opening chapter.", undefined, typography), /style="widows:3;orphans:4;break-inside:avoid;break-after:avoid;break-before:page"/);
  const epub = unzipSync(await bookEpub(manuscript, [chapter(1, "The Arrival", "A complete opening chapter.")]));
  assert.match(strFromU8(epub["OEBPS/chapter-1.xhtml"]), /\.book-paragraph\{[^}]*break-before:page/);
  assert.match(typographyCss({ ...DEFAULT_BOOK_LAYOUT, typography }, ".book-print-content"), /.book-print-content \.book-paragraph\{[^}]*break-before:page/);
});

test("pagination break markers share semantic classes with the canvas", () => {
  const typography = {
    ...DEFAULT_BOOK_TYPOGRAPHY,
    paragraph: {
      ...DEFAULT_BOOK_TYPOGRAPHY.paragraph,
      breakBefore: true,
      breakAfter: true,
    },
  };
  const html = markdownToHtml("A paragraph with an authored page boundary.", undefined, typography);
  assert.match(html, /class="book-paragraph book-break-before book-break-after"/);
});

test("reader-facing HTML exposes the same stable pagination section identities", () => {
  const html = bookHtml(book(), [
    chapter(1, "The Arrival", "A title page.", "title_page"),
    chapter(2, "The Story", "A story section."),
  ]);
  assert.match(html, /data-pagination-section="chapter:1"/);
  assert.match(html, /data-pagination-section="contents"/);
  assert.match(html, /data-pagination-section="chapter:2"/);
});

test("inline underline and strikethrough survive Markdown rendering", () => {
  const html = markdownToHtml("A ~~struck~~ note with ++underlined++ words.");
  assert.match(html, /<s>struck<\/s>/);
  assert.match(html, /<u>underlined<\/u>/);
});

test("multi-object alignment resolves edge and center positions", () => {
  const boxes = [
    { left: 10, top: 5, width: 30, height: 10 },
    { left: 50, top: 30, width: 20, height: 20 },
  ];
  const bounds = {
    left: Math.min(...boxes.map((box) => box.left)),
    right: Math.max(...boxes.map((box) => box.left + box.width)),
    top: Math.min(...boxes.map((box) => box.top)),
    bottom: Math.max(...boxes.map((box) => box.top + box.height)),
  };
  assert.deepEqual(alignedCanvasBox(boxes[0], bounds, "left"), { x: 10, y: 5 });
  assert.deepEqual(alignedCanvasBox(boxes[0], bounds, "center"), { x: 25, y: 5 });
  assert.deepEqual(alignedCanvasBox(boxes[0], bounds, "right"), { x: 40, y: 5 });
  assert.deepEqual(alignedCanvasBox(boxes[0], bounds, "top"), { x: 10, y: 5 });
  assert.deepEqual(alignedCanvasBox(boxes[0], bounds, "middle"), { x: 10, y: 22.5 });
  assert.deepEqual(alignedCanvasBox(boxes[0], bounds, "bottom"), { x: 10, y: 40 });
});

test("artwork keeps the free horizontal offset in portable attributes", () => {
  const markdown = imageMarkdown("A placed figure", "https://example.com/art.png", {
    radius: "none",
    align: "left",
    width: 50,
    height: 38,
    x: 12,
    y: 22,
    z: 3,
    aspect: "auto",
    fit: "contain",
    frame: "none",
    caption: "",
    cornerRadius: 14,
    borderWidth: 2,
    borderColor: "#111111",
    borderStyle: "dashed",
    shadow: "soft",
    opacity: 0.8,
    rotation: 3,
  });
  assert.match(markdown, /width=50 h=38 x=12 y=22 z=3/);
  assert.match(markdown, /corner=14 bw=2 bc=#111111 bs=dashed shadow=soft opacity=0.8 rotate=3/);
  const block = canvasBlocks(markdown)[0];
  assert.equal(block.presentation.x, 12);
  assert.equal(block.presentation.y, 22);
  assert.equal(block.presentation.z, 3);
  assert.equal(block.image.presentation.height, 38);
  assert.equal(block.image.presentation.cornerRadius, 14);
  assert.equal(block.image.presentation.shadow, "soft");
  assert.equal(richPresentationLeft(block.presentation), 12);

  const appended = canvasBlocks(imageMarkdown("A placed figure", "https://example.com/art.png", {
    radius: "none", align: "right", width: 50, x: 999, aspect: "auto", fit: "contain", frame: "none", caption: "",
  }))[0];
  assert.equal(appended.presentation.x, 50);
});

test("artwork runaround and full bleed metadata round trip", () => {
  const markdown = imageMarkdown("A wrapped figure", "https://example.com/art.png", {
    radius: "soft",
    align: "left",
    width: 42,
    aspect: "landscape",
    fit: "cover",
    frame: "hairline",
    caption: "A wrapped caption",
    wrap: "left",
    wrapGap: 1.8,
  });
  assert.match(markdown, /wrap=left wrapgap=1.8/);
  const block = canvasBlocks(markdown)[0];
  assert.equal(block.image.presentation.wrap, "left");
  assert.equal(block.image.presentation.wrapGap, 1.8);
  assert.equal(block.image.presentation.bleed, undefined);
  const html = markdownToHtml(markdown);
  assert.match(html, /class="book-figure align-left wrap-left"/);
  assert.match(html, /margin-right:1.8em/);

  const bleed = imageMarkdown("A full bleed figure", "https://example.com/bleed.png", {
    radius: "none",
    align: "left",
    width: 100,
    aspect: "wide",
    fit: "cover",
    frame: "none",
    caption: "",
    bleed: true,
  });
  assert.match(bleed, /bleed=1/);
  const bleedBlock = canvasBlocks(bleed)[0];
  assert.equal(bleedBlock.image.presentation.bleed, true);
  assert.doesNotMatch(bleed, /wrap=/);
  assert.match(markdownToHtml(bleed), /class="book-figure align-left bleed"/);
});

test("artwork presentation metadata round trips into export markup", () => {
  const markdown = imageMarkdown("A figure", "https://example.com/art.png", {
    radius: "soft",
    align: "left",
    width: 60,
    aspect: "wide",
    fit: "cover",
    frame: "mat",
    caption: "A considered caption",
  });
  assert.match(markdown, /aspect=wide/);
  assert.match(markdown, /frame=mat/);
  assert.match(markdown, /caption=A%20considered%20caption/);
  const html = markdownToHtml(markdown);
  assert.match(html, /^<figure /);
  assert.match(html, /class="book-image-frame radius-soft aspect-wide fit-cover frame-mat"/);
  assert.match(html, /<figcaption><span class="book-image-caption">A considered caption<\/span><\/figcaption>/);
  assert.doesNotMatch(html, /<p[^>]*><figure/);
});

const { imageMarkdownFromAsset, imageFrameAspectRatio, replaceImageMarkdown } = require("./.compiled/src/lib/bookPublishing.js");

const photo = { name: "The coast", src: `data:image/png;base64,${TINY_PNG}`, width: 2400, height: 1600, alt: 'The coast & "sky"', credit: "Photo: Amelia & Hart", license: "Private archive / print permission" };

test("library placements carry source details into portable manuscript content", () => {
  const markdown = imageMarkdownFromAsset(photo);
  const parsed = canvasBlocks(markdown)[0].image;
  assert.equal(parsed.alt, photo.alt);
  assert.equal(parsed.presentation.sourceWidth, 2400);
  assert.equal(parsed.presentation.sourceHeight, 1600);
  assert.equal(parsed.presentation.credit, photo.credit);
  assert.equal(parsed.presentation.license, photo.license);
  const html = markdownToHtml(markdown);
  assert.match(html, /alt="The coast &amp; &quot;sky&quot;"/);
  assert.match(html, /<span class="book-image-credit">Photo: Amelia &amp; Hart<\/span>/);
  assert.doesNotMatch(html, /Private archive/);
});

test("image captions and credits stay in separate wrapping metadata lines", () => {
  const html = markdownToHtml(imageMarkdown("A figure", "https://example.com/art.png", {
    radius: "none", align: "center", width: 100, aspect: "auto", fit: "contain", frame: "none",
    caption: "A long caption that should remain readable in a narrow frame", credit: "Photographer & archive",
  }));
  assert.match(html, /<figcaption><span class="book-image-caption">A long caption that should remain readable in a narrow frame<\/span><span class="book-image-credit">Photographer &amp; archive<\/span><\/figcaption>/);
  assert.match(require("./.compiled/src/lib/bookPublishing.js").imagePresentationCss(), /\.book-figure figcaption\{display:grid;gap:\.25em;min-width:0/);
  assert.match(require("./.compiled/src/lib/bookPublishing.js").imagePresentationCss(), /\.book-image-caption,\.book-image-credit\{display:block;min-width:0;overflow-wrap:anywhere\}/);
});

test("page image crop focus and height survive HTML, print and EPUB", async () => {
  const markdown = imageMarkdownFromAsset(photo, { radius: "soft", align: "center", width: 60, height: 40, aspect: "square", fit: "cover", frame: "hairline", caption: "The morning tide", focusX: 0.9, focusY: 0.2, cornerRadius: 12, borderWidth: 2, borderColor: "#123456", opacity: 0.7, rotation: -5, shadow: "soft" });
  const manuscript = book({ layout_json: JSON.stringify({ ...DEFAULT_BOOK_LAYOUT, cover: { ...DEFAULT_BOOK_LAYOUT.cover, enabled: false } }) });
  const sections = [chapter(1, "Photo story", markdown)];
  const html = bookHtml(manuscript, sections);
  const print = bookPrintHtml(manuscript, sections);
  for (const output of [html, print]) {
    assert.match(output, /object-position:90% 20%/);
    assert.match(output, /aspect-ratio:60\/40/);
    assert.match(output, /border-radius:12px/);
    assert.match(output, /border:2px solid #123456/);
    assert.match(output, /opacity:0.7/);
    assert.match(output, /transform:rotate\(-5deg\)/);
    assert.match(output, /Photo: Amelia &amp; Hart/);
  }
  const epub = unzipSync(await bookEpub(manuscript, sections));
  const pages = Object.entries(epub).filter(([name]) => name.endsWith(".xhtml")).map(([, bytes]) => strFromU8(bytes)).join("\n");
  assert.match(pages, /object-position:90% 20%/);
  assert.match(pages, /Photo: Amelia &amp; Hart/);
});

test("image focus clamps finite values and safely defaults legacy or malformed metadata", () => {
  const extreme = canvasBlocks('![Photo](https://example.com/photo.png){fx=-2 fy=7 sw=2400 sh=1600}')[0].image.presentation;
  assert.equal(extreme.focusX, 0);
  assert.equal(extreme.focusY, 1);
  const invalid = canvasBlocks('![Photo](https://example.com/photo.png){fx=NaN fy=Infinity sw=Infinity sh=-10}')[0].image.presentation;
  assert.equal(invalid.focusX, undefined);
  assert.equal(invalid.focusY, undefined);
  assert.equal(invalid.sourceWidth, undefined);
  assert.equal(invalid.sourceHeight, 0);
  assert.match(markdownToHtml('![Photo](https://example.com/photo.png)'), /object-position:50% 50%/);
});

test("replacement images keep geometry and captions while replacing attribution", () => {
  const original = imageMarkdown("Old", "https://example.com/old.png", { radius: "round", align: "left", width: 55, height: 35, x: 12, y: 26, z: 7, aspect: "wide", fit: "cover", frame: "mat", focusX: 0.7, caption: "Our story", credit: "Old photographer", license: "Old license" });
  const replaced = replaceImageMarkdown(original, imageMarkdownFromAsset(photo));
  const parsed = canvasBlocks(replaced)[0].image;
  assert.equal(parsed.source, photo.src);
  for (const [key, expected] of Object.entries({ width: 55, height: 35, x: 12, y: 26, z: 7, frame: "mat", focusX: 0.7, caption: "Our story", credit: photo.credit, license: photo.license, sourceWidth: 2400 })) assert.equal(parsed.presentation[key], expected, key);
  const uncredited = canvasBlocks(replaceImageMarkdown(original, "![New](https://example.com/new.png)"))[0].image;
  assert.equal(uncredited.presentation.credit, undefined);
  assert.equal(uncredited.presentation.license, undefined);
  assert.equal(uncredited.presentation.sourceWidth, undefined);
  assert.equal(replaceImageMarkdown(original, "Plain text"), null);
});

test("crop preview proportions follow the same explicit height, shape and source rules", () => {
  const defaults = { radius: "none", align: "center", width: 60, aspect: "auto", fit: "contain", frame: "none", caption: "" };
  assert.equal(imageFrameAspectRatio({ ...defaults, height: 30, aspect: "portrait" }), 2);
  assert.equal(imageFrameAspectRatio({ ...defaults, aspect: "portrait" }), 0.75);
  assert.equal(imageFrameAspectRatio({ ...defaults, sourceWidth: 2400, sourceHeight: 1600 }), 1.5);
  assert.equal(imageFrameAspectRatio(defaults), undefined);
});

test("Word exports retain photo credits below embedded artwork", async () => {
  const files = textFiles(await bookDocx(book(), [chapter(1, "Photo story", imageMarkdownFromAsset(photo))]));
  assert.match(files["word/document.xml"], /Photo: Amelia &amp; Hart/);
  assert.doesNotMatch(files["word/document.xml"], /Private archive/);
});

test("shelf dates accept SQLite and ISO timestamps without double-normalizing", () => {
  assert.notEqual(formatUpdated("2026-01-01 12:00:00"), "Recently edited");
  assert.notEqual(formatUpdated("2026-01-01T12:00:00.000Z"), "Recently edited");
  assert.equal(formatUpdated("not a date"), "Recently edited");
});

test("photo attributes remain literal and XML-safe when they contain Markdown punctuation", () => {
  const { JSDOM } = require("jsdom");
  const alt = 'A **bold** coast & "sky" <archive>';
  const src = 'https://example.com/a_b_c.png?one=1&two=2';
  const html = markdownToHtml(imageMarkdown(alt, src, { radius: "none", align: "center", width: 100, aspect: "auto", fit: "contain", frame: "none", caption: "A **literal** caption", credit: "Amelia * Hart" }));
  const dom = new JSDOM(`<div xmlns="http://www.w3.org/1999/xhtml">${html}</div>`, { contentType: "application/xhtml+xml" });
  assert.equal(dom.window.document.querySelector("img").getAttribute("alt"), alt);
  assert.equal(dom.window.document.querySelector("img").getAttribute("src"), src);
  assert.match(dom.window.document.querySelector("figcaption").textContent, /A \*\*literal\*\* caption/);
  assert.equal(dom.window.document.querySelector("strong"), null);
  dom.window.close();
  assert.doesNotMatch(markdownToHtml('`![example](https://example.com/a.png)`'), /<figure/);
});


test("section title presets carry character and paragraph styling through HTML, print, EPUB and Word", async () => {
  const layout = parseBookLayout();
  const preset = layout.paragraphStyles.find((style) => style.id === "display-title");
  layout.titleStyleId = preset.id;
  preset.style = { ...preset.style, fontSize: 37, color: "#164c3d", textAlign: "center", spaceBefore: 0.7, spaceAfter: 1.25, leftIndent: 0.5,
    ruleBelow: { ...preset.style.ruleBelow, enabled: true, width: 2, color: "#164c3d" } };
  const manuscript = book({ layout_json: serializeBookLayout(layout) });
  const sections = [chapter(1, "Title <one>", "Title body", "title_page"), chapter(2, "North **light** & sea\nA second line", "Body remains plain.")];
  const { JSDOM } = require("jsdom");
  const assertTitle = (html, text, level) => {
    const element = new JSDOM(html).window.document.querySelector(`h${level}.manuscript-title`);
    assert.ok(element);
    assert.equal(element.textContent, text);
    assert.equal(element.style.fontSize, "37pt");
    assert.equal(element.style.textAlign, "center");
    assert.equal(element.style.color, "rgb(22, 76, 61)");
    assert.equal(element.style.marginBottom, "1.25em");
    assert.equal(element.style.paddingLeft, "0.5em");
    assert.equal(element.style.borderBottomWidth, "2px");
    assert.equal(element.style.whiteSpace, "pre-wrap");
  };
  const html = bookHtml(manuscript, sections);
  assertTitle(html, sections[0].title, 1);
  assertTitle(html, sections[1].title, 2);
  assertTitle(bookPrintHtml(manuscript, sections), sections[1].title, 2);
  assert.match(html, /Body remains plain/);
  const epub = unzipSync(await bookEpub(manuscript, sections));
  assertTitle(strFromU8(epub["OEBPS/chapter-2.xhtml"]), sections[1].title, 1);
  assertTitle(strFromU8(epub["OEBPS/title-page.xhtml"]), sections[0].title, 1);
  const docx = unzipSync(await bookDocx(manuscript, sections));
  const styles = strFromU8(docx["word/styles.xml"]);
  const titleStyle = styles.match(/<w:style w:type="paragraph" w:styleId="Title">[\s\S]*?<\/w:style>/)[0];
  assert.match(titleStyle, /w:sz w:val="74"/);
  assert.match(titleStyle, /w:color w:val="164C3D"/);
  assert.match(titleStyle, /w:jc w:val="center"/);
  assert.match(titleStyle, /w:after="925"/);
  const doc = strFromU8(docx["word/document.xml"]);
  assert.equal((doc.match(/w:pStyle w:val="Title"/g) || []).length, 2);
  assert.match(doc, /North \*\*light\*\* &amp; sea/);
  assert.match(doc, /<w:br\/>/);
  preset.style.spaceBefore = preset.style.spaceAfter = 0;
  const zero = unzipSync(await bookDocx({ ...manuscript, layout_json: serializeBookLayout(layout) }, sections));
  const zeroTitle = strFromU8(zero["word/styles.xml"]).match(/<w:style w:type="paragraph" w:styleId="Title">[\s\S]*?<\/w:style>/)[0];
  assert.match(zeroTitle, /w:before="0" w:after="0"/);
});

test("title renderer escapes literal text and uses base role when a linked preset is missing", () => {
  const layout = parseBookLayout(JSON.stringify({ titleStyleId: "deleted-style", typography: { title: { fontSize: 23, color: "accent" } } }));
  const html = manuscriptTitleHtml('<img src=x onerror="alert(1)"> **title**', layout);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
  assert.match(html, /\*\*title\*\*/);
  assert.match(html, /font-size:23pt/);
  assert.match(html, /color:var\(--document-accent/);
});
