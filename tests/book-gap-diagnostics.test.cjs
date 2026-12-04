const test = require("node:test");
const assert = require("node:assert/strict");
const { parseBookLayout } = require("./.compiled/src/lib/bookLayout.js");
const { canvasBlocks, canvasTextSource, DEFAULT_RICH_PRESENTATION } = require("./.compiled/src/lib/bookPublishing.js");
const { diagnosePageGaps, emptyCanvasTextBlocks, removeCanvasBlocks } = require("./.compiled/src/lib/bookGapDiagnostics.js");

function baseInput(content, overrides = {}) {
  const layout = parseBookLayout();
  return {
    content,
    typography: layout.typography,
    paragraphStyles: layout.paragraphStyles,
    ...overrides,
  };
}

test("page gap diagnosis identifies empty text frames before ordinary flow", () => {
  const content = [canvasTextSource("\u200B", DEFAULT_RICH_PRESENTATION), canvasTextSource("A paragraph", DEFAULT_RICH_PRESENTATION)].join("\n\n");
  const diagnostics = diagnosePageGaps(baseInput(content));
  assert.equal(diagnostics[0].cause, "empty-paragraph");
  assert.equal(diagnostics[0].control, "Review empty objects");
  assert.equal(emptyCanvasTextBlocks(content).length, 1);
});

test("page gap diagnosis reports paragraph spacing, forced breaks, and keep rules", () => {
  const spacing = { ...parseBookLayout().typography, paragraph: { ...parseBookLayout().typography.paragraph, spaceAfter: 1 } };
  const spacingContent = [canvasTextSource("First", DEFAULT_RICH_PRESENTATION), canvasTextSource("Second", DEFAULT_RICH_PRESENTATION)].join("\n\n");
  assert.equal(diagnosePageGaps(baseInput(spacingContent, { typography: spacing }))[0].cause, "paragraph-spacing");

  const forced = { ...parseBookLayout().typography, paragraph: { ...parseBookLayout().typography.paragraph, breakBefore: true } };
  assert.equal(diagnosePageGaps(baseInput(spacingContent, { typography: forced }))[0].cause, "forced-break");

  const keep = { ...parseBookLayout().typography, paragraph: { ...parseBookLayout().typography.paragraph, keepWithNext: true } };
  assert.equal(diagnosePageGaps(baseInput(spacingContent, { typography: keep }))[0].cause, "keep-rule");
});

test("page gap diagnosis distinguishes ordinary page-end flow", () => {
  const content = ["First paragraph", "Second paragraph"].join("\n\n");
  const blocks = canvasBlocks(content);
  const diagnostics = diagnosePageGaps(baseInput(content, { blocks, flowPageBreaks: [1] }));
  assert.equal(diagnostics[0].cause, "page-end-flow");
  assert.equal(diagnostics[0].pageIndex, 2);
});

test("empty-object cleanup removes only selected empty frames", () => {
  const empty = canvasTextSource("\u200B", DEFAULT_RICH_PRESENTATION);
  const prose = canvasTextSource("Keep this paragraph", DEFAULT_RICH_PRESENTATION);
  const content = [empty, prose].join("\n\n");
  const emptyBlocks = emptyCanvasTextBlocks(content);
  const next = removeCanvasBlocks(content, emptyBlocks);
  assert.equal(emptyCanvasTextBlocks(next).length, 0);
  assert.match(next, /Keep this paragraph/);
  assert.doesNotMatch(next, /\u200B/);
});
