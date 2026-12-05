const test = require("node:test");
const assert = require("node:assert/strict");
const { parseBookLayout, serializeBookLayout } = require("./.compiled/src/lib/bookLayout.js");
const { resolveBookPageNumbers } = require("./.compiled/src/lib/bookNumbering.js");
const { fitContentsRows } = require("./.compiled/src/lib/bookContents.js");
const section = (id, band, startPage, endPage, chapterId) => ({ id, band, startPage, endPage, chapterId });
const sections = [section("matter:title-page", "opening", 1, 1), section("contents", "contents", 2, 3), section("chapter:1", "story", 4, 8, 1), section("chapter:2", "story", 10, 11, 2), section("chapter:3", "closing", 12, 14, 3)];
const layout = (change = {}) => parseBookLayout(JSON.stringify({ pageNumbering: { enabled: true, ...change } }));

test("continuous folios count physical pages and alignment blanks, and start at the chosen section", () => {
  let numbers = resolveBookPageNumbers(layout(), sections);
  assert.equal(numbers.get("contents").first, null);
  assert.equal(numbers.get("chapter:1").first, "1");
  assert.equal(numbers.get("chapter:1").last, "5");
  assert.equal(numbers.get("chapter:2").first, "7");
  assert.equal(numbers.get("chapter:3").first, "9");
  numbers = resolveBookPageNumbers(layout({ startAt: "chapter:2", start: 20 }), sections);
  assert.equal(numbers.get("chapter:1").first, null);
  assert.equal(numbers.get("chapter:2").first, "20");
  assert.equal(numbers.get("chapter:3").first, "22");
});

test("multiple sequences count contents as front matter and restart story/back matter independently", () => {
  const numbers = resolveBookPageNumbers(layout({ mode: "multiple", sequences: { back: { style: "roman-upper", start: 3 } } }), sections);
  assert.equal(numbers.get("matter:title-page").first, "i");
  assert.equal(numbers.get("contents").first, "ii");
  assert.equal(numbers.get("contents").last, "iii");
  assert.equal(numbers.get("chapter:1").first, "1");
  assert.equal(numbers.get("chapter:2").first, "7");
  assert.equal(numbers.get("chapter:3").first, "III");
  assert.equal(numbers.get("chapter:3").last, "V");
  assert.equal(numbers.get("chapter:3").restart, true);
});

test("hidden folios keep counting and explicit overrides preserve custom starts and formats", () => {
  const numbers = resolveBookPageNumbers(layout({ rules: { "story:1": { enabled: false }, "closing:3": { enabled: true, style: "custom", start: 40, customFormat: "B-{n}" } } }), sections);
  assert.equal(numbers.get("chapter:1").first, null);
  assert.equal(numbers.get("chapter:1").counterStart, 1);
  assert.equal(numbers.get("chapter:1").restart, true);
  assert.equal(numbers.get("chapter:2").first, "7");
  assert.equal(numbers.get("chapter:3").first, "B-40");
  assert.equal(numbers.get("chapter:3").last, "B-42");
});

test("legacy layouts round-trip safely and missing start sections fall back to the selected band", () => {
  const parsed = layout({ startAt: "chapter:999", style: "roman-lower" });
  assert.equal(parsed.pageNumbering.mode, "single");
  assert.deepEqual(parseBookLayout(serializeBookLayout(parsed)), parsed);
  assert.equal(resolveBookPageNumbers(parsed, sections).get("chapter:1").first, "i");
  assert.equal(parsed.contents.placement, "section");
});

test("measured contents rows fit pages without shrinking type or losing tall rows", () => {
  assert.deepEqual(fitContentsRows([20, 30, 60, 10], 70), [[0, 2], [2, 4]]);
  assert.deepEqual(fitContentsRows([200, 10], 70), [[0, 1], [1, 2]]);
  assert.deepEqual(fitContentsRows([], 70), [[0, 0]]);
});
