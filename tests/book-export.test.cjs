const test = require("node:test");
const assert = require("node:assert/strict");
const { BOOK_OUTPUT_OPTIONS, bookExportChecks, bookForExport, bookPackageSummary, customFontRequests, estimateBookPagination, estimatedCoverPageCount, groupBookExportChecks, uniqueBookExportFilename } = require("./.compiled/src/lib/bookExport.js");
const { buildBookFlatPlan, inspectOpeningSpreadParity } = require("./.compiled/src/lib/bookPagination.js");
const { layoutForBook } = require("./.compiled/src/lib/bookLayout.js");
const { fontAxisSummary, fontRequestLabel, fontWeightLabel } = require("./.compiled/src/lib/fontEmbedding.js");

function book(overrides = {}) {
  return {
    id: 1,
    title: "A Finished Book",
    subtitle: "",
    author: "A. Writer",
    description: "A concise reader-facing description.",
    genre: "Fiction",
    status: "ready",
    trim_size: "6x9",
    font_family: "serif",
    font_size: 12,
    line_height: 1.5,
    paragraph_spacing: 0,
    margin: 1,
    word_goal: 50000,
    cover_color: "#a56b3e",
    dedication: "",
    epigraph: "",
    copyright_text: "",
    acknowledgements: "",
    toc_enabled: true,
    toc_title: "Contents",
    toc_depth: 3,
    toc_include_front_matter: false,
    toc_include_back_matter: false,
    layout_json: "{}",
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
    ...overrides,
  };
}

function chapter(id, title, content, chapterKind = "chapter") {
  return { id, book_id: 1, chapter_kind: chapterKind, title, content, position: id, toc_include: true, toc_heading_exclusions: [], created_at: "2026-01-01", updated_at: "2026-01-01" };
}

test("DOCX export explains its consumer-app reflow boundary", () => {
  const option = BOOK_OUTPUT_OPTIONS.find((item) => item.value === "docx");
  assert.ok(option);
  assert.match(option.description, /reflowable/);
  assert.match(option.note, /Word and Pages may paginate it differently/);
  assert.match(option.note, /fixed page parity/);
});

test("batch export filenames stay collision-safe across a shelf", () => {
  const used = new Set();
  assert.equal(uniqueBookExportFilename(book({ title: "A Shared Title" }), "epub", used), "a-shared-title.epub");
  assert.equal(uniqueBookExportFilename(book({ id: 2, title: "A Shared Title" }), "epub", used), "a-shared-title-2.epub");
  assert.equal(uniqueBookExportFilename(book({ id: 3, title: "A Shared Title" }), "html", used), "a-shared-title.html");
});

test("export preflight stays clear for a complete reader package", () => {
  const chapters = [chapter(1, "A Finished Book", "By A. Writer", "title_page"), chapter(2, "The Arrival", "A complete opening chapter.")];
  assert.deepEqual(bookExportChecks(book(), chapters), []);
});

test("section plans do not appear in reader-facing exports", () => {
  const { bookMarkdown, bookHtml, bookText } = require("./.compiled/src/lib/bookPublishing.js");
  const chapters = [{ ...chapter(1, "The Arrival", "A complete opening chapter."), workflow_json: JSON.stringify({ status: "revising", wordGoal: 123456, dueDate: "2027-07-19" }) }];
  for (const render of [bookMarkdown, bookHtml, bookText]) assert.doesNotMatch(render(book(), chapters), /2027-07-19|workflow_json|"wordGoal"/);
});

test("export preflight identifies actionable metadata and structure gaps", () => {
  const checks = bookExportChecks(
    book({ title: "Untitled manuscript", author: "", description: "" }),
    [chapter(1, "Chapter 1", ""), chapter(2, "Chapter 1", "")],
  );
  assert.deepEqual(checks.map((check) => check.id), ["title", "author", "description", "empty-sections", "duplicate-titles", "title-page"]);
  assert.equal(checks.find((check) => check.id === "empty-sections").chapterId, 1);
});

test("package summary reports the reader promise before export", () => {
  const chapters = [
    chapter(1, "The Arrival", "A complete opening chapter.", "title_page"),
    { ...chapter(2, "The Arrival", "The second section has a photograph.\n\n![A street](data:image/png;base64,abc){credit=Studio Archive}"), workflow_json: JSON.stringify({ status: "ready", wordGoal: 0, dueDate: "" }) },
  ];
  const summary = bookPackageSummary(book(), chapters);
  assert.equal(summary.sections, 2);
  assert.equal(summary.words, 13);
  assert.equal(summary.readingMinutes, 1);
  assert.equal(summary.readySections, 1);
  assert.equal(summary.cover, "off");
  assert.equal(summary.contentsEntries, 2);
  assert.equal(summary.images, 1);
  assert.equal(summary.imageCredits, true);
  assert.ok(summary.estimatedPages >= 2);
  assert.deepEqual(summary.customFonts, []);
});

test("pagination estimate follows trim, typography, and section overrides", () => {
  const longSection = chapter(1, "The Arrival", Array(1800).fill("word").join(" "));
  const standard = estimateBookPagination(book(), [longSection]);
  const compact = estimateBookPagination(book({ trim_size: "5x8", margin: 1.25 }), [longSection]);
  const columns = estimateBookPagination(book({ layout_json: JSON.stringify({ typography: { paragraph: { columns: 2 } } }) }), [longSection]);
  assert.ok(standard.estimatedPages > 1);
  assert.ok(compact.estimatedPages >= standard.estimatedPages);
  assert.ok(columns.estimatedPages > 0);
  assert.notEqual(columns.textCapacity, standard.textCapacity);
  assert.equal(standard.sections.find((section) => section.chapterId === 1).chapterId, 1);
});

test("pagination accounts for reader-facing visual blocks", () => {
  const textOnly = chapter(1, "The Arrival", "A short section with enough prose to establish a baseline.");
  const visualContent = [
    "A short section with enough prose to establish a baseline.",
    "",
    "![A portrait](data:image/png;base64,abc){aspect=portrait width=100 caption=Portrait}",
    "",
    ":::chart",
    JSON.stringify({ type: "bar", title: "A considered comparison", labels: ["First", "Second", "Third"], series: [{ name: "Value", values: [28, 42, 35] }], width: 100 }),
    ":::",
  ].join("\n");
  const textPlan = estimateBookPagination(book({ toc_enabled: false }), [textOnly]);
  const visualPlan = estimateBookPagination(book({ toc_enabled: false }), [chapter(1, "The Arrival", visualContent)]);
  const textSection = textPlan.sections.find((item) => item.chapterId === 1);
  const section = visualPlan.sections.find((item) => item.chapterId === 1);
  assert.equal(section.visualBlocks, 2);
  assert.ok(section.estimatedPages >= textSection.estimatedPages);
  assert.ok(section.words > textSection.words);
  assert.ok(section.words < visualContent.split(/\s+/).length);
});

test("pagination uses the full page frame for bleed artwork", () => {
  const prose = Array(50).fill("word").join(" ");
  const image = (bleed) => `![A portrait](data:image/png;base64,abc){aspect=portrait width=100${bleed ? " bleed=1" : ""}}`;
  const sectionFor = (bleed) => estimateBookPagination(book({ toc_enabled: false, layout_json: JSON.stringify({ typography: { paragraph: { columns: 2 } } }) }), [chapter(1, "The Arrival", `${prose}\n\n${image(bleed)}`)])
    .sections.find((section) => section.chapterId === 1);
  const inMargins = sectionFor(false);
  const fullBleed = sectionFor(true);
  assert.equal(fullBleed.visualBlocks, 1);
  assert.ok(fullBleed.estimatedPages > inMargins.estimatedPages);
});

test("pagination does not count chart data as manuscript prose", () => {
  const chart = chapter(1, "Signals", [
    ":::chart",
    JSON.stringify({ type: "line", title: "Quarterly signals", labels: ["Q1", "Q2"], series: [{ name: "Value", values: [120000, 240000] }] }),
    ":::",
  ].join("\n"));
  const section = estimateBookPagination(book({ toc_enabled: false }), [chart]).sections.find((item) => item.chapterId === 1);
  assert.equal(section.visualBlocks, 1);
  assert.ok(section.words < 5);
});

test("pagination carries paragraph break and keep-together rules into the flat plan", () => {
  const styled = book({
    layout_json: JSON.stringify({
      typography: { paragraph: { breakBefore: true, keepWithNext: true } },
    }),
  });
  const section = estimateBookPagination(styled, [chapter(1, "Signals", "First paragraph.\n\nSecond paragraph.")]).sections.find((item) => item.chapterId === 1);
  assert.equal(section.forcedBreaks, 2);
  assert.equal(section.protectedBlocks, 2);
  assert.ok(section.estimatedPages >= 3);
  const plan = buildBookFlatPlan(styled, [chapter(1, "Signals", "First paragraph.\n\nSecond paragraph.")]);
  assert.match(plan.sections[0].id, /^matter:/);
  assert.equal(plan.sections.find((item) => item.chapterId === 1).forcedBreaks, 2);
});

test("flat plan expands estimates into facing pages with section ranges", () => {
  const chapters = [
    { ...chapter(1, "The Arrival", "Opening pages.", "title_page"), workflow_json: JSON.stringify({ status: "ready", wordGoal: 0, dueDate: "" }) },
    { ...chapter(2, "The Long Road", Array(1800).fill("word").join(" ")), workflow_json: JSON.stringify({ status: "revising", wordGoal: 3000, dueDate: "2027-01-12" }) },
  ];
  const plan = buildBookFlatPlan(book(), chapters);
  assert.equal(plan.spreads[0].left, null);
  assert.equal(plan.spreads[0].right.pageNumber, 1);
  assert.equal(plan.spreads[1].left.pageNumber, 2);
  assert.equal(plan.spreads[1].right.pageNumber, 3);
  assert.equal(plan.sections[0].startPage, 1);
  assert.equal(plan.sections.at(-1).endPage, plan.estimatedPages);
  assert.equal(plan.sections.find((section) => section.chapterId === 1).status, "ready");
  assert.equal(plan.sections.find((section) => section.chapterId === 2).status, "revising");
  assert.equal(plan.spreads.length, plan.estimatedPages === 0 ? 0 : 1 + Math.ceil((plan.estimatedPages - 1) / 2));
});

test("flat plan adopts complete browser section ranges while retaining estimates", () => {
  const chapters = [
    chapter(1, "The Arrival", "Opening pages.", "title_page"),
    chapter(2, "The Long Road", "A measured section."),
  ];
  const estimate = estimateBookPagination(book(), chapters);
  const ranges = estimate.sections.map((section, index) => ({
    id: section.id,
    startPage: index + 1,
    endPage: index + 1,
  }));
  const plan = buildBookFlatPlan(book(), chapters, ranges);
  assert.equal(plan.pageCount, ranges.length);
  assert.equal(plan.sections.every((section) => section.rangeSource === "browser"), true);
  assert.equal(plan.sections[0].estimatedPages >= 1, true);
  assert.equal(plan.sections[0].pageCount, 1);
  const lastPage = plan.spreads.at(-1).right ?? plan.spreads.at(-1).left;
  assert.equal(lastPage.pageNumber, ranges.length);
});

test("flat plan keeps measured blank gaps visible in the facing-page map", () => {
  const chapters = [
    chapter(1, "The Arrival", "Opening pages.", "title_page"),
    chapter(2, "The Long Road", "A measured section."),
  ];
  const edition = book({ toc_enabled: false });
  const estimate = estimateBookPagination(edition, chapters);
  const ranges = estimate.sections.map((section, index) => ({
    id: section.id,
    startPage: index === 1 ? 3 : 1,
    endPage: index === 1 ? 3 : 1,
  }));
  const plan = buildBookFlatPlan(edition, chapters, ranges);
  const blank = plan.spreads.flatMap((spread) => [spread.left, spread.right]).find((page) => page?.blank);
  assert.equal(blank?.pageNumber, 2);
  assert.equal(blank?.section.blankReason, "measured-gap");
  assert.equal(blank?.section.rangeSource, "browser");
  assert.equal(plan.pageCount, 3);
  assert.equal(plan.sections.find((section) => section.chapterId === 2)?.startPage, 3);
});

test("flat plan preserves browser-measured trailing blank pages", () => {
  const chapters = [
    chapter(1, "The Arrival", "Opening pages.", "title_page"),
    chapter(2, "The Long Road", "A measured section."),
  ];
  const edition = book({ toc_enabled: false });
  const estimate = estimateBookPagination(edition, chapters);
  const ranges = estimate.sections.map((section, index) => ({
    id: section.id,
    startPage: index + 1,
    endPage: index + 1,
  }));
  const plan = buildBookFlatPlan(edition, chapters, ranges, ranges.length + 1);
  const blank = plan.spreads.flatMap((spread) => [spread.left, spread.right]).find((page) => page?.blank);
  assert.equal(blank?.pageNumber, ranges.length + 1);
  assert.equal(blank?.section.blankReason, "measured-gap");
  assert.equal(blank?.section.rangeSource, "browser");
  assert.equal(plan.pageCount, ranges.length + 1);
});

test("opening-spread sections reserve a facing pair and align it after a blank page when needed", () => {
  const chapters = [
    chapter(1, "Title matter", "The title page.", "title_page"),
    chapter(2, "A regular section", "A single page of ordinary copy."),
    { ...chapter(3, "The opening", "A visual opener.", "feature"), layout_json: JSON.stringify({ pageComposition: "opening-spread" }) },
  ];
  const edition = book({ toc_enabled: false });
  const estimate = estimateBookPagination(edition, chapters);
  const opening = estimate.sections.find((section) => section.chapterId === 3);
  assert.equal(opening.openingSpread, true);
  assert.equal(opening.estimatedPages, 2);
  assert.equal(estimate.estimatedPages, 5);

  const plan = buildBookFlatPlan(edition, chapters);
  assert.equal(plan.pageCount, 5);
  assert.equal(plan.spreads[1].right.blank, true);
  assert.equal(plan.spreads[1].right.section.label, "Blank page");
  assert.equal(plan.sections.find((section) => section.chapterId === 3).alignmentBlankBefore, true);
  assert.equal(plan.spreads[2].left.section.chapterId, 3);
  assert.equal(plan.spreads[2].right.section.chapterId, 3);
  assert.equal(plan.spreads[2].left.section.openingSpread, true);
  assert.equal(plan.spreads[2].right.section.openingSpread, true);
});

test("flat plan carries measured long opening-spread overflow to the following section", () => {
  const chapters = [
    chapter(1, "Title matter", "The title page.", "title_page"),
    { ...chapter(2, "North light", Array(2600).fill("word").join(" "), "feature"), layout_json: JSON.stringify({ pageComposition: "opening-spread" }) },
    chapter(3, "After the opener", "The next section."),
  ];
  const edition = book({ toc_enabled: false });
  const estimate = estimateBookPagination(edition, chapters);
  const ranges = estimate.sections.map((section) => {
    if (section.chapterId === 1) return { id: section.id, startPage: 1, endPage: 1 };
    if (section.chapterId === 2) return { id: section.id, startPage: 2, endPage: 5 };
    return { id: section.id, startPage: 6, endPage: 6 };
  });
  const plan = buildBookFlatPlan(edition, chapters, ranges);
  const opening = plan.sections.find((section) => section.chapterId === 2);
  const following = plan.sections.find((section) => section.chapterId === 3);
  assert.equal(opening.rangeSource, "browser");
  assert.equal(opening.pageCount, 4);
  assert.equal(opening.startPage, 2);
  assert.equal(opening.endPage, 5);
  assert.equal(opening.alignmentBlankBefore, false);
  assert.equal(following.startPage, 6);
  assert.equal(plan.pageCount, 6);
});

test("opening-spread parity review flags measured recto starts and one-page collapses", () => {
  const chapters = [
    chapter(1, "Title matter", "The title page.", "title_page"),
    { ...chapter(2, "North light", "The opener."), layout_json: JSON.stringify({ pageComposition: "opening-spread" }) },
    chapter(3, "After the opener", "The next section."),
  ];
  const edition = book({ toc_enabled: false });
  const measured = [
    { id: "chapter:1", startPage: 1, endPage: 1 },
    { id: "chapter:2", startPage: 3, endPage: 3 },
    { id: "chapter:3", startPage: 4, endPage: 4 },
  ];
  const review = inspectOpeningSpreadParity(buildBookFlatPlan(edition, chapters, measured));
  assert.deepEqual(review.map(({ label, rangeSource, startsOnLeftPage, reservesFacingPair }) => ({ label, rangeSource, startsOnLeftPage, reservesFacingPair })), [{
    label: "North light",
    rangeSource: "browser",
    startsOnLeftPage: false,
    reservesFacingPair: false,
  }]);

  const aligned = inspectOpeningSpreadParity(buildBookFlatPlan(edition, chapters, [
    { id: "chapter:1", startPage: 1, endPage: 1 },
    { id: "chapter:2", startPage: 2, endPage: 4 },
    { id: "chapter:3", startPage: 5, endPage: 5 },
  ]));
  assert.equal(aligned[0].startsOnLeftPage, true);
  assert.equal(aligned[0].reservesFacingPair, true);
});

test("cover page planning uses the same reader-facing estimate as Export Studio", () => {
  const chapters = [
    chapter(1, "The Arrival", "The first story section.", "title_page"),
    chapter(2, "Signals", [
      "A short introduction.",
      "",
      ":::chart",
      JSON.stringify({ type: "bar", title: "Signals", labels: ["A", "B"], series: [{ name: "Value", values: [4, 8] }] }),
      ":::",
    ].join("\n")),
  ];
  const pagination = estimateBookPagination(book(), chapters);
  assert.equal(estimatedCoverPageCount(book(), chapters), pagination.estimatedPages);
  assert.equal(estimatedCoverPageCount(book(), []), 0);
  assert.ok(estimatedCoverPageCount(book({ dedication: "For the readers." }), []) > 0);
});

test("page map follows the export opening sequence and supplies a synthetic title page", () => {
  const { bookHtml } = require("./.compiled/src/lib/bookPublishing.js");
  const chapters = [
    chapter(1, "The Arrival", "The first story section."),
    chapter(2, "Title matter", "The authored title copy.", "title_page"),
    chapter(3, "Masthead", "The issue credits.", "masthead"),
  ];
  const authoredPlan = buildBookFlatPlan(book(), chapters);
  assert.deepEqual(authoredPlan.sections.slice(0, 4).map((section) => section.label), ["Title matter", "Contents", "Masthead", "The Arrival"]);

  const syntheticChapters = [chapter(4, "The Arrival", "The first story section.")];
  const syntheticPlan = buildBookFlatPlan(book(), syntheticChapters);
  assert.equal(syntheticPlan.sections[0].id, "matter:title-page");
  assert.equal(syntheticPlan.sections[0].label, "Title page");
  const html = bookHtml(book(), syntheticChapters);
  assert.ok(html.indexOf('class="title-page"') < html.indexOf('class="book-toc"'));
  assert.ok(html.indexOf('class="book-toc"') < html.indexOf('id="section-4"'));
});

test("portable exports warn when a manuscript uses an installed font family", () => {
  const custom = book({ font_family: "Avenir Next, Helvetica Neue, sans-serif" });
  const epubChecks = bookExportChecks(custom, [chapter(1, "The Arrival", "A complete opening chapter.")], "epub");
  const fontCheck = epubChecks.find((check) => check.id === "font-portability");
  assert.equal(fontCheck.severity, "warning");
  assert.match(fontCheck.detail, /does not embed font binaries/);
  assert.equal(bookExportChecks(custom, [chapter(1, "The Arrival", "A complete opening chapter.")], "print").some((check) => check.id === "font-portability"), false);
});

test("font diagnostics name exact variants and variable axis ranges", () => {
  assert.equal(fontWeightLabel(700), "Bold");
  assert.equal(fontRequestLabel({ family: "Avenir Next, Georgia, serif", weight: 700, style: "italic" }), "Avenir Next · Bold italic");
  assert.equal(fontAxisSummary([
    { tag: "wght", min: 100, default: 400, max: 900 },
    { tag: "ital", min: 0, default: 0, max: 1 },
  ]), "ital 0–1 · wght 100–900");

  const custom = book({ layout_json: JSON.stringify({ typography: { paragraph: { fontFamily: "Avenir Next", fontWeight: 700, fontStyle: "italic" } } }) });
  const check = bookExportChecks(custom, [chapter(1, "The Arrival", "A complete opening chapter.")], "html").find((item) => item.id === "font-portability");
  assert.match(check.detail, /Missing exact variant: Avenir Next · Bold italic/);
});

test("licensed font opt-in clears the portability warning for matched files", () => {
  const custom = book({ font_family: "Avenir Next, Georgia, serif" });
  const check = bookExportChecks(custom, [chapter(1, "The Arrival", "A complete opening chapter.")], "epub", {
    embedFonts: true,
    embeddedFontFamilies: ["Avenir Next"],
  }).find((item) => item.id === "font-portability");
  assert.equal(check, undefined);
});

test("font portability requests preserve selected weight and italic style", () => {
  const custom = book({ layout_json: JSON.stringify({ typography: { paragraph: { fontFamily: "Avenir Next", fontWeight: 700, fontStyle: "italic" } } }) });
  const chapters = [chapter(1, "The Arrival", "A complete opening chapter.", "title_page")];
  const requests = customFontRequests(custom, layoutForBook(custom), chapters);
  const request = requests.find((item) => item.family === "Avenir Next");
  assert.deepEqual(request, { family: "Avenir Next", weight: 700, style: "italic" });
  assert.equal(bookExportChecks(custom, chapters, "docx", { embedFonts: true, embeddedFontRequests: [request] }).some((item) => item.id === "font-portability"), false);
});

test("portable summaries inspect section-level font overrides", () => {
  const section = {
    ...chapter(1, "The Arrival", "A complete opening chapter."),
    layout_json: JSON.stringify({ typography: { paragraph: { fontFamily: "Baskerville, Georgia, serif" } } }),
  };
  const summary = bookPackageSummary(book(), [section], "html");
  assert.deepEqual(summary.customFonts, ["Baskerville, Georgia, serif"]);
  assert.equal(bookExportChecks(book(), [section], "html").some((check) => check.id === "font-portability"), true);
});

test("preflight surfaces contradictory pagination rules", () => {
  const custom = book({ layout_json: JSON.stringify({ typography: { paragraph: { breakBefore: true, breakAfter: true } } }) });
  const check = bookExportChecks(custom, [chapter(1, "The Arrival", "A complete opening chapter.")], "print").find((item) => item.id === "pagination-rules");
  assert.equal(check.severity, "warning");
  assert.match(check.detail, /force a break/);
});

test("print preflight reports a saved PDF page-count mismatch", () => {
  const chapters = [chapter(1, "The Arrival", "A complete opening chapter.")];
  const estimate = estimateBookPagination(book(), chapters).estimatedPages;
  const check = bookExportChecks(book(), chapters, "print", { pdfPageCount: estimate + 1 }).find((item) => item.id === "pdf-page-parity");
  assert.equal(check.severity, "warning");
  assert.match(check.detail, new RegExp(`saved PDF contains ${estimate + 1} pages`));
  assert.equal(bookExportChecks(book(), chapters, "print", { pdfPageCount: estimate }).some((item) => item.id === "pdf-page-parity"), false);
});

test("print preflight reports browser proof and saved PDF disagreement", () => {
  const chapters = [chapter(1, "The Arrival", "A complete opening chapter.")];
  const check = bookExportChecks(book(), chapters, "print", { pdfPageCount: 5, browserPageCount: 4 }).find((item) => item.id === "browser-pdf-parity");
  assert.equal(check.severity, "warning");
  assert.match(check.detail, /browser proof measures 4 interior pages/);
  assert.match(check.detail, /saved PDF contains 5/);
  assert.equal(bookExportChecks(book(), chapters, "print", { pdfPageCount: 4, browserPageCount: 4 }).some((item) => item.id === "browser-pdf-parity"), false);
});

test("print preflight reports PDF trim geometry mismatches", () => {
  const check = bookExportChecks(book(), [chapter(1, "The Arrival", "A complete opening chapter.")], "print", { pdfPageSizeParity: "mismatch" }).find((item) => item.id === "pdf-page-geometry");
  assert.equal(check.severity, "warning");
  assert.match(check.detail, /does not match the selected 6x9 trim/);
  assert.equal(bookExportChecks(book(), [chapter(1, "The Arrival", "A complete opening chapter.")], "print", { pdfPageSizeParity: "match" }).some((item) => item.id === "pdf-page-geometry"), false);
});

test("print preflight reports saved PDF font embedding gaps", () => {
  const chapters = [chapter(1, "The Arrival", "A complete opening chapter.")];
  const warning = bookExportChecks(book(), chapters, "print", {
    pdfFontEmbedding: { status: "mixed", fontCount: 3, embeddedFontCount: 2, unembeddedFontCount: 1, families: ["Georgia", "Helvetica"] },
  }).find((item) => item.id === "pdf-font-embedding");
  assert.equal(warning.severity, "warning");
  assert.match(warning.detail, /embeds 2 of 3 font resources/);
  const info = bookExportChecks(book(), chapters, "print", {
    pdfFontEmbedding: { status: "unknown", fontCount: 0, embeddedFontCount: 0, unembeddedFontCount: 0, families: [] },
  }).find((item) => item.id === "pdf-font-embedding-unknown");
  assert.equal(info.severity, "info");
});

test("print preflight reports literal PDF page content coverage", () => {
  const chapters = [chapter(1, "The Arrival", "A complete opening chapter.")];
  const warning = bookExportChecks(book(), chapters, "print", {
    pdfPageContent: { status: "partial", pageCount: 3, contentPageCount: 2, resourcesPageCount: 2 },
  }).find((item) => item.id === "pdf-page-content");
  assert.equal(warning.severity, "warning");
  assert.match(warning.detail, /content streams on 2 of 3 page dictionaries/);
  const info = bookExportChecks(book(), chapters, "print", {
    pdfPageContent: { status: "unknown", pageCount: 2, contentPageCount: 0, resourcesPageCount: 0 },
  }).find((item) => item.id === "pdf-page-content-unknown");
  assert.equal(info.severity, "info");
});

test("print preflight carries measured opening-spread parity issues into the package check", () => {
  const chapters = [
    chapter(1, "Title matter", "The title page.", "title_page"),
    { ...chapter(2, "North light", "The opener."), layout_json: JSON.stringify({ pageComposition: "opening-spread" }) },
    chapter(3, "After the opener", "The next section."),
  ];
  const check = bookExportChecks(book({ toc_enabled: false }), chapters, "print", {
    browserPageCount: 4,
    browserSectionRanges: [
      { id: "chapter:1", startPage: 1, endPage: 1 },
      { id: "chapter:2", startPage: 3, endPage: 3 },
      { id: "chapter:3", startPage: 4, endPage: 4 },
    ],
  }).find((item) => item.id === "opening-spread-parity");
  assert.equal(check.severity, "warning");
  assert.equal(check.chapterId, 2);
  assert.match(check.detail, /North light starts on page 3, not a left page/);
  assert.match(check.detail, /measures as 1 page/);
});

test("preflight groups attention items above finishing suggestions", () => {
  const checks = bookExportChecks(book({ author: "", description: "" }), [chapter(1, "The Arrival", "A complete opening chapter.")]);
  const groups = groupBookExportChecks(checks);
  assert.deepEqual(groups.attention.map((check) => check.id), ["author"]);
  assert.deepEqual(groups.suggestions.map((check) => check.id), ["description", "title-page"]);
});

test("an edition resolves cover and contents choices without altering the book", async () => {
  const { bookExportPayload } = require("./.compiled/src/lib/bookPublishing.js");
  const original = book({ layout_json: JSON.stringify({ cover: { enabled: true, masthead: "Cover masthead" } }) });
  const chapters = [chapter(1, "The Arrival", "A complete opening chapter.")];
  const edition = bookForExport(original, "html", { includeCover: false, includeContents: false });
  const html = await bookExportPayload(edition, chapters, "html");
  assert.doesNotMatch(html, /Cover masthead|<nav class="book-toc"/);
  assert.match(html, /A complete opening chapter/);
  assert.equal(bookPackageSummary(edition, chapters).contentsEntries, 0);
  assert.equal(bookPackageSummary(edition, chapters).cover, "off");
  assert.equal(layoutForBook(original).cover.enabled, true);
  assert.equal(original.toc_enabled, true);
  assert.equal(layoutForBook(bookForExport(original, "print")).cover.enabled, true);
  assert.equal(layoutForBook(bookForExport(original, "docx", { includeCover: true })).cover.enabled, false);
});

test("package artwork counts describe the actual selected format", () => {
  const sections = [chapter(1, "Images", [
    "![A plate](data:image/png;base64,AAAA){credit=Archive}",
    "![A sketch](data:image/webp;base64,AAAA)",
    "![A remote photo](https://example.com/photo.jpg)",
  ].join("\n\n"))];
  const word = bookPackageSummary(book(), sections, "docx");
  assert.equal(word.images, 1);
  assert.equal(word.imageDescriptions, 2);
  assert.equal(word.imageCredits, true);
  assert.equal(bookPackageSummary(book(), sections, "markdown").imageReferences, 3);
  const plain = bookPackageSummary(book(), sections, "txt");
  assert.equal(plain.images, 0);
  assert.equal(plain.imageDescriptions, 3);
});
