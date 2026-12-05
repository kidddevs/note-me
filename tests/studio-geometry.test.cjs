const test = require("node:test");
const assert = require("node:assert/strict");
const { studioBounds, rotatedStudioBounds, alignStudioRects, distributeStudioRects, resizePageFrame } = require("./.compiled/src/lib/studioGeometry.js");
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.00001, `${actual} != ${expected}`);

test("page frame corners keep the opposite edge anchored without scaling typography", () => {
  const frame = { x: 10, y: 20, width: 80, height: 40, fontSize: 16 };
  for (const corner of ["nw", "ne", "sw", "se"]) {
    const next = resizePageFrame(frame, corner, 10, 5);
    assert.equal(next.fontSize, 16);
    if (corner.includes("w")) close(next.x + next.width, 90);
    else assert.equal(next.x, 10);
    if (corner.includes("n")) close(next.y + next.height, 60);
    else assert.equal(next.y, 20);
  }
  assert.deepEqual(frame, { x: 10, y: 20, width: 80, height: 40, fontSize: 16 });
});

test("page frame resizing clamps to the page and preserves anchors when snapping", () => {
  const frame = { x: 10.13, y: 20.23, width: 80.17, height: 40.19 };
  const nw = resizePageFrame(frame, "nw", 999, 999);
  close(nw.width, 20); close(nw.height, 4);
  close(nw.x + nw.width, frame.x + frame.width);
  close(nw.y + nw.height, frame.y + frame.height);
  const se = resizePageFrame(frame, "se", 999, 999);
  close(se.x + se.width, 100); close(se.height, 400);
  const edge = resizePageFrame(frame, "e", -12.21, 30, false);
  close(edge.width, 67.96); close(edge.height, frame.height);
  assert.equal(resizePageFrame(frame, "se", NaN, 0), frame);
});

test("page and cover rectangles share alignment without changing size or the other axis", () => {
  const rects = [{ id: "image", x: 30, y: 40, width: 20, height: 15 }, { id: "text", x: 70, y: 10, width: 30, height: 25 }];
  const before = JSON.stringify(rects);
  const aligned = alignStudioRects(rects, "center-x", { x: 0, y: 0, width: 100, height: 140 });
  assert.deepEqual(aligned.map((r) => [r.x, r.y, r.width, r.height]), [[40, 40, 20, 15], [35, 10, 30, 25]]);
  assert.deepEqual(alignStudioRects(rects, "bottom").map((r) => r.y), [40, 30]);
  assert.equal(JSON.stringify(rects), before);
});

test("equal gaps and equal centers handle different sizes and preserve input order", () => {
  const rects = [{ id: "last", x: 90, y: 5, width: 10, height: 10 }, { id: "first", x: 0, y: 6, width: 20, height: 10 }, { id: "middle", x: 30, y: 7, width: 10, height: 10 }];
  const gaps = distributeStudioRects(rects, "horizontal", "gaps");
  const centers = distributeStudioRects(rects, "horizontal", "centers");
  assert.deepEqual(gaps.map((r) => [r.id, r.x, r.y]), [["last", 90, 5], ["first", 0, 6], ["middle", 50, 7]]);
  assert.equal(centers[2].x, 47.5);
  assert.equal(rects[2].x, 30);
  const vertical = distributeStudioRects(rects.map((r) => ({ ...r, y: r.x, height: r.width })), "vertical");
  assert.equal(vertical[2].y, 50);
  assert.equal(vertical[2].x, 30);
});

test("rotated visual bounds keep their center and include every corner", () => {
  const rect = { x: 10, y: 20, width: 40, height: 10 };
  const bounds = rotatedStudioBounds(rect, 90);
  close(bounds.x, 25); close(bounds.y, 5); close(bounds.width, 10); close(bounds.height, 40);
  const diagonal = rotatedStudioBounds(rect, -45);
  close(diagonal.x + diagonal.width / 2, 30);
  close(diagonal.y + diagonal.height / 2, 25);
  close(diagonal.width, 50 / Math.sqrt(2));
});

test("empty, malformed and insufficient geometry has no arrangement result", () => {
  assert.equal(studioBounds([]), null);
  assert.equal(studioBounds([{ x: 0, y: NaN, width: 20, height: 10 }]), null);
  assert.deepEqual(alignStudioRects([{ x: 0, y: 0, width: -20, height: 10 }], "left"), []);
  assert.deepEqual(distributeStudioRects([{ x: 0, y: 0, width: 20, height: 10 }], "horizontal"), []);
});

test("overlapping selections can be distributed without silently expanding their span", () => {
  const rects = [{ x: 0, y: 0, width: 50, height: 10 }, { x: 10, y: 0, width: 40, height: 10 }, { x: 30, y: 0, width: 50, height: 10 }];
  const result = distributeStudioRects(rects, "horizontal");
  assert.deepEqual(result.map((r) => r.x), [0, 20, 30]);
  assert.deepEqual(studioBounds(result), studioBounds(rects));
});
