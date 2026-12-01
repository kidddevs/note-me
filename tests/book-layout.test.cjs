const test = require("node:test");
const assert = require("node:assert/strict");
const {
  DEFAULT_BOOK_LAYOUT,
  DEFAULT_BOOK_TYPOGRAPHY,
  layoutForBook,
  serializeBookLayout,
  titleStyleForLayout,
  patchTitleStyle,
  EDITORIAL_PARAGRAPH_STYLES,
  SECTION_PAGE_MASTERS,
  hasEditorialStyles,
  hasSectionLayoutOverride,
  layoutForChapter,
  mergeEditorialStyles,
  pageNumberForSection,
  pageNumberText,
  parseBookLayout,
  layoutTokenText,
  sectionLayoutOverrideJson,
  sectionPageMasterLayout,
  suggestedSectionPageMaster,
} = require("./.compiled/src/lib/bookLayout.js");

function publishingBook(overrides = {}) {
  return {
    id: 1,
    title: "Field Notes",
    subtitle: "",
    author: "A. Editor",
    description: "",
    genre: "Independent magazine",
    status: "draft",
    trim_size: "8.5x11",
    font_family: "serif",
    font_size: 10.5,
    line_height: 1.45,
    paragraph_spacing: 0.35,
    margin: 0.55,
    word_goal: 12000,
    cover_color: "#b04a31",
    dedication: "",
    epigraph: "",
    copyright_text: "",
    acknowledgements: "",
    toc_enabled: true,
    toc_title: "In this issue",
    toc_depth: 3,
    toc_include_front_matter: false,
    toc_include_back_matter: false,
    layout_json: JSON.stringify(DEFAULT_BOOK_LAYOUT),
    created_at: "",
    updated_at: "",
    ...overrides,
  };
}

test("invalid layouts normalize to safe publishing defaults", () => {
  assert.deepEqual(parseBookLayout("not-json"), DEFAULT_BOOK_LAYOUT);
  const parsed = parseBookLayout(JSON.stringify({
    pageNumbering: { enabled: true, style: "invalid", start: -4, startSection: "invalid" },
    typography: { paragraph: { fontSize: 400, lineHeight: 0.1, nestedWords: 99 } },
  }));
  assert.equal(parsed.pageNumbering.style, "arabic");
  assert.equal(parsed.pageNumbering.start, 1);
  assert.equal(parsed.pageNumbering.startSection, "story");
  assert.equal(parsed.typography.paragraph.fontSize, 96);
  assert.equal(parsed.typography.paragraph.lineHeight, 0.8);
  assert.equal(parsed.typography.paragraph.nestedWords, 12);
});

test("drop cap heights stay within the readable two-to-five line range", () => {
  assert.equal(parseBookLayout("{}").typography.paragraph.dropCapLines, 3);
  assert.equal(parseBookLayout(JSON.stringify({ typography: { paragraph: { dropCapLines: 1 } } })).typography.paragraph.dropCapLines, 2);
  assert.equal(parseBookLayout(JSON.stringify({ typography: { paragraph: { dropCapLines: 99 } } })).typography.paragraph.dropCapLines, 5);
  assert.equal(parseBookLayout(JSON.stringify({ paragraphStyles: [{ id: "opening", name: "Opening", style: { dropCapLines: 6 } }] })).paragraphStyles[0].style.dropCapLines, 5);
});

test("feature openings avoid justified drop-cap word gaps", () => {
  const opening = parseBookLayout("{}").paragraphStyles.find((style) => style.id === "feature-opening");
  assert.equal(opening?.style.textAlign, "left");
});

test("page colors default to white and parse independently from the cover", () => {
  assert.equal(parseBookLayout("{}").pageColor, "#ffffff");
  assert.equal(parseBookLayout("{}").accentColor, "#a56b3e");
  const parsed = parseBookLayout(JSON.stringify({ pageColor: "#22201d", accentColor: "#6f7f6d" }));
  assert.equal(parsed.pageColor, "#22201d");
  assert.equal(parsed.accentColor, "#6f7f6d");
});

test("paper patterns normalize and clamp to useful journal settings", () => {
  const defaults = parseBookLayout("{}");
  assert.equal(defaults.pagePattern, "blank");
  assert.equal(defaults.pagePatternColor, "#c9c0b4");
  assert.equal(defaults.pagePatternSpacing, 0.28);
  const parsed = parseBookLayout(JSON.stringify({ pagePattern: "dotted", pagePatternColor: "#6f7f6d", pagePatternSpacing: 0.12 }));
  assert.equal(parsed.pagePattern, "dotted");
  assert.equal(parsed.pagePatternColor, "#6f7f6d");
  assert.equal(parsed.pagePatternSpacing, 0.15);
  assert.equal(parseBookLayout(JSON.stringify({ pagePattern: "invalid" })).pagePattern, "blank");
  assert.equal(parseBookLayout(JSON.stringify({ pagePatternSpacing: 9 })).pagePatternSpacing, 0.6);
  assert.equal(parseBookLayout("{}").freeMargins, false);
  assert.equal(parseBookLayout(JSON.stringify({ freeMargins: true })).freeMargins, true);
  assert.equal(parseBookLayout(JSON.stringify({ pageComposition: "opening-spread" })).pageComposition, "opening-spread");
  assert.equal(parseBookLayout(JSON.stringify({ pageComposition: "invalid" })).pageComposition, "single");
});

test("page margins normalize per edge and fall back to the book margin", () => {
  const parsed = parseBookLayout(JSON.stringify({ pageMargins: { top: 1.5, right: -1, bottom: 0.75, left: 9 } }));
  assert.deepEqual(parsed.pageMargins, { top: 1.5, right: 0.2, bottom: 0.75, left: 3 });
  const fallback = parseBookLayout(undefined, undefined, { top: 0.75, right: 0.8, bottom: 0.9, left: 1 });
  assert.deepEqual(fallback.pageMargins, { top: 0.75, right: 0.8, bottom: 0.9, left: 1 });
});

test("paragraph style presets preserve advanced publication controls", () => {
  const parsed = parseBookLayout(JSON.stringify({
    paragraphStyles: [{
      id: "magazine-feature",
      name: "Magazine feature",
      style: {
        fontFamily: "sans",
        fontSize: 18,
        color: "accent",
        underline: true,
        strikethrough: true,
        textCase: "small-caps",
        hyphenation: true,
        columns: 3,
        columnGap: 1.5,
        ruleAbove: { enabled: true, width: 2, color: "#111111", style: "dashed", offset: 0.4 },
        ruleBelow: { enabled: true, width: 1, color: "accent", style: "solid", offset: 0.2 },
        border: { enabled: true, width: 1, color: "accent", style: "solid", padding: 1, radius: 8 },
        shading: { enabled: true, color: "accent" },
        bullets: { enabled: true, type: "number", marker: "1.", indent: 2 },
        grep: { enabled: true, pattern: "\\b[A-Z]{2,}\\b", style: "accent", color: "#111111" },
        tabs: [{ position: 1.5, align: "left" }],
      },
    }],
  }));
  assert.equal(parsed.paragraphStyles.length, 1);
  const style = parsed.paragraphStyles[0];
  assert.equal(style.id, "magazine-feature");
  assert.equal(style.name, "Magazine feature");
  assert.equal(style.style.fontSize, 18);
  assert.equal(style.style.color, "accent");
  assert.equal(style.style.textCase, "small-caps");
  assert.equal(style.style.columns, 3);
  assert.equal(style.style.columnGap, 1.5);
  assert.equal(style.style.ruleAbove.style, "dashed");
  assert.equal(style.style.border.radius, 8);
  assert.equal(style.style.bullets.type, "number");
  assert.equal(style.style.tabs[0].position, 1.5);
  assert.ok(parsed.paragraphStyles.some((preset) => preset.id !== "magazine-feature") === false);
});
test("magazine typography controls normalize for print and EPUB", () => {
  const parsed = parseBookLayout(JSON.stringify({
    baselineGrid: { enabled: true, spacing: 0.12, color: "#6f7f6d" },
    typography: {
      paragraph: {
        keepLines: true,
        breakBefore: true,
        widows: 3,
        orphans: 4,
        ligatures: "none",
        figureStyle: "oldstyle",
        hangingPunctuation: true,
        lastLineAlign: "left",
      },
    },
  }));
  assert.equal(parsed.baselineGrid.enabled, true);
  assert.equal(parsed.baselineGrid.spacing, 0.12);
  assert.equal(parsed.baselineGrid.color, "#6f7f6d");
  assert.equal(parsed.typography.paragraph.keepLines, true);
  assert.equal(parsed.typography.paragraph.breakBefore, true);
  assert.equal(parsed.typography.paragraph.widows, 3);
  assert.equal(parsed.typography.paragraph.orphans, 4);
  assert.equal(parsed.typography.paragraph.ligatures, "none");
  assert.equal(parsed.typography.paragraph.figureStyle, "oldstyle");
  assert.equal(parsed.typography.paragraph.hangingPunctuation, true);
  assert.equal(parsed.typography.paragraph.lastLineAlign, "left");

  const issue = parseBookLayout(JSON.stringify({ publication: { volume: "02", issue: "04", season: "Summer", year: "2026" } }));
  assert.deepEqual(issue.publication, { volume: "02", issue: "04", season: "Summer", year: "2026" });

  const fallback = parseBookLayout(JSON.stringify({ baselineGrid: { spacing: 9 }, typography: { paragraph: { widows: 99, ligatures: "invalid" } } }));
  assert.equal(fallback.baselineGrid.spacing, 0.6);
  assert.equal(fallback.typography.paragraph.widows, 5);
  assert.equal(fallback.typography.paragraph.ligatures, "normal");
});

test("missing paragraph style libraries fall back to the built-in presets", () => {
  const parsed = parseBookLayout("{}");
  assert.ok(parsed.paragraphStyles.length >= 6);
  assert.ok(parsed.paragraphStyles.some((preset) => preset.id === "body-classic"));
  assert.ok(parsed.paragraphStyles.every((preset) => preset.style.ruleAbove && preset.style.border && preset.style.bullets));
});

test("cover design normalizes structured cover copy and artwork", () => {
  const defaults = parseBookLayout("{}").cover;
  assert.equal(defaults.enabled, false);
  assert.equal(defaults.template, "masthead");
  assert.equal(defaults.showIssueLine, true);
  assert.equal(defaults.showBarcode, true);
  assert.deepEqual(defaults.coverLines, []);
  const parsed = parseBookLayout(JSON.stringify({
    cover: {
      enabled: true,
      template: "type-led",
      masthead: "FIELD NOTES",
      kicker: "Independent magazine",
      headline: "The slow issue",
      issueLine: "Issue 04",
      coverLines: [{ label: "Feature", text: "A case for slow looking" }, { label: "", text: "" }],
      price: "$12",
      textColor: "not-a-color",
      accentColor: "#f2c6a0",
      imageFit: "contain",
      alignment: "center",
    },
  })).cover;
  assert.equal(parsed.enabled, true);
  assert.equal(parsed.template, "type-led");
  assert.equal(parsed.masthead, "FIELD NOTES");
  assert.equal(parsed.textColor, "");
  assert.equal(parsed.accentColor, "#f2c6a0");
  assert.equal(parsed.imageFit, "contain");
  assert.equal(parsed.alignment, "center");
  assert.deepEqual(parsed.coverLines, [{ label: "Feature", text: "A case for slow looking" }]);
});

test("the editorial style kit merges once and is idempotent", () => {
  const once = mergeEditorialStyles(DEFAULT_BOOK_LAYOUT.paragraphStyles);
  assert.equal(once.length, DEFAULT_BOOK_LAYOUT.paragraphStyles.length + EDITORIAL_PARAGRAPH_STYLES.length);
  assert.equal(hasEditorialStyles(once), true);
  assert.equal(mergeEditorialStyles(once).length, once.length);
  const kicker = once.find((style) => style.id === "editorial-kicker");
  assert.equal(kicker.style.textCase, "uppercase");
  assert.equal(kicker.style.color, "accent");
  assert.equal(kicker.style.fontFamily, "sans");
});

test("issue tokens resolve in running heads and footers", () => {
  const book = { title: "Field Notes", author: "A. Editor" };
  const publication = { volume: "02", issue: "04", season: "Summer", year: "2026" };
  const resolved = layoutTokenText("{{issueLine}} · {{season}} {{year}} · {{page}}", book, "Feature", "12", publication);
  assert.equal(resolved, "Volume 02 · Issue 04 · Summer 2026 · 12");
  assert.equal(layoutTokenText("{{volume}}/{{issue}}", book, "", "", publication), "02/04");
});

test("section page layouts inherit the book and store only their differences", () => {
  const book = publishingBook();
  const bookLayout = parseBookLayout(book.layout_json);
  const chapter = {
    layout_json: JSON.stringify({
      pageColor: "#f3eadc",
      pageMargins: { top: 0.5, right: 0.6, bottom: 0.7, left: 0.8 },
      freeMargins: true,
      header: { left: "Field Notes", center: "{{section}}", right: "" },
      footer: { left: "", center: "", right: "" },
      pageNumbering: { ...DEFAULT_BOOK_LAYOUT.pageNumbering, enabled: true, placement: "right", style: "roman-lower", start: 7 },
    }),
  };
  const chapterLayout = layoutForChapter(book, chapter);
  assert.equal(chapterLayout.pageColor, "#f3eadc");
  assert.equal(chapterLayout.freeMargins, true);
  assert.equal(chapterLayout.pageMargins.left, 0.8);
  assert.equal(chapterLayout.header.left, "Field Notes");
  assert.equal(chapterLayout.footer.center, "");
  assert.equal(chapterLayout.pageNumbering.style, "roman-lower");
  assert.equal(chapterLayout.pageNumbering.start, 7);
  assert.deepEqual(chapterLayout.typography, bookLayout.typography);
  assert.deepEqual(chapterLayout.paragraphStyles, bookLayout.paragraphStyles);
  assert.equal(layoutForChapter(book, { layout_json: "{}" }).pageColor, bookLayout.pageColor);

  const diff = JSON.parse(sectionLayoutOverrideJson(bookLayout, chapterLayout));
  assert.equal(diff.pageColor, "#f3eadc");
  assert.equal(diff.freeMargins, true);
  assert.equal(diff.header.left, "Field Notes");
  assert.equal(diff.pageNumbering.style, "roman-lower");
  assert.equal(diff.pageNumbering.start, 7);
  assert.equal(diff.typography, undefined);
  assert.equal(diff.paragraphStyles, undefined);
  assert.equal(hasSectionLayoutOverride(JSON.stringify(diff)), true);
  assert.equal(hasSectionLayoutOverride("{}"), false);
});

test("page masters produce deterministic section page fields", () => {
  const bookLayout = parseBookLayout(publishingBook().layout_json);
  const feature = sectionPageMasterLayout(bookLayout, "feature");
  assert.equal(feature.pageColor, "#fffdf8");
  assert.equal(feature.accentColor, "#b04a31");
  assert.deepEqual(feature.pageMargins, { top: 0.7, right: 0.6, bottom: 0.75, left: 0.8 });
  assert.deepEqual(feature.typography, bookLayout.typography);
  const cover = sectionPageMasterLayout(bookLayout, "cover");
  assert.equal(cover.freeMargins, true);
  assert.deepEqual(cover.pageMargins, { top: 0.35, right: 0.35, bottom: 0.35, left: 0.35 });
  assert.equal(cover.pageNumbering.enabled, false);
  assert.deepEqual(cover.header, { left: "", center: "", right: "" });
  assert.deepEqual(cover.footer, { left: "", center: "", right: "" });
  assert.deepEqual(
    SECTION_PAGE_MASTERS.map((master) => master.id),
    ["feature", "photo-essay", "opening-spread", "department", "recipe", "cover", "contents", "full-bleed", "advertisement", "colophon"],
  );
  assert.equal(suggestedSectionPageMaster("photo_essay"), "photo-essay");
  assert.equal(suggestedSectionPageMaster("recipe"), "recipe");
  assert.equal(suggestedSectionPageMaster("advertisement"), "advertisement");
  assert.equal(suggestedSectionPageMaster("interview"), "feature");
  assert.equal(suggestedSectionPageMaster("review"), "department");

  const photoEssay = sectionPageMasterLayout(bookLayout, "photo-essay");
  assert.equal(photoEssay.pageColor, "#f7f4ee");
  assert.equal(photoEssay.accentColor, "#6f7f6d");
  assert.equal(photoEssay.freeMargins, true);
  assert.deepEqual(photoEssay.pageMargins, { top: 0.45, right: 0.45, bottom: 0.55, left: 0.45 });

  const openingSpread = sectionPageMasterLayout(bookLayout, "opening-spread");
  assert.equal(openingSpread.pageComposition, "opening-spread");
  assert.equal(openingSpread.freeMargins, true);
  assert.deepEqual(openingSpread.pageMargins, { top: 0.5, right: 0.45, bottom: 0.6, left: 0.45 });

  assert.equal(sectionPageMasterLayout(openingSpread, "photo-essay").pageComposition, "single");

  const recipe = sectionPageMasterLayout(bookLayout, "recipe");
  assert.equal(recipe.pagePattern, "ruled");
  assert.equal(recipe.pagePatternColor, "#e3d4c5");
  assert.equal(recipe.pagePatternSpacing, 0.34);
  assert.equal(recipe.freeMargins, false);

  const advertisement = sectionPageMasterLayout(bookLayout, "advertisement");
  assert.equal(advertisement.pageColor, "#22201d");
  assert.equal(advertisement.freeMargins, true);
  assert.equal(advertisement.pageNumbering.enabled, false);
  assert.deepEqual(advertisement.header, { left: "", center: "", right: "" });
  assert.deepEqual(advertisement.footer, { left: "", center: "", right: "" });
});

test("page numbering honors start bands, overrides, and roman/custom styles", () => {
  const layout = {
    ...DEFAULT_BOOK_LAYOUT,
    pageNumbering: {
      ...DEFAULT_BOOK_LAYOUT.pageNumbering,
      enabled: true,
      start: 3,
      startSection: "story",
      rules: {
        "opening:9": { enabled: true, style: "roman-lower", start: 1, customFormat: "{n}" },
        "story:12": { enabled: true, style: "custom", start: 7, customFormat: "Leaf {n}" },
      },
    },
  };
  assert.equal(pageNumberForSection(layout, "opening", "opening", 0), null);
  assert.equal(pageNumberForSection(layout, "opening:9", "opening", 1), "ii");
  assert.equal(pageNumberForSection(layout, "story", "story", 2), "5");
  assert.equal(pageNumberForSection(layout, "story:12", "story", 0), "Leaf 7");
  assert.equal(pageNumberText(14, "roman-upper", "{n}"), "XIV");
});


test("title styles persist by reference, inherit preset edits and fall back after deletion", () => {
  const source = parseBookLayout();
  source.titleStyleId = "display-title";
  const parsed = parseBookLayout(serializeBookLayout(source));
  const preset = parsed.paragraphStyles.find((style) => style.id === "display-title");
  assert.equal(parsed.titleStyleId, "display-title");
  assert.equal(titleStyleForLayout(parsed).fontSize, preset.style.fontSize);
  preset.style = { ...preset.style, fontSize: 42, spaceAfter: 1.2 };
  assert.equal(titleStyleForLayout(parsed).fontSize, 42);
  assert.equal(parsed.typography.title.fontSize, DEFAULT_BOOK_TYPOGRAPHY.title.fontSize);
  parsed.paragraphStyles = parsed.paragraphStyles.filter((style) => style.id !== parsed.titleStyleId);
  assert.equal(titleStyleForLayout(parsed).fontSize, parsed.typography.title.fontSize);
  assert.equal(titleStyleForLayout(parseBookLayout('{"titleStyleId":5}')).fontSize, DEFAULT_BOOK_TYPOGRAPHY.title.fontSize);
});

test("unconfigured headings keep their hierarchy and saved sizes remain authoritative", () => {
  const layout = layoutForBook(publishingBook({ layout_json: "", font_size: 14, line_height: 1.7 }));
  assert.equal(layout.typography.paragraph.fontSize, 14);
  assert.equal(layout.typography.quote.lineHeight, 1.7);
  assert.equal(layout.typography.title.fontSize, DEFAULT_BOOK_TYPOGRAPHY.title.fontSize);
  assert.equal(layout.typography.heading1.fontSize, DEFAULT_BOOK_TYPOGRAPHY.heading1.fontSize);
  const saved = layoutForBook(publishingBook({ layout_json: JSON.stringify({ typography: { title: { fontSize: 18 } } }) }));
  assert.equal(saved.typography.title.fontSize, 18);
});


test("title formatting edits the linked preset or base role without touching other roles", () => {
  const original = parseBookLayout();
  const base = patchTitleStyle(original, { underline: true });
  assert.equal(base.typography.title.underline, true);
  assert.equal(original.typography.title.underline, false);
  assert.equal(base.typography.paragraph, original.typography.paragraph);
  const linked = { ...original, titleStyleId: "display-title" };
  const next = patchTitleStyle(linked, { fontWeight: 700 });
  assert.equal(titleStyleForLayout(next).fontWeight, 700);
  assert.equal(next.typography.title, linked.typography.title);
  assert.equal(next.paragraphStyles.find((style) => style.id === "caption"), linked.paragraphStyles.find((style) => style.id === "caption"));
  const prose = patchTitleStyle(linked, { columns: 3, dropCap: true, nestedStyle: "bold" });
  assert.equal(titleStyleForLayout(prose).columns, 1);
  assert.equal(titleStyleForLayout(prose).dropCap, false);
  assert.equal(titleStyleForLayout(prose).nestedStyle, "none");
  assert.equal(prose.paragraphStyles.find((style) => style.id === "display-title").style.columns, 3);
});
