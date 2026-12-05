import type { TocEntry } from "./bookToc";
import type { BookFlatPlan } from "./bookPagination";
import { pageNumberText } from "./bookLayout";
import type { BookPaginationSectionRange } from "./bookPaginationMeasure";

export function contentsPageReference(entry: TocEntry, plan: BookFlatPlan, measured: BookPaginationSectionRange[] = []) {
  const id = entry.chapterId !== undefined ? `chapter:${entry.chapterId}` : `matter:${entry.matterKey}`;
  const section = plan.sections.find((section) => section.id === id);
  if (!section?.numbering || section.numbering.start === null) return null;
  const heading = measured.find((range) => range.id === `toc:${entry.id}`);
  const offset = heading ? Math.max(0, heading.startPage - section.startPage) : 0;
  return {
    label: pageNumberText(section.numbering.start + offset, section.numbering.rule.style, section.numbering.rule.customFormat),
    source: heading || entry.source !== "heading" && section.rangeSource === "browser" ? "browser" : "estimate",
  } as const;
}

/** Partition measured row heights without changing the manuscript's type size. */
export function fitContentsRows(heights: number[], availableHeight: number): Array<[number, number]> {
  const pages: Array<[number, number]> = [];
  let start = 0, used = 0;
  const capacity = Math.max(1, availableHeight);
  for (let index = 0; index < heights.length; index++) {
    const height = Math.max(1, heights[index]);
    if (index > start && used + height > capacity) { pages.push([start, index]); start = index; used = 0; }
    used += height;
  }
  if (heights.length) pages.push([start, heights.length]);
  return pages.length ? pages : [[0, 0]];
}
