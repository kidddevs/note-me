import type { Chapter } from "./types";
import type { BookLayout, BookParagraphStyle, BookTextAlign } from "./bookLayout";
import { canvasBlocks, restyleCanvasTextSource } from "./bookPublishing";

export type ChapterOpenerConfig = {
  enabled: boolean;
  titleAlign: Extract<BookTextAlign, "left" | "center">;
  showLabel: boolean;
  showOrnament: boolean;
  quoteExpected: boolean;
  dropCapLines: 2 | 3 | 4 | 5;
  styleId: string;
};

export const DEFAULT_CHAPTER_OPENER: ChapterOpenerConfig = {
  enabled: true, titleAlign: "center", showLabel: true, showOrnament: true, quoteExpected: true, dropCapLines: 3, styleId: "chapter-opener-3",
};

function record(value: string | undefined) {
  try {
    const parsed = value ? JSON.parse(value) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch { return {}; }
}

export function chapterOpenerFromLayout(layoutJson?: string): ChapterOpenerConfig | null {
  const raw = record(layoutJson).chapterOpener;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  const lines = [2, 3, 4, 5].includes(Number(value.dropCapLines)) ? Number(value.dropCapLines) as 2 | 3 | 4 | 5 : 3;
  return {
    enabled: value.enabled !== false,
    titleAlign: value.titleAlign === "left" ? "left" : "center",
    showLabel: value.showLabel !== false,
    showOrnament: value.showOrnament !== false,
    quoteExpected: value.quoteExpected !== false,
    dropCapLines: lines,
    styleId: typeof value.styleId === "string" && value.styleId ? value.styleId : `chapter-opener-${lines}`,
  };
}

export function setChapterOpener(layoutJson: string | undefined, config: ChapterOpenerConfig | null) {
  const value = record(layoutJson);
  if (config) value.chapterOpener = { ...config };
  else delete value.chapterOpener;
  return JSON.stringify(value);
}

export function ensureChapterOpenerStyles(layout: BookLayout) {
  const feature = layout.paragraphStyles.find((style) => style.id === "feature-opening")?.style ?? layout.typography.paragraph;
  const styles = [2, 3, 4, 5].map((lines) => ({
    id: `chapter-opener-${lines}`,
    name: `Chapter opener · ${lines}-line drop cap`,
    style: { ...feature, dropCap: true, dropCapLines: lines, firstLineIndent: 0, textAlign: "left" as const },
  }));
  const byId = new Map(layout.paragraphStyles.map((style) => [style.id, style]));
  for (const style of styles) byId.set(style.id, style);
  return { ...layout, paragraphStyles: Array.from(byId.values()) };
}

export function applyChapterOpenerStyle(content: string, styleId: string) {
  const blocks = canvasBlocks(content);
  const firstProse = blocks.find((block) => block.kind === "text" && !block.level && block.role !== "quote" && block.display.replace(/\u200B/g, "").trim());
  if (!firstProse) return { content, changed: false };
  const replacement = restyleCanvasTextSource(firstProse.display, "paragraph", { ...firstProse.presentation, styleId });
  if (replacement === firstProse.source) return { content, changed: false };
  return { content: `${content.slice(0, firstProse.start)}${replacement}${content.slice(firstProse.end)}`, changed: true };
}

export function chapterHasOpeningQuote(chapter: Pick<Chapter, "content">) {
  return canvasBlocks(chapter.content).some((block) => block.kind === "text" && block.role === "quote" && block.display.trim());
}

export function chapterOpenerSummary(chapter: Pick<Chapter, "content" | "layout_json">) {
  const opener = chapterOpenerFromLayout(chapter.layout_json);
  return { configured: Boolean(opener?.enabled), hasQuote: chapterHasOpeningQuote(chapter), config: opener };
}

export type ChapterOpenerStyle = BookParagraphStyle;

