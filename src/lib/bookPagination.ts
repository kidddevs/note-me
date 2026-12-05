import { layoutForBook, layoutForChapter, type BookLayout, type BookTextStyle } from "./bookLayout";
import { bookReaderSections, buildBookToc } from "./bookToc";
import { canvasBlocks, chapterPageBand, imageFrameAspectRatio, plainTextContent, wordCount, type PageBand } from "./bookPublishing";
import { resolveBookPageNumbers, type ResolvedPageNumbers } from "./bookNumbering";
import { pageNumberText } from "./bookLayout";
import { parseChapterWorkflow } from "./bookWorkflow";
import type { Book, Chapter } from "./types";
import { readBookPaginationMeasurement, type BookPaginationSectionRange } from "./bookPaginationMeasure";

export interface BookPaginationSection {
  id: string;
  label: string;
  band: PageBand;
  openingSpread: boolean;
  chapterId?: number;
  words: number;
  visualBlocks: number;
  forcedBreaks: number;
  protectedBlocks: number;
  estimatedPages: number;
}

export interface BookPaginationEstimate {
  estimatedPages: number;
  textCapacity: number;
  sections: BookPaginationSection[];
}

export type BookFlatPlanStatus = "draft" | "revising" | "ready" | "matter";

export interface BookFlatPlanSection extends BookPaginationSection {
  startPage: number;
  endPage: number;
  pageCount: number;
  rangeSource: "estimate" | "browser";
  status: BookFlatPlanStatus;
  numbering?: ResolvedPageNumbers;
  alignmentBlankBefore?: boolean;
  blankReason?: "opening-spread" | "measured-gap";
}

export interface BookFlatPlanPage {
  pageNumber: number;
  side: "left" | "right";
  section: BookFlatPlanSection;
  sectionPage: number;
  blank?: boolean;
  folio?: string | null;
}

export interface BookFlatPlanSpread {
  spreadNumber: number;
  left: BookFlatPlanPage | null;
  right: BookFlatPlanPage | null;
}

export interface BookFlatPlan {
  estimatedPages: number;
  pageCount: number;
  spreadCount: number;
  sections: BookFlatPlanSection[];
  spreads: BookFlatPlanSpread[];
}

export interface BookOpeningSpreadReview {
  id: string;
  label: string;
  chapterId?: number;
  rangeSource: BookFlatPlanSection["rangeSource"];
  startPage: number;
  endPage: number;
  pageCount: number;
  startsOnLeftPage: boolean;
  reservesFacingPair: boolean;
}

/**
 * Compare measured opening-spread ranges with the two-page print contract.
 * Page one is the opening recto, so even-numbered pages are left/verso pages.
 * Estimate ranges are returned too, but callers should only flag measured
 * ranges as parity failures.
 */
export function inspectOpeningSpreadParity(plan: Pick<BookFlatPlan, "sections">): BookOpeningSpreadReview[] {
  return plan.sections
    .filter((section) => section.openingSpread)
    .map((section) => ({
      id: section.id,
      label: section.label,
      chapterId: section.chapterId,
      rangeSource: section.rangeSource,
      startPage: section.startPage,
      endPage: section.endPage,
      pageCount: section.pageCount,
      startsOnLeftPage: section.startPage % 2 === 0,
      reservesFacingPair: section.pageCount >= 2,
    }));
}

interface TrimDimensions {
  width: number;
  height: number;
}

interface PageGeometry {
  widthPoints: number;
  heightPoints: number;
  columnWidth: number;
  leading: number;
  columns: number;
}

function trimDimensions(trimSize: string): TrimDimensions {
  const [width, height] = (trimSize || "6x9").split("x").map((part) => Number.parseFloat(part));
  return {
    width: Number.isFinite(width) && width > 0 ? width : 6,
    height: Number.isFinite(height) && height > 0 ? height : 9,
  };
}

function pageGeometry(trimSize: string, layout: BookLayout): PageGeometry {
  const trim = trimDimensions(trimSize);
  const margins = layout.pageMargins;
  const widthPoints = Math.max(144, (trim.width - margins.left - margins.right) * 72);
  const heightPoints = Math.max(288, (trim.height - margins.top - margins.bottom) * 72);
  const paragraph = layout.typography.paragraph;
  const fontSize = Math.max(6, paragraph.fontSize);
  const columns = Math.max(1, paragraph.columns);
  const columnGap = Math.max(0, (columns - 1) * paragraph.columnGap * fontSize);
  const columnWidth = Math.max(72, (widthPoints - columnGap) / columns);
  const leading = Math.max(9, fontSize * paragraph.lineHeight);
  return { widthPoints, heightPoints, columnWidth, leading, columns };
}

function wordsPerPage(trimSize: string, layout: BookLayout) {
  const geometry = pageGeometry(trimSize, layout);
  const { heightPoints, columnWidth, leading, columns } = geometry;
  const paragraph = layout.typography.paragraph;
  const fontSize = Math.max(6, paragraph.fontSize);
  const averageCharacterWidth = Math.max(3, fontSize * 0.49 + Math.max(0, paragraph.letterSpacing) * fontSize);
  const charactersPerLine = Math.max(18, Math.floor(columnWidth / averageCharacterWidth));
  const wordsPerLine = Math.max(3, charactersPerLine / 5.2);
  const linesPerPage = Math.max(10, Math.floor(heightPoints / leading));
  const paragraphSpacing = Math.max(0, paragraph.spaceBefore + paragraph.spaceAfter);
  const spacingFactor = Math.max(0.72, 1 - paragraphSpacing / 18);
  return Math.max(40, Math.floor(linesPerPage * wordsPerLine * columns * 0.9 * spacingFactor));
}

function pagesForSection(words: number, capacity: number, hasTitle: boolean, visualPageUnits = 0, forcedBreaks = 0, openingSpread = false) {
  const titleAllowance = hasTitle ? Math.max(20, Math.round(capacity * 0.06)) : 0;
  const contentPages = Math.ceil((words + titleAllowance) / capacity + visualPageUnits);
  return Math.max(1, openingSpread ? 2 : 1, contentPages, forcedBreaks + 1);
}

function readerWordCount(content: string) {
  return wordCount(plainTextContent(content));
}

function blockWidthPoints(width: number | undefined, bleed: boolean | undefined, geometry: PageGeometry) {
  const widthFraction = Math.min(1, Math.max(0.2, (width ?? 100) / 100));
  return (bleed ? geometry.widthPoints : geometry.columnWidth) * widthFraction;
}

function visualBlockPageUnits(trimSize: string, layout: BookLayout, content: string) {
  const geometry = pageGeometry(trimSize, layout);
  const blocks = canvasBlocks(content).filter((block) => block.kind !== "text");
  const units = blocks.reduce((total, block) => {
    // Image bleed lives on the image presentation rather than the generic
    // canvas geometry. Use the effective presentation here so the estimate
    // reserves the wider page frame instead of the safe-column width.
    const presentation = block.kind === "image" ? block.image?.presentation ?? block.presentation : block.presentation;
    const width = blockWidthPoints(presentation.width, presentation.bleed, geometry);
    const spacing = geometry.leading * 2.4;
    if (block.kind === "image") {
      const imagePresentation = block.image?.presentation;
      if (!imagePresentation) return total + 0.16;
      const ratio = imageFrameAspectRatio(imagePresentation) ?? 4 / 3;
      const frameHeight = width / Math.max(0.25, ratio);
      const caption = imagePresentation.caption || imagePresentation.credit ? geometry.leading * 1.5 : geometry.leading * 0.45;
      const wrapFactor = imagePresentation.wrap && !imagePresentation.bleed ? 0.64 : 1;
      return total + Math.max(0.16, ((frameHeight + caption + spacing) / geometry.heightPoints) * wrapFactor);
    }
    if (block.kind === "chart") {
      const chartHeight = block.chart?.type === "stat" ? 260 : 330;
      const chartWidthFraction = Math.min(1, Math.max(0.2, (block.chart?.width ?? block.presentation.width ?? 100) / 100));
      const frameHeight = (chartHeight * chartWidthFraction + 31 + (block.chart?.title ? 30 : 0) + (block.chart?.showLegend ? 22 : 0)) * 0.75;
      return total + Math.max(0.16, (frameHeight + spacing) / geometry.heightPoints);
    }
    if (block.kind === "table") {
      const options = block.tableOptions;
      const rowCount = Math.max(1, (block.tableLines?.length ?? 2) - 2);
      const rowHeight = geometry.leading + (options?.compact ? 12 : 20);
      const narrowTableFactor = 1 + Math.max(0, 0.82 - (options?.width ?? block.presentation.width ?? 100) / 100) * 0.35;
      const caption = options?.caption ? geometry.leading * 1.4 : 0;
      const frameHeight = (rowHeight * (rowCount + 1) + caption) * narrowTableFactor;
      return total + Math.max(0.16, (frameHeight + spacing) / geometry.heightPoints);
    }
    const words = Math.max(1, readerWordCount(block.source));
    const lineWidth = Math.max(8, Math.floor(11 * Math.min(1, Math.max(0.2, (block.presentation.width ?? 100) / 100))));
    const bodyHeight = Math.max(geometry.leading * 1.8, Math.ceil(words / lineWidth) * geometry.leading);
    return total + Math.max(0.16, (bodyHeight + spacing) / geometry.heightPoints);
  }, 0);
  return { visualBlocks: blocks.length, visualPageUnits: units };
}

function blockTextStyle(block: ReturnType<typeof canvasBlocks>[number], layout: BookLayout): BookTextStyle | null {
  if (block.kind !== "text") return null;
  const role = block.role ?? "paragraph";
  const roleStyle = layout.typography[role] ?? layout.typography.paragraph;
  return block.presentation.styleId
    ? layout.paragraphStyles.find((preset) => preset.id === block.presentation.styleId)?.style ?? roleStyle
    : roleStyle;
}

function layoutConstraints(content: string, layout: BookLayout) {
  return canvasBlocks(content).reduce((summary, block) => {
    const style = blockTextStyle(block, layout);
    if (!style) return summary;
    return {
      forcedBreaks: summary.forcedBreaks + (style.breakBefore ? 1 : 0) + (style.breakAfter ? 1 : 0),
      protectedBlocks: summary.protectedBlocks + (style.keepLines || style.keepWithNext ? 1 : 0),
    };
  }, { forcedBreaks: 0, protectedBlocks: 0 });
}

function chapterSection(book: Book, chapter: Chapter, capacity: number): BookPaginationSection {
  const layout = layoutForChapter(book, chapter);
  const sectionCapacity = wordsPerPage(book.trim_size, layout);
  const words = readerWordCount(chapter.content);
  const visual = visualBlockPageUnits(book.trim_size, layout, chapter.content);
  const constraints = layoutConstraints(chapter.content, layout);
  return {
    id: `chapter:${chapter.id}`,
    chapterId: chapter.id,
    label: chapter.title.trim() || "Untitled section",
    band: chapterPageBand(chapter),
    openingSpread: layout.pageComposition === "opening-spread",
    words,
    visualBlocks: visual.visualBlocks,
    ...constraints,
    estimatedPages: pagesForSection(words, sectionCapacity || capacity, Boolean(chapter.title.trim()), visual.visualPageUnits, constraints.forcedBreaks, layout.pageComposition === "opening-spread"),
  };
}

function matterSection(key: string, title: string, content: string, band: PageBand, capacity: number, trimSize: string, layout: BookLayout): BookPaginationSection {
  const words = readerWordCount(content);
  const visual = visualBlockPageUnits(trimSize, layout, content);
  const constraints = layoutConstraints(content, layout);
  return {
    id: `matter:${key}`,
    label: title,
    band,
    openingSpread: false,
    words,
    visualBlocks: visual.visualBlocks,
    ...constraints,
    estimatedPages: pagesForSection(words, capacity, true, visual.visualPageUnits, constraints.forcedBreaks),
  };
}

function estimatedPageCount(sections: BookPaginationSection[]) {
  let total = 0;
  for (const section of sections) {
    const nextPage = total + 1;
    if (section.openingSpread && nextPage % 2 === 1) total += 1;
    total += section.estimatedPages;
  }
  return total;
}

/**
 * Estimate interior pages from the selected trim, margins, body type, columns,
 * section overrides, and generated contents. This is a planning signal, not a
 * substitute for the browser or system print engine's final pagination.
 */
export function estimateBookPagination(book: Book, chapters: Chapter[]): BookPaginationEstimate {
  const baseLayout = layoutForBook(book);
  const capacity = wordsPerPage(book.trim_size, baseLayout);
  const sections: BookPaginationSection[] = [];
  for (const section of bookReaderSections(book, chapters)) {
    if (section.kind === "chapter") sections.push(chapterSection(book, section.chapter, capacity));
    else if (section.kind === "title") sections.push(matterSection("title-page", "Title page", [book.title, book.subtitle, book.author].filter(Boolean).join(" "), "opening", capacity, book.trim_size, baseLayout));
    else if (section.kind === "matter") sections.push(matterSection(section.matter.key, section.matter.title, section.matter.content, section.matter.group === "front" ? "opening" : "closing", capacity, book.trim_size, baseLayout));
    else {
      const entries = buildBookToc(book, chapters).length;
      sections.push({ id: "contents", label: book.toc_title.trim() || "Contents", band: "contents", openingSpread: false, words: entries, visualBlocks: 0, forcedBreaks: 0, protectedBlocks: 0, estimatedPages: Math.max(1, Math.ceil(entries / 28)) });
    }
  }

  return {
    estimatedPages: estimatedPageCount(sections),
    textCapacity: capacity,
    sections,
  };
}

/**
 * Return the page count that Cover Designer should use for spine planning.
 *
 * Keep an empty manuscript at zero so a blank new book does not silently
 * acquire a one-page spine. Once reader-facing material exists, use the same
 * ordered estimate as Export Studio so the two surfaces do not drift.
 */
export function estimatedCoverPageCount(book: Book, chapters: Chapter[]) {
  const hasMatter = [book.dedication, book.epigraph, book.copyright_text, book.acknowledgements]
    .some((value) => Boolean(value?.trim()));
  const hasChapterMaterial = chapters.some((chapter) => chapter.title.trim() || canvasBlocks(chapter.content).some((block) => block.kind !== "text" || plainTextContent(block.source).trim()));
  if (!hasMatter && !hasChapterMaterial) return 0;
  return estimateBookPagination(book, chapters).estimatedPages;
}

/**
 * Expand the pagination estimate into a facing-page map for the publishing
 * desk. This is intentionally a planning proof: the browser and system print
 * engines remain authoritative for final line wrapping and page breaks.
 */
export function buildBookFlatPlan(book: Book, chapters: Chapter[], measuredRanges: BookPaginationSectionRange[] = [], measuredPageCount?: number): BookFlatPlan {
  const estimate = estimateBookPagination(book, chapters);
  const workflows = new Map(chapters.map((chapter) => [chapter.id, parseChapterWorkflow(chapter.workflow_json).status]));
  const measuredById = new Map(measuredRanges.map((range) => [range.id, range]));
  const hasCompleteBrowserRanges = estimate.sections.length > 0
    && estimate.sections.every((section) => {
      const range = measuredById.get(section.id);
      return range && Number.isInteger(range.startPage) && range.startPage > 0 && Number.isInteger(range.endPage) && range.endPage >= range.startPage;
    });
  let nextPage = 1;
  const sections: BookFlatPlanSection[] = [];
  const pages: BookFlatPlanPage[] = [];
  const blankSection = (pageNumber: number, rangeSource: BookFlatPlanSection["rangeSource"], blankReason: NonNullable<BookFlatPlanSection["blankReason"]>): BookFlatPlanSection => ({
    id: `blank:${blankReason}:${pageNumber}`,
    label: blankReason === "opening-spread" ? "Blank page" : "Measured blank page",
    band: "opening",
    openingSpread: false,
    words: 0,
    visualBlocks: 0,
    forcedBreaks: 0,
    protectedBlocks: 0,
    estimatedPages: 1,
    startPage: pageNumber,
    endPage: pageNumber,
    pageCount: 1,
    rangeSource,
    status: "matter",
    blankReason,
  });
  for (const section of estimate.sections) {
    const measured = hasCompleteBrowserRanges ? measuredById.get(section.id) : undefined;
    let startPage = measured?.startPage ?? nextPage;
    const measuredGap = Boolean(measured && startPage > nextPage);
    const alignmentBlankBefore = (!measured && section.openingSpread && startPage % 2 === 1)
      || (measuredGap && section.openingSpread);
    if (measuredGap) {
      for (let blankPage = nextPage; blankPage < startPage; blankPage += 1) {
        const blank = blankSection(blankPage, "browser", "measured-gap");
        pages.push({ pageNumber: blankPage, side: blankPage % 2 === 0 ? "left" : "right", section: blank, sectionPage: 1, blank: true });
      }
    } else if (alignmentBlankBefore) {
      const blank = blankSection(startPage, "estimate", "opening-spread");
      pages.push({ pageNumber: startPage, side: "right", section: blank, sectionPage: 1, blank: true });
      startPage += 1;
    }
    const endPage = measured?.endPage ?? startPage + section.estimatedPages - 1;
    const pageCount = endPage - startPage + 1;
    const planSection: BookFlatPlanSection = {
      ...section,
      startPage,
      endPage,
      pageCount,
      rangeSource: measured ? "browser" : "estimate",
      status: section.chapterId === undefined ? "matter" : workflows.get(section.chapterId) ?? "draft",
      alignmentBlankBefore,
    };
    sections.push(planSection);
    for (let sectionPage = 1; sectionPage <= pageCount; sectionPage++) {
      const pageNumber = startPage + sectionPage - 1;
      pages.push({
        pageNumber,
        side: pageNumber % 2 === 0 ? "left" : "right",
        section: planSection,
        sectionPage,
      });
    }
    nextPage = Math.max(nextPage, endPage + 1);
  }

  // A browser proof can finish with an intentional blank column/page after
  // the last measurable section. Keep that tail visible so the page map's
  // total agrees with the proof instead of silently trimming the final page.
  if (hasCompleteBrowserRanges && Number.isInteger(measuredPageCount) && (measuredPageCount ?? 0) >= nextPage) {
    for (let blankPage = nextPage; blankPage <= measuredPageCount!; blankPage += 1) {
      const blank = blankSection(blankPage, "browser", "measured-gap");
      pages.push({ pageNumber: blankPage, side: blankPage % 2 === 0 ? "left" : "right", section: blank, sectionPage: 1, blank: true });
    }
  }

  const numbering = resolveBookPageNumbers(layoutForBook(book), sections.map((section) => ({ ...section, numberingLayout: section.chapterId === undefined ? undefined : layoutForChapter(book, chapters.find((chapter) => chapter.id === section.chapterId)!) })));
  for (const section of sections) section.numbering = numbering.get(section.id);
  for (const page of pages) {
    const range = page.section.numbering;
    page.folio = !page.blank && range?.start !== null && range?.start !== undefined
      ? pageNumberText(range.start + page.sectionPage - 1, range.rule.style, range.rule.customFormat) : null;
  }

  const spreads: BookFlatPlanSpread[] = [];
  if (pages.length > 0) {
    const bySpread = new Map<number, { left: BookFlatPlanPage | null; right: BookFlatPlanPage | null }>();
    for (const page of pages) {
      // Keep page one as the opening recto, then pair page two with three,
      // four with five, and so on. This preserves the existing title-page
      // proof while allowing an opening-spread section to land on a true pair.
      const spreadNumber = page.pageNumber === 1 ? 1 : Math.floor((page.pageNumber + 2) / 2);
      const spread = bySpread.get(spreadNumber) ?? { left: null, right: null };
      spread[page.side] = page;
      bySpread.set(spreadNumber, spread);
    }
    const lastSpread = Math.max(...bySpread.keys());
    for (let spreadNumber = 1; spreadNumber <= lastSpread; spreadNumber++) {
      const spread = bySpread.get(spreadNumber) ?? { left: null, right: null };
      spreads.push({ spreadNumber, left: spread.left, right: spread.right });
    }
  }

  return {
    estimatedPages: estimate.estimatedPages,
    pageCount: pages.length,
    spreadCount: spreads.length,
    sections,
    spreads,
  };
}

/** Prefer a fresh browser measurement; stale measurements never influence folios. */
export function bookPagePlan(book: Book, chapters: Chapter[]) {
  const measured = readBookPaginationMeasurement(book, chapters);
  return buildBookFlatPlan(book, chapters, measured?.sections, measured?.interiorPageCount);
}
