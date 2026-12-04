import type { BookParagraphStyle, BookTypography } from "./bookLayout";
import { canvasBlocks, type CanvasBlock } from "./bookPublishing";

export type PageGapCause = "empty-paragraph" | "paragraph-spacing" | "forced-break" | "keep-rule" | "frame-size" | "page-end-flow";

export interface PageGapDiagnostic {
  id: string;
  cause: PageGapCause;
  title: string;
  detail: string;
  control: string;
  blockStart?: number;
  blockEnd?: number;
  pageIndex?: number;
}

export interface PageGapDiagnosticInput {
  content: string;
  blocks?: CanvasBlock[];
  typography: BookTypography;
  paragraphStyles: BookParagraphStyle[];
  flowPageBreaks?: number[];
  selectedStart?: number;
  maxResults?: number;
}

function resolvedStyle(block: CanvasBlock | undefined, typography: BookTypography, paragraphStyles: BookParagraphStyle[]) {
  if (!block || block.kind !== "text") return null;
  const preset = block.presentation.styleId ? paragraphStyles.find((item) => item.id === block.presentation.styleId)?.style : undefined;
  return preset ?? typography[block.role ?? "paragraph"];
}

function isEmptyTextBlock(block: CanvasBlock | undefined) {
  return Boolean(block?.kind === "text" && !block.display.replace(/\u200B/g, "").trim());
}

function blockLabel(block: CanvasBlock | undefined) {
  if (!block) return "the adjacent text frame";
  if (block.kind !== "text") return block.kind === "image" ? "the artwork frame" : `the ${block.kind} frame`;
  if (block.level) return `Heading ${block.level}`;
  if (block.role === "quote") return "the quote";
  return "the paragraph";
}

function pageForBreak(index: number, breaks: number[]) {
  return breaks.filter((value) => value <= index).length + 1;
}

function gapForIndex(index: number, blocks: CanvasBlock[], typography: BookTypography, paragraphStyles: BookParagraphStyle[], breaks: number[]): PageGapDiagnostic {
  const current = blocks[index];
  const previous = blocks[index - 1];
  const currentStyle = resolvedStyle(current, typography, paragraphStyles);
  const previousStyle = resolvedStyle(previous, typography, paragraphStyles);
  const pageIndex = pageForBreak(index, breaks);
  const sourceBlock = current ?? previous;
  const target = {
    blockStart: sourceBlock?.start,
    blockEnd: sourceBlock?.end,
    pageIndex,
  };

  if (isEmptyTextBlock(current) || isEmptyTextBlock(previous)) {
    const empty = isEmptyTextBlock(current) ? current : previous;
    return {
      ...target,
      id: `empty-${empty?.start ?? index}`,
      cause: "empty-paragraph",
      title: "Empty text frame",
      detail: `${blockLabel(empty)} has no reader-facing text and can reserve vertical space before the next block.`,
      control: "Review empty objects",
    };
  }

  if (currentStyle?.breakBefore || previousStyle?.breakAfter) {
    const owner = currentStyle?.breakBefore ? current : previous;
    const direction = currentStyle?.breakBefore ? "before" : "after";
    return {
      ...target,
      id: `break-${owner?.start ?? index}`,
      cause: "forced-break",
      title: "Forced page break",
      detail: `${blockLabel(owner)} is configured to break ${direction}. The whitespace is intentional until that rule changes.`,
      control: "Text settings › Break before / after",
    };
  }

  const spacingOwner = (previousStyle?.spaceAfter ?? 0) > 0 ? previous : (currentStyle?.spaceBefore ?? 0) > 0 ? current : undefined;
  const spacing = spacingOwner === previous ? previousStyle?.spaceAfter ?? 0 : currentStyle?.spaceBefore ?? 0;
  if (spacingOwner && spacing > 0) {
    const edge = spacingOwner === previous ? "after" : "before";
    return {
      ...target,
      id: `spacing-${spacingOwner.start}`,
      cause: "paragraph-spacing",
      title: "Paragraph spacing",
      detail: `${blockLabel(spacingOwner)} adds ${spacing.toLocaleString(undefined, { maximumFractionDigits: 2 })}em of space ${edge} it.`,
      control: "Paragraph style › Space before / after",
      blockStart: spacingOwner.start,
      blockEnd: spacingOwner.end,
    };
  }

  const keepOwner = currentStyle?.keepWithNext || currentStyle?.keepLines ? current : previousStyle?.keepWithNext || previousStyle?.keepLines ? previous : undefined;
  if (keepOwner) {
    const rule = keepOwner === current ? currentStyle : previousStyle;
    const ruleLabel = rule?.keepWithNext && rule.keepLines ? "keep with next and keep lines together" : rule?.keepWithNext ? "keep with next" : "keep lines together";
    return {
      ...target,
      id: `keep-${keepOwner.start}`,
      cause: "keep-rule",
      title: "Keep rule",
      detail: `${blockLabel(keepOwner)} uses ${ruleLabel}, so the editor may move the group to the next page.`,
      control: "Text settings › Keep lines / Keep with next",
      blockStart: keepOwner.start,
      blockEnd: keepOwner.end,
    };
  }

  const frameOwner = current?.presentation.height !== undefined ? current : previous?.presentation.height !== undefined ? previous : undefined;
  if (frameOwner) {
    return {
      ...target,
      id: `frame-${frameOwner.start}`,
      cause: "frame-size",
      title: "Fixed frame height",
      detail: `${blockLabel(frameOwner)} has a fixed height, so the remaining page area is reserved even when the text is short.`,
      control: "Frame & position › Height",
      blockStart: frameOwner.start,
      blockEnd: frameOwner.end,
    };
  }

  return {
    ...target,
    id: `flow-${index}`,
    cause: "page-end-flow",
    title: "Ordinary page-end flow",
    detail: "No forced break, empty frame, spacing override, keep rule, or fixed height was found. The remaining whitespace is normal pagination for this trim and type scale.",
    control: "No correction needed",
  };
}

export function diagnosePageGaps(input: PageGapDiagnosticInput): PageGapDiagnostic[] {
  const blocks = input.blocks ?? canvasBlocks(input.content);
  if (blocks.length === 0) return [{ id: "empty-section", cause: "empty-paragraph", title: "Empty section", detail: "This section has no text frames yet, so the page is intentionally open for writing.", control: "Add a text frame" }];
  const breaks = Array.from(new Set(input.flowPageBreaks ?? [])).filter((value) => value > 0 && value < blocks.length).sort((a, b) => a - b);
  const selectedIndex = input.selectedStart === undefined ? -1 : blocks.findIndex((block) => block.start === input.selectedStart);
  const candidateIndexes = selectedIndex >= 0
    ? Array.from(new Set([selectedIndex, selectedIndex + 1, ...breaks.filter((value) => Math.abs(value - selectedIndex) <= 1)]))
    : breaks.length > 0 ? breaks : [Math.max(0, blocks.length - 1)];
  const maxResults = Math.max(1, Math.min(8, Math.floor(input.maxResults ?? 4)));
  const seen = new Set<string>();
  const results: PageGapDiagnostic[] = [];
  for (const index of candidateIndexes) {
    if (index <= 0 || index >= blocks.length) continue;
    const diagnostic = gapForIndex(index, blocks, input.typography, input.paragraphStyles, breaks);
    if (seen.has(diagnostic.id)) continue;
    seen.add(diagnostic.id);
    results.push(diagnostic);
    if (results.length >= maxResults) break;
  }
  if (results.length > 0) return results;
  return [gapForIndex(Math.min(1, blocks.length - 1), blocks, input.typography, input.paragraphStyles, breaks)];
}

export function emptyCanvasTextBlocks(content: string) {
  return canvasBlocks(content).filter(isEmptyTextBlock);
}

export function removeCanvasBlocks(content: string, blocks: Array<Pick<CanvasBlock, "start" | "end">>) {
  let next = content;
  const ranges = [...blocks]
    .filter((block, index, all) => block.end > block.start && all.findIndex((candidate) => candidate.start === block.start && candidate.end === block.end) === index)
    .sort((left, right) => right.start - left.start);
  for (const block of ranges) {
    const removeStart = block.start > 0 && next[block.start - 1] === "\n" ? block.start - 1 : block.start;
    const removeEnd = block.end < next.length && next[block.end] === "\n" ? block.end + 1 : block.end;
    next = next.slice(0, removeStart) + next.slice(removeEnd);
  }
  return next;
}
