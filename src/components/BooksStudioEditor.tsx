import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  Baseline,
  BookOpen,
  BringToFront,
  ChevronRight,
  ChevronLeft,
  Copy,
  Grid3X3,
  GripVertical,
  History,
  ImagePlus,
  Images,
  LayoutGrid,
  LayoutList,
  ListTree,
  LayoutTemplate,
  Lock,
  Minus,
  MousePointer2,
  Move,
  PaintBucket,
  PanelRightClose,
  PanelRightOpen,
  Palette,
  Pause,
  Play,
  Plus,
  Quote,
  Redo2,
  Replace,
  RotateCcw,
  Rows3,
  Ruler,
  Save,
  Search,
  SendToBack,
  Settings2,
  SlidersHorizontal,
  Timer,
  Table2,
  TextCursorInput,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  WandSparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type * as React from "react";
import type { Book, Chapter, ChapterKind, ChapterSnapshot, ChapterSnapshotReason } from "../lib/types";
import { BOOK_GRAPHICS, BOOK_GRAPHIC_CATEGORIES, graphicDataUri, type BookGraphic, type BookGraphicVariant } from "../lib/bookAssets";
import { DEFAULT_HALF_TITLE_POSITION_Y, hasSectionPageLayoutOverride, layoutForBook, layoutForChapter, layoutSectionKey, mergeEditorialStyles, parseBookLayout, sectionLayoutOverrideJson, sectionPageMasterLayout, serializeBookLayout, sectionTitlePositionY, setSectionTitlePositionY, sectionTitleFrame, setSectionTitleFrame, preserveSectionTitleGeometry, type SectionTitleFrame, titleStyleForLayout, patchTitleStyle, type BookLayout, type BookParagraphStyle, type BookTextRole, type BookTextStyle, type BookTypography } from "../lib/bookLayout";
import { applyGrepStyle, resolvedBlockTypography, textStyleClasses, textStyleVars } from "../lib/bookStyles";
import { api } from "../lib/api";
import { readBookImageFile, readBookImageSource, saveCoverImageAsset } from "../lib/bookImageLibrary";
import { BookImageLibrary } from "./BookImageLibrary";
import { ManuscriptNavigator } from "./ManuscriptNavigator";
import { resolveManuscriptDestination, type ManuscriptDestination, type ManuscriptLocation } from "../lib/bookManuscriptNavigation";
import { ManuscriptHistory, snapshotTime } from "./ManuscriptHistory";
import { findManuscriptMatches, replaceManuscriptText, highlightManuscriptMatches, type ManuscriptMatch, type ManuscriptSearchOptions } from "../lib/bookManuscriptSearch";
import { ChapterWorkflowPopover } from "./BookWorkflowControls";
import { registerBookStudioCloseTask } from "../lib/bookStudioClose";
import { htmlToMarkdown } from "../lib/richtext";
import { useBooks } from "../store/books";
import { hasStyledChapterOpening } from "../lib/bookMarkdownImport";
import type { BookTabScreen } from "../store/bookTabs";
import { isBooksNotesAction, type BooksNotesAction } from "../lib/workspaceActions";
import { useWorkspace } from "../store/workspace";
import { useTheme } from "../store/theme";
import { measurementText, measurementUnitShort, rulerLabel, rulerMajorInches, trimSizeLabel } from "../lib/measurements";
import { chapterOpenerFromLayout } from "../lib/bookChapterOpener";
import { notify } from "../store/toast";
import { BooksInspector, type LayerEntry } from "./BooksStudioInspector";
import { BooksPageGapDiagnostics } from "./BooksPageGapDiagnostics";
import { BooksEmptyObjectsDialog, type EmptyObjectCandidate } from "./BooksEmptyObjectsDialog";
import {
  calloutBlockText,
  canvasTextSource,
  CANVAS_SOFT_BREAK,
  canvasBlockInsertion,
  canvasBlocks,
  chartBlockText,
  bookTrimAspectRatio,
  bookTrimDimensions,
  chapterBandOrdinal,
  chapterDisplayLabel,
  chapterKindLabel,
  chapterIsOpeningPage,
  chapterPageBand,
  chapterTitleHeading,
  bookChromeValues,
  canvasTextEdit,
  defaultChartData,
  DEFAULT_RICH_PRESENTATION,
  editorContextFor,
  imageAltText,
  imageDataUri,
  imageMarkdownFromAsset,
  imageMimeType,
  imageMarkdown,
  replaceImageMarkdown,
  markdownToHtml,
  bookInputFromBook,
  restyleCanvasTextSource,
  chapterUsesFreeLayout,
  setChapterFreeLayout,
  CANVAS_FREE_LAYOUT_MARKER,
  EMPTY_CANVAS_PARAGRAPH,
  richPresentationLeft,
  richAlignForLeft,
  clampPresentationX,
  clampPresentationY,
  clampPresentationHeight,
  clampPresentationZ,
  tableBlockText,
  tableDataFromValue,
  wordCount,
  type CanvasBlock,
  type RichPresentation,
} from "../lib/bookPublishing";
import { handleTabListKeyDown, manuscriptStyle, useConfirmationDialog } from "./BooksStudio";
import { alignStudioRects, distributeStudioRects, resizePageFrame, type StudioResizeDirection, type StudioAlign, type StudioArrangeReference, type StudioAxis, type StudioSpacing } from "../lib/studioGeometry";
import { buildBookFlatPlan } from "../lib/bookPagination";
import { BooksGeneratedContents } from "./BooksGeneratedContents";
import { diagnosePageGaps, emptyCanvasTextBlocks, removeCanvasBlocks, type PageGapDiagnostic } from "../lib/bookGapDiagnostics";

const SPRINT_PRESETS = [15, 25, 45] as const;

const EDITORIAL_INSERTS = [
  { styleId: "editorial-kicker", label: "Kicker / eyebrow", text: "A small line above the story" },
  { styleId: "editorial-standfirst", label: "Standfirst / deck", text: "A short introduction that sets up the feature." },
  { styleId: "editorial-byline", label: "Byline", text: "Words by Your Name" },
  { styleId: "pull-quote", label: "Pull quote", text: "A sentence worth pulling out of the story." },
  { styleId: "caption", label: "Caption", text: "A caption for the artwork above." },
  { styleId: "editorial-section-label", label: "Section label", text: "Field Notes" },
  { styleId: "editorial-cover-line", label: "Cover line", text: "A line for the cover" },
  { styleId: "editorial-folio", label: "Folio", text: "Issue 04 · Page 12" },
  { styleId: "editorial-contributor", label: "Contributor bio", text: "Your Name writes about place, memory, and the everyday." },
] as const;
const CANVAS_PREFS_KEY = "note-me.books.canvas.v2";
const CANVAS_PAGE_WIDTH = 780;
const MIN_CANVAS_ZOOM = 25;
const MAX_CANVAS_ZOOM = 200;
const CANVAS_ZOOM_STEP = 10;

function clampCanvasZoom(value: number) {
  return Math.max(MIN_CANVAS_ZOOM, Math.min(MAX_CANVAS_ZOOM, Math.round(value)));
}

function readCanvasPrefs() {
  const fallback = { zoom: 100, rulers: true, guides: true };
  try {
    const raw = window.localStorage.getItem(CANVAS_PREFS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { zoom?: unknown; rulers?: unknown; guides?: unknown };
    const zoom = typeof parsed.zoom === "number" && parsed.zoom >= MIN_CANVAS_ZOOM && parsed.zoom <= MAX_CANVAS_ZOOM ? Math.round(parsed.zoom) : fallback.zoom;
    return { zoom, rulers: parsed.rulers !== false, guides: parsed.guides !== false };
  } catch {
    return fallback;
  }
}

function sprintClock(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

type EditorHistoryEntry = {
  title: string;
  content: string;
  selection: { start: number; end: number; titleFocused: boolean };
  selectedIndices?: number[];
  layoutJson: string;
  sectionLayoutJson: string;
};

function BooksAssetDrawer({ onClose, onInsert, replacing = false }: { onClose: () => void; onInsert: (markdown: string) => void; replacing?: boolean }) {
  const [category, setCategory] = useState(BOOK_GRAPHIC_CATEGORIES[0]);
  const [variant, setVariant] = useState<BookGraphicVariant | "all">("all");
  const [color, setColor] = useState("#a56b3e");
  const [query, setQuery] = useState("");
  const [uploading, setUploading] = useState(false);
  const search = query.trim().toLocaleLowerCase();
  const graphics = BOOK_GRAPHICS.filter((item) => {
    if (variant !== "all" && item.variant !== variant) return false;
    if (!search) return item.category === category;
    return `${item.label} ${item.category}`.toLocaleLowerCase().includes(search);
  });

  const uploadRef = useRef<HTMLInputElement>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const importImage = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const image = await readBookImageFile(file);
      const saved = await saveCoverImageAsset(image);
      onInsert(`${imageMarkdownFromAsset(saved ?? image)}\n`);
      if (!saved) notify("info", "Image placed without a library copy", "The library may be full or storage unavailable. Your image is embedded in this section.");
    } catch (error) {
      notify("error", "Image could not be added", String(error));
    } finally { setUploading(false); }
  };

  return (
    <section className="books-assets-drawer" aria-label="Book assets">
      <div className="books-assets-heading">
        <div><span className="books-eyebrow"><ImagePlus size={13} /> Artwork</span><strong>{replacing ? "Replace the selected artwork" : "Place an image or ornament"}</strong></div>
        <button className="books-assets-close" onClick={onClose} aria-label="Close artwork drawer"><X size={14} /></button>
      </div>
      <div className="books-assets-tools">
        <button className="books-asset-upload" onClick={() => uploadRef.current?.click()} disabled={uploading}><Upload size={13} /> {uploading ? "Reading image…" : replacing ? "Replace with image from computer" : "Add image from computer"}</button>
        <input ref={uploadRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml" hidden onChange={(event) => { void importImage(event.target.files?.[0]); event.target.value = ""; }} />
        <button type="button" className="books-shared-image-button" onClick={() => setLibraryOpen(true)}><Images size={14} /> Studio image library</button>
        <div className="books-asset-color-group"><label className="books-asset-color"><span>Graphic color</span><input type="color" value={color} onChange={(event) => setColor(event.target.value)} /><code>{color}</code></label><div className="books-asset-swatches" aria-label="Graphic color presets">{["#a56b3e", "#29231e", "#6f7f6d", "#874e47", "#756e62"].map((preset) => <button key={preset} className={color === preset ? "active" : ""} style={{ background: preset }} onClick={() => setColor(preset)} aria-label={`Use ${preset}`} />)}</div></div>
      </div>
      <label className="books-asset-search"><Search size={12} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search this collection" aria-label="Search artwork collection" />{query && <button onClick={() => setQuery("")} aria-label="Clear artwork search"><X size={12} /></button>}</label>
       <div className="books-asset-categories" role="tablist" aria-label="Graphic categories" onKeyDown={handleTabListKeyDown}>
         {BOOK_GRAPHIC_CATEGORIES.map((item) => <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)} role="tab" aria-selected={category === item} tabIndex={category === item ? 0 : -1}>{item}</button>)}
       </div>
        <div className="books-asset-variants" role="tablist" aria-label="Graphic variants" onKeyDown={handleTabListKeyDown}>{(["all", "line", "solid", "frame", "dotted", "dashed"] as const).map((item) => <button key={item} className={variant === item ? "active" : ""} onClick={() => setVariant(item)} role="tab" aria-selected={variant === item} tabIndex={variant === item ? 0 : -1}>{item === "all" ? "All variants" : item[0].toUpperCase() + item.slice(1)}</button>)}</div>
       <div className="books-asset-grid">
         {graphics.map((item: BookGraphic) => {
           const markdown = `![${item.label}](${graphicDataUri(item.svg, color)}){width=${item.width}}\n`;
           return <button key={item.id} className="books-asset-card" draggable onDragStart={(event) => { event.dataTransfer.effectAllowed = "copy"; event.dataTransfer.setData("application/x-note-me-artwork", markdown); }} onClick={() => onInsert(markdown)} title={`Insert ${item.label} or drag onto the page`}><span className="books-asset-preview" dangerouslySetInnerHTML={{ __html: item.svg.replace(/currentColor/g, color) }} /><strong>{item.label}</strong><small>{search ? item.category : item.variant}</small></button>;
         })}
        {graphics.length === 0 && <p className="books-assets-empty">No artwork matches “{query}”.</p>}
      </div>
      {libraryOpen && <BookImageLibrary onClose={() => setLibraryOpen(false)} onUse={(asset) => onInsert(`${imageMarkdownFromAsset(asset)}\n`)} actionLabel={replacing ? "Replace artwork" : "Place on page"} />}
      <p className="books-assets-note">Graphics are embedded as portable SVG data, so their color and shape travel with exported copies.</p>
    </section>
  );
}



function roundCanvasPercent(value: number) {
  return Math.round(value * 10) / 10;
}


type CanvasSnapRect = { left: number; top: number; width: number; height: number };
type CanvasMenuState = { x: number; y: number; block: CanvasBlock | null };

function snapAxis(value: number, size: number, targets: number[], threshold: number) {
  let best: { value: number; guide: number; distance: number } | null = null;
  const anchors = [0, size / 2, size];
  for (const target of targets) {
    for (const anchor of anchors) {
      const next = target - anchor;
      const distance = Math.abs(next - value);
      if (distance <= threshold && (!best || distance < best.distance)) best = { value: next, guide: target, distance };
    }
  }
  return best;
}

function snapWithAlignmentGuides(rawX: number, rawY: number, width: number, height: number, others: CanvasSnapRect[], includeY: boolean, threshold = 0.9) {
  const xTargets = [0, 50, 100, ...others.flatMap((rect) => [rect.left, rect.left + rect.width / 2, rect.left + rect.width])];
  const yTargets = [0, ...others.flatMap((rect) => [rect.top, rect.top + rect.height / 2, rect.top + rect.height])];
  const xSnap = snapAxis(rawX, width, xTargets, threshold);
  const ySnap = includeY ? snapAxis(rawY, height, yTargets, threshold) : null;
  return {
    x: roundCanvasPercent(xSnap?.value ?? rawX),
    y: roundCanvasPercent(ySnap?.value ?? rawY),
    guideX: xSnap?.guide,
    guideY: ySnap?.guide,
  };
}

function canvasBlockStyle(width: number, left?: number, freeY?: number, moving = false, layer?: number, height?: number): CSSProperties {
  const heightStyle = height !== undefined ? { height: `${roundCanvasPercent(height)}cqw` } : {};
  if (freeY !== undefined) {
    return {
      position: "absolute",
      top: `${roundCanvasPercent(freeY)}cqw`,
      left: `${roundCanvasPercent(left ?? 0)}%`,
      width: `${width}%`,
      ...heightStyle,
      ...(moving ? { zIndex: 9999 } : layer !== undefined ? { zIndex: layer + 100 } : {}),
    };
  }
  const frame: CSSProperties = { width: `${width}%`, ...heightStyle };
  if (left !== undefined) {
    frame.marginLeft = `${roundCanvasPercent(left)}%`;
    frame.alignSelf = "flex-start";
  }
  if (moving) frame.zIndex = 4;
  return frame;
}

function inlineEditorHtml(source: string, typography: BookTypography) {
  const template = document.createElement("template");
  template.innerHTML = markdownToHtml(source, undefined, typography);
  // Keep the semantic block wrapper in the editable surface. Preview mode
  // relies on these classes for drop caps, nested openings, paragraph rules,
  // and other typography; stripping the wrapper made typing look unstyled.
  return template.innerHTML || source;
}

function caretOffsetWithin(element: HTMLElement) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return 0;
  const range = selection.getRangeAt(0);
  if (!element.contains(range.endContainer)) return 0;
  const prefix = range.cloneRange();
  prefix.selectNodeContents(element);
  prefix.setEnd(range.endContainer, range.endOffset);
  return prefix.toString().length;
}

function placeCaretWithin(element: HTMLElement, offset: number) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let remaining = Math.max(0, offset);
  let node = walker.nextNode();
  while (node) {
    const length = node.textContent?.length ?? 0;
    if (remaining <= length) {
      range.setStart(node, remaining);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      return;
    }
    remaining -= length;
    node = walker.nextNode();
  }
  range.selectNodeContents(element);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

function CanvasMoveHandle({ label, onMoveStart }: { label: string; onMoveStart: (event: React.PointerEvent<HTMLButtonElement>) => void }) {
  return <button type="button" className="books-canvas-move-handle" onPointerDown={onMoveStart} aria-label={`Move ${label}`} title="Drag to move"><GripVertical size={12} /></button>;
}

type ResizeDirection = StudioResizeDirection;

const RESIZE_DIRECTIONS: ResizeDirection[] = ["nw", "n", "ne", "w", "e", "sw", "s", "se"];
const HORIZONTAL_RESIZE_DIRECTIONS: ResizeDirection[] = ["w", "e"];

function CanvasResizeHandles({ label, full, onResizeStart }: { label: string; full?: boolean; onResizeStart: (event: React.PointerEvent<HTMLButtonElement>, direction: ResizeDirection) => void }) {
  const directions = full ? RESIZE_DIRECTIONS : HORIZONTAL_RESIZE_DIRECTIONS;
  return <>{directions.map((direction) => <button key={direction} type="button" className={`books-canvas-resize-handle ${direction}`} onPointerDown={(event) => onResizeStart(event, direction)} aria-label={`Resize ${label} from the ${direction} handle`} title="Drag to resize" />)}</>;
}

function moveCanvasBlockInContent(workingContent: string, currentStart: number, currentEnd: number, dropIndex: number) {
  const initialBlocks = canvasBlocks(workingContent);
  const fromIndex = initialBlocks.findIndex((block) => block.start === currentStart && block.end === currentEnd);
  if (fromIndex < 0) return { content: workingContent, start: currentStart, end: currentEnd };
  const targetIndex = Math.max(0, Math.min(initialBlocks.length, dropIndex));
  const steps = targetIndex > fromIndex ? targetIndex - fromIndex - 1 : fromIndex - targetIndex;
  if (steps <= 0) return { content: workingContent, start: currentStart, end: currentEnd };
  let content = workingContent;
  let start = currentStart;
  let end = currentEnd;
  const direction = targetIndex > fromIndex ? 1 : -1;
  for (let step = steps; step > 0; step -= 1) {
    const blocks = canvasBlocks(content);
    const index = blocks.findIndex((block) => block.start === start && block.end === end);
    const neighbor = index + direction;
    if (index < 0 || neighbor < 0 || neighbor >= blocks.length) break;
    const current = blocks[index];
    const adjacent = blocks[neighbor];
    const currentSource = content.slice(current.start, current.end);
    const adjacentSource = content.slice(adjacent.start, adjacent.end);
    const gap = direction < 0 ? content.slice(adjacent.end, current.start) : content.slice(current.end, adjacent.start);
    const rangeStart = direction < 0 ? adjacent.start : current.start;
    const rangeEnd = direction < 0 ? current.end : adjacent.end;
    const replacement = direction < 0 ? `${currentSource}${gap}${adjacentSource}` : `${adjacentSource}${gap}${currentSource}`;
    content = content.slice(0, rangeStart) + replacement + content.slice(rangeEnd);
    start = direction < 0 ? rangeStart : rangeStart + adjacentSource.length + gap.length;
    end = start + currentSource.length;
  }
  return { content, start, end };
}

function CanvasRulers({ trimWidth, trimHeight }: { trimWidth: number; trimHeight: number }) {
  const unit = useTheme((state) => state.measurementUnit);
  const width = Math.max(1, trimWidth);
  const height = Math.max(1, trimHeight);
  const major = rulerMajorInches(unit);
  const minor = major / 4;
  const horizontalTicks = Math.floor(width / major) + 1;
  const verticalTicks = Math.floor(height / major) + 1;
  return (
    <>
      <div className="books-canvas-ruler horizontal" aria-hidden="true" style={{ "--ruler-minor": `${(minor / width) * 100}%`, "--ruler-major": `${(major / width) * 100}%` } as CSSProperties}>
        {Array.from({ length: horizontalTicks }, (_, index) => <span key={index} style={{ left: `${((index * major) / width) * 100}%` }}>{rulerLabel(index * major, unit)}</span>)}
        <span className="books-canvas-ruler-unit">{measurementUnitShort(unit)}</span>
      </div>
      <div className="books-canvas-ruler vertical" aria-hidden="true" style={{ "--ruler-minor": `${(minor / height) * 100}%`, "--ruler-major": `${(major / height) * 100}%` } as CSSProperties}>
        {Array.from({ length: verticalTicks }, (_, index) => <span key={index} style={{ top: `${((index * major) / height) * 100}%` }}>{rulerLabel(index * major, unit)}</span>)}
      </div>
    </>
  );
}







function CanvasTextBlock({ block, index, width, left, freeY, layer, height, selected, moving, resizing, searchMatches = [], activeFindStart, typography, focusRequest, onFocusHandled, onTextChange, onTextSelection, onEditorKeyDown, onResizeStart, onMoveStart, onParagraphBreak, onContextMenu }: { searchMatches?: ManuscriptMatch[]; activeFindStart?: number; block: CanvasBlock; index: number; width: number; left?: number; freeY?: number; layer?: number; height?: number; fullResize?: boolean; selected: boolean; moving?: boolean; resizing?: boolean; typography: BookTypography; focusRequest?: { start: number; cursor: number } | null; onFocusHandled?: () => void; onTextChange: (block: CanvasBlock, value: string, selectionStart: number, selectionEnd: number) => void; onTextSelection: (block: CanvasBlock, element: HTMLElement) => void; onEditorKeyDown: (event: React.KeyboardEvent<HTMLElement>) => void; onResizeStart: (event: React.PointerEvent<HTMLButtonElement>, block: CanvasBlock, direction: ResizeDirection) => void; onMoveStart: (event: React.PointerEvent<HTMLElement>, block: CanvasBlock) => void; onParagraphBreak: (block: CanvasBlock, before: string, after: string) => void; onContextMenu: (event: React.MouseEvent, block: CanvasBlock) => void }) {
  const [editing, setEditing] = useState(false);
  const editor = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const style = block.role ? typography[block.role] : typography.paragraph;
  const inlineTypography = { ...typography, paragraph: style };
  const label = block.role === "quote" ? "quote" : block.level ? `heading ${block.level}` : "paragraph";
  const empty = !block.display.replace(/\u200B/g, "").trim();
  const autoFocus = focusRequest?.start === block.start;
  const normalizeMarkdown = (value: string) => value.replace(/\u200B/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const commitEditor = (target: HTMLDivElement) => {
    const rawMarkdown = htmlToMarkdown(target.innerHTML);
    const markdown = normalizeMarkdown(block.level ? rawMarkdown.replace(/[ \t]*\r?\n[ \t]*/g, CANVAS_SOFT_BREAK) : rawMarkdown);
    const editable = block.level
      ? markdown.replace(/^\s*#{1,6}\s+/, "")
      : block.role === "quote"
        ? markdown.replace(/^\s*>\s?/gm, "")
        : markdown;
    const selection = window.getSelection();
    let cursor = caretOffsetWithin(target);
    if (selection?.rangeCount && target.contains(selection.focusNode)) {
      const prefix = selection.getRangeAt(0).cloneRange();
      prefix.selectNodeContents(target);
      prefix.setEnd(selection.focusNode!, selection.focusOffset);
      const prefixWrap = document.createElement("div");
      prefixWrap.append(prefix.cloneContents());
      cursor = normalizeMarkdown(htmlToMarkdown(prefixWrap.innerHTML)).length;
      const tail = selection.getRangeAt(0).cloneRange();
      tail.selectNodeContents(target);
      tail.setStart(selection.focusNode!, selection.focusOffset);
      if (!tail.toString().replace(/\u200B/g, "").trim()) cursor = editable.length;
    }
    onTextChange(block, editable || EMPTY_CANVAS_PARAGRAPH, cursor, cursor);
    if (canvasBlocks(`${block.editPrefix}${editable}${block.editSuffix}`).length > 1) setEditing(false);
  };
  const splitAtCaret = (target: HTMLDivElement) => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return { before: "", after: "" };
    const range = selection.getRangeAt(0);
    if (!target.contains(range.startContainer)) return { before: "", after: "" };
    if (!range.collapsed) range.deleteContents();
    const beforeRange = document.createRange();
    beforeRange.selectNodeContents(target);
    beforeRange.setEnd(range.startContainer, range.startOffset);
    const afterRange = document.createRange();
    afterRange.setStart(range.startContainer, range.startOffset);
    afterRange.setEnd(target, target.childNodes.length);
    const beforeWrap = document.createElement("div");
    beforeWrap.appendChild(beforeRange.cloneContents());
    const afterWrap = document.createElement("div");
    afterWrap.appendChild(afterRange.cloneContents());
    return { before: normalizeMarkdown(htmlToMarkdown(beforeWrap.innerHTML)), after: normalizeMarkdown(htmlToMarkdown(afterWrap.innerHTML)) };
  };
  useEffect(() => {
    if (autoFocus) setEditing(true);
  }, [autoFocus]);
  useEffect(() => {
    if (!editing) return;
    const target = editor.current;
    if (!target) return;
    target.innerHTML = empty ? "" : inlineEditorHtml(canvasTextSource(block.source, DEFAULT_RICH_PRESENTATION), inlineTypography);
    requestAnimationFrame(() => {
      if (!target.isConnected) return;
      target.focus();
      const point = pointerRef.current;
      pointerRef.current = null;
      let placed = false;
      if (point) {
        const withCaret = document as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null };
        const range = withCaret.caretRangeFromPoint?.(point.x, point.y);
        if (range && target.contains(range.startContainer)) {
          const selection = window.getSelection();
          selection?.removeAllRanges();
          selection?.addRange(range);
          placed = true;
        }
      }
      if (!placed) {
        const position = autoFocus && focusRequest ? focusRequest.cursor : target.textContent?.length ?? 0;
        placeCaretWithin(target, empty ? 0 : position);
      }
      if (autoFocus) onFocusHandled?.();
      onTextSelection(block, target);
    });
  }, [editing]);
  const beginEditing = () => setEditing(true);
  return <div className={`books-canvas-text-block align-${block.presentation.align} ${selected ? "selected" : ""} ${moving ? "is-moving" : ""} ${block.presentation.bleed ? "bleed" : ""} ${height !== undefined ? "fixed-height" : ""} ${textStyleClasses(style)}`} style={{ ...canvasBlockStyle(width, left, freeY, moving, layer), ...(height !== undefined ? { minHeight: `${height}cqw` } : {}), ...textStyleVars(style) }} data-canvas-block data-block-start={block.start} data-flow-index={index} onContextMenu={(event) => onContextMenu(event, block)} onPointerDown={(event) => {
    if ((event.target as HTMLElement).closest(".books-canvas-text-preview")) onMoveStart(event, block);
  }}>
    <CanvasMoveHandle label={label} onMoveStart={(event) => onMoveStart(event, block)} />
    {editing ? <div
      ref={editor}
      className="books-canvas-text books-canvas-text-editor"
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={`${label} text`}
      data-placeholder={empty ? (index === 0 ? "Begin writing here…" : "Continue writing…") : undefined}
      spellCheck
      onInput={(event) => {
        const target = event.currentTarget;
        // Native paste settles its caret after input dispatch. Commit once the
        // new selection is available before handing new paragraphs to frames.
        queueMicrotask(() => { if (target.isConnected) commitEditor(target); });
      }}
      onFocus={(event) => onTextSelection(block, event.currentTarget)}
      onMouseUp={(event) => onTextSelection(block, event.currentTarget)}
      onKeyUp={(event) => onTextSelection(block, event.currentTarget)}
      onClick={(event) => onTextSelection(block, event.currentTarget)}
      onBlur={() => setEditing(false)}
      onKeyDown={(event) => {
        if (event.key === "Enter" && block.level && !event.metaKey && !event.ctrlKey && !event.altKey) {
          const selection = window.getSelection();
          if (!selection) return;
          if (selection.rangeCount === 0 || !editor.current?.contains(selection.anchorNode) || !editor.current?.contains(selection.focusNode)) {
            const fallback = document.createRange();
            fallback.selectNodeContents(event.currentTarget);
            fallback.collapse(false);
            selection.removeAllRanges();
            selection.addRange(fallback);
          }
          event.preventDefault();
          const range = selection.getRangeAt(0);
          range.deleteContents();
          const lineBreak = document.createElement("br");
          range.insertNode(lineBreak);
          range.setStartAfter(lineBreak);
          range.collapse(true);
          selection.removeAllRanges();
          selection.addRange(range);
          commitEditor(event.currentTarget);
          return;
        }
        if (event.key === "Enter" && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) {
          event.preventDefault();
          const split = splitAtCaret(event.currentTarget);
          onParagraphBreak(block, split.before, split.after);
          return;
        }
        onEditorKeyDown(event);
      }}
    /> : <div className={`books-canvas-text-preview ${empty ? "empty" : ""}`} tabIndex={0} role="textbox" aria-label={`${label} text`} onClick={(event) => { if (event.shiftKey || event.metaKey) return; pointerRef.current = { x: event.clientX, y: event.clientY }; beginEditing(); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === "F2") { event.preventDefault(); beginEditing(); } }} dangerouslySetInnerHTML={{ __html: empty ? "Begin writing here…" : highlightManuscriptMatches(block.source, searchMatches.filter((match) => match.blockStart === block.start), block.start, activeFindStart, (source) => applyGrepStyle(markdownToHtml(canvasTextSource(source, DEFAULT_RICH_PRESENTATION), undefined, inlineTypography, [], { richBlockFallback: "placeholder" }), style)) }} />}
    {selected && <CanvasResizeHandles label={label} full onResizeStart={(event, direction) => onResizeStart(event, block, direction)} />}
    {resizing && <span className="books-canvas-resize-badge">{roundCanvasPercent(width)}% wide{height !== undefined ? ` · ${roundCanvasPercent(height)}% tall` : ""}</span>}
    {moving && <span className="books-canvas-move-badge">{roundCanvasPercent(richPresentationLeft({ ...block.presentation, width, x: left }))}% left · {roundCanvasPercent(width)}% wide</span>}
  </div>;
}

function CanvasPageBreakMarker() {
  return <div className="books-canvas-page-break" role="separator" aria-label="Explicit page break"><span>Page break</span></div>;
}

function ManuscriptCanvas({ content, selection, selectedStarts, paginationRole, paginationSectionId, searchMatches = [], activeFindStart, typography, paragraphStyles, freeLayout, hideEmptyFallback = false, spread = false, freeMargins, bleedLeft, bleedWidth, flowPageHeight, flowPageStyle, flowPageClassName, flowPagePrelude, flowPageDecor, flowPageRef, flowPagePointerDown, flowPageContextMenu, onSelectVisual, onTextChange, onTextSelection, onEditorKeyDown, onEditorDragOver, onEditorDrop, onEditorPaste, onResizeStart, onDeleteBlock, onInsertArtwork, onChangePresentation, onMoveRange, onMoveBlocks, onPlaceBlock, onParagraphBreak, onContextMenu, onFlowPageBreaksChange, focusRequest, onFocusHandled, resizing }: {
  searchMatches?: ManuscriptMatch[];
  activeFindStart?: number;
  content: string;
  selection: { start: number; end: number; titleFocused?: boolean };
  selectedStarts: number[];
  paginationRole?: "title" | "contents" | "matter" | "chapter";
  paginationSectionId?: string;
  typography: BookTypography;
  paragraphStyles: BookParagraphStyle[];
  freeLayout: boolean;
  hideEmptyFallback?: boolean;
  spread?: boolean;
  flowPageHeight?: number;
  flowPageStyle?: CSSProperties;
  flowPageClassName?: string;
  flowPagePrelude?: ReactNode;
  flowPageDecor?: () => ReactNode;
  flowPageRef?: React.RefObject<HTMLDivElement>;
  flowPagePointerDown?: (event: React.PointerEvent<HTMLElement>) => void;
  flowPageContextMenu?: (event: React.MouseEvent<HTMLElement>) => void;
  freeMargins: boolean;
  bleedLeft: number;
  bleedWidth: number;
  onSelectVisual: (block: CanvasBlock, additive?: boolean) => void;
  onTextChange: (block: CanvasBlock, value: string, selectionStart: number, selectionEnd: number) => void;
  onTextSelection: (block: CanvasBlock, element: HTMLElement) => void;
  onEditorKeyDown: (event: React.KeyboardEvent<HTMLElement>) => void;
  onEditorDragOver: (event: React.DragEvent<HTMLElement>) => void;
  onEditorDrop: (event: React.DragEvent<HTMLElement>) => void;
  onEditorPaste: (event: React.ClipboardEvent<HTMLElement>) => void;
  onResizeStart: (event: React.PointerEvent<HTMLButtonElement>, block: CanvasBlock, direction: ResizeDirection) => void;
  onDeleteBlock: (block: CanvasBlock) => void;
  onInsertArtwork: (markdown: string) => void;
  onChangePresentation: (block: CanvasBlock, patch: Partial<RichPresentation>) => void;
  onMoveRange: (start: number, end: number, direction: -1 | 1) => void;
  onMoveBlocks: (updates: Array<{ block: CanvasBlock; patch: Partial<RichPresentation> }>) => void;
  onPlaceBlock: (block: CanvasBlock, patch: Partial<RichPresentation>, dropIndex: number | null) => void;
  onParagraphBreak: (block: CanvasBlock, before: string, after: string) => void;
  onContextMenu: (event: React.MouseEvent, block: CanvasBlock) => void;
  onFlowPageBreaksChange?: (breaks: number[]) => void;
  focusRequest: { start: number; cursor: number } | null;
  onFocusHandled: () => void;
  resizing: { start: number; width: number; x?: number; height?: number; y?: number } | null;
}) {
  const parsedBlocks = canvasBlocks(content);
  const blocks = parsedBlocks.length > 0 ? parsedBlocks : hideEmptyFallback ? [] : [{ kind: "text", start: 0, end: 0, source: "", display: "", editPrefix: "", editSuffix: "", role: "paragraph", presentation: { ...DEFAULT_RICH_PRESENTATION } } satisfies CanvasBlock];
  const flowWrap = !freeLayout && blocks.some((block) => block.kind === "image" && Boolean(block.image?.presentation.wrap));
  const groupSelected = selectedStarts.length > 1;
  const isSelected = (block: CanvasBlock) => !selection.titleFocused && selection.start >= 0 && selection.start <= block.end && selection.end >= block.start;
  const canvasRootRef = useRef<HTMLDivElement>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const [blockDrag, setBlockDrag] = useState<{ start: number; width: number; x: number; y?: number; dropIndex: number; guideX?: number; guideY?: number; moving: boolean } | null>(null);
  const [artworkOver, setArtworkOver] = useState(false);
  const [freeHeight, setFreeHeight] = useState<number | undefined>(undefined);
  const flowPageMode = !freeLayout && !spread && flowPageHeight !== undefined;
  const [flowPageBreaks, setFlowPageBreaks] = useState<number[]>([]);
  const flowPageBreaksRef = useRef<number[]>([]);
  flowPageBreaksRef.current = flowPageBreaks;
  const [flowPageMeasureVersion, setFlowPageMeasureVersion] = useState(0);
  const flowPageInputRef = useRef<string | null>(null);
  const flowPageStyleKey = JSON.stringify([typography, paragraphStyles, flowPageStyle]);

  const explicitFlowPageBreaks = useMemo(() => {
    if (!flowPageMode) return [];
    const breaks: number[] = [];
    blocks.forEach((block, index) => {
      if (index === 0) return;
      const previous = blocks[index - 1];
      const previousStyle = previous?.kind === "text"
        ? (previous.presentation.styleId ? paragraphStyles.find((item) => item.id === previous.presentation.styleId)?.style : undefined) ?? typography[previous.role ?? "paragraph"]
        : undefined;
      const currentStyle = block.kind === "text"
        ? (block.presentation.styleId ? paragraphStyles.find((item) => item.id === block.presentation.styleId)?.style : undefined) ?? typography[block.role ?? "paragraph"]
        : undefined;
      if (currentStyle?.breakBefore || previousStyle?.breakAfter) breaks.push(index);
    });
    return breaks;
  }, [blocks, flowPageMode, paragraphStyles, typography]);

  const flowPageStarts = useMemo(() => {
    if (!flowPageMode) return [0];
    return Array.from(new Set([0, ...explicitFlowPageBreaks, ...flowPageBreaks]
      .filter((index) => index >= 0 && index < blocks.length))).sort((a, b) => a - b);
  }, [blocks.length, explicitFlowPageBreaks, flowPageBreaks, flowPageMode]);

  const flowPageGroups = useMemo(() => flowPageStarts.map((start, pageIndex) => ({
    pageIndex,
    start,
    blocks: blocks.slice(start, flowPageStarts[pageIndex + 1] ?? blocks.length).map((block, index) => ({ block, index: start + index })),
  })), [blocks, flowPageStarts]);

  useEffect(() => () => {
    dragCleanupRef.current?.();
    document.body.classList.remove("books-canvas-pointer-dragging");
  }, []);

  useLayoutEffect(() => {
    if (!freeLayout) {
      setFreeHeight(undefined);
      return;
    }
    const canvas = canvasRootRef.current;
    if (!canvas) return;
    const measure = () => {
      let bottom = 0;
      canvas.querySelectorAll<HTMLElement>("[data-canvas-block]").forEach((element) => {
        bottom = Math.max(bottom, element.offsetTop + element.offsetHeight);
      });
      const next = Math.max(340, Math.ceil(bottom + 48));
      setFreeHeight((current) => current !== undefined && Math.abs(current - next) < 2 ? current : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    canvas.querySelectorAll<HTMLElement>("[data-canvas-block]").forEach((element) => observer.observe(element));
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [freeLayout, content, typography, paragraphStyles, resizing, blockDrag]);

  useLayoutEffect(() => {
    if (!flowPageMode) {
      flowPageInputRef.current = null;
      if (flowPageBreaksRef.current.length) {
        flowPageBreaksRef.current = [];
        setFlowPageBreaks([]);
        onFlowPageBreaksChange?.([]);
      }
      return;
    }
    const input = JSON.stringify([paginationSectionId, content, flowPageHeight, flowPageStyleKey]);
    if (flowPageInputRef.current !== input) {
      flowPageInputRef.current = input;
      if (flowPageBreaksRef.current.length) {
        flowPageBreaksRef.current = [];
        setFlowPageBreaks([]);
        onFlowPageBreaksChange?.([]);
        return;
      }
    }
    const root = canvasRootRef.current;
    if (!root) return;
    const measure = () => {
      const next = new Set<number>(flowPageBreaksRef.current);
      root.querySelectorAll<HTMLElement>("[data-flow-page]").forEach((page) => {
        const body = page.querySelector<HTMLElement>("[data-flow-page-body]");
        if (!body) return;
        const bodyRect = body.getBoundingClientRect();
        let hasBlock = false;
        let breakAdded = false;
        page.querySelectorAll<HTMLElement>("[data-canvas-block]").forEach((element) => {
          const index = Number(element.dataset.flowIndex);
          const overflow = element.getBoundingClientRect().bottom > bodyRect.bottom + 1;
          if (overflow && hasBlock && !breakAdded && Number.isFinite(index)) {
            next.add(index);
            breakAdded = true;
          }
          hasBlock = true;
        });
      });
      const normalized = Array.from(next).sort((a, b) => a - b);
      const current = flowPageBreaksRef.current;
      if (current.length === normalized.length && current.every((value, index) => value === normalized[index])) return;
      flowPageBreaksRef.current = normalized;
      setFlowPageBreaks(normalized);
      onFlowPageBreaksChange?.(normalized);
    };
    // Long sections can need many layout passes; yield between them instead of
    // nesting synchronous React updates, and compare layout values, not object identities.
    const frame = window.requestAnimationFrame(measure);
    const onResize = () => { flowPageInputRef.current = null; setFlowPageMeasureVersion((value) => value + 1); };
    window.addEventListener("resize", onResize);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, [blockDrag, content, flowPageBreaks, flowPageHeight, flowPageMeasureVersion, flowPageMode, onFlowPageBreaksChange, paginationSectionId, flowPageStyleKey, resizing]);

  const renderVisual = (block: CanvasBlock, liveImageHeight?: number) => {
    if (block.kind === "image" && block.image) {
      const safeSource = /^(?:https?:\/\/|data:image\/)/i.test(block.image.source);
      const image = block.image.presentation;
      const frameClass = image.frame === "none" ? "" : ` frame-${image.frame}`;
      const radius = image.cornerRadius !== undefined ? `${image.cornerRadius}px` : undefined;
      const frameStyle: CSSProperties = {
        ...((liveImageHeight ?? image.height) !== undefined ? { height: `${liveImageHeight ?? image.height}cqw` } : {}),
        ...(radius ? { borderRadius: radius } : {}),
        ...(image.borderWidth ? { borderWidth: `${image.borderWidth}px`, borderStyle: image.borderStyle ?? "solid", borderColor: image.borderColor === "accent" ? "var(--book-accent)" : image.borderColor ?? "color-mix(in srgb, var(--book-ink) 22%, transparent)" } : {}),
        ...(image.shadow && image.shadow !== "none" ? { boxShadow: image.shadow === "soft" ? "0 6px 18px rgba(0,0,0,.12)" : image.shadow === "medium" ? "0 12px 30px rgba(0,0,0,.18)" : "0 18px 46px rgba(0,0,0,.26)" } : {}),
        ...(image.backgroundColor ? { backgroundColor: image.backgroundColor } : {}),
        ...(image.opacity !== undefined ? { opacity: image.opacity } : {}),
        ...(image.rotation ? { transform: `rotate(${image.rotation}deg)` } : {}),
      };
      return <div className="books-canvas-artwork">
        <div className={`books-canvas-image-inner radius-${image.radius} aspect-${image.aspect} fit-${image.fit}${frameClass}`} style={frameStyle}>
          {safeSource ? <img src={block.image.source} alt={block.image.alt} draggable={false} style={{ objectPosition: `${(image.focusX ?? 0.5) * 100}% ${(image.focusY ?? 0.5) * 100}%` }} /> : <span className="books-canvas-unsupported">This image source cannot be previewed.</span>}
        </div>
        {image.caption && <p className="books-canvas-image-caption">{image.caption}</p>}
        {image.credit && <p className="books-canvas-image-credit">{image.credit}</p>}
      </div>;
    }
    const canvasSource = block.kind === "table"
      ? tableBlockText(block.tableLines ?? [], { ...(block.tableOptions ?? tableDataFromValue(null)), width: 100 })
      : block.kind === "chart" && block.chart
        ? chartBlockText({ ...block.chart, width: 100 })
        : block.kind === "callout"
          ? calloutBlockText(block.calloutTitle ?? "Note", block.calloutTone ?? "note", block.source.split(/\r?\n/).slice(2, -1).join("\n"), { ...(block.calloutPresentation ?? DEFAULT_RICH_PRESENTATION), width: 100 })
          : block.source;
    return <div className="books-canvas-rich-inner" dangerouslySetInnerHTML={{ __html: markdownToHtml(canvasSource, undefined, typography, [], { richBlockFallback: "placeholder" }) }} />;
  };

  const isArtworkDrag = (event: React.DragEvent<HTMLElement>) => Array.from(event.dataTransfer.types).includes("application/x-note-me-artwork");

  const handleArtworkDrop = (event: React.DragEvent<HTMLElement>) => {
    const markdown = event.dataTransfer.getData("application/x-note-me-artwork");
    if (!markdown) return false;
    event.preventDefault();
    event.stopPropagation();
    onInsertArtwork(markdown);
    setArtworkOver(false);
    return true;
  };

  const dropIndexAt = (clientY: number) => {
    const elements = Array.from(canvasRootRef.current?.querySelectorAll<HTMLElement>("[data-canvas-block]") ?? []);
    for (let index = 0; index < elements.length; index += 1) {
      const rect = elements[index].getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) return index;
    }
    return elements.length;
  };

  const beginBlockMove = (event: React.PointerEvent<HTMLElement>, block: CanvasBlock) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest(".books-canvas-quickbar, .books-canvas-resize-handle")) return;
    const fromMoveHandle = Boolean(target.closest(".books-canvas-move-handle, .books-canvas-drag-handle"));
    if (!fromMoveHandle && target.closest("button, input, select, textarea, a")) return;
    const canvas = canvasRootRef.current;
    const blockElement = target.closest<HTMLElement>("[data-canvas-block]") ?? event.currentTarget.closest<HTMLElement>("[data-canvas-block]");
    if (!canvas || !blockElement) return;
    if (fromMoveHandle) event.preventDefault();
    event.stopPropagation();
    const canvasRect = canvas.getBoundingClientRect();
    const additive = event.shiftKey || event.metaKey;
    if (additive) {
      event.preventDefault();
      onSelectVisual(block, true);
      const suppressClick = (clickEvent: MouseEvent) => {
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
        window.removeEventListener("click", suppressClick, true);
      };
      window.addEventListener("click", suppressClick, true);
      window.setTimeout(() => window.removeEventListener("click", suppressClick, true), 0);
      return;
    }
    const group = freeLayout && selectedStarts.length > 1 && selectedStarts.includes(block.start)
      ? blocks.filter((item) => selectedStarts.includes(item.start))
      : null;
    if (group && group.length > 1) {
      event.preventDefault();
      const canvasWidth = Math.max(1, canvasRect.width);
      const scale = canvasWidth / Math.max(1, canvas.offsetWidth);
      const elements = group
        .map((item) => canvas.querySelector<HTMLElement>(`[data-canvas-block][data-block-start="${item.start}"]`))
        .filter((element): element is HTMLElement => Boolean(element));
      let started = false;
      let lastDx = 0;
      let lastDy = 0;
      const cleanup = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerUp);
        document.body.classList.remove("books-canvas-pointer-dragging");
        dragCleanupRef.current = null;
      };
      const onPointerMove = (moveEvent: PointerEvent) => {
        if (moveEvent.pointerId !== event.pointerId) return;
        const dx = moveEvent.clientX - event.clientX;
        const dy = moveEvent.clientY - event.clientY;
        if (!started && Math.hypot(dx, dy) < 4) return;
        if (!started) {
          started = true;
          document.body.classList.add("books-canvas-pointer-dragging");
          const suppressClick = (clickEvent: MouseEvent) => {
            clickEvent.preventDefault();
            clickEvent.stopPropagation();
            window.removeEventListener("click", suppressClick, true);
          };
          window.addEventListener("click", suppressClick, true);
          window.setTimeout(() => window.removeEventListener("click", suppressClick, true), 0);
        }
        moveEvent.preventDefault();
        lastDx = dx / scale;
        lastDy = dy / scale;
        elements.forEach((element) => {
          element.style.transform = `translate(${lastDx}px, ${lastDy}px)`;
          element.style.zIndex = "9999";
        });
      };
      const onPointerUp = () => {
        cleanup();
        elements.forEach((element) => {
          element.style.transform = "";
          element.style.zIndex = "";
        });
        if (!started) return;
        const dxPercent = (lastDx / Math.max(1, canvas.offsetWidth)) * 100;
        const dyPercent = (lastDy / Math.max(1, canvas.offsetWidth)) * 100;
        onMoveBlocks(group.map((item) => {
          const itemWidth = item.presentation.width;
          const x = clampPresentationX(richPresentationLeft(item.presentation) + dxPercent, itemWidth) ?? 0;
          const y = clampPresentationY((item.presentation.y ?? 0) + dyPercent) ?? 0;
          return { block: item, patch: { x, y, align: richAlignForLeft(x, itemWidth) } };
        }));
      };
      dragCleanupRef.current = cleanup;
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp, { once: true });
      window.addEventListener("pointercancel", onPointerUp, { once: true });
      return;
    }
    const blockRect = blockElement.getBoundingClientRect();
    const width = block.presentation.width;
    const startX = richPresentationLeft(block.presentation);
    const startY = freeLayout ? block.presentation.y ?? 0 : undefined;
    const grabOffset = ((event.clientX - blockRect.left) / Math.max(1, canvasRect.width)) * 100;
    const grabOffsetY = ((event.clientY - blockRect.top) / Math.max(1, canvasRect.width)) * 100;
    const height = (blockRect.height / Math.max(1, canvasRect.width)) * 100;
    const others = Array.from(canvas.querySelectorAll<HTMLElement>("[data-canvas-block]"))
      .filter((element) => element !== blockElement)
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return { left: ((rect.left - canvasRect.left) / Math.max(1, canvasRect.width)) * 100, top: ((rect.top - canvasRect.top) / Math.max(1, canvasRect.width)) * 100, width: (rect.width / Math.max(1, canvasRect.width)) * 100, height: (rect.height / Math.max(1, canvasRect.width)) * 100 };
      });
    const state = {
      block,
      width,
      height,
      x: startX,
      y: startY,
      others,
      guideX: undefined as number | undefined,
      guideY: undefined as number | undefined,
      dropIndex: blocks.findIndex((item) => item.start === block.start),
      started: false,
      startClientX: event.clientX,
      startClientY: event.clientY,
      pointerId: event.pointerId,
      grabOffset,
      grabOffsetY,
    };
    onSelectVisual(block, false);
    const cleanup = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      document.body.classList.remove("books-canvas-pointer-dragging");
      dragCleanupRef.current = null;
    };
    const onPointerMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== state.pointerId) return;
      if (!state.started && Math.hypot(moveEvent.clientX - state.startClientX, moveEvent.clientY - state.startClientY) < 4) return;
      if (!state.started) {
        state.started = true;
        document.body.classList.add("books-canvas-pointer-dragging");
        const suppressClick = (clickEvent: MouseEvent) => {
          clickEvent.preventDefault();
          clickEvent.stopPropagation();
          window.removeEventListener("click", suppressClick, true);
        };
        window.addEventListener("click", suppressClick, true);
        window.setTimeout(() => window.removeEventListener("click", suppressClick, true), 0);
      }
      moveEvent.preventDefault();
      const rawLeft = Math.min(100 - state.width, Math.max(0, ((moveEvent.clientX - canvasRect.left) / Math.max(1, canvasRect.width)) * 100 - state.grabOffset));
      const rawTop = Math.max(0, ((moveEvent.clientY - canvasRect.top) / Math.max(1, canvasRect.width)) * 100 - state.grabOffsetY);
      const snapped = moveEvent.altKey
        ? { x: roundCanvasPercent(rawLeft), y: roundCanvasPercent(rawTop), guideX: undefined, guideY: undefined }
        : snapWithAlignmentGuides(rawLeft, rawTop, state.width, state.height, state.others, freeLayout);
      state.x = snapped.x;
      state.guideX = snapped.guideX;
      state.guideY = snapped.guideY;
      if (freeLayout) {
        state.y = snapped.y;
      } else {
        state.dropIndex = dropIndexAt(moveEvent.clientY);
        state.guideY = undefined;
      }
      setBlockDrag({ start: block.start, width: state.width, x: state.x, y: state.y, dropIndex: state.dropIndex, guideX: state.guideX, guideY: state.guideY, moving: true });
    };
    const onPointerUp = () => {
      cleanup();
      if (state.started) {
        onPlaceBlock(state.block, { width: state.width, x: state.x, ...(freeLayout && state.y !== undefined ? { y: state.y } : {}), align: richAlignForLeft(state.x, state.width) }, freeLayout ? null : state.dropIndex);
      }
      setBlockDrag(null);
    };
    dragCleanupRef.current?.();
    dragCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp, { once: true });
    window.addEventListener("pointercancel", onPointerUp, { once: true });
  };

  const dropLine = (index: number) => <div key={`drop-${index}`} className={`books-canvas-drop-zone ${blockDrag?.dropIndex === index ? "active" : ""}`} aria-hidden="true"><span /></div>;

  const renderBlock = (block: CanvasBlock, index: number) => {
    const previous = blocks[index - 1];
    const previousStyle = previous?.kind === "text"
      ? (previous.presentation.styleId ? paragraphStyles.find((item) => item.id === previous.presentation.styleId)?.style : undefined) ?? typography[previous.role ?? "paragraph"]
      : undefined;
    const currentStyle = block.kind === "text"
      ? (block.presentation.styleId ? paragraphStyles.find((item) => item.id === block.presentation.styleId)?.style : undefined) ?? typography[block.role ?? "paragraph"]
      : undefined;
    const explicitBreakBefore = !freeLayout && Boolean(currentStyle?.breakBefore || previousStyle?.breakAfter);
    const selected = (groupSelected ? selectedStarts.includes(block.start) : isSelected(block)) && (block.kind !== "text" || block.source.trim().length > 0);
    const liveResize = resizing?.start === block.start ? resizing : null;
    const liveDrag = blockDrag?.start === block.start ? blockDrag : null;
    const blockBleed = freeMargins && (block.kind === "image" ? Boolean(block.image?.presentation.bleed) : Boolean(block.presentation.bleed));
    const width = liveResize?.width ?? liveDrag?.width ?? (freeLayout && blockBleed ? bleedWidth : block.presentation.width);
    const left = liveResize ? (liveResize.x ?? richPresentationLeft({ ...block.presentation, width: liveResize.width })) : liveDrag?.x ?? (freeLayout ? (blockBleed ? bleedLeft : richPresentationLeft({ ...block.presentation, width })) : block.presentation.x);
    const freeY = freeLayout ? liveResize?.y ?? liveDrag?.y ?? block.presentation.y ?? 0 : undefined;
    const liveHeight = liveResize?.height;
    const fullResize = freeLayout && (block.kind === "text" || block.kind === "image");
    const layer = freeLayout ? block.presentation.z ?? index : undefined;
    const moving = Boolean(liveDrag);
    const preset = block.presentation.styleId ? paragraphStyles.find((item) => item.id === block.presentation.styleId) ?? null : null;
    const blockTypography = block.kind === "text" && block.role ? resolvedBlockTypography(typography, block.role, preset) : typography;
    const imageWrap = !freeLayout && block.kind === "image" ? block.image?.presentation.wrap : undefined;
    const imageBleed = freeMargins && !freeLayout && block.kind === "image" && Boolean(block.image?.presentation.bleed);
    const flowClasses = `${imageWrap ? `wrap-${imageWrap}` : ""} ${imageBleed ? "bleed" : ""}`;
    return <Fragment key={`${block.start}-${index}`}>
      {explicitBreakBefore && <CanvasPageBreakMarker />}
      {blockDrag && !freeLayout && blockDrag.dropIndex === index && dropLine(index)}
      {block.kind === "text" ? (
        <CanvasTextBlock searchMatches={searchMatches} activeFindStart={activeFindStart} block={block} index={index} width={width} left={left} freeY={freeY} layer={layer} height={liveHeight ?? block.presentation.height} fullResize={fullResize} selected={selected} moving={moving} resizing={Boolean(liveResize)} typography={blockTypography} focusRequest={focusRequest?.start === block.start ? focusRequest : null} onFocusHandled={onFocusHandled} onTextChange={onTextChange} onTextSelection={onTextSelection} onEditorKeyDown={onEditorKeyDown} onResizeStart={onResizeStart} onMoveStart={beginBlockMove} onParagraphBreak={onParagraphBreak} onContextMenu={onContextMenu} />
      ) : (
        <div className={`books-canvas-visual ${block.kind === "image" ? "is-image" : ""} ${selected ? "selected" : ""} ${moving ? "is-moving" : ""} align-${block.presentation.align} ${block.presentation.bleed ? "bleed" : ""} ${flowClasses}`} style={{ ...canvasBlockStyle(width, left, freeY, moving, layer), ...(imageWrap ? { marginRight: imageWrap === "left" ? `${block.image?.presentation.wrapGap ?? 1.4}em` : undefined, marginLeft: imageWrap === "right" ? `${block.image?.presentation.wrapGap ?? 1.4}em` : undefined } : {}) }} role="button" tabIndex={0} data-canvas-block data-block-start={block.start} data-flow-index={index} onContextMenu={(event) => onContextMenu(event, block)} onPointerDown={(event) => beginBlockMove(event, block)} onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelectVisual(block, event.shiftKey || event.metaKey);
          } else if ((event.key === "Backspace" || event.key === "Delete") && selected) {
            event.preventDefault();
            onDeleteBlock(block);
          } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            const step = event.shiftKey ? 5 : 1;
            const currentLeft = richPresentationLeft(block.presentation);
            const nextLeft = Math.max(0, Math.min(100 - block.presentation.width, currentLeft + (event.key === "ArrowLeft" ? -step : step)));
            onChangePresentation(block, { x: nextLeft, align: richAlignForLeft(nextLeft, block.presentation.width) });
          } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            onMoveRange(block.start, block.end, event.key === "ArrowUp" ? -1 : 1);
          }
        }} aria-label={`Select ${block.kind === "image" ? "artwork" : block.kind}`}>
          <span className="books-canvas-visual-label">{block.kind === "image" ? "Artwork" : block.kind === "table" ? "Data table" : block.kind === "chart" ? "Chart / graph" : "Callout"}</span>
          <CanvasMoveHandle label={block.kind} onMoveStart={(event) => beginBlockMove(event, block)} />
          {renderVisual(block, liveHeight)}
          {selected && <><CanvasResizeHandles label={block.kind} full={fullResize} onResizeStart={(event, direction) => onResizeStart(event, block, direction)} /></>}
          {liveResize && <span className="books-canvas-resize-badge">{roundCanvasPercent(width)}% wide{liveHeight !== undefined ? ` · ${roundCanvasPercent(liveHeight)}% tall` : ""}</span>}
          {moving && <span className="books-canvas-move-badge">{roundCanvasPercent(left ?? 0)}% left · {roundCanvasPercent(width)}% wide</span>}
        </div>
      )}
    </Fragment>;
  };

  const renderCanvasBlocks = (pageBlocks: Array<{ block: CanvasBlock; index: number }>) => <>
    {pageBlocks.map(({ block, index }) => renderBlock(block, index))}
  </>;

  const renderCanvasTail = () => <>
    {!freeLayout && blocks.at(-1)?.kind === "text" && (() => {
      const last = blocks.at(-1)!;
      const style = last.presentation.styleId ? paragraphStyles.find((item) => item.id === last.presentation.styleId)?.style : undefined;
      return (style ?? typography[last.role ?? "paragraph"])?.breakAfter ? <CanvasPageBreakMarker /> : null;
    })()}
    {blockDrag && !freeLayout && blockDrag.dropIndex === blocks.length && dropLine(blocks.length)}
    {blockDrag?.guideX !== undefined && <div className="books-canvas-snap-guide vertical" style={{ left: `${blockDrag.guideX}%` }} aria-hidden="true" />}
    {blockDrag?.guideY !== undefined && <div className="books-canvas-snap-guide horizontal" style={{ top: `${blockDrag.guideY}cqw` }} aria-hidden="true" />}
    {artworkOver && <div className="books-canvas-artwork-drop-hint" aria-hidden="true">Drop artwork to place it in the manuscript</div>}
  </>;

  const canvasHandlers = {
    onDragOver: (event: React.DragEvent<HTMLElement>) => {
      if (isArtworkDrag(event)) {
        event.preventDefault();
        setArtworkOver(true);
      }
      onEditorDragOver(event);
    },
    onDragLeave: (event: React.DragEvent<HTMLElement>) => {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setArtworkOver(false);
    },
    onDrop: (event: React.DragEvent<HTMLElement>) => {
      if (handleArtworkDrop(event)) return;
      setArtworkOver(false);
      onEditorDrop(event);
    },
    onPaste: onEditorPaste,
  };

  if (flowPageMode) {
    return <div
      ref={canvasRootRef}
      className={`books-manuscript-pages ${artworkOver ? "artwork-drop" : ""}`}
      data-pagination-role={paginationRole}
      data-pagination-section={paginationSectionId}
      {...canvasHandlers}
      aria-label="Manuscript pages"
    >
      {flowPageGroups.map((group) => (
        <div
          key={`flow-page-${group.pageIndex}-${group.start}`}
          ref={group.pageIndex === 0 ? flowPageRef : undefined}
          className={flowPageClassName ?? "books-page-sheet"}
          style={flowPageStyle}
          data-flow-page
          data-flow-page-index={group.pageIndex}
          onPointerDown={flowPagePointerDown}
          onContextMenu={flowPageContextMenu}
        >
          {flowPageDecor?.()}
          {group.pageIndex === 0 && flowPagePrelude}
          <div className="books-flow-page-body" data-flow-page-body>
            <div className={`books-manuscript-canvas ${flowWrap ? "flow-wrap" : ""}`}>
              {blockDrag && !freeLayout && blockDrag.dropIndex === group.start && dropLine(group.start)}
              {renderCanvasBlocks(group.blocks)}
              {group.pageIndex === flowPageGroups.length - 1 && renderCanvasTail()}
            </div>
          </div>
        </div>
      ))}
      {artworkOver && <div className="books-canvas-artwork-drop-hint" aria-hidden="true">Drop artwork to place it in the manuscript</div>}
    </div>;
  }

  return <div
    ref={canvasRootRef}
    className={`books-manuscript-canvas ${freeLayout ? "free-layout" : ""} ${spread ? "opening-spread-canvas" : ""} ${flowWrap ? "flow-wrap" : ""} ${blockDrag ? "is-dragging" : ""} ${artworkOver ? "artwork-drop" : ""}`}
    data-pagination-role={paginationRole}
    data-pagination-section={paginationSectionId}
    style={freeLayout ? { height: freeHeight, minHeight: 340 } : undefined}
    onDragOver={(event) => {
      if (isArtworkDrag(event)) {
        event.preventDefault();
        setArtworkOver(true);
      }
      onEditorDragOver(event);
    }}
    onDragLeave={(event) => {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setArtworkOver(false);
    }}
    onDrop={(event) => {
      if (handleArtworkDrop(event)) return;
      setArtworkOver(false);
      onEditorDrop(event);
    }}
    onPaste={onEditorPaste}
    aria-label="Manuscript canvas"
  >
    {blocks.map((block, index) => {
      const previous = blocks[index - 1];
      const previousStyle = previous?.kind === "text"
        ? (previous.presentation.styleId ? paragraphStyles.find((item) => item.id === previous.presentation.styleId)?.style : undefined) ?? typography[previous.role ?? "paragraph"]
        : undefined;
      const currentStyle = block.kind === "text"
        ? (block.presentation.styleId ? paragraphStyles.find((item) => item.id === block.presentation.styleId)?.style : undefined) ?? typography[block.role ?? "paragraph"]
        : undefined;
      const explicitBreakBefore = !freeLayout && Boolean(currentStyle?.breakBefore || previousStyle?.breakAfter);
      const selected = (groupSelected ? selectedStarts.includes(block.start) : isSelected(block)) && (block.kind !== "text" || block.source.trim().length > 0);
      const liveResize = resizing?.start === block.start ? resizing : null;
      const liveDrag = blockDrag?.start === block.start ? blockDrag : null;
      const blockBleed = freeMargins && (block.kind === "image" ? Boolean(block.image?.presentation.bleed) : Boolean(block.presentation.bleed));
      const width = liveResize?.width ?? liveDrag?.width ?? (freeLayout && blockBleed ? bleedWidth : block.presentation.width);
      const left = liveResize ? (liveResize.x ?? richPresentationLeft({ ...block.presentation, width: liveResize.width })) : liveDrag?.x ?? (freeLayout ? (blockBleed ? bleedLeft : richPresentationLeft({ ...block.presentation, width })) : block.presentation.x);
      const freeY = freeLayout ? liveResize?.y ?? liveDrag?.y ?? block.presentation.y ?? 0 : undefined;
      const liveHeight = liveResize?.height;
      const fullResize = freeLayout && (block.kind === "text" || block.kind === "image");
      const layer = freeLayout ? block.presentation.z ?? index : undefined;
      const moving = Boolean(liveDrag);
      const preset = block.presentation.styleId ? paragraphStyles.find((item) => item.id === block.presentation.styleId) ?? null : null;
      const blockTypography = block.kind === "text" && block.role ? resolvedBlockTypography(typography, block.role, preset) : typography;
      const imageWrap = !freeLayout && block.kind === "image" ? block.image?.presentation.wrap : undefined;
      const imageBleed = freeMargins && !freeLayout && block.kind === "image" && Boolean(block.image?.presentation.bleed);
      const flowClasses = `${imageWrap ? `wrap-${imageWrap}` : ""} ${imageBleed ? "bleed" : ""}`;
      return <Fragment key={`${block.start}-${index}`}>
        {explicitBreakBefore && <CanvasPageBreakMarker />}
        {blockDrag && !freeLayout && blockDrag.dropIndex === index && dropLine(index)}
        {block.kind === "text" ? (
          <CanvasTextBlock searchMatches={searchMatches} activeFindStart={activeFindStart} block={block} index={index} width={width} left={left} freeY={freeY} layer={layer} height={liveHeight ?? block.presentation.height} fullResize={fullResize} selected={selected} moving={moving} resizing={Boolean(liveResize)} typography={blockTypography} focusRequest={focusRequest?.start === block.start ? focusRequest : null} onFocusHandled={onFocusHandled} onTextChange={onTextChange} onTextSelection={onTextSelection} onEditorKeyDown={onEditorKeyDown} onResizeStart={onResizeStart} onMoveStart={beginBlockMove} onParagraphBreak={onParagraphBreak} onContextMenu={onContextMenu} />
        ) : (
          <div className={`books-canvas-visual ${block.kind === "image" ? "is-image" : ""} ${selected ? "selected" : ""} ${moving ? "is-moving" : ""} align-${block.presentation.align} ${block.presentation.bleed ? "bleed" : ""} ${flowClasses}`} style={{ ...canvasBlockStyle(width, left, freeY, moving, layer), ...(imageWrap ? { marginRight: imageWrap === "left" ? `${block.image?.presentation.wrapGap ?? 1.4}em` : undefined, marginLeft: imageWrap === "right" ? `${block.image?.presentation.wrapGap ?? 1.4}em` : undefined } : {}) }} role="button" tabIndex={0} data-canvas-block data-block-start={block.start} data-flow-index={index} onContextMenu={(event) => onContextMenu(event, block)} onPointerDown={(event) => beginBlockMove(event, block)} onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onSelectVisual(block, event.shiftKey || event.metaKey);
            } else if ((event.key === "Backspace" || event.key === "Delete") && selected) {
              event.preventDefault();
              onDeleteBlock(block);
            } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault();
              const step = event.shiftKey ? 5 : 1;
              const currentLeft = richPresentationLeft(block.presentation);
              const nextLeft = Math.max(0, Math.min(100 - block.presentation.width, currentLeft + (event.key === "ArrowLeft" ? -step : step)));
              onChangePresentation(block, { x: nextLeft, align: richAlignForLeft(nextLeft, block.presentation.width) });
            } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              event.preventDefault();
              onMoveRange(block.start, block.end, event.key === "ArrowUp" ? -1 : 1);
            }
          }} aria-label={`Select ${block.kind === "image" ? "artwork" : block.kind}`}>
            <span className="books-canvas-visual-label">{block.kind === "image" ? "Artwork" : block.kind === "table" ? "Data table" : block.kind === "chart" ? "Chart / graph" : "Callout"}</span>
            <CanvasMoveHandle label={block.kind} onMoveStart={(event) => beginBlockMove(event, block)} />
            {renderVisual(block, liveHeight)}
            {selected && <><CanvasResizeHandles label={block.kind} full={fullResize} onResizeStart={(event, direction) => onResizeStart(event, block, direction)} /></>}
            {liveResize && <span className="books-canvas-resize-badge">{roundCanvasPercent(width)}% wide{liveHeight !== undefined ? ` · ${roundCanvasPercent(liveHeight)}% tall` : ""}</span>}
            {moving && <span className="books-canvas-move-badge">{roundCanvasPercent(left ?? 0)}% left · {roundCanvasPercent(width)}% wide</span>}
          </div>
        )}
      </Fragment>;
    })}
    {!freeLayout && blocks.at(-1)?.kind === "text" && (() => {
      const last = blocks.at(-1)!;
      const style = last.presentation.styleId ? paragraphStyles.find((item) => item.id === last.presentation.styleId)?.style : undefined;
      return (style ?? typography[last.role ?? "paragraph"])?.breakAfter ? <CanvasPageBreakMarker /> : null;
    })()}
    {blockDrag && !freeLayout && blockDrag.dropIndex === blocks.length && dropLine(blocks.length)}
    {blockDrag?.guideX !== undefined && <div className="books-canvas-snap-guide vertical" style={{ left: `${blockDrag.guideX}%` }} aria-hidden="true" />}
    {blockDrag?.guideY !== undefined && <div className="books-canvas-snap-guide horizontal" style={{ top: `${blockDrag.guideY}cqw` }} aria-hidden="true" />}
    {artworkOver && <div className="books-canvas-artwork-drop-hint" aria-hidden="true">Drop artwork to place it in the manuscript</div>}
  </div>;
}


function ScrollableBar({ className, ariaLabel, children }: { className: string; ariaLabel: string; children: ReactNode }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const measure = () => {
    const element = scrollRef.current;
    if (!element) return;
    const max = element.scrollWidth - element.clientWidth;
    setEdges({ left: element.scrollLeft > 2, right: max - element.scrollLeft > 2 });
  };
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, []);
  const nudge = (direction: -1 | 1) => {
    const element = scrollRef.current;
    if (!element) return;
    element.scrollBy({ left: direction * Math.max(140, element.clientWidth * 0.62), behavior: "smooth" });
  };
  return <div className={`books-bar-shell ${edges.left ? "can-left" : ""} ${edges.right ? "can-right" : ""}`}>
    <div
      ref={scrollRef}
      className={className}
      role="toolbar"
      aria-label={ariaLabel}
      onWheel={(event) => {
        const element = scrollRef.current;
        if (!element || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        if (element.scrollWidth <= element.clientWidth) return;
        event.preventDefault();
        element.scrollLeft += event.deltaY;
      }}
    >{children}</div>
    {edges.left && <button type="button" className="books-bar-chevron left" onClick={() => nudge(-1)} aria-label={`Scroll ${ariaLabel} left`} title="Scroll left"><ChevronLeft size={13} /></button>}
    {edges.right && <button type="button" className="books-bar-chevron right" onClick={() => nudge(1)} aria-label={`Scroll ${ariaLabel} right`} title="Scroll right"><ChevronRight size={13} /></button>}
  </div>;
}

export function ManuscriptScreen({ book, chapters, activeChapter, focusMode, onFocusModeChange, onOpenOutline, onOpenSettings, onOpenScreen, onOpenBook, onNotesAction, onNewChapter, onNavigateSection, onOpenChapter, onOpenPlan, onOpenExport, onOpenContents, location, onLocationHandled }: { book: Book; chapters: Chapter[]; activeChapter: Chapter | null; focusMode: boolean; onFocusModeChange: (focused: boolean) => void; onOpenOutline: () => void; onOpenSettings: () => void; onOpenScreen: (screen: BookTabScreen) => void; onOpenBook: (bookId: number) => void; onNotesAction: (action: BooksNotesAction) => void; onNewChapter: () => void; onNavigateSection: (direction: -1 | 1) => void; onOpenChapter: (id: number, destination?: ManuscriptDestination) => void; onOpenPlan: () => void; onOpenExport: () => void; onOpenContents?: () => void; location?: ManuscriptLocation; onLocationHandled?: () => void }) {
  const updateChapter = useBooks((state) => state.updateChapter);
  const restoreChapterSnapshot = useBooks((state) => state.restoreChapterSnapshot);
  const updateChapterLayout = useBooks((state) => state.updateChapterLayout);
  const updateBook = useBooks((state) => state.updateBook);
  const measurementUnit = useTheme((state) => state.measurementUnit);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [navigatorOpen, setNavigatorOpen] = useState(false);
  const [navigatorMode, setNavigatorMode] = useState<"sections" | "search">("sections");
  const [locationFocus, setLocationFocus] = useState<{ request: ManuscriptLocation; blockStart?: number; stale: boolean } | null>(null);
  const [navigating, setNavigating] = useState(false);
  const navigationBusyRef = useRef(false);
  const locationHandledRef = useRef(onLocationHandled);
  locationHandledRef.current = onLocationHandled;
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [findIndex, setFindIndex] = useState(0);
  const [findOptions, setFindOptions] = useState<ManuscriptSearchOptions>({});
  const [replaceMessage, setReplaceMessage] = useState("");
  const [assetOpen, setAssetOpen] = useState(false);
  const [artworkReplaceTarget, setArtworkReplaceTarget] = useState<{ start: number; end: number; source: string } | null>(null);
  const [canvasPrefs] = useState(readCanvasPrefs);
  const [canvasZoom, setCanvasZoom] = useState(canvasPrefs.zoom);
  const canvasZoomRef = useRef(canvasZoom);
  canvasZoomRef.current = canvasZoom;
  const [frameSize, setFrameSize] = useState(() => {
    const { width, height } = bookTrimDimensions(book.trim_size || "6x9");
    const rulerGutter = canvasPrefs.rulers ? 20 : 0;
    return { width: CANVAS_PAGE_WIDTH + rulerGutter, height: CANVAS_PAGE_WIDTH * height / width + rulerGutter };
  });
  const [pagePadding, setPagePadding] = useState({ left: 0, right: 0 });
  const [flowPageBreaks, setFlowPageBreaks] = useState<number[]>([]);
  const [canvasMenu, setCanvasMenu] = useState<CanvasMenuState | null>(null);
  const [showRulers, setShowRulers] = useState(canvasPrefs.rulers);
  const [showGuides, setShowGuides] = useState(canvasPrefs.guides);
  const confirmation = useConfirmationDialog();
  const [canvasResize, setCanvasResize] = useState<{ start: number; width: number; x?: number; height?: number; y?: number } | null>(null);
  const [pendingCanvasFocus, setPendingCanvasFocus] = useState<{ start: number; cursor: number } | null>(null);
  const [title, setTitle] = useState(activeChapter?.title ?? "");
  const [titlePositionOverride, setTitlePositionOverride] = useState<number | null>(null);
  const [titleFrameOverride, setTitleFrameOverride] = useState<SectionTitleFrame | null>(null);
  const [content, setContent] = useState(activeChapter?.content ?? "");
  const hideSectionTitleInCanvas = hasStyledChapterOpening(content);
  const navigationChapters = useMemo(() => chapters.map((chapter) => chapter.id === activeChapter?.id ? { ...chapter, title, content } : chapter), [chapters, activeChapter?.id, title, content]);
  const emptyObjectCandidates = useMemo<EmptyObjectCandidate[]>(() => navigationChapters.flatMap((chapter) => {
    const blocks = canvasBlocks(chapter.content);
    const emptyBlocks = emptyCanvasTextBlocks(chapter.content);
    return emptyBlocks.map((block) => ({
      key: `${chapter.id}:${block.start}:${block.end}`,
      chapterId: chapter.id,
      chapterTitle: chapter.title,
      objectNumber: blocks.findIndex((candidate) => candidate.start === block.start) + 1,
      preview: block.source.replace(/\u200B/g, "").replace(/\s+/g, " ").trim() || "Empty text frame",
    }));
  }), [navigationChapters]);
  const activePageSection = useMemo(() => buildBookFlatPlan(book, navigationChapters).sections.find((section) => section.chapterId === activeChapter?.id) ?? null, [book, navigationChapters, activeChapter?.id]);
  const freeLayout = chapterUsesFreeLayout(content);
  const sectionTitleY = titlePositionOverride ?? sectionTitlePositionY(activeChapter?.layout_json) ?? (activeChapter?.chapter_kind === "half_title" ? DEFAULT_HALF_TITLE_POSITION_Y : 0);
  const titleFrame = titleFrameOverride ?? sectionTitleFrame(activeChapter?.layout_json);
  useEffect(() => { setTitlePositionOverride(null); setTitleFrameOverride(null); }, [activeChapter?.id, activeChapter?.layout_json]);
  const findMatches = useMemo(() => findOpen ? findManuscriptMatches(content, findQuery, findOptions) : [], [findOpen, content, findQuery, findOptions]);
  const activeFindIndex = Math.min(findIndex, Math.max(0, findMatches.length - 1));
  const [saveState, setSaveState] = useState<"saved" | "dirty" | "saving">("saved");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [snapshots, setSnapshots] = useState<ChapterSnapshot[]>([]);
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [snapshotSaving, setSnapshotSaving] = useState(false);
  const [snapshotError, setSnapshotError] = useState("");
  const snapshotSessionRef = useRef(0);
  const snapshotRequestRef = useRef(0);
  const snapshotSavingRef = useRef(false);
  const restorePendingRef = useRef<Promise<void> | null>(null);
  const restoringDraftRef = useRef<{ id: number; version: number } | null>(null);
  const [restoringSnapshot, setRestoringSnapshot] = useState(false);
  const [undoState, setUndoState] = useState({ canUndo: false, canRedo: false });
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [replaceQuery, setReplaceQuery] = useState("");
  const [sprintOpen, setSprintOpen] = useState(false);
  const [sprintMinutes, setSprintMinutes] = useState<number>(25);
  const [sprintEndsAt, setSprintEndsAt] = useState<number | null>(null);
  const [sprintRemaining, setSprintRemaining] = useState<number | null>(null);
  const [sprintStartWords, setSprintStartWords] = useState(0);
  const [sprintFinished, setSprintFinished] = useState(false);
  const [pageGapDiagnostics, setPageGapDiagnostics] = useState<PageGapDiagnostic[]>([]);
  const [pageGapOpen, setPageGapOpen] = useState(false);
  const [emptyObjectsOpen, setEmptyObjectsOpen] = useState(false);
  const [selectedEmptyObjectKeys, setSelectedEmptyObjectKeys] = useState<string[]>([]);
  const [emptyObjectsBusy, setEmptyObjectsBusy] = useState(false);
  const [editorSelection, setEditorSelection] = useState({ start: 0, end: 0, titleFocused: false });
  const [selectedStarts, setSelectedStarts] = useState<number[]>([]);
  const [bookLayout, setBookLayout] = useState(() => layoutForBook(book));
  const [inspectorLayout, setInspectorLayout] = useState(() => layoutForChapter(book, activeChapter));
  const editorRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLTextAreaElement>(null);
  const pageEditorRef = useRef<HTMLDivElement>(null);
  const pageFrameRef = useRef<HTMLDivElement>(null);
  const pageSheetRef = useRef<HTMLDivElement>(null);
  const canvasMenuRef = useRef<HTMLDivElement>(null);
  const activeEditorMapRef = useRef({ sourceStart: 0, prefixLength: 0 });
  const findInputRef = useRef<HTMLInputElement>(null);
  const findButtonRef = useRef<HTMLButtonElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const historyRef = useRef<EditorHistoryEntry[]>([]);
  const historyIndexRef = useRef(-1);
  const historyTimerRef = useRef<number | null>(null);
  const layoutHistoryTimerRef = useRef<number | null>(null);
  const applyingHistoryRef = useRef(false);
  const contentRef = useRef(content);
  const titleRef = useRef(title);
  const selectionRef = useRef(editorSelection);
  const selectedStartsRef = useRef(selectedStarts);
  selectedStartsRef.current = selectedStarts;
  const lastSnapshotRef = useRef<{ chapterId: number; content: string; title: string } | null>(null);
  const draftVersionRef = useRef(0);
  const bookLayoutRef = useRef(bookLayout);
  const inspectorLayoutRef = useRef(inspectorLayout);
  const sectionLayoutRef = useRef(activeChapter?.layout_json ?? "{}");
  const sprintStartWordsRef = useRef(0);
  const liveWordsRef = useRef(0);
  const draftRef = useRef<{
    id: number | null;
    title: string;
    content: string;
    chapterKind: ChapterKind;
    tocInclude: boolean;
    tocHeadingExclusions: string[];
    dirty: boolean;
  }>({
    id: activeChapter?.id ?? null,
    title: activeChapter?.title ?? "",
    content: activeChapter?.content ?? "",
    chapterKind: activeChapter?.chapter_kind ?? "chapter",
    tocInclude: activeChapter?.toc_include ?? true,
    tocHeadingExclusions: activeChapter?.toc_heading_exclusions ?? [],
    dirty: false,
  });

  const currentManuscriptWords = useMemo(
    () => chapters.reduce((total, chapter) => total + (chapter.id === activeChapter?.id ? wordCount(content) : wordCount(chapter.content)), 0),
    [chapters, activeChapter?.id, content]
  );
  const { width: trimWidth, height: trimHeight } = bookTrimDimensions(book.trim_size || "6x9");
  const contentWidthInches = Math.max(0.2, trimWidth - inspectorLayout.pageMargins.left - inspectorLayout.pageMargins.right);
  const bleedLeftPercent = -(inspectorLayout.pageMargins.left / contentWidthInches) * 100;
  const bleedWidthPercent = 100 + ((inspectorLayout.pageMargins.left + inspectorLayout.pageMargins.right) / contentWidthInches) * 100;
  const sprintWords = Math.max(0, currentManuscriptWords - sprintStartWords);
  const sprintRunning = sprintEndsAt !== null;
  const sprintPaused = !sprintRunning && !sprintFinished && sprintRemaining !== null && sprintRemaining > 0;
  liveWordsRef.current = currentManuscriptWords;

  useEffect(() => {
    const previous = draftRef.current;
    const previousIsRestoring = restoringDraftRef.current?.id === previous.id && restoringDraftRef.current?.version === draftVersionRef.current;
    if (previous.id !== (activeChapter?.id ?? null) && previous.id !== null && previous.dirty && !previousIsRestoring) {
      void updateChapter(previous.id, previous.title.trim() || "Untitled chapter", previous.content, previous.chapterKind, previous.tocInclude, previous.tocHeadingExclusions).catch((error) => notify("error", "Section could not be saved", String(error)));
    }
    draftVersionRef.current += 1;
    snapshotSessionRef.current += 1;
    snapshotRequestRef.current += 1;
    snapshotSavingRef.current = false;
    setSnapshotSaving(false);
    setSnapshotLoading(false);
    setSnapshotError("");
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    setFindOpen(false);
    setFindQuery("");
    setFindIndex(0);
    setReplaceMessage("");
    setReplaceOpen(false);
    setReplaceQuery("");
    setAssetOpen(false);
    setArtworkReplaceTarget(null);
    setCanvasResize(null);
    setPendingCanvasFocus(null);
    setLocationFocus(null);
    setFlowPageBreaks([]);
    setPageGapDiagnostics([]);
    setPageGapOpen(false);
    setEmptyObjectsOpen(false);
    setSelectedEmptyObjectKeys([]);
    setEmptyObjectsBusy(false);
    editorRef.current = null;
    activeEditorMapRef.current = { sourceStart: 0, prefixLength: 0 };
    setEditorSelection({ start: 0, end: 0, titleFocused: false });
    setSelectedStarts([]);
    const initialTitle = activeChapter?.title ?? "";
    const initialContent = activeChapter?.content ?? "";
    setTitle(initialTitle);
    setContent(initialContent);
    setSaveState("saved");
    if (historyTimerRef.current !== null) window.clearTimeout(historyTimerRef.current);
    historyTimerRef.current = null;
    if (layoutHistoryTimerRef.current !== null) window.clearTimeout(layoutHistoryTimerRef.current);
    layoutHistoryTimerRef.current = null;
    sectionLayoutRef.current = activeChapter?.layout_json ?? "{}";
    historyRef.current = [{ title: initialTitle, content: initialContent, selection: { start: 0, end: 0, titleFocused: false }, layoutJson: serializeBookLayout(inspectorLayoutRef.current), sectionLayoutJson: sectionLayoutRef.current }];
    historyIndexRef.current = 0;
    contentRef.current = initialContent;
    titleRef.current = initialTitle;
    selectionRef.current = { start: 0, end: 0, titleFocused: false };
    setUndoState({ canUndo: false, canRedo: false });
    setHistoryOpen(false);
    setSnapshots([]);
    lastSnapshotRef.current = null;
    draftRef.current = {
      id: activeChapter?.id ?? null,
      title: initialTitle,
      content: initialContent,
      chapterKind: activeChapter?.chapter_kind ?? "chapter",
      tocInclude: activeChapter?.toc_include ?? true,
      tocHeadingExclusions: activeChapter?.toc_heading_exclusions ?? [],
      dirty: false,
    };
    return () => {
      snapshotSessionRef.current += 1;
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      if (historyTimerRef.current !== null) window.clearTimeout(historyTimerRef.current);
      if (layoutHistoryTimerRef.current !== null) window.clearTimeout(layoutHistoryTimerRef.current);
      const draft = draftRef.current;
      const draftIsRestoring = restoringDraftRef.current?.id === draft.id && restoringDraftRef.current?.version === draftVersionRef.current;
      if (draft.id !== null && draft.dirty && !draftIsRestoring && useBooks.getState().chapters.some((chapter) => chapter.id === draft.id)) {
        void updateChapter(draft.id, draft.title.trim() || "Untitled chapter", draft.content, draft.chapterKind, draft.tocInclude, draft.tocHeadingExclusions).catch((error) => notify("error", "Section could not be saved", String(error)));
      }
    };
  }, [activeChapter?.id, updateChapter]);

  useEffect(() => {
    if (!location || location.bookId !== book.id || location.chapterId !== activeChapter?.id) { setLocationFocus(null); return; }
    const resolved = resolveManuscriptDestination(contentRef.current, location.destination);
    setSelectedStarts([]);
    if (location.destination.kind === "search") {
      setFindOpen(true);
      setFindQuery(location.destination.query);
      setFindOptions(location.destination.options);
      setFindIndex(resolved.findIndex);
      setReplaceMessage(resolved.stale ? "Section changed; showing the first current match." : "");
    } else setFindOpen(false);
    if (resolved.block) setEditorSelection({ start: resolved.block.start, end: resolved.block.end, titleFocused: false });
    else setEditorSelection({ start: 0, end: titleRef.current.length, titleFocused: true });
    setLocationFocus({ request: location, blockStart: resolved.block?.start, stale: resolved.stale });
  }, [location, book.id, activeChapter?.id]);

  useLayoutEffect(() => {
    if (!locationFocus || navigatorOpen || locationFocus.request.bookId !== book.id || locationFocus.request.chapterId !== activeChapter?.id) return;
    const { request, blockStart, stale } = locationFocus;
    const target = request.destination.kind === "search" ? findInputRef.current
      : blockStart !== undefined ? canvasRef.current?.querySelector<HTMLElement>(`[data-block-start="${blockStart}"] .books-canvas-text-preview, [data-block-start="${blockStart}"] [contenteditable="true"]`) : titleInputRef.current;
    if (!target) return;
    target.focus({ preventScroll: true });
    if (request.destination.kind !== "search") target.scrollIntoView({ block: "center", inline: "nearest" });
    setLocationFocus(null);
    locationHandledRef.current?.();
    if (request.destination.kind === "heading" && stale) notify("info", "Heading changed", "The section title is open; choose the updated heading in Navigate.");
  }, [locationFocus, navigatorOpen, findOpen, content, book.id, activeChapter?.id]);

  const titleStyle = useMemo(() => titleStyleForLayout(inspectorLayout), [inspectorLayout]);
  const chapterOpener = useMemo(() => chapterOpenerFromLayout(activeChapter?.layout_json), [activeChapter?.layout_json]);
  const openerTitleStyle = chapterOpener?.enabled && chapterOpener.titleAlign === "center" ? { ...titleStyle, textAlign: "center" as const, firstLineIndent: 0 } : titleStyle;
  useLayoutEffect(() => {
    const input = titleInputRef.current;
    if (!input) return;
    const resize = () => {
      if (!input.isConnected) return;
      input.style.height = "0px";
      input.style.height = `${input.scrollHeight}px`;
    };
    resize();
    // Wrapping changes when the inspector, window or canvas width changes.
    let width = input.getBoundingClientRect().width;
    const observer = new ResizeObserver(() => {
      const nextWidth = input.getBoundingClientRect().width;
      if (nextWidth !== width) { width = nextWidth; resize(); }
    });
    observer.observe(input);
    document.fonts.ready.then(resize);
    return () => observer.disconnect();
  }, [title, titleStyle, freeLayout, activeChapter?.id, hideSectionTitleInCanvas, inspectorLayout.pageComposition]);

  useEffect(() => {
    const nextBookLayout = layoutForBook(book);
    bookLayoutRef.current = nextBookLayout;
    setBookLayout(nextBookLayout);
    const nextLayout = layoutForChapter(book, activeChapter);
    sectionLayoutRef.current = activeChapter?.layout_json ?? "{}";
    inspectorLayoutRef.current = nextLayout;
    setInspectorLayout(nextLayout);
  }, [book.id, book.layout_json, activeChapter?.id, activeChapter?.layout_json]);

  useEffect(() => {
    setSprintEndsAt(null);
    setSprintRemaining(null);
    setSprintStartWords(0);
    setSprintFinished(false);
    setSprintOpen(false);
  }, [book.id]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CANVAS_PREFS_KEY, JSON.stringify({ zoom: canvasZoom, rulers: showRulers, guides: showGuides }));
    } catch {
      // Canvas preferences are a convenience; ignore storage failures.
    }
  }, [canvasZoom, showGuides, showRulers]);

  useEffect(() => {
    const frame = pageFrameRef.current;
    if (!frame) return;
    const update = () => setFrameSize({ width: frame.offsetWidth, height: frame.offsetHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [activeChapter?.id, book.trim_size]);

  useEffect(() => {
    const sheet = pageSheetRef.current;
    if (!sheet) return;
    const update = () => {
      const styles = window.getComputedStyle(sheet);
      const left = Number.parseFloat(styles.paddingLeft) || 0;
      const right = Number.parseFloat(styles.paddingRight) || 0;
      setPagePadding((current) => current.left === left && current.right === right ? current : { left, right });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, [activeChapter?.id, inspectorLayout.pageMargins.left, inspectorLayout.pageMargins.right, trimWidth, showRulers]);

  useEffect(() => {
    const host = pageEditorRef.current;
    if (!host) return;
    const handleWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const delta = event.deltaY > 0 ? -CANVAS_ZOOM_STEP : CANVAS_ZOOM_STEP;
      setCanvasZoom((value) => clampCanvasZoom(value + delta));
    };
    let gestureStart = canvasZoomRef.current;
    const handleGestureStart = (event: Event) => {
      event.preventDefault();
      gestureStart = canvasZoomRef.current;
    };
    const handleGestureChange = (event: Event) => {
      event.preventDefault();
      const scale = (event as Event & { scale?: number }).scale;
      if (typeof scale === "number" && Number.isFinite(scale)) setCanvasZoom(clampCanvasZoom(gestureStart * scale));
    };
    host.addEventListener("wheel", handleWheel, { passive: false });
    host.addEventListener("gesturestart", handleGestureStart as EventListener, { passive: false });
    host.addEventListener("gesturechange", handleGestureChange as EventListener, { passive: false });
    return () => {
      host.removeEventListener("wheel", handleWheel);
      host.removeEventListener("gesturestart", handleGestureStart as EventListener);
      host.removeEventListener("gesturechange", handleGestureChange as EventListener);
    };
  }, [activeChapter?.id]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.target as Element | null)?.closest?.('[role="dialog"]')) return;
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      if (!(event.target instanceof HTMLElement) || !event.target.closest(".books-editor-screen")) return;
      if (event.key === "=" || event.key === "+") {
        event.preventDefault();
        setCanvasZoom((value) => clampCanvasZoom(value + CANVAS_ZOOM_STEP));
      } else if (event.key === "-") {
        event.preventDefault();
        setCanvasZoom((value) => clampCanvasZoom(value - CANVAS_ZOOM_STEP));
      } else if (event.key === "0") {
        event.preventDefault();
        setCanvasZoom(100);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!canvasMenu) return;
    requestAnimationFrame(() => canvasMenuRef.current?.querySelector<HTMLButtonElement>("[role='menuitem']")?.focus());
    const close = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest(".books-canvas-context")) setCanvasMenu(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCanvasMenu(null);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [canvasMenu]);

  useEffect(() => {
    if (sprintEndsAt === null) return;
    const tick = () => {
      const remaining = Math.max(0, sprintEndsAt - Date.now());
      setSprintRemaining(remaining);
      if (remaining <= 0) {
        setSprintEndsAt(null);
        setSprintFinished(true);
        const written = Math.max(0, liveWordsRef.current - sprintStartWordsRef.current);
        notify("success", "Writing sprint complete", `${written.toLocaleString()} words written in ${sprintMinutes} minutes`);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [sprintEndsAt, sprintMinutes]);

  useEffect(() => {
    if (!sprintOpen) return;
    const closeOnPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest(".books-sprint-control")) setSprintOpen(false);
    };
    window.addEventListener("pointerdown", closeOnPointerDown);
    return () => window.removeEventListener("pointerdown", closeOnPointerDown);
  }, [sprintOpen]);



  async function saveDraftBeforeNavigation() {
    if (restorePendingRef.current) await restorePendingRef.current;
    while (draftRef.current.id !== null && draftRef.current.dirty) {
      const draft = { ...draftRef.current };
      const version = draftVersionRef.current;
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      setSaveState("saving");
      try {
        await updateChapter(draft.id!, draft.title.trim() || "Untitled chapter", draft.content, draft.chapterKind, draft.tocInclude, draft.tocHeadingExclusions);
        if (draftRef.current.id !== draft.id) throw new Error("The active section changed while saving.");
        if (draftVersionRef.current === version) {
          draftRef.current.dirty = false;
          setSaveState("saved");
        }
      } catch (error) { setSaveState("dirty"); throw error; }
    }
  }

  async function leaveEditor(action: () => void) {
    if (navigationBusyRef.current) throw new Error("A section save is already in progress.");
    navigationBusyRef.current = true;
    setNavigating(true);
    const chapterId = draftRef.current.id, session = snapshotSessionRef.current;
    try {
      await saveDraftBeforeNavigation();
      if (chapterId === null || !snapshotSessionCurrent(chapterId, session)) throw new Error("The original section is no longer open.");
      action();
    } finally { navigationBusyRef.current = false; setNavigating(false); }
  }
  const navigateFromToolbar = (action: () => void) => { void leaveEditor(action).catch((error) => notify("error", "Save before leaving failed", String(error))); };

  useEffect(() => {
    const requestScreen = (event: Event) => {
      const next = (event as CustomEvent<BookTabScreen>).detail;
      if (next === "manuscript") return;
      if (next !== "library" && next !== "cover" && next !== "outline" && next !== "plan" && next !== "settings" && next !== "export" && next !== "import") return;
      navigateFromToolbar(() => onOpenScreen(next));
    };
    window.addEventListener("request-books-screen", requestScreen);
    return () => window.removeEventListener("request-books-screen", requestScreen);
  }, [onOpenScreen]);

  useEffect(() => {
    const requestChapter = (event: Event) => {
      const detail = (event as CustomEvent<{ chapterId?: number; destination?: ManuscriptDestination }>).detail;
      if (!detail || !Number.isInteger(detail.chapterId)) return;
      navigateFromToolbar(() => onOpenChapter(detail.chapterId!, detail.destination));
    };
    const requestBook = (event: Event) => {
      const bookId = (event as CustomEvent<number>).detail;
      if (!Number.isInteger(bookId)) return;
      navigateFromToolbar(() => onOpenBook(bookId));
    };
    window.addEventListener("request-books-chapter", requestChapter);
    window.addEventListener("request-books-book", requestBook);
    return () => {
      window.removeEventListener("request-books-chapter", requestChapter);
      window.removeEventListener("request-books-book", requestBook);
    };
  }, [onOpenBook, onOpenChapter]);

  useEffect(() => {
    const requestWorkspace = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== "notes") return;
      navigateFromToolbar(() => useWorkspace.getState().setMode("notes"));
    };
    window.addEventListener("request-books-workspace", requestWorkspace);
    return () => window.removeEventListener("request-books-workspace", requestWorkspace);
  }, []);

  useEffect(() => {
    const requestNotesAction = (event: Event) => {
      const action = (event as CustomEvent<unknown>).detail;
      if (!isBooksNotesAction(action)) return;
      navigateFromToolbar(() => onNotesAction(action));
    };
    window.addEventListener("request-books-notes-action", requestNotesAction);
    return () => window.removeEventListener("request-books-notes-action", requestNotesAction);
  }, [onNotesAction]);

  useEffect(() => registerBookStudioCloseTask({
    hasChanges: () => Boolean(restorePendingRef.current) || draftRef.current.id !== null && draftRef.current.dirty,
    save: async () => {
      if (restorePendingRef.current) await restorePendingRef.current;
      const draft = draftRef.current;
      if (draft.id === null || !draft.dirty) return;
      const version = draftVersionRef.current;
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      try {
        await updateChapter(draft.id, draft.title.trim() || "Untitled chapter", draft.content, draft.chapterKind, draft.tocInclude, draft.tocHeadingExclusions);
        if (draftVersionRef.current === version && draftRef.current.id === draft.id) {
          draftRef.current.dirty = false;
          setSaveState("saved");
        }
      } catch (error) {
        setSaveState("dirty");
        throw error;
      }
    },
  }), [updateChapter]);

  useEffect(() => {
    if (!activeChapter) return;
    requestAnimationFrame(() => editorRef.current?.focus());
  }, [activeChapter?.id]);

  useEffect(() => {
    if (!activeChapter || draftRef.current.id !== activeChapter.id) return;
    draftRef.current = {
      id: activeChapter.id,
      title,
      content,
      chapterKind: activeChapter.chapter_kind,
      tocInclude: activeChapter.toc_include,
      tocHeadingExclusions: activeChapter.toc_heading_exclusions,
      dirty: saveState !== "saved",
    };
  }, [activeChapter?.id, activeChapter?.chapter_kind, activeChapter?.toc_include, title, content, saveState]);

  useEffect(() => {
    if (!activeChapter || !draftRef.current.dirty || restorePendingRef.current) return;
    const version = draftVersionRef.current;
    saveTimerRef.current = window.setTimeout(async () => {
      setSaveState("saving");
      try {
        await updateChapter(activeChapter.id, title.trim() || "Untitled chapter", content, activeChapter.chapter_kind, activeChapter.toc_include, activeChapter.toc_heading_exclusions);
        if (draftVersionRef.current === version && draftRef.current.id === activeChapter.id) {
          draftRef.current.dirty = false;
          setSaveState("saved");
        }
      } catch (error) {
        if (draftRef.current.id === activeChapter.id) setSaveState("dirty");
        notify("error", "Chapter could not be saved", String(error));
      }
    }, 700);
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, [activeChapter?.id, activeChapter?.chapter_kind, activeChapter?.toc_include, activeChapter?.toc_heading_exclusions, title, content, updateChapter, restoringSnapshot]);

  const markDraft = (next: { title?: string; content?: string }) => {
    draftVersionRef.current += 1;
    draftRef.current = {
      ...draftRef.current,
      title: next.title ?? draftRef.current.title,
      content: next.content ?? draftRef.current.content,
      dirty: true,
    };
    setSaveState("dirty");
  };

  const commitHistory = () => {
    const layoutJson = serializeBookLayout(bookLayoutRef.current);
    const sectionLayoutJson = sectionLayoutRef.current;
    const last = historyRef.current[historyIndexRef.current];
    const selectedIndices = canvasBlocks(contentRef.current).flatMap((block, index) => selectedStartsRef.current.includes(block.start) ? [index] : []);
    if (last && last.content === contentRef.current && last.title === titleRef.current && last.layoutJson === layoutJson && last.sectionLayoutJson === sectionLayoutJson) {
      historyRef.current[historyIndexRef.current] = { ...last, selection: { ...selectionRef.current }, selectedIndices };
      return;
    }
    const next = historyRef.current.slice(0, historyIndexRef.current + 1);
    next.push({ title: titleRef.current, content: contentRef.current, selection: { ...selectionRef.current }, selectedIndices, layoutJson, sectionLayoutJson });
    const capped = next.slice(-120);
    historyRef.current = capped;
    historyIndexRef.current = capped.length - 1;
    setUndoState({ canUndo: historyIndexRef.current > 0, canRedo: false });
  };

  const flushHistory = () => {
    if (historyTimerRef.current !== null) {
      window.clearTimeout(historyTimerRef.current);
      historyTimerRef.current = null;
    }
    if (layoutHistoryTimerRef.current !== null) {
      window.clearTimeout(layoutHistoryTimerRef.current);
      layoutHistoryTimerRef.current = null;
    }
    commitHistory();
  };

  const applyHistoryEntry = (entry: EditorHistoryEntry) => {
    applyingHistoryRef.current = true;
    contentRef.current = entry.content;
    titleRef.current = entry.title;
    selectionRef.current = entry.selection;
    setTitle(entry.title);
    setContent(entry.content);
    setEditorSelection(entry.selection);
    const blocks = canvasBlocks(entry.content);
    setSelectedStarts((entry.selectedIndices ?? []).flatMap((index) => blocks[index] ? [blocks[index].start] : []));
    markDraft({ title: entry.title, content: entry.content });
    const nextBookLayout = parseBookLayout(entry.layoutJson);
    bookLayoutRef.current = nextBookLayout;
    setBookLayout(nextBookLayout);
    const currentBook = useBooks.getState().books.find((item) => item.id === book.id) ?? book;
    const nextBook = { ...currentBook, layout_json: serializeBookLayout(nextBookLayout) };
    const nextLayout = layoutForChapter(nextBook, activeChapter);
    inspectorLayoutRef.current = nextLayout;
    setInspectorLayout(nextLayout);
    if (entry.sectionLayoutJson !== sectionLayoutRef.current && activeChapter) {
      sectionLayoutRef.current = entry.sectionLayoutJson;
      setTitlePositionOverride(sectionTitlePositionY(entry.sectionLayoutJson) ?? null);
      setTitleFrameOverride(sectionTitleFrame(entry.sectionLayoutJson));
      void updateChapterLayout(activeChapter.id, entry.sectionLayoutJson).catch((error) => notify("error", "Section layout history could not be restored", String(error)));
    }
    void updateBook(currentBook.id, bookInputFromBook(currentBook, serializeBookLayout(nextBookLayout))).catch((error) => notify("error", "Design history could not be restored", String(error)));
    requestAnimationFrame(() => { applyingHistoryRef.current = false; });
  };

  const undo = () => {
    flushHistory();
    if (historyIndexRef.current <= 0) return;
    historyIndexRef.current -= 1;
    applyHistoryEntry(historyRef.current[historyIndexRef.current]);
    setUndoState({ canUndo: historyIndexRef.current > 0, canRedo: historyIndexRef.current < historyRef.current.length - 1 });
  };

  const redo = () => {
    flushHistory();
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    historyIndexRef.current += 1;
    applyHistoryEntry(historyRef.current[historyIndexRef.current]);
    setUndoState({ canUndo: historyIndexRef.current > 0, canRedo: historyIndexRef.current < historyRef.current.length - 1 });
  };

  useEffect(() => {
    contentRef.current = content;
    titleRef.current = title;
    selectionRef.current = editorSelection;
  }, [content, title, editorSelection]);

  useEffect(() => {
    if (applyingHistoryRef.current) return;
    const last = historyRef.current[historyIndexRef.current];
    if (last && last.content === content && last.title === title) return;
    if (historyTimerRef.current !== null) window.clearTimeout(historyTimerRef.current);
    historyTimerRef.current = window.setTimeout(() => {
      historyTimerRef.current = null;
      commitHistory();
    }, 500);
    return () => {
      if (historyTimerRef.current !== null) {
        window.clearTimeout(historyTimerRef.current);
        historyTimerRef.current = null;
      }
    };
  }, [content, title]);

  const snapshotSessionCurrent = (chapterId: number, session: number) =>
    draftRef.current.id === chapterId && snapshotSessionRef.current === session;

  const createChapterSnapshot = async (reason: ChapterSnapshotReason, snapshotTitle = titleRef.current, snapshotContent = contentRef.current) => {
    const chapterId = draftRef.current.id;
    if (chapterId === null || snapshotSavingRef.current || restorePendingRef.current) return null;
    const session = snapshotSessionRef.current;
    snapshotRequestRef.current += 1;
    snapshotSavingRef.current = true;
    setSnapshotSaving(true);
    setSnapshotLoading(false);
    setSnapshotError("");
    try {
      const snapshot = await api.createChapterSnapshot(chapterId, {
        title: snapshotTitle.trim() || "Untitled chapter", content: snapshotContent,
        reason, wordCount: wordCount(snapshotContent),
      });
      if (!snapshotSessionCurrent(chapterId, session)) return snapshot;
      setSnapshots((current) => [snapshot, ...current.filter((item) => item.id !== snapshot.id)].slice(0, 50));
      lastSnapshotRef.current = { chapterId, content: snapshot.content, title: snapshot.title };
      if (reason === "manual") notify("success", "Checkpoint saved", `${snapshot.word_count.toLocaleString()} words preserved`);
      return snapshot;
    } catch (error) {
      if (snapshotSessionCurrent(chapterId, session)) {
        setSnapshotError(String(error));
        notify("error", "Checkpoint could not be saved", String(error));
      }
      return null;
    } finally {
      if (snapshotSessionCurrent(chapterId, session)) {
        snapshotSavingRef.current = false;
        setSnapshotSaving(false);
      }
    }
  };

  const loadSnapshots = async () => {
    const chapterId = draftRef.current.id;
    if (chapterId === null) return;
    const baseline = { chapterId, content: contentRef.current, title: titleRef.current };
    const session = snapshotSessionRef.current;
    const request = ++snapshotRequestRef.current;
    setSnapshotLoading(true);
    setSnapshotError("");
    try {
      const list = await api.listChapterSnapshots(chapterId);
      if (!snapshotSessionCurrent(chapterId, session) || request !== snapshotRequestRef.current) return;
      setSnapshots(list);
      const latest = list[0];
      if (latest) lastSnapshotRef.current = { chapterId, content: latest.content, title: latest.title };
      else if (lastSnapshotRef.current?.chapterId !== chapterId) lastSnapshotRef.current = baseline;
    } catch (error) {
      if (snapshotSessionCurrent(chapterId, session) && request === snapshotRequestRef.current) setSnapshotError(String(error));
    } finally {
      if (snapshotSessionCurrent(chapterId, session) && request === snapshotRequestRef.current) setSnapshotLoading(false);
    }
  };

  const openHistory = () => {
    setHistoryOpen(true);
    void loadSnapshots();
  };

  const restoreSnapshot = (snapshot: ChapterSnapshot) => {
    const chapterId = draftRef.current.id;
    if (chapterId === null || snapshot.chapter_id !== chapterId) return;
    confirmation.ask({
      title: "Restore this checkpoint?",
      description: `Your current draft will be kept as a safety checkpoint, then replaced with the title and content from ${snapshotTime(snapshot.created_at)}.`,
      confirmLabel: "Restore checkpoint",
      intent: "restore",
      onConfirm: async () => {
        if (draftRef.current.id !== chapterId) throw new Error("Open the original section before restoring this checkpoint.");
        const session = snapshotSessionRef.current;
        const draft = { ...draftRef.current };
        const version = draftVersionRef.current;
        restoringDraftRef.current = { id: chapterId, version };
        if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
        flushHistory();
        const operation = (async () => {
          const saved = await restoreChapterSnapshot(chapterId, snapshot.id, {
            title: draft.title.trim() || "Untitled chapter", content: draft.content, wordCount: wordCount(draft.content),
          });
          if (!snapshotSessionCurrent(chapterId, session)) return;
          if (draftVersionRef.current !== version) {
            notify("info", "Checkpoint restored on disk", "Your newer draft is still open and will save next.");
            return;
          }
          setTitle(saved.title);
          setContent(saved.content);
          titleRef.current = saved.title;
          contentRef.current = saved.content;
          draftVersionRef.current += 1;
          draftRef.current = { ...draftRef.current, title: saved.title, content: saved.content, dirty: false };
          setSaveState("saved");
          setSelectedStarts([]);
          selectedStartsRef.current = [];
          selectionRef.current = { start: 0, end: 0, titleFocused: false };
          setEditorSelection({ start: 0, end: 0, titleFocused: false });
          commitHistory();
          setHistoryOpen(false);
          notify("success", "Checkpoint restored", "Your previous draft is available in version history.");
        })();
        restorePendingRef.current = operation;
        setRestoringSnapshot(true);
        try { await operation; }
        catch (error) {
          if (snapshotSessionCurrent(chapterId, session) && draftVersionRef.current === version) {
            draftRef.current.dirty = true;
            setSaveState("dirty");
          }
          throw error;
        } finally {
          if (restorePendingRef.current === operation) restorePendingRef.current = null;
          restoringDraftRef.current = null;
          setRestoringSnapshot(false);
        }
      },
    });
  };

  const deleteSnapshot = (snapshot: ChapterSnapshot) => {
    const chapterId = draftRef.current.id;
    const session = snapshotSessionRef.current;
    if (chapterId === null || snapshot.chapter_id !== chapterId) return;
    confirmation.ask({
      title: "Delete this checkpoint?",
      description: "This saved version will be permanently removed from local history.",
      confirmLabel: "Delete checkpoint",
      onConfirm: async () => {
        await api.deleteChapterSnapshot(snapshot.id);
        if (!snapshotSessionCurrent(chapterId, session)) return;
        snapshotRequestRef.current += 1;
        setSnapshotLoading(false);
        setSnapshots((current) => current.filter((item) => item.id !== snapshot.id));
        if (lastSnapshotRef.current?.content === snapshot.content) lastSnapshotRef.current = null;
        notify("success", "Checkpoint deleted");
      },
    });
  };

  useEffect(() => {
    void loadSnapshots();
  }, [activeChapter?.id]);

  useEffect(() => {
    if (!activeChapter) return;
    const timer = window.setInterval(() => {
      const draft = draftRef.current;
      if (draft.id !== activeChapter.id || snapshotSavingRef.current || restorePendingRef.current) return;
      const last = lastSnapshotRef.current;
      if (last?.chapterId === activeChapter.id && last.content === draft.content && last.title === draft.title) return;
      void createChapterSnapshot("auto", draft.title, draft.content);
    }, 2 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [activeChapter?.id]);

  const syncCanvasSelection = (block: CanvasBlock, element: HTMLElement) => {
    editorRef.current = element;
    activeEditorMapRef.current = { sourceStart: block.start, prefixLength: block.editPrefix.length };
    setEditorSelection({ start: block.start, end: block.end, titleFocused: false });
  };

  const changeLayout = (change: (layout: BookLayout) => BookLayout) => {
    const nextBookLayout = change(bookLayoutRef.current);
    bookLayoutRef.current = nextBookLayout;
    setBookLayout(nextBookLayout);
    const currentBook = useBooks.getState().books.find((item) => item.id === book.id) ?? book;
    const nextBook = { ...currentBook, layout_json: serializeBookLayout(nextBookLayout) };
    const nextLayout = layoutForChapter(nextBook, activeChapter);
    inspectorLayoutRef.current = nextLayout;
    setInspectorLayout(nextLayout);
    if (layoutHistoryTimerRef.current !== null) window.clearTimeout(layoutHistoryTimerRef.current);
    layoutHistoryTimerRef.current = window.setTimeout(() => {
      layoutHistoryTimerRef.current = null;
      commitHistory();
    }, 350);
    void updateBook(currentBook.id, bookInputFromBook(currentBook, serializeBookLayout(nextBookLayout))).catch((error) => {
      const fallbackBookLayout = layoutForBook(currentBook);
      bookLayoutRef.current = fallbackBookLayout;
      setBookLayout(fallbackBookLayout);
      const fallbackLayout = layoutForChapter(currentBook, activeChapter);
      inspectorLayoutRef.current = fallbackLayout;
      setInspectorLayout(fallbackLayout);
      notify("error", "Typography could not be saved", String(error));
    });
  };

  const persistSectionLayout = (nextLayout: BookLayout) => {
    if (!activeChapter) return;
    inspectorLayoutRef.current = nextLayout;
    setInspectorLayout(nextLayout);
    const overrideJson = sectionLayoutOverrideJson(bookLayoutRef.current, nextLayout);
    const sectionJson = preserveSectionTitleGeometry(overrideJson, sectionLayoutRef.current);
    sectionLayoutRef.current = sectionJson;
    void updateChapterLayout(activeChapter.id, sectionJson).catch((error) => {
      const currentBook = useBooks.getState().books.find((item) => item.id === book.id) ?? book;
      const fallbackLayout = layoutForChapter(currentBook, activeChapter);
      inspectorLayoutRef.current = fallbackLayout;
      setInspectorLayout(fallbackLayout);
      notify("error", "Section page could not be saved", String(error));
    });
  };

  const changeSectionLayout = (change: (layout: BookLayout) => BookLayout) => {
    persistSectionLayout(change(inspectorLayoutRef.current));
  };

  const applySectionPageMaster = (masterId: string) => {
    persistSectionLayout(sectionPageMasterLayout(bookLayoutRef.current, masterId));
  };

  const resetSectionLayout = () => {
    if (!activeChapter) return;
    inspectorLayoutRef.current = bookLayoutRef.current;
    setInspectorLayout(bookLayoutRef.current);
    const sectionJson = preserveSectionTitleGeometry("{}", sectionLayoutRef.current);
    sectionLayoutRef.current = sectionJson;
    void updateChapterLayout(activeChapter.id, sectionJson).catch((error) => notify("error", "Section page could not be reset", String(error)));
  };

  const applySectionPageToBook = () => {
    const current = inspectorLayoutRef.current;
    const sectionKey = activeChapter ? layoutSectionKey(chapterPageBand(activeChapter), activeChapter.id) : null;
    const sectionRule = sectionKey ? current.pageNumbering.rules[sectionKey] : undefined;
    changeLayout((bookLayout) => ({
      ...bookLayout,
      pageColor: current.pageColor,
      accentColor: current.accentColor,
      pagePattern: current.pagePattern,
      pagePatternColor: current.pagePatternColor,
      pagePatternSpacing: current.pagePatternSpacing,
      pageMargins: { ...current.pageMargins },
      baselineGrid: { ...current.baselineGrid },
      freeMargins: current.freeMargins,
      header: { ...current.header },
      footer: { ...current.footer },
      pageNumbering: {
        ...current.pageNumbering,
        rules: { ...bookLayout.pageNumbering.rules, ...(sectionKey && sectionRule ? { [sectionKey]: sectionRule } : {}) },
      },
    }));
    if (activeChapter) {
      const sectionJson = preserveSectionTitleGeometry("{}", sectionLayoutRef.current);
      sectionLayoutRef.current = sectionJson;
      void updateChapterLayout(activeChapter.id, sectionJson).catch((error) => notify("error", "Section page could not be cleared", String(error)));
    }
  };

  const applySectionPageToKind = () => {
    if (!activeChapter) return;
    const overrideJson = sectionLayoutOverrideJson(bookLayoutRef.current, inspectorLayoutRef.current);
    const override = JSON.parse(overrideJson) as Record<string, unknown> & { pageNumbering?: Partial<BookLayout["pageNumbering"]> };
    const sourceKey = layoutSectionKey(chapterPageBand(activeChapter), activeChapter.id);
    const sourceRule = override.pageNumbering?.rules?.[sourceKey];
    const targets = useBooks.getState().chapters.filter((chapter) => chapter.chapter_kind === activeChapter.chapter_kind && chapter.id !== activeChapter.id);
    for (const target of targets) {
      let targetOverride = overrideJson;
      if (override.pageNumbering?.rules) {
        const targetKey = layoutSectionKey(chapterPageBand(target), target.id);
        const rules: BookLayout["pageNumbering"]["rules"] = sourceRule ? { [targetKey]: sourceRule } : {};
        targetOverride = JSON.stringify({ ...override, pageNumbering: { ...override.pageNumbering, rules } });
      }
      targetOverride = preserveSectionTitleGeometry(targetOverride, target.layout_json);
      void updateChapterLayout(target.id, targetOverride).catch((error) => notify("error", "Page master could not be applied", String(error)));
    }
    notify("success", "Page master applied", `${targets.length + 1} ${chapterKindLabel(activeChapter.chapter_kind)} ${targets.length === 0 ? "section uses" : "sections use"} this page.`);
  };

  const changeEffectivePageLayout = (change: (layout: BookLayout) => BookLayout) => {
    if (hasSectionPageLayoutOverride(activeChapter?.layout_json)) changeSectionLayout(change);
    else changeLayout(change);
  };

  const persistTitlePosition = (nextPosition: number) => {
    if (!activeChapter) return;
    const previous = sectionLayoutRef.current;
    const next = setSectionTitlePositionY(previous, clampPresentationY(nextPosition));
    if (next === previous) return;
    flushHistory();
    sectionLayoutRef.current = next;
    setTitlePositionOverride(sectionTitlePositionY(next) ?? null);
    void updateChapterLayout(activeChapter.id, next).then(() => commitHistory()).catch((error) => {
      sectionLayoutRef.current = previous;
      setTitlePositionOverride(sectionTitlePositionY(previous) ?? null);
      notify("error", "Section title position could not be saved", String(error));
    });
  };

  const setFreeLayout = (free: boolean) => {
    const currentlyFree = chapterUsesFreeLayout(content);
    if (currentlyFree === free) return;
    flushHistory();
    const blocks = canvasBlocks(content);
    const selectedIndices = blocks.flatMap((block, index) => selectedStarts.includes(block.start) ? [index] : []);
    const canvas = canvasRef.current?.querySelector<HTMLElement>(".books-manuscript-canvas");
    const canvasRect = canvas?.getBoundingClientRect();
    const sheet = pageSheetRef.current;
    const sheetRect = sheet?.getBoundingClientRect();
    const sheetStyle = sheet ? window.getComputedStyle(sheet) : null;
    const scale = sheet && sheetRect ? sheetRect.width / sheet.offsetWidth : 1;
    const contentTop = sheet && sheetRect && sheetStyle ? sheetRect.top + (sheet.clientTop + Number.parseFloat(sheetStyle.paddingTop)) * scale : canvasRect?.top ?? 0;
    if (free && inspectorLayout.pageComposition !== "opening-spread" && !hideSectionTitleInCanvas && canvasRect) {
      const titleRect = titleInputRef.current?.closest(".books-chapter-heading-row")?.getBoundingClientRect();
      if (titleRect) persistTitlePosition(((titleRect.top - contentTop) / Math.max(1, canvasRect.width)) * 100);
    }
    let working = content;
    for (let index = blocks.length - 1; index >= 0; index -= 1) {
      const block = blocks[index];
      const element = canvasRef.current?.querySelector<HTMLElement>(`[data-block-start="${block.start}"]`);
      const rect = element?.getBoundingClientRect();
      const x = rect && canvasRect ? ((rect.left - canvasRect.left) / Math.max(1, canvasRect.width)) * 100 : block.presentation.x ?? richPresentationLeft(block.presentation);
      const originTop = free && inspectorLayout.pageComposition !== "opening-spread" ? contentTop : canvasRect?.top ?? 0;
      const y = rect && canvasRect ? ((rect.top - originTop) / Math.max(1, canvasRect.width)) * 100 : index * 8;
      const width = rect && canvasRect ? (rect.width / Math.max(1, canvasRect.width)) * 100 : block.presentation.width;
      const patch: Partial<RichPresentation> = free
        ? { x: roundCanvasPercent(x), y: roundCanvasPercent(y), width: roundCanvasPercent(width), align: richAlignForLeft(x, width) }
        : { y: undefined, height: undefined };
      const source = canvasBlockSourceWithPresentation(block, patch);
      working = working.slice(0, block.start) + source + working.slice(block.end);
    }
    working = setChapterFreeLayout(working, free);
    setContent(working);
    markDraft({ content: working });
    const nextBlocks = canvasBlocks(working);
    const selection = selectedIndices.map((index) => nextBlocks[index]).filter((block): block is CanvasBlock => Boolean(block));
    setEditorSelection({ start: selection[0]?.start ?? 0, end: selection[selection.length - 1]?.end ?? 0, titleFocused: false });
    setSelectedStarts(selection.map((block) => block.start));
    notify("success", free ? "Free layout enabled" : "Flow layout restored", free ? "Drag any block anywhere on the artboard." : "Blocks are back in document order.");
  };

  const fitCanvasToWidth = () => {
    const host = pageEditorRef.current;
    if (!host) return;
    const styles = window.getComputedStyle(host);
    const horizontalPadding = Number.parseFloat(styles.paddingLeft) + Number.parseFloat(styles.paddingRight);
    const rulerOffset = showRulers ? 20 : 0;
    const available = host.clientWidth - horizontalPadding - rulerOffset - 2;
    setCanvasZoom(clampCanvasZoom(Math.min(100, (available / 780) * 100)));
  };

  const openPageGapDiagnosis = () => {
    const diagnostics = diagnosePageGaps({
      content,
      typography: inspectorLayout.typography,
      paragraphStyles: inspectorLayout.paragraphStyles,
      flowPageBreaks,
      selectedStart: !editorSelection.titleFocused && editorSelection.start >= 0 ? editorSelection.start : undefined,
    });
    setPageGapDiagnostics(diagnostics);
    setPageGapOpen(true);
  };

  const inspectPageGap = (diagnostic: PageGapDiagnostic) => {
    setPageGapOpen(false);
    if (diagnostic.blockStart === undefined) return;
    const block = canvasBlocks(content).find((candidate) => candidate.start === diagnostic.blockStart);
    if (!block) return;
    setSelectedStarts([]);
    setEditorSelection({ start: block.start, end: block.end, titleFocused: false });
    setInspectorOpen(true);
    requestAnimationFrame(() => canvasRef.current?.querySelector<HTMLElement>(`[data-block-start="${block.start}"]`)?.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" }));
  };

  const openEmptyObjectReview = () => {
    setSelectedEmptyObjectKeys([]);
    setEmptyObjectsOpen(true);
  };

  const toggleEmptyObject = (key: string) => {
    setSelectedEmptyObjectKeys((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key]);
  };

  const removeSelectedEmptyObjects = async () => {
    const active = activeChapter;
    if (!active || emptyObjectsBusy || selectedEmptyObjectKeys.length === 0) return;
    const selected = new Set(selectedEmptyObjectKeys);
    const selectedCandidates = emptyObjectCandidates.filter((candidate) => selected.has(candidate.key));
    if (selectedCandidates.length === 0) return;
    setEmptyObjectsBusy(true);
    try {
      const draft = draftRef.current;
      if (draft.id === active.id && (draft.dirty || saveState !== "saved")) {
        if (saveTimerRef.current !== null) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        await updateChapter(active.id, title.trim() || "Untitled chapter", content, active.chapter_kind, active.toc_include, active.toc_heading_exclusions);
        draftRef.current.dirty = false;
        setSaveState("saved");
      }
      flushHistory();
      const grouped = new Map<number, EmptyObjectCandidate[]>();
      selectedCandidates.forEach((candidate) => grouped.set(candidate.chapterId, [...(grouped.get(candidate.chapterId) ?? []), candidate]));
      let removed = 0;
      for (const [chapterId, candidates] of grouped) {
        const chapter = useBooks.getState().chapters.find((item) => item.id === chapterId);
        if (!chapter) continue;
        const wanted = new Set(candidates.map((candidate) => candidate.key));
        const targets = canvasBlocks(chapter.content).filter((block) => block.kind === "text" && wanted.has(`${chapter.id}:${block.start}:${block.end}`) && emptyCanvasTextBlocks(chapter.content).some((empty) => empty.start === block.start && empty.end === block.end));
        const nextContent = removeCanvasBlocks(chapter.content, targets);
        if (nextContent === chapter.content) continue;
        await api.createChapterSnapshot(chapter.id, {
          title: chapter.title.trim() || "Untitled chapter",
          content: chapter.content,
          reason: "safety",
          wordCount: wordCount(chapter.content),
        });
        await updateChapter(chapter.id, chapter.title.trim() || "Untitled chapter", nextContent, chapter.chapter_kind, chapter.toc_include, chapter.toc_heading_exclusions);
        removed += targets.length;
        if (chapter.id === active.id) {
          contentRef.current = nextContent;
          setContent(nextContent);
          draftRef.current = { ...draftRef.current, content: nextContent, dirty: false };
          setSaveState("saved");
          setEditorSelection({ start: 0, end: 0, titleFocused: false });
          setSelectedStarts([]);
        }
      }
      await useBooks.getState().refresh();
      setEmptyObjectsOpen(false);
      setSelectedEmptyObjectKeys([]);
      if (removed > 0) notify("success", `${removed} empty ${removed === 1 ? "object" : "objects"} removed`, "Safety checkpoints are available in each affected section’s History.");
      else notify("info", "No empty objects removed", "The selected frames changed before cleanup, so the manuscript was left untouched.");
    } catch (error) {
      notify("error", "Empty object cleanup failed", String(error));
    } finally {
      setEmptyObjectsBusy(false);
    }
  };



  const replaceContentRange = (start: number, end: number, replacement: string, focusEditor = false) => {
    const nextContent = content.slice(0, start) + replacement + content.slice(end);
    setContent(nextContent);
    markDraft({ content: nextContent });
    const replacementEnd = start + replacement.length;
    const cursor = start + Math.max(0, replacement.length - (replacement.startsWith(":::") ? 3 : 0));
    setEditorSelection({ start, end: replacementEnd, titleFocused: false });
    if (focusEditor) requestAnimationFrame(() => { const editor = editorRef.current; editor?.focus(); if (editor instanceof HTMLTextAreaElement) editor.setSelectionRange(cursor, cursor); });
  };

  const updateCanvasText = (block: CanvasBlock, value: string, selectionStart: number, selectionEnd: number) => {
    const cleanValue = value.replace(/\u200B/g, "");
    const nextValue = cleanValue === "" ? EMPTY_CANVAS_PARAGRAPH : cleanValue;
    const edit = canvasTextEdit(content, block, nextValue, selectionStart);
    const nextContent = edit.content;
    setContent(nextContent);
    markDraft({ content: nextContent });
    const sourceStart = block.start + block.editPrefix.length + selectionStart;
    const sourceEnd = block.start + block.editPrefix.length + selectionEnd;
    setEditorSelection({ start: sourceStart, end: sourceEnd, titleFocused: false });
    if (edit.split && edit.focus) setPendingCanvasFocus(edit.focus);
  };

  const normalizeCanvasPatch = (block: CanvasBlock, patch: Partial<RichPresentation>) => {
    const nextPatch = { ...patch };
    if (nextPatch.width !== undefined) nextPatch.width = Math.min(100, Math.max(20, Math.round(nextPatch.width)));
    if (nextPatch.align !== undefined && nextPatch.x === undefined) nextPatch.x = undefined;
    const width = nextPatch.width ?? block.presentation.width;
    if (nextPatch.x !== undefined) nextPatch.x = clampPresentationX(nextPatch.x, width);
    if (nextPatch.y !== undefined) nextPatch.y = clampPresentationY(nextPatch.y);
    if (nextPatch.height !== undefined) nextPatch.height = clampPresentationHeight(nextPatch.height);
    if (nextPatch.z !== undefined) nextPatch.z = clampPresentationZ(nextPatch.z);
    return nextPatch;
  };

  const canvasBlockSourceWithPresentation = (block: CanvasBlock, patch: Partial<RichPresentation>) => {
    const nextPatch = normalizeCanvasPatch(block, patch);
    if (block.kind === "image" && block.image) {
      return `${block.image.indent}${imageMarkdown(block.image.alt, block.image.source, { ...block.image.presentation, ...nextPatch })}`;
    }
    if (block.kind === "table") {
      return tableBlockText(block.tableLines ?? [], { ...(block.tableOptions ?? tableDataFromValue(null)), ...nextPatch });
    }
    if (block.kind === "chart" && block.chart) {
      return chartBlockText({ ...block.chart, ...nextPatch });
    }
    if (block.kind === "callout") {
      const presentation = { ...(block.calloutPresentation ?? DEFAULT_RICH_PRESENTATION), ...nextPatch };
      return calloutBlockText(block.calloutTitle ?? "Note", block.calloutTone ?? "note", block.source.split(/\r?\n/).slice(2, -1).join("\n"), presentation);
    }
    return canvasTextSource(block.source, { ...block.presentation, ...nextPatch });
  };

  const changeCanvasPresentation = (block: CanvasBlock, patch: Partial<RichPresentation>) => {
    replaceContentRange(block.start, block.end, canvasBlockSourceWithPresentation(block, patch));
  };

  const placeCanvasBlock = (block: CanvasBlock, patch: Partial<RichPresentation>, dropIndex: number | null) => {
    const source = canvasBlockSourceWithPresentation(block, patch);
    let nextContent = content.slice(0, block.start) + source + content.slice(block.end);
    let nextStart = block.start;
    let nextEnd = block.start + source.length;
    if (dropIndex !== null) {
      const moved = moveCanvasBlockInContent(nextContent, nextStart, nextEnd, dropIndex);
      nextContent = moved.content;
      nextStart = moved.start;
      nextEnd = moved.end;
    }
    if (nextContent === content) return;
    setContent(nextContent);
    markDraft({ content: nextContent });
    setEditorSelection({ start: nextStart, end: nextEnd, titleFocused: false });
  };

;

  const replaceCanvasArtwork = async (block: CanvasBlock) => {
    if (block.kind !== "image" || !block.image) return;
    const chapterId = draftRef.current.id;
    try {
      const [{ open }, { readFile }] = await Promise.all([
        import("@tauri-apps/plugin-dialog"),
        import("@tauri-apps/plugin-fs"),
      ]);
      const path = await open({
        multiple: false,
        directory: false,
        filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp", "svg"] }],
      });
      if (typeof path !== "string") return;
      const data = await readFile(path);
      if (data.byteLength > 12 * 1024 * 1024) {
        notify("error", "Image is too large", "Choose an image smaller than 12 MB.");
        return;
      }
      const image = { ...await readBookImageSource(imageDataUri(imageMimeType(path), data)), name: imageAltText(path) };
      if (draftRef.current.id !== chapterId || contentRef.current.slice(block.start, block.end) !== block.source) {
        notify("info", "Artwork changed", "Select the current artwork and replace it again.");
        return;
      }
      const saved = await saveCoverImageAsset(image);
      if (draftRef.current.id !== chapterId || contentRef.current.slice(block.start, block.end) !== block.source) {
        notify("info", "Artwork changed", "The new source is ready in the image library. Select the current artwork before replacing it.");
        return;
      }
      replaceContentRange(block.start, block.end, `${block.image.indent}${imageMarkdownFromAsset(saved ?? image, block.image.presentation)}`);
      notify("success", "Artwork replaced", imageAltText(path));
    } catch (error) {
      notify("error", "Artwork could not be replaced", String(error));
    }
  };

  const openArtworkReplacement = (block: CanvasBlock) => {
    if (block.kind !== "image") return;
    setArtworkReplaceTarget({ start: block.start, end: block.end, source: block.source });
    setAssetOpen(true);
  };

  const restyleCanvasTextBlock = (block: CanvasBlock, role: BookTextRole) => {
    if (block.kind !== "text") return;
    replaceContentRange(block.start, block.end, restyleCanvasTextSource(block.source, role, block.presentation));
  };

  const breakCanvasParagraph = (block: CanvasBlock, beforeMarkdown: string, afterMarkdown: string) => {
    const before = beforeMarkdown.replace(/\u200B/g, "").trim();
    const after = afterMarkdown.replace(/\u200B/g, "").trim();
    if (!before && !after) return;
    const role = block.role ?? "paragraph";
    const nextRole: BookTextRole = block.level ? "paragraph" : role === "quote" ? "quote" : "paragraph";
    const presentation = block.presentation;
    const canvasWidth = canvasRef.current?.querySelector<HTMLElement>(".books-manuscript-canvas")?.clientWidth ?? 1;
    const heightPercent = ((editorRef.current?.getBoundingClientRect().height ?? 24) / Math.max(1, canvasWidth)) * 100;
    const afterY = freeLayout ? roundCanvasPercent((presentation.y ?? 0) + heightPercent + 1.5) : undefined;
    const afterStyle = afterY !== undefined ? { ...presentation, y: afterY } : presentation;
    const beforeSource = before ? restyleCanvasTextSource(before, role, presentation) : canvasTextSource(EMPTY_CANVAS_PARAGRAPH, presentation);
    const afterSource = after ? restyleCanvasTextSource(after, nextRole, afterStyle) : canvasTextSource(EMPTY_CANVAS_PARAGRAPH, afterStyle);
    const replacement = `${beforeSource}\n\n${afterSource}`;
    const nextContent = content.slice(0, block.start) + replacement + content.slice(block.end);
    setContent(nextContent);
    markDraft({ content: nextContent });
    const afterStart = block.start + beforeSource.length + 2;
    setEditorSelection({ start: afterStart, end: afterStart, titleFocused: false });
    setPendingCanvasFocus({ start: afterStart, cursor: 0 });
  };

  const textBlockAtSelection = () => {
    if (editorSelection.titleFocused) return null;
    return canvasBlocks(content).find((block) => block.kind === "text" && block.start <= editorSelection.start && block.end >= editorSelection.start) ?? null;
  };

  const changeCanvasLayer = (block: CanvasBlock, direction: "front" | "back") => {
    const values = canvasBlocks(content).map((item) => item.presentation.z ?? 0);
    const z = direction === "front" ? Math.max(0, ...values) + 1 : Math.min(0, ...values) - 1;
    setSelectedStarts([]);
    changeCanvasPresentation(block, { z });
  };

  const setSelectedLayer = (direction: "front" | "back") => {
    const block = canvasBlocks(content).find((item) => item.start === editorContext.start && item.end === editorContext.end);
    if (block) changeCanvasLayer(block, direction);
  };

  const setLayerForRange = (start: number, end: number, direction: "front" | "back") => {
    const block = canvasBlocks(content).find((item) => item.start === start && item.end === end);
    if (block) changeCanvasLayer(block, direction);
  };

  const duplicateCanvasRange = (start: number, end: number) => {
    const parsed = canvasBlocks(content).find((block) => block.start === start && block.end === end);
    const source = freeLayout && parsed
      ? canvasBlockSourceWithPresentation(parsed, { y: roundCanvasPercent((parsed.presentation.y ?? 0) + 4) })
      : content.slice(start, end);
    if (!source) return;
    const insertion = `\n\n${source}`;
    const nextContent = content.slice(0, end) + insertion + content.slice(end);
    setContent(nextContent);
    markDraft({ content: nextContent });
    const duplicateStart = end + 2;
    setEditorSelection({ start: duplicateStart, end: duplicateStart + source.length, titleFocused: false });
  };

  const selectCanvasBlock = (block: CanvasBlock, additive = false) => {
    editorRef.current?.blur();
    if (!freeLayout) {
      setSelectedStarts([]);
      setEditorSelection({ start: block.start, end: block.end, titleFocused: false });
      return;
    }
    if (additive) {
      if (selectedStarts.includes(block.start)) {
        const remaining = selectedStarts.filter((start) => start !== block.start);
        setSelectedStarts(remaining);
        if (remaining.length === 0) {
          setEditorSelection({ start: -1, end: -1, titleFocused: false });
          return;
        }
        const target = canvasBlocks(content).find((item) => item.start === remaining[remaining.length - 1]);
        if (target) setEditorSelection({ start: target.start, end: target.end, titleFocused: false });
        return;
      }
      setSelectedStarts([...selectedStarts, block.start]);
      setEditorSelection({ start: block.start, end: block.end, titleFocused: false });
      return;
    }
    setSelectedStarts([block.start]);
    setEditorSelection({ start: block.start, end: block.end, titleFocused: false });
  };

  const focusCanvasText = (block: CanvasBlock) => {
    selectCanvasBlock(block);
    requestAnimationFrame(() => {
      canvasRef.current?.querySelector<HTMLElement>(`[data-block-start="${block.start}"] .books-canvas-text-preview`)?.click();
    });
  };

  const openCanvasMenu = (event: React.MouseEvent, block: CanvasBlock | null = null) => {
    event.preventDefault();
    event.stopPropagation();
    if (block) {
      selectCanvasBlock(block);
    } else {
      setSelectedStarts([]);
      setEditorSelection({ start: -1, end: -1, titleFocused: false });
    }
    setCanvasMenu({ x: event.clientX, y: event.clientY, block });
  };

  const moveCanvasBlocks = (updates: Array<{ block: CanvasBlock; patch: Partial<RichPresentation> }>) => {
    if (updates.length === 0) return;
    const currentBlocks = canvasBlocks(content);
    const selectedIndices = updates
      .map(({ block }) => currentBlocks.findIndex((item) => item.start === block.start))
      .filter((index) => index >= 0);
    let nextContent = content;
    [...updates]
      .sort((left, right) => right.block.start - left.block.start)
      .forEach(({ block, patch }) => {
        const source = canvasBlockSourceWithPresentation(block, patch);
        nextContent = nextContent.slice(0, block.start) + source + nextContent.slice(block.end);
      });
    if (nextContent === content) return;
    setContent(nextContent);
    markDraft({ content: nextContent });
    const nextBlocks = canvasBlocks(nextContent);
    const nextStarts = selectedIndices
      .map((index) => nextBlocks[index]?.start)
      .filter((start): start is number => start !== undefined);
    setSelectedStarts(nextStarts);
    if (selectedIndices.length > 0) {
      const first = nextBlocks[Math.min(...selectedIndices)];
      const last = nextBlocks[Math.max(...selectedIndices)];
      if (first && last) setEditorSelection({ start: first.start, end: last.end, titleFocused: false });
    }
  };

  const measureCanvasSelection = () => {
    const canvas = canvasRef.current?.querySelector<HTMLElement>(".books-manuscript-canvas");
    const rect = canvas?.getBoundingClientRect();
    if (!canvas || !rect) return null;
    const measured = canvasBlocks(content)
      .filter((block) => selectedStarts.includes(block.start))
      .map((block) => {
        const element = canvas.querySelector<HTMLElement>(`[data-canvas-block][data-block-start="${block.start}"]`);
        const bounds = element?.getBoundingClientRect();
        return {
          block,
          x: bounds ? ((bounds.left - rect.left) / Math.max(1, rect.width)) * 100 : richPresentationLeft(block.presentation),
          y: bounds ? ((bounds.top - rect.top) / Math.max(1, rect.width)) * 100 : block.presentation.y ?? 0,
          width: bounds ? (bounds.width / Math.max(1, rect.width)) * 100 : block.presentation.width,
          height: bounds ? (bounds.height / Math.max(1, rect.width)) * 100 : 10,
        };
      });
    return { measured, page: { x: 0, y: 0, width: 100, height: rect.height / Math.max(1, rect.width) * 100 } };
  };

  const arrangeCanvasSelection = (items: Array<{ block: CanvasBlock; x: number; y: number }>) => {
    flushHistory();
    moveCanvasBlocks(items.map(({ block, x, y }) => {
      const nextX = clampPresentationX(x, block.presentation.width) ?? x;
      const nextY = clampPresentationY(y) ?? y;
      return { block, patch: { x: nextX, y: nextY, align: richAlignForLeft(nextX, block.presentation.width) } };
    }));
  };

  const alignCanvasSelection = (mode: StudioAlign, reference: StudioArrangeReference) => {
    if (!freeLayout || selectedStarts.length < 2) return;
    const selection = measureCanvasSelection();
    if (selection) arrangeCanvasSelection(alignStudioRects(selection.measured, mode, reference === "canvas" ? selection.page : undefined));
  };

  const distributeCanvasSelection = (axis: StudioAxis, spacing: StudioSpacing) => {
    if (!freeLayout || selectedStarts.length < 3) return;
    const selection = measureCanvasSelection();
    if (selection) arrangeCanvasSelection(distributeStudioRects(selection.measured, axis, spacing));
  };

  const startCanvasResize = (event: React.PointerEvent<HTMLButtonElement>, block: CanvasBlock, direction: ResizeDirection) => {
    event.preventDefault();
    event.stopPropagation();
    const frameElement = event.currentTarget.closest<HTMLElement>("[data-canvas-block]");
    const canvas = frameElement?.closest(".books-manuscript-canvas")?.getBoundingClientRect();
    if (!canvas) return;
    const element = frameElement;
    const measuredHeight = element ? (element.getBoundingClientRect().height / Math.max(1, canvas.width)) * 100 : 8;
    const initialWidth = block.presentation.width;
    const initialLeft = richPresentationLeft(block.presentation);
    const initialHeight = block.kind === "image" && block.image?.presentation.height !== undefined
      ? block.image.presentation.height
      : block.presentation.height ?? measuredHeight;
    const initialY = freeLayout ? block.presentation.y ?? 0 : 0;
    const movesTop = direction.includes("n");
    const movesBottom = direction.includes("s");
    const startClientX = event.clientX;
    const startClientY = event.clientY;
    let nextWidth = initialWidth;
    let nextLeft = initialLeft;
    let nextHeight = initialHeight;
    let nextY = initialY;
    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== event.pointerId) return;
      const dx = ((moveEvent.clientX - startClientX) / Math.max(1, canvas.width)) * 100;
      const dy = ((moveEvent.clientY - startClientY) / Math.max(1, canvas.width)) * 100;
      const next = resizePageFrame({ x: initialLeft, y: initialY, width: initialWidth, height: initialHeight }, direction, dx, dy, !moveEvent.altKey);
      nextLeft = next.x; nextWidth = next.width; nextY = next.y; nextHeight = next.height;
      setCanvasResize({ start: block.start, width: roundCanvasPercent(nextWidth), x: roundCanvasPercent(nextLeft), ...(movesTop || movesBottom ? { height: roundCanvasPercent(nextHeight), y: roundCanvasPercent(nextY) } : {}) });
    };
    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", cancel);
      setCanvasResize(null);
    };
    const cancel = () => cleanup();
    const onKey = (keyEvent: KeyboardEvent) => { if (keyEvent.key === "Escape") { keyEvent.preventDefault(); cancel(); } };
    const onUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== event.pointerId) return;
      cleanup();
      const changed = Math.abs(nextWidth - initialWidth) > 0.05 || Math.abs(nextLeft - initialLeft) > 0.05 || ((movesTop || movesBottom) && (Math.abs(nextHeight - initialHeight) > 0.05 || Math.abs(nextY - initialY) > 0.05));
      if (!changed) return;
      placeCanvasBlock(block, {
        width: roundCanvasPercent(nextWidth),
        x: roundCanvasPercent(nextLeft),
        align: richAlignForLeft(nextLeft, nextWidth),
        ...((movesTop || movesBottom) ? { height: roundCanvasPercent(nextHeight) } : {}),
        ...(freeLayout && (movesTop || movesBottom) ? { y: roundCanvasPercent(nextY) } : {}),
      }, null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp, { once: true });
    window.addEventListener("pointercancel", cancel, { once: true });
    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", cancel, { once: true });
  };

  const moveCanvasRange = (start: number, end: number, direction: -1 | 1) => {
    const blocks = canvasBlocks(content);
    const index = blocks.findIndex((block) => block.start === start && block.end === end);
    const neighbor = index + direction;
    if (index < 0 || neighbor < 0 || neighbor >= blocks.length) return;
    const current = blocks[index];
    const adjacent = blocks[neighbor];
    const currentSource = content.slice(current.start, current.end);
    const adjacentSource = content.slice(adjacent.start, adjacent.end);
    const rangeStart = direction < 0 ? adjacent.start : current.start;
    const rangeEnd = direction < 0 ? current.end : adjacent.end;
    const gap = direction < 0 ? content.slice(adjacent.end, current.start) : content.slice(current.end, adjacent.start);
    const replacement = direction < 0 ? `${currentSource}${gap}${adjacentSource}` : `${adjacentSource}${gap}${currentSource}`;
    const nextContent = content.slice(0, rangeStart) + replacement + content.slice(rangeEnd);
    const nextStart = direction < 0 ? rangeStart : rangeStart + adjacentSource.length + gap.length;
    setContent(nextContent);
    markDraft({ content: nextContent });
    setEditorSelection({ start: nextStart, end: nextStart + currentSource.length, titleFocused: false });
  };

  const deleteCanvasRange = (start: number, end: number) => {
    const removeStart = start > 0 && content[start - 1] === "\n" ? start - 1 : start;
    const removeEnd = end < content.length && content[end] === "\n" ? end + 1 : end;
    const nextContent = content.slice(0, removeStart) + content.slice(removeEnd);
    setContent(nextContent);
    markDraft({ content: nextContent });
    setEditorSelection({ start: removeStart, end: removeStart, titleFocused: false });
  };

  const confirmDeleteCanvasRange = (start: number, end: number, restoreFocus?: HTMLElement | null) => {
    const selected = editorContextFor(content, start, end).label.toLocaleLowerCase();
    confirmation.ask({
      title: `Delete this ${selected}?`,
      description: "A safety checkpoint will be created before removal. You can still undo in the editor or restore the saved checkpoint from History.",
      confirmLabel: `Delete ${selected}`,
      onConfirm: async () => {
        const checkpoint = await createChapterSnapshot("safety");
        if (!checkpoint) throw new Error("A safety checkpoint could not be created, so nothing was deleted.");
        deleteCanvasRange(start, end);
        notify("success", `${selected[0]?.toUpperCase() ?? "E"}${selected.slice(1)} removed`, "A safety checkpoint is available in History.");
      },
    }, restoreFocus);
  };

  const replaceSelection = (replacement: string, selectionStart = 0, selectionEnd = replacement.length) => {
    const editor = editorRef.current;
    const start = editorSelection.titleFocused ? content.length : editorSelection.start;
    const end = editorSelection.titleFocused ? content.length : editorSelection.end;
    const nextContent = content.slice(0, start) + replacement + content.slice(end);
    setContent(nextContent);
    markDraft({ content: nextContent });
    setEditorSelection({ start: start + selectionStart, end: start + selectionEnd, titleFocused: false });
    if (editor) requestAnimationFrame(() => {
      editor.focus();
      if (editor instanceof HTMLTextAreaElement) {
        const localStart = Math.max(0, start + selectionStart - activeEditorMapRef.current.sourceStart - activeEditorMapRef.current.prefixLength);
        const localEnd = Math.max(0, start + selectionEnd - activeEditorMapRef.current.sourceStart - activeEditorMapRef.current.prefixLength);
        editor.setSelectionRange(localStart, localEnd);
      }
    });
  };

;

  const applyHeading = (level: number) => {
    if (selectedTextBlock) {
      const role: BookTextRole = level > 0 ? `heading${Math.min(6, Math.max(1, level))}` as BookTextRole : "paragraph";
      replaceContentRange(selectedTextBlock.start, selectedTextBlock.end, restyleCanvasTextSource(selectedTextBlock.source, role, selectedTextBlock.presentation));
      return;
    }
    const editor = editorRef.current;
    const start = content.lastIndexOf("\n", editorSelection.start - 1) + 1;
    const endIndex = content.indexOf("\n", editorSelection.end);
    const end = endIndex === -1 ? content.length : endIndex;
    const selectedLines = content.slice(start, end).split("\n");
    const prefix = level > 0 ? `${"#".repeat(level)} ` : "";
    const nextLines = selectedLines.map((line) => `${prefix}${line.replace(/^\s*#{1,6}\s+/, "")}`);
    const next = content.slice(0, start) + nextLines.join("\n") + content.slice(end);
    setContent(next);
    markDraft({ content: next });
    setEditorSelection({ start, end: start + nextLines.join("\n").length, titleFocused: false });
    if (editor) requestAnimationFrame(() => {
      editor.focus();
      if (editor instanceof HTMLTextAreaElement) {
        const localStart = Math.max(0, start - activeEditorMapRef.current.sourceStart - activeEditorMapRef.current.prefixLength);
        const localEnd = Math.max(0, start + nextLines.join("\n").length - activeEditorMapRef.current.sourceStart - activeEditorMapRef.current.prefixLength);
        editor.setSelectionRange(localStart, localEnd);
      }
    });
  };

  const freeInsertionY = (preferredStart?: number) => {
    if (!freeLayout) return undefined;
    const canvas = canvasRef.current?.querySelector<HTMLElement>(".books-manuscript-canvas");
    const canvasRect = canvas?.getBoundingClientRect();
    if (!canvas || !canvasRect) return undefined;
    const preferred = preferredStart !== undefined ? canvas.querySelector<HTMLElement>(`[data-block-start="${preferredStart}"]`) : null;
    if (preferred) {
      const rect = preferred.getBoundingClientRect();
      return roundCanvasPercent(((rect.bottom - canvasRect.top) / Math.max(1, canvasRect.width)) * 100 + 2);
    }
    let bottom = 0;
    canvas.querySelectorAll<HTMLElement>("[data-canvas-block]").forEach((element) => {
      const rect = element.getBoundingClientRect();
      bottom = Math.max(bottom, rect.bottom - canvasRect.top);
    });
    return roundCanvasPercent((bottom / Math.max(1, canvasRect.width)) * 100 + 2);
  };

  const withFreeY = (markdown: string, y: number | undefined) => {
    if (y === undefined) return markdown;
    const parsed = canvasBlocks(markdown.trim())[0];
    if (!parsed) return markdown;
    if (parsed.kind === "image" && parsed.image) return `${imageMarkdown(parsed.image.alt, parsed.image.source, { ...parsed.image.presentation, y })}\n`;
    if (parsed.kind === "table") return `${tableBlockText(parsed.tableLines ?? [], { ...(parsed.tableOptions ?? tableDataFromValue(null)), y })}\n`;
    if (parsed.kind === "chart" && parsed.chart) return `${chartBlockText({ ...parsed.chart, y })}\n`;
    if (parsed.kind === "callout") return `${calloutBlockText(parsed.calloutTitle ?? "Note", parsed.calloutTone ?? "note", parsed.source.split(/\r?\n/).slice(2, -1).join("\n"), { ...(parsed.calloutPresentation ?? DEFAULT_RICH_PRESENTATION), y })}\n`;
    return `${canvasTextSource(parsed.source, { ...parsed.presentation, y })}\n`;
  };

  const focusPlacedArtwork = () => requestAnimationFrame(() => {
    canvasRef.current?.querySelector<HTMLElement>(".books-canvas-visual.selected")?.focus({ preventScroll: true });
  });

  const insertAsset = (markdown: string) => {
    if (draftRef.current.id !== activeChapter?.id || draftRef.current.content !== content) {
      notify("info", "The section changed", "Choose the image again from the artwork drawer to place it in the current section.");
      return;
    }
    if (artworkReplaceTarget) {
      if (contentRef.current.slice(artworkReplaceTarget.start, artworkReplaceTarget.end) !== artworkReplaceTarget.source) {
        notify("info", "Artwork changed", "Select the current artwork and replace it again.");
        setArtworkReplaceTarget(null); setAssetOpen(false);
        return;
      }
      const replacement = replaceImageMarkdown(artworkReplaceTarget.source, markdown.trim()) ?? markdown.trim();
      replaceContentRange(artworkReplaceTarget.start, artworkReplaceTarget.end, replacement);
      focusPlacedArtwork();
      setArtworkReplaceTarget(null);
      setAssetOpen(false);
      return;
    }
    const freeY = freeInsertionY(editorSelection.start);
    const nextMarkdown = withFreeY(markdown, freeY);
    const selectedVisual = canvasBlocks(content).find((block) => block.kind !== "text" && block.start === editorSelection.start && block.end === editorSelection.end);
    if (selectedVisual && !editorSelection.titleFocused) {
      const insertAt = selectedVisual.end;
      const insertion = `\n\n${nextMarkdown.trim()}`;
      const nextContent = content.slice(0, insertAt) + insertion + content.slice(insertAt);
      setContent(nextContent);
      markDraft({ content: nextContent });
      setEditorSelection({ start: insertAt + 2, end: insertAt + 2 + insertion.length - 2, titleFocused: false });
    } else {
      replaceSelection(nextMarkdown);
    }
    setAssetOpen(false);
    focusPlacedArtwork();
  };

  const insertRichBlock = (block: string) => {
    const value = withFreeY(block, freeInsertionY(editorSelection.start));
    const start = editorSelection.titleFocused ? content.length : editorSelection.start;
    const end = editorSelection.titleFocused ? content.length : editorSelection.end;
    const insertion = canvasBlockInsertion(content, start, end, value);
    replaceSelection(insertion.replacement, insertion.selectionStart, insertion.selectionEnd);
  };

  const insertTable = () => insertRichBlock(tableBlockText(["| Measure | Current | Target |", "| :--- | ---: | ---: |", "| Example | 42 | 60 |"], { caption: "A clear comparison", align: "left", striped: true, compact: false, width: 100 }));
  const insertChart = () => insertRichBlock(chartBlockText(defaultChartData()));
  const insertCallout = () => insertRichBlock(calloutBlockText("A note for the reader", "note", "Use this space for context, a caveat, or a memorable detail."));
  const insertEditorialBlock = (styleId: string, text: string) => {
    if (!inspectorLayoutRef.current.paragraphStyles.some((preset) => preset.id === styleId)) {
      changeLayout((current) => ({ ...current, paragraphStyles: mergeEditorialStyles(current.paragraphStyles) }));
    }
    const source = withFreeY(canvasTextSource(text, { width: 100, align: "left", styleId }), freeInsertionY(editorSelection.start)).trim();
    const start = editorSelection.titleFocused ? content.length : editorSelection.start;
    const end = editorSelection.titleFocused ? content.length : editorSelection.end;
    const before = content.slice(0, start);
    const after = content.slice(end);
    const prefix = before && !/\n\s*$/.test(before) ? "\n\n" : "";
    const suffix = after && !/^\s*\n/.test(after) ? "\n\n" : "";
    const nextContent = `${before}${prefix}${source}${suffix}${after}`;
    const sourceStart = start + prefix.length;
    setContent(nextContent);
    markDraft({ content: nextContent });
    setEditorSelection({ start: sourceStart, end: sourceStart + source.length, titleFocused: false });
    setPendingCanvasFocus({ start: sourceStart, cursor: 0 });
  };

  const addTextBlock = (xPercent?: number, yPercent?: number) => {
    const existing = canvasBlocks(content);
    const width = 42;
    const x = clampPresentationX(xPercent ?? 12, width) ?? 12;
    const y = clampPresentationY(yPercent ?? 10) ?? 10;
    const source = freeLayout
      ? canvasTextSource(EMPTY_CANVAS_PARAGRAPH, { width, align: richAlignForLeft(x, width), x, y, z: Math.max(0, ...existing.map((block) => block.presentation.z ?? 0)) + 1 })
      : EMPTY_CANVAS_PARAGRAPH;
    const markerIndex = freeLayout ? content.indexOf(CANVAS_FREE_LAYOUT_MARKER) : -1;
    const base = (markerIndex === -1 ? content : content.slice(0, markerIndex)).replace(/\s+$/, "");
    const separator = base ? "\n\n" : "";
    const start = base.length + separator.length;
    const suffix = markerIndex === -1 ? "" : `\n\n${CANVAS_FREE_LAYOUT_MARKER}`;
    const nextContent = `${base}${separator}${source}${suffix}`;
    setContent(nextContent);
    markDraft({ content: nextContent });
    setEditorSelection({ start, end: start + source.length, titleFocused: false });
    setPendingCanvasFocus({ start, cursor: 0 });
    requestAnimationFrame(() => canvasRef.current?.querySelector<HTMLElement>(`[data-block-start="${start}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
  };

  const editorContext = useMemo(() => editorContextFor(content, editorSelection.start, editorSelection.end, editorSelection.titleFocused), [content, editorSelection]);
  const canvasLayers = useMemo<LayerEntry[]>(() => {
    const multiSelected = selectedStarts.length > 0;
    return canvasBlocks(content)
      .map((block, index) => {
        const label = block.kind === "image"
          ? block.image?.alt || "Artwork"
          : block.kind === "table"
            ? block.tableOptions?.caption || "Data table"
            : block.kind === "chart"
              ? block.chart?.title || "Chart"
              : block.kind === "callout"
                ? block.calloutTitle || "Callout"
                : block.display.replace(/\u200B/g, "").replace(/\s+/g, " ").trim().slice(0, 42) || "Empty text frame";
        return {
          key: `${block.start}-${block.kind}`,
          start: block.start,
          end: block.end,
          label,
          kind: block.kind,
          z: block.presentation.z ?? index,
          selected: multiSelected ? selectedStarts.includes(block.start) : editorSelection.start <= block.end && editorSelection.end >= block.start,
          canReorder: freeLayout,
        };
      })
      .sort((left, right) => freeLayout ? right.z - left.z : left.start - right.start);
  }, [content, freeLayout, editorSelection.end, editorSelection.start, selectedStarts]);
  const selectedTextBlock = useMemo(() => canvasBlocks(content).find((block) => block.kind === "text" && block.start <= editorSelection.start && block.end >= editorSelection.start) ?? null, [content, editorSelection.start]);
  const focusSelectedText = () => {
    const preview = canvasRef.current?.querySelector<HTMLElement>(".books-canvas-text-block.selected .books-canvas-text-preview");
    preview?.click();
  };
  const applyInlineFormat = (prefix: string, suffix = "") => {
    const editor = editorRef.current;
    const editingSelectedBlock = Boolean(editor?.isConnected && editor.isContentEditable && selectedTextBlock && activeEditorMapRef.current.sourceStart === selectedTextBlock.start);
    if (selectedTextBlock && (prefix === "> " || prefix === "- " || prefix === "1. " || prefix === "`")) {
      editor?.blur();
      const presentation = selectedTextBlock.presentation;
      if (prefix === "> ") {
        replaceContentRange(selectedTextBlock.start, selectedTextBlock.end, restyleCanvasTextSource(selectedTextBlock.source, "quote", presentation));
        return;
      }
      if (prefix === "`") {
        const code = selectedTextBlock.display.replace(/^`+|`+$/g, "");
        replaceContentRange(selectedTextBlock.start, selectedTextBlock.end, canvasTextSource(`\`${code}\``, presentation));
        return;
      }
      const lines = selectedTextBlock.display.split(/\r?\n/);
      const alreadyListed = lines.every((line) => /^\s*(?:[-*+]\s+|\d+[.)]\s+)/.test(line));
      const nextLines = alreadyListed
        ? lines.map((line) => line.replace(/^\s*(?:[-*+]\s+|\d+[.)]\s+)/, ""))
        : lines.map((line) => `${prefix}${line.replace(/^\s*(?:[-*+]\s+|\d+[.)]\s+)/, "")}`);
      replaceContentRange(selectedTextBlock.start, selectedTextBlock.end, canvasTextSource(nextLines.join("\n"), presentation));
      return;
    }
    if (editingSelectedBlock && editor) {
      if (prefix === "`" && suffix === "`") {
        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0 && !selection.isCollapsed && editor.contains(selection.anchorNode) && editor.contains(selection.focusNode)) {
          const range = selection.getRangeAt(0);
          const code = document.createElement("code");
          code.appendChild(range.extractContents());
          range.insertNode(code);
          range.selectNodeContents(code);
          selection.removeAllRanges();
          selection.addRange(range);
          editor.dispatchEvent(new Event("input", { bubbles: true }));
          return;
        }
      }
      const command = prefix === "**" ? "bold" : prefix === "*" ? "italic" : prefix === "++" ? "underline" : prefix === "~~" ? "strikeThrough" : null;
      if (command) {
        document.execCommand("styleWithCSS", false, "false");
        document.execCommand(command, false);
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        return;
      }
      if (prefix === "[") {
        const url = window.prompt("Link URL", "https://");
        if (url) {
          document.execCommand("styleWithCSS", false, "false");
          document.execCommand("createLink", false, url);
          editor.dispatchEvent(new Event("input", { bubbles: true }));
        }
        return;
      }
      editor.blur();
    }
    if (!selectedTextBlock) return;
    const nextSource = restyleCanvasTextSource(`${prefix}${selectedTextBlock.display}${suffix}`, selectedTextBlock.role ?? "paragraph", selectedTextBlock.presentation);
    replaceContentRange(selectedTextBlock.start, selectedTextBlock.end, nextSource);
    setEditorSelection({ start: selectedTextBlock.start, end: selectedTextBlock.start + nextSource.length, titleFocused: false });
  };

  const insertImageFile = async (file: File) => {
    try {
      const image = await readBookImageFile(file);
      const saved = await saveCoverImageAsset(image);
      insertAsset(`${imageMarkdownFromAsset(saved ?? image)}\n`);
      if (!saved) notify("info", "Image placed without a library copy", "The library may be full or storage unavailable. The placed image is still embedded in this section.");
    } catch (error) {
      notify("error", "Image could not be added", String(error));
    }
  };

  const onEditorDragOver = (event: React.DragEvent<HTMLElement>) => {
    if (Array.from(event.dataTransfer.types).includes("application/x-note-me-artwork") || Array.from(event.dataTransfer.files).some((file) => file.type.startsWith("image/"))) event.preventDefault();
  };

  const onEditorDrop = (event: React.DragEvent<HTMLElement>) => {
    const artwork = event.dataTransfer.getData("application/x-note-me-artwork");
    if (artwork) {
      event.preventDefault();
      insertAsset(artwork);
      return;
    }
    const file = Array.from(event.dataTransfer.files).find((item) => item.type.startsWith("image/"));
    if (!file) return;
    event.preventDefault();
    void insertImageFile(file);
  };

  const onEditorPaste = (event: React.ClipboardEvent<HTMLElement>) => {
    const file = Array.from(event.clipboardData.files).find((item) => item.type.startsWith("image/"));
    if (!file) return;
    event.preventDefault();
    void insertImageFile(file);
  };

  const focusFindMatch = (index: number) => {
    const match = findMatches[index];
    if (!match) return;
    const block = canvasBlocks(content).find((item) => item.start === match.blockStart);
    if (block) setEditorSelection({ start: block.start, end: block.end, titleFocused: false });
  };

  const moveFindMatch = (direction: -1 | 1) => {
    if (!findMatches.length) return;
    const index = (activeFindIndex + direction + findMatches.length) % findMatches.length;
    setFindIndex(index);
    focusFindMatch(index);
  };

  useEffect(() => {
    if (!findOpen) return;
    const frame = requestAnimationFrame(() => {
      canvasRef.current?.querySelector<HTMLElement>('[data-manuscript-find-current="true"]')?.scrollIntoView({ block: "center", inline: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [findOpen, findMatches, activeFindIndex]);

  const closeFind = () => {
    setFindOpen(false);
    setReplaceMessage("");
    const match = findMatches[activeFindIndex];
    const block = canvasBlocks(content).find((item) => item.kind === "text" && (match
      ? item.start === match.blockStart
      : selectionRef.current.start >= item.start && selectionRef.current.start <= item.end));
    if (block) {
      setEditorSelection({ start: block.start, end: block.end, titleFocused: false });
    }
    requestAnimationFrame(() => {
      const preview = block && canvasRef.current?.querySelector<HTMLElement>(`[data-block-start="${block.start}"] .books-canvas-text-preview`);
      const target = preview || (editorRef.current?.isConnected ? editorRef.current : findButtonRef.current);
      target?.focus();
    });
  };

  const openFind = (withReplace = false) => {
    setFindOpen(true);
    setReplaceMessage("");
    if (withReplace) setReplaceOpen(true);
    requestAnimationFrame(() => requestAnimationFrame(() => (withReplace ? replaceInputRef.current : findInputRef.current)?.focus()));
  };

  const toggleReplace = () => {
    setReplaceOpen((value) => {
      if (!value) requestAnimationFrame(() => replaceInputRef.current?.focus());
      return !value;
    });
  };

  const replaceMatches = (all = false) => {
    const result = replaceManuscriptText(content, findQuery, replaceQuery, findOptions, all ? undefined : activeFindIndex);
    if (!result.count) return;
    if (result.content !== content) {
      flushHistory();
      contentRef.current = result.content;
      setContent(result.content);
      markDraft({ content: result.content });
      selectedStartsRef.current = [];
      setSelectedStarts([]);
      selectionRef.current = { start: 0, end: 0, titleFocused: false };
      setEditorSelection(selectionRef.current);
      commitHistory();
    }
    setFindIndex(result.nextIndex);
    setReplaceMessage(`Replaced ${result.count} ${result.count === 1 ? "match" : "matches"}.`);
  };

  const startSprint = () => {
    const remaining = sprintMinutes * 60000;
    sprintStartWordsRef.current = currentManuscriptWords;
    setSprintStartWords(currentManuscriptWords);
    setSprintRemaining(remaining);
    setSprintEndsAt(Date.now() + remaining);
    setSprintFinished(false);
    setSprintOpen(false);
  };

  const resumeSprint = () => {
    const remaining = sprintRemaining && sprintRemaining > 0 ? sprintRemaining : sprintMinutes * 60000;
    setSprintRemaining(remaining);
    setSprintEndsAt(Date.now() + remaining);
  };

  const pauseSprint = () => {
    if (sprintEndsAt === null) return;
    setSprintRemaining(Math.max(0, sprintEndsAt - Date.now()));
    setSprintEndsAt(null);
  };

  const resetSprint = () => {
    setSprintEndsAt(null);
    setSprintRemaining(null);
    setSprintStartWords(currentManuscriptWords);
    setSprintFinished(false);
  };

  useEffect(() => {
    const onOpenFind = () => openFind();
    const onWindowKeyDown = (event: KeyboardEvent) => {
      const modifier = event.metaKey || event.ctrlKey;
      const findKey = event.code === "KeyF" || event.key.toLowerCase() === "f";
      if (modifier && event.shiftKey && !event.altKey && findKey) {
        event.preventDefault();
        setNavigatorMode("search"); setNavigatorOpen(true);
      } else if (modifier && event.altKey && findKey) {
        event.preventDefault();
        openFind(true);
      } else if (modifier && findKey) {
        event.preventDefault();
        openFind();
      } else if (event.key === "Escape" && findOpen) {
        event.preventDefault();
        closeFind();
      } else if (event.key === "Escape" && sprintOpen) {
        event.preventDefault();
        setSprintOpen(false);
      }
    };
    window.addEventListener("open-find", onOpenFind);
    window.addEventListener("keydown", onWindowKeyDown);
    return () => {
      window.removeEventListener("open-find", onOpenFind);
      window.removeEventListener("keydown", onWindowKeyDown);
    };
  }, [findOpen, sprintOpen]);

  const onTitleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (freeLayout && !hideSectionTitleInCanvas && event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault();
      event.stopPropagation();
      const distance = event.shiftKey ? 5 : 1;
      persistTitlePosition(sectionTitleY + (event.key === "ArrowUp" ? -distance : distance));
      return;
    }
    if (event.key === "Enter" && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      event.stopPropagation();
      const input = event.currentTarget;
      const start = Math.max(0, input.selectionStart ?? input.value.length);
      const end = Math.max(start, input.selectionEnd ?? start);
      const nextTitle = `${input.value.slice(0, start)}\n${input.value.slice(end)}`;
      const cursor = start + 1;
      setTitle(nextTitle);
      setEditorSelection({ start: cursor, end: cursor, titleFocused: true });
      markDraft({ title: nextTitle });
      requestAnimationFrame(() => {
        if (titleInputRef.current !== input) return;
        input.setSelectionRange(cursor, cursor);
      });
      return;
    }
    if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (["z", "y", "s"].includes(key)) { onEditorKeyDown(event); return; }
    const style = titleStyleForLayout(bookLayoutRef.current);
    const patch: Partial<BookTextStyle> | null = key === "b" ? { fontWeight: style.fontWeight >= 600 ? 400 : 700 }
      : key === "i" ? { fontStyle: style.fontStyle === "italic" ? "normal" : "italic" }
      : key === "u" ? { underline: !style.underline } : null;
    if (!patch) return;
    event.preventDefault();
    event.stopPropagation();
    changeLayout((current) => patchTitleStyle(current, patch));
  };

  const onEditorKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    const modifier = event.metaKey || event.ctrlKey;
    if (modifier && !event.altKey && event.key.toLowerCase() === "z") {
      event.preventDefault();
      event.stopPropagation();
      if (event.shiftKey) redo();
      else undo();
      return;
    }
    if (modifier && !event.altKey && event.key.toLowerCase() === "y") {
      event.preventDefault();
      event.stopPropagation();
      redo();
      return;
    }
    if (modifier && event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault();
      navigateFromToolbar(() => onNavigateSection(event.key === "ArrowUp" ? -1 : 1));
      return;
    }
    if (modifier && event.altKey) {
      const role = ({ Digit0: "paragraph", Digit1: "heading1", Digit2: "heading2", Digit3: "heading3", KeyQ: "quote" } as Record<string, BookTextRole>)[event.code];
      const block = role ? textBlockAtSelection() : null;
      if (role && block) {
        event.preventDefault();
        event.stopPropagation();
        restyleCanvasTextBlock(block, role);
        return;
      }
    }
    if (modifier && event.key.toLowerCase() === "s") {
      event.preventDefault();
      void saveNow();
      return;
    }
    if (modifier && event.key.toLowerCase() === "b") { event.preventDefault(); applyInlineFormat("**", "**"); return; }
    if (modifier && event.key.toLowerCase() === "i") { event.preventDefault(); applyInlineFormat("*", "*"); return; }
    if (modifier && event.key.toLowerCase() === "u") { event.preventDefault(); applyInlineFormat("++", "++"); return; }
    if (modifier && event.shiftKey && event.key.toLowerCase() === "x") { event.preventDefault(); applyInlineFormat("~~", "~~"); return; }
    const editor = editorRef.current;
    if (event.key === "Enter" && editor instanceof HTMLTextAreaElement && editorSelection.start === editorSelection.end) {
      const cursor = editorSelection.start;
      const lineStart = content.lastIndexOf("\n", cursor - 1) + 1;
      const line = content.slice(lineStart, cursor);
      const listMarker = /^(\s*(?:[-*+]\s+|\d+[.)]\s+))/.exec(line);
      if (listMarker && line.slice(listMarker[0].length).trim()) {
        event.preventDefault();
        const marker = listMarker[1].replace(/\s+$/, " ");
        replaceSelection(`\n${marker}`, `\n${marker}`.length, `\n${marker}`.length);
        return;
      }
    }
    if (event.key === "Tab") {
      event.preventDefault();
      if (editorRef.current?.isContentEditable) {
        document.execCommand("insertText", false, "  ");
        editorRef.current.dispatchEvent(new Event("input", { bubbles: true }));
      } else {
        replaceSelection("  ", 2, 2);
      }
    }
  };

  async function saveNow() {
    if (!activeChapter || saveState === "saved") return;
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    const version = draftVersionRef.current;
    setSaveState("saving");
    try {
      await updateChapter(activeChapter.id, title.trim() || "Untitled chapter", content, activeChapter.chapter_kind, activeChapter.toc_include, activeChapter.toc_heading_exclusions);
      if (draftVersionRef.current === version && draftRef.current.id === activeChapter.id) {
        draftRef.current.dirty = false;
        setSaveState("saved");
      }
      if (draftRef.current.id === activeChapter.id) void createChapterSnapshot("manual", title.trim() || "Untitled chapter", content);
    } catch (error) {
      if (draftRef.current.id === activeChapter.id) setSaveState("dirty");
      notify("error", "Chapter could not be saved", String(error));
    }
  }

  if (!activeChapter) {
    return (
      <div className="books-empty-editor">
        <BookOpen size={30} />
        <h2>Your manuscript is ready.</h2>
        <p>Create a chapter to begin the first page.</p>
        <button className="books-primary-action" onClick={onNewChapter}><Plus size={15} /> Add chapter</button>
      </div>
    );
  }

  if (activeChapter.chapter_kind === "contents_page") return <BooksGeneratedContents book={book} chapters={navigationChapters} style={manuscriptStyle(book)} onSettings={() => onOpenContents?.()} onNumbering={() => navigateFromToolbar(onOpenSettings)} onOpenChapter={(id) => navigateFromToolbar(() => onOpenChapter(id))} onNavigate={(direction) => navigateFromToolbar(() => onNavigateSection(direction))} />;

  const chapterWords = wordCount(content);
  const totalWords = currentManuscriptWords;
  const wordGoal = Math.max(1, book.word_goal || 50000);
  const openingSpread = inspectorLayout.pageComposition === "opening-spread";
  const paginationRole = chapterIsOpeningPage(activeChapter.chapter_kind)
      ? "title"
      : chapterPageBand(activeChapter) === "story" ? "chapter" : "matter";
  const activeChapterIndex = chapters.findIndex((chapter) => chapter.id === activeChapter.id);
  const activeBand = chapterPageBand(activeChapter);
  const activeSectionKey = layoutSectionKey(activeBand, activeChapter.id);
  const activeChrome = bookChromeValues(book, inspectorLayout, activeSectionKey, chapterTitleHeading({ ...activeChapter, title }, activeChapterIndex, chapters), activeBand, chapterBandOrdinal(chapters, activeChapterIndex), activePageSection?.numbering?.first ?? null);
  const showCanvasChrome = activeChrome.header.some(Boolean) || activeChrome.footer.some(Boolean);
  const canvasBook = { ...book, layout_json: serializeBookLayout(inspectorLayout) };
  const spreadHeight = trimHeight / trimWidth * CANVAS_PAGE_WIDTH;
  const pageFrameWidth = CANVAS_PAGE_WIDTH * (openingSpread ? 2 : 1) + (showRulers ? 20 : 0);
  const pageSurfaceStyle = {
    aspectRatio: bookTrimAspectRatio(book.trim_size || "6x9"),
    minHeight: `${spreadHeight}px`,
    "--book-trim-width": `${trimWidth}`,
    "--book-trim-aspect": bookTrimAspectRatio(book.trim_size || "6x9"),
    "--page-inch": `${CANVAS_PAGE_WIDTH / Math.max(0.2, trimWidth)}px`,
    "--page-pattern-color": inspectorLayout.pagePatternColor,
    "--page-pattern-step": `calc(var(--page-inch) * ${inspectorLayout.pagePatternSpacing})`,
    "--baseline-color": inspectorLayout.baselineGrid.color,
    "--baseline-step": `calc(var(--page-inch) * ${inspectorLayout.baselineGrid.spacing})`,
    "--bleed-left": `${pagePadding.left}px`,
    "--bleed-right": `${pagePadding.right}px`,
  } as CSSProperties;
  const flowPageStyle = {
    ...pageSurfaceStyle,
    height: `${spreadHeight}px`,
    flex: "0 0 auto",
  } as CSSProperties;
  const spreadContentStyle = {
    minHeight: `${spreadHeight}px`,
    "--spread-gutter": "34px",
    "--spread-page-pad-top": `${Math.max(22, Math.min(240, inspectorLayout.pageMargins.top * CANVAS_PAGE_WIDTH / Math.max(0.2, trimWidth)))}px`,
    "--spread-page-pad-right": `${Math.max(22, Math.min(240, inspectorLayout.pageMargins.right * CANVAS_PAGE_WIDTH / Math.max(0.2, trimWidth)))}px`,
    "--spread-page-pad-bottom": `${Math.max(26, Math.min(240, inspectorLayout.pageMargins.bottom * CANVAS_PAGE_WIDTH / Math.max(0.2, trimWidth)))}px`,
    "--spread-page-pad-left": `${Math.max(22, Math.min(240, inspectorLayout.pageMargins.left * CANVAS_PAGE_WIDTH / Math.max(0.2, trimWidth)))}px`,
  } as CSSProperties;
  const handlePagePointerDown = (event: React.PointerEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (!target.closest("[data-canvas-block], input, textarea, button, select, .books-chapter-heading-row")) {
      setEditorSelection({ start: -1, end: -1, titleFocused: false });
      setSelectedStarts([]);
    }
  };
  const beginTitleMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!freeLayout || event.button !== 0 || !activeChapter) return;
    const page = pageSheetRef.current;
    const canvas = canvasRef.current?.querySelector<HTMLElement>(".books-manuscript-canvas");
    const canvasWidth = canvas?.getBoundingClientRect().width ?? page?.getBoundingClientRect().width ?? 0;
    if (!page || canvasWidth <= 0) return;
    event.preventDefault();
    event.stopPropagation();
    const startClientY = event.clientY;
    const startY = sectionTitleY;
    let nextY = startY;
    const cleanup = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      document.body.classList.remove("books-canvas-pointer-dragging");
    };
    const onPointerMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== event.pointerId) return;
      if (Math.abs(moveEvent.clientY - startClientY) < 2 && nextY === startY) return;
      moveEvent.preventDefault();
      nextY = clampPresentationY(startY + ((moveEvent.clientY - startClientY) / canvasWidth) * 100) ?? startY;
      setTitlePositionOverride(nextY);
      document.body.classList.add("books-canvas-pointer-dragging");
    };
    const onPointerUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== event.pointerId) return;
      cleanup();
      if (nextY === startY) return;
      persistTitlePosition(nextY);
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp, { once: true });
    window.addEventListener("pointercancel", onPointerUp, { once: true });
  };
  const handlePageContextMenu = (event: React.MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("[data-canvas-block], input, textarea, button, select, .books-chapter-heading-row")) return;
    openCanvasMenu(event, null);
  };
  const handlePageDoubleClick = (event: React.MouseEvent<HTMLElement>) => {
    if (!freeLayout) return;
    const target = event.target as HTMLElement;
    if (target.closest("[data-canvas-block], input, textarea, button, select, .books-chapter-heading-row")) return;
    const canvas = canvasRef.current?.querySelector<HTMLElement>(".books-manuscript-canvas");
    const rect = canvas?.getBoundingClientRect();
    if (!rect) return;
    const width = 42;
    const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 100 - width / 2;
    const y = ((event.clientY - rect.top) / Math.max(1, rect.width)) * 100 - 2;
    addTextBlock(x, y);
  };
  const beginTitleResize = (event: React.PointerEvent<HTMLButtonElement>, direction: ResizeDirection) => {
    event.preventDefault();
    event.stopPropagation();
    const frame = event.currentTarget.closest<HTMLElement>(".books-title-frame");
    const row = frame?.parentElement;
    if (!frame || !row || !activeChapter) return;
    const contentWidth = Math.max(1, row.getBoundingClientRect().width);
    const initial = { ...titleFrame, y: sectionTitleY, height: frame.getBoundingClientRect().height / contentWidth * 100 };
    const origin = { x: event.clientX, y: event.clientY };
    const previous = sectionLayoutRef.current;
    let next = initial;
    flushHistory();
    const cleanup = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key);
      window.removeEventListener("blur", cancel);
    };
    const cancel = () => { cleanup(); setTitleFrameOverride(null); setTitlePositionOverride(null); };
    const key = (keyEvent: KeyboardEvent) => { if (keyEvent.key === "Escape") { keyEvent.preventDefault(); cancel(); } };
    const move = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== event.pointerId) return;
      next = resizePageFrame(initial, direction, (moveEvent.clientX - origin.x) / contentWidth * 100, (moveEvent.clientY - origin.y) / contentWidth * 100, !moveEvent.altKey);
      setTitleFrameOverride({ x: next.x, width: next.width, ...(direction === "w" || direction === "e" ? { height: titleFrame.height } : { height: next.height }) });
      if (freeLayout) setTitlePositionOverride(next.y);
    };
    const finish = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== event.pointerId) return;
      cleanup();
      if (next === initial) return;
      let json = setSectionTitleFrame(previous, { x: next.x, width: next.width, ...(direction === "w" || direction === "e" ? { height: titleFrame.height } : { height: next.height }) });
      if (freeLayout) json = setSectionTitlePositionY(json, next.y);
      sectionLayoutRef.current = json;
      void updateChapterLayout(activeChapter.id, json).then(() => commitHistory()).catch((error) => {
        sectionLayoutRef.current = previous;
        setTitleFrameOverride(null); setTitlePositionOverride(null);
        notify("error", "Title frame could not be saved", String(error));
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key);
    window.addEventListener("blur", cancel);
  };
  const sectionTitleRow = (movable = false) => <div className={`books-chapter-heading-row ${activeChapter.chapter_kind === "half_title" ? "half-title" : ""} ${chapterOpener?.enabled ? "chapter-opener-title" : ""} ${movable && !hideSectionTitleInCanvas ? "movable" : ""} ${hideSectionTitleInCanvas ? "books-chapter-heading-hidden" : ""} ${textStyleClasses(openerTitleStyle)}`} style={{ ...textStyleVars(openerTitleStyle), ...(movable && !hideSectionTitleInCanvas ? { top: `calc(var(--page-pad-top) + ${sectionTitleY}cqw)` } : {}) }}>
    {chapterOpener?.enabled && chapterOpener.showLabel && !hideSectionTitleInCanvas && <span className="books-chapter-opener-label">{chapterDisplayLabel(activeChapter, activeChapterIndex, chapters)}</span>}
    <div className={`books-title-frame ${editorSelection.titleFocused ? "selected" : ""}`} style={{ width: `${titleFrame.width}%`, marginLeft: `${titleFrame.x}%`, ...(titleFrame.height === undefined ? {} : { minHeight: `${titleFrame.height}cqw` }) }}>
    {movable && !hideSectionTitleInCanvas && <CanvasMoveHandle label="section title" onMoveStart={beginTitleMove} />}
    <textarea ref={titleInputRef} rows={1} className="books-chapter-title-input books-canvas-text" value={title} onKeyDown={onTitleKeyDown} onFocus={() => { setSelectedStarts([]); setEditorSelection({ start: 0, end: title.length, titleFocused: true }); }} onChange={(event) => { const value = event.target.value; setTitle(value); setEditorSelection({ start: 0, end: value.length, titleFocused: true }); markDraft({ title: value }); }} placeholder="Section title" aria-label="Section title" />
    {editorSelection.titleFocused && !hideSectionTitleInCanvas && <CanvasResizeHandles label="section title" full onResizeStart={beginTitleResize} />}
    </div>
    {chapterOpener?.enabled && chapterOpener.showOrnament && !hideSectionTitleInCanvas && <span className="books-chapter-opener-ornament" aria-hidden="true">❧</span>}
  </div>;
  const flowPagePrelude = <>
    {showCanvasChrome && activeChapter.chapter_kind !== "half_title" && <div className="books-page-chrome books-canvas-page-chrome" contentEditable={false} aria-hidden="true">
      {activeChrome.header.some(Boolean) && <div className="books-page-chrome-row header">{activeChrome.header.map((slot, index) => <span key={`flow-header-${index}`}>{slot}</span>)}</div>}
      {activeChrome.footer.some(Boolean) && <div className="books-page-chrome-row footer">{activeChrome.footer.map((slot, index) => <span key={`flow-footer-${index}`}>{slot}</span>)}</div>}
    </div>}
    {sectionTitleRow()}
  </>;
  const flowPageDecor = () => showGuides ? <div className="books-page-margin-lines" aria-hidden="true"><span className="top" /><span className="right" /><span className="bottom" /><span className="left" /></div> : null;
  const manuscriptBody = (
    <div ref={canvasRef} className={!openingSpread && !freeLayout ? "books-canvas-host books-canvas-host-flow" : "books-canvas-host"}>
      <ManuscriptCanvas
        content={content}
        searchMatches={findOpen ? findMatches : undefined}
        activeFindStart={findOpen ? findMatches[activeFindIndex]?.start : undefined}
        selection={editorSelection}
        selectedStarts={selectedStarts}
        paginationRole={paginationRole}
        paginationSectionId={`chapter:${activeChapter.id}`}
        typography={inspectorLayout.typography}
        paragraphStyles={inspectorLayout.paragraphStyles}
        freeLayout={freeLayout}
        hideEmptyFallback={activeChapter.chapter_kind === "half_title"}
        spread={openingSpread}
        flowPageHeight={!openingSpread && !freeLayout ? spreadHeight : undefined}
        flowPageStyle={flowPageStyle}
        flowPageClassName={`books-page-sheet paper-${inspectorLayout.pagePattern} ${showGuides ? "show-guides" : ""} ${inspectorLayout.baselineGrid.enabled ? "show-baseline-grid" : ""} ${inspectorLayout.freeMargins ? "free-margins" : ""}`}
        flowPagePrelude={flowPagePrelude}
        flowPageDecor={flowPageDecor}
        flowPageRef={pageSheetRef}
        flowPagePointerDown={handlePagePointerDown}
        flowPageContextMenu={handlePageContextMenu}
        freeMargins={inspectorLayout.freeMargins}
        bleedLeft={bleedLeftPercent}
        bleedWidth={bleedWidthPercent}
        onSelectVisual={selectCanvasBlock}
        onTextChange={updateCanvasText}
        onTextSelection={syncCanvasSelection}
        onEditorKeyDown={onEditorKeyDown}
        onEditorDragOver={onEditorDragOver}
        onEditorDrop={onEditorDrop}
        onEditorPaste={onEditorPaste}
        onResizeStart={startCanvasResize}
        onDeleteBlock={(block) => confirmDeleteCanvasRange(block.start, block.end)}
        onInsertArtwork={insertAsset}
        onChangePresentation={changeCanvasPresentation}
        onMoveRange={moveCanvasRange}
        onMoveBlocks={moveCanvasBlocks}
        onPlaceBlock={placeCanvasBlock}
        onParagraphBreak={breakCanvasParagraph}
        onContextMenu={openCanvasMenu}
        onFlowPageBreaksChange={setFlowPageBreaks}
        focusRequest={pendingCanvasFocus}
        onFocusHandled={() => setPendingCanvasFocus(null)}
        resizing={canvasResize}
      />
    </div>
  );
  return (
    <>
    <ManuscriptNavigator open={navigatorOpen} mode={navigatorMode} onModeChange={setNavigatorMode} chapters={navigationChapters} activeChapterId={activeChapter.id} onOpen={(id, destination) => leaveEditor(() => onOpenChapter(id, destination))} onPlan={() => leaveEditor(onOpenPlan)} onExport={() => leaveEditor(onOpenExport)} onClose={() => setNavigatorOpen(false)} />
    <div className={`books-editor-screen ${focusMode ? "focus-mode" : ""}`} style={manuscriptStyle(canvasBook)}>
      <div className="books-editor-toolbar">
          <div className="books-editor-context"><span>{chapterDisplayLabel(activeChapter, chapters.findIndex((chapter) => chapter.id === activeChapter.id), chapters)}</span><ChevronRight size={13} /><strong>{title || "Untitled chapter"}</strong></div>
        <div className="books-editor-actions">
           <ChapterWorkflowPopover key={activeChapter.id} chapter={activeChapter} />
           <span className={`books-save-state ${saveState}`} aria-live="polite">{saveState === "saving" ? "Saving…" : saveState === "dirty" ? "Unsaved changes" : "Saved locally"}</span>
            <div className="books-undo-group" role="group" aria-label="Editing history">
              <button className="books-quiet-button" onClick={undo} disabled={!undoState.canUndo} title="Undo (⌘Z)" aria-label="Undo"><Undo2 size={15} /></button>
              <button className="books-quiet-button" onClick={redo} disabled={!undoState.canRedo} title="Redo (⌘⇧Z)" aria-label="Redo"><Redo2 size={15} /></button>
            </div>
            <button className="books-outline-button" onClick={() => { setNavigatorMode("sections"); setNavigatorOpen(true); }} title="Navigate manuscript; find in book (Ctrl/Cmd+Shift+F)" aria-haspopup="dialog"><ListTree size={14} /> Navigate</button>
            <button ref={findButtonRef} className="books-quiet-button" onClick={() => openFind()} title="Find in section (Ctrl/Cmd+F)" aria-label="Find in section"><Search size={15} /></button>
            <button className={`books-quiet-button ${inspectorOpen ? "active" : ""}`} onClick={() => setInspectorOpen((value) => !value)} title={inspectorOpen ? "Hide contextual tools" : "Show contextual tools"} aria-label={inspectorOpen ? "Hide contextual tools" : "Show contextual tools"} aria-pressed={inspectorOpen}>{inspectorOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}</button>
            <button className={`books-quiet-button ${focusMode ? "active" : ""}`} onClick={() => onFocusModeChange(!focusMode)} title={focusMode ? "Exit focus mode" : "Enter focus mode"} aria-label={focusMode ? "Exit focus mode" : "Enter focus mode"} aria-pressed={focusMode}><WandSparkles size={15} /></button>
          <button className="books-outline-button" onClick={() => void saveNow()} disabled={saveState !== "dirty"} title="Save chapter and keep a checkpoint (⌘S)"><Save size={13} /> Save</button>
          <button className={`books-outline-button ${historyOpen ? "active" : ""}`} onClick={() => void openHistory()} title="Version history" aria-haspopup="dialog"><History size={14} /> History</button>
           <button className="books-outline-button" onClick={() => navigateFromToolbar(onOpenOutline)} disabled={navigating}><LayoutList size={14} /> Outline</button>
           {onOpenContents && <button className="books-outline-button" onClick={onOpenContents} title="Customize generated contents"><ListTree size={14} /> Contents</button>}
           <span className={`book-status-pill ${book.status}`}>{book.status.replace("revising", "in revision")}</span>
           <button className="books-quiet-button" onClick={() => navigateFromToolbar(onOpenSettings)} disabled={navigating} title="Book settings" aria-label="Book settings"><Settings2 size={15} /></button>
         </div>
      </div>
       <div className="books-editor-workspace">
         <div className="books-writing-column">
            <ScrollableBar className="books-writing-topline" ariaLabel="Section controls">
              <div className="books-section-stepper" aria-label="Section navigation"><button onClick={() => navigateFromToolbar(() => onNavigateSection(-1))} disabled={navigating || activeChapterIndex <= 0} aria-label="Previous section" title="Previous section (⌘⌥↑)"><ArrowLeft size={12} /> Previous</button><button onClick={() => navigateFromToolbar(() => onNavigateSection(1))} disabled={navigating || activeChapterIndex < 0 || activeChapterIndex >= chapters.length - 1} aria-label="Next section" title="Next section (⌘⌥↓)">Next <ChevronRight size={12} /></button></div>
              <span className="books-doc-stats">{chapterWords.toLocaleString()} words <i>·</i> {Math.max(1, Math.ceil(chapterWords / 250))} min read</span>
              {activePageSection && <button type="button" className="books-page-estimate" onClick={() => navigateFromToolbar(onOpenPlan)} disabled={navigating} title="Open the facing-page map for this section" aria-label={`Open page map. ${activePageSection.startPage === activePageSection.endPage ? `Page ${activePageSection.startPage}` : `Pages ${activePageSection.startPage} to ${activePageSection.endPage}`} estimated`}><LayoutGrid size={12} /> {activePageSection.startPage === activePageSection.endPage ? `p. ${activePageSection.startPage}` : `pp. ${activePageSection.startPage}–${activePageSection.endPage}`} <span>est.</span></button>}
              <div className="books-sprint-control">
                <button className={`books-sprint-chip ${sprintRunning ? "running" : sprintPaused ? "paused" : sprintFinished ? "finished" : ""}`} onClick={() => setSprintOpen((value) => !value)} title="Writing sprint timer" aria-label="Writing sprint timer" aria-expanded={sprintOpen}>
                  <Timer size={12} />
                  <span>{sprintRunning || sprintPaused ? sprintClock(sprintRemaining ?? 0) : sprintFinished ? "Sprint done" : "Sprint"}</span>
                </button>
                {sprintOpen && (
                  <div className="books-sprint-popover" role="dialog" aria-label="Writing sprint">
                    <div className="books-sprint-heading"><div><strong>Writing sprint</strong><span>Focused, timed writing</span></div><button onClick={() => setSprintOpen(false)} aria-label="Close writing sprint"><X size={13} /></button></div>
                    {!(sprintRunning || sprintPaused) && (
                      <div className="books-sprint-presets" role="group" aria-label="Sprint length">
                        {SPRINT_PRESETS.map((minutes) => <button key={minutes} className={sprintMinutes === minutes ? "active" : ""} onClick={() => setSprintMinutes(minutes)}>{minutes} min</button>)}
                      </div>
                    )}
                    {sprintRunning || sprintPaused ? (
                      <div className="books-sprint-status">
                        <strong>{sprintClock(sprintRemaining ?? 0)}</strong>
                        <span>{sprintWords.toLocaleString()} words this sprint</span>
                        <div className="books-sprint-actions">
                          <button onClick={sprintRunning ? pauseSprint : resumeSprint}>{sprintRunning ? <Pause size={13} /> : <Play size={13} />} {sprintRunning ? "Pause" : "Resume"}</button>
                          <button onClick={resetSprint}><RotateCcw size={13} /> Reset</button>
                        </div>
                      </div>
                    ) : (
                      <div className="books-sprint-status">
                        {sprintFinished ? <><strong>Sprint complete</strong><span>{sprintWords.toLocaleString()} words written</span></> : <p>Choose a length and write without stopping. A gentle nudge will mark the finish.</p>}
                        <button className="books-sprint-start" onClick={startSprint}><Play size={13} /> {sprintFinished ? "Start another sprint" : "Start sprint"}</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="books-canvas-zoom topline-zoom" role="group" aria-label="Canvas zoom">
                <button onClick={() => setCanvasZoom((value) => clampCanvasZoom(value - CANVAS_ZOOM_STEP))} disabled={canvasZoom <= MIN_CANVAS_ZOOM} title="Zoom out (⌘− / Ctrl−)" aria-label="Zoom out"><ZoomOut size={13} /></button>
                <button className="books-canvas-zoom-value" onClick={() => setCanvasZoom(100)} title="Pinch or ⌘-scroll to zoom · Click to reset" aria-label={`Reset zoom. Current zoom ${canvasZoom} percent`}>{canvasZoom}%</button>
                <button onClick={() => setCanvasZoom((value) => clampCanvasZoom(value + CANVAS_ZOOM_STEP))} disabled={canvasZoom >= MAX_CANVAS_ZOOM} title="Zoom in (⌘+ / Ctrl+)" aria-label="Zoom in"><ZoomIn size={13} /></button>
                <button className="books-canvas-zoom-fit" onClick={fitCanvasToWidth} title="Fit page to width" aria-label="Fit page to width">Fit</button>
              </div>
              <button type="button" className="books-page-geometry-chip" onClick={() => { setSelectedStarts([]); setEditorSelection({ start: -1, end: -1, titleFocused: false }); setInspectorOpen(true); }} title="Open page settings" aria-label={`Page geometry: ${trimSizeLabel(book.trim_size || "6x9", measurementUnit)} trim. Top ${measurementText(inspectorLayout.pageMargins.top, measurementUnit)}, right ${measurementText(inspectorLayout.pageMargins.right, measurementUnit)}, bottom ${measurementText(inspectorLayout.pageMargins.bottom, measurementUnit)}, left ${measurementText(inspectorLayout.pageMargins.left, measurementUnit)}`}>
                <Ruler size={12} /><span><strong>{trimSizeLabel(book.trim_size || "6x9", measurementUnit)} trim</strong><small>T {measurementText(inspectorLayout.pageMargins.top, measurementUnit)} · R {measurementText(inspectorLayout.pageMargins.right, measurementUnit)} · B {measurementText(inspectorLayout.pageMargins.bottom, measurementUnit)} · L {measurementText(inspectorLayout.pageMargins.left, measurementUnit)}</small></span>
              </button>
              <button className={`design-mode-chip ${freeLayout ? "active" : ""}`} onClick={() => {
                if (!freeLayout) setFreeLayout(true);
                notify("info", "Design mode", "Drag any object to arrange it. Double-click the page to add a text box. Resize from the handles around a selection.");
              }} title="Design mode: freely arrange text boxes, artwork, charts, and images" aria-pressed={freeLayout}><Palette size={12} /> Design canvas</button>
              {hasSectionPageLayoutOverride(activeChapter.layout_json) && <button className="books-page-master-chip" onClick={() => { setSelectedStarts([]); setEditorSelection({ start: -1, end: -1, titleFocused: false }); setInspectorOpen(true); }} title="This section uses a custom page master"><LayoutTemplate size={12} /> Custom page</button>}
            </ScrollableBar>
             {findOpen && (
              <div className="books-find-bar" role="search" aria-label="Find and replace manuscript prose">
                <div className="books-find-row">
                  <Search size={14} />
                  <input ref={findInputRef} value={findQuery} onChange={(event) => { setFindQuery(event.target.value); setFindIndex(0); setReplaceMessage(""); }} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); moveFindMatch(event.shiftKey ? -1 : 1); } else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeFind(); } }} placeholder="Find in text frames…" aria-label="Find in text frames" aria-describedby="books-find-scope" />
                  <span className="books-find-count" aria-live="polite">{findQuery ? (findMatches.length ? `${activeFindIndex + 1} of ${findMatches.length}` : "No matches") : "Type to search"}</span>
                  <button onClick={() => moveFindMatch(-1)} disabled={!findMatches.length} title="Previous match" aria-label="Previous match"><ArrowUp size={13} /></button>
                  <button onClick={() => moveFindMatch(1)} disabled={!findMatches.length} title="Next match" aria-label="Next match"><ArrowDown size={13} /></button>
                  <button className={replaceOpen ? "active" : ""} onClick={toggleReplace} title="Toggle replace" aria-label="Toggle replace" aria-expanded={replaceOpen}><Replace size={13} /></button>
                  <button onClick={closeFind} title="Close find" aria-label="Close find"><X size={13} /></button>
                </div>
                <div className="books-find-options">
                  <button type="button" aria-label="Match case" aria-pressed={Boolean(findOptions.matchCase)} onClick={() => { setFindOptions((current) => ({ ...current, matchCase: !current.matchCase })); setFindIndex(0); setReplaceMessage(""); }}>Aa <span>Match case</span></button>
                  <button type="button" aria-label="Whole words" aria-pressed={Boolean(findOptions.wholeWord)} onClick={() => { setFindOptions((current) => ({ ...current, wholeWord: !current.wholeWord })); setFindIndex(0); setReplaceMessage(""); }}><TextCursorInput size={13} /> Whole words</button>
                  <span id="books-find-scope">Text frames only. Phrases must share formatting.</span>
                </div>
                {replaceOpen && (
                  <div className="books-find-row replace">
                    <Replace size={14} />
                    <input ref={replaceInputRef} value={replaceQuery} onChange={(event) => { setReplaceQuery(event.target.value); setReplaceMessage(""); }} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); replaceMatches(); } else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeFind(); } }} placeholder="Replace with…" aria-label="Replace with" />
                    <button className="books-find-text-button" onClick={() => replaceMatches()} disabled={!findMatches.length} title="Replace current match">Replace</button>
                    <button className="books-find-text-button" onClick={() => replaceMatches(true)} disabled={!findMatches.length} title="Replace every prose match in this section">Replace all</button>
                  </div>
                )}
                <span className="books-find-feedback" role="status">{replaceMessage}</span>
              </div>
            )}
              <ScrollableBar className="books-format-toolbar design-toolbar" ariaLabel="Canvas tools">
                <div className="design-tool-group" aria-label="Tools">
                  <button className="active" title="Selection tool" aria-label="Selection tool"><MousePointer2 size={14} /></button>
                  <button onClick={focusSelectedText} disabled={!selectedTextBlock} title="Type tool: edit the selected text box" aria-label="Type tool"><TextCursorInput size={14} /></button>
                </div>
                <div className="design-tool-group" aria-label="Insert objects">
                  <button onClick={() => addTextBlock()} title="Add text box — or double-click the page in Design mode" aria-label="Add text box"><Type size={15} /></button>
                  <button onClick={() => setAssetOpen((value) => !value)} title="Insert artwork" aria-label="Insert artwork" aria-expanded={assetOpen}><ImagePlus size={15} /></button>
                  <button onClick={insertTable} title="Insert table" aria-label="Insert table"><Table2 size={15} /></button>
                  <button onClick={insertChart} title="Insert chart or graph" aria-label="Insert chart or graph"><BarChart3 size={15} /></button>
                  <button onClick={insertCallout} title="Insert callout" aria-label="Insert callout"><Quote size={15} /></button>
                </div>
                <div className="design-tool-group" aria-label="Insert block">
                  <button onClick={() => insertRichBlock("---")} title="Insert scene break" aria-label="Insert scene break"><Minus size={14} /></button>
                </div>
                <div className="design-tool-group design-insert-group" aria-label="Editorial blocks">
                  <label className="design-insert-control" title="Insert a styled editorial block">
                    <Type size={14} />
                    <select aria-label="Insert editorial block" defaultValue="" onChange={(event) => { const next = EDITORIAL_INSERTS.find((item) => item.styleId === event.target.value); if (next) insertEditorialBlock(next.styleId, next.text); event.target.value = ""; }}>
                      <option value="" disabled>Editorial…</option>
                      {EDITORIAL_INSERTS.map((item) => <option key={item.styleId} value={item.styleId}>{item.label}</option>)}
                    </select>
                  </label>
                </div>
                <div className="design-tool-group books-canvas-toggles" aria-label="Canvas overlays">
                  <button className={showRulers ? "active" : ""} onClick={() => setShowRulers((value) => !value)} title={showRulers ? "Hide rulers" : "Show rulers"} aria-pressed={showRulers}><Ruler size={13} /> Rulers</button>
                  <button className={showGuides ? "active" : ""} onClick={() => setShowGuides((value) => !value)} title={showGuides ? "Hide margin guides" : "Show margin guides"} aria-pressed={showGuides}><Grid3X3 size={13} /> Guides</button>
                  <button className={inspectorLayout.baselineGrid.enabled ? "active" : ""} onClick={() => changeEffectivePageLayout((current) => ({ ...current, baselineGrid: { ...current.baselineGrid, enabled: !current.baselineGrid.enabled } }))} title={inspectorLayout.baselineGrid.enabled ? "Hide the baseline grid" : "Show the baseline grid"} aria-pressed={inspectorLayout.baselineGrid.enabled}><Baseline size={13} /> Baseline</button>
                  <button className={inspectorLayout.freeMargins ? "active" : ""} onClick={() => changeEffectivePageLayout((current) => ({ ...current, freeMargins: !current.freeMargins }))} title={inspectorLayout.freeMargins ? "Lock elements back inside the margins" : "Free margins: allow full-bleed text and artwork"} aria-pressed={inspectorLayout.freeMargins}>{inspectorLayout.freeMargins ? <Unlock size={13} /> : <Lock size={13} />} Margins</button>
                </div>
                <div className="design-tool-group books-canvas-diagnostics" aria-label="Manuscript diagnostics">
                  <button onClick={openPageGapDiagnosis} title="Diagnose page gap" aria-label="Diagnose page gap"><Search size={13} /> Gap</button>
                  {emptyObjectCandidates.length > 0 && <button onClick={openEmptyObjectReview} title={`Review ${emptyObjectCandidates.length} empty ${emptyObjectCandidates.length === 1 ? "object" : "objects"}`} aria-label="Review empty objects"><Trash2 size={13} /> Empty {emptyObjectCandidates.length}</button>}
                </div>
                <div className="design-toolbar-end">
                  <div className="books-layout-switch" role="group" aria-label="Canvas layout mode">
                    <button className={!freeLayout ? "active" : ""} onClick={() => setFreeLayout(false)} aria-pressed={!freeLayout} title="Flow text blocks in document order"><Rows3 size={12} /> Flow</button>
                    <button className={freeLayout ? "active" : ""} onClick={() => setFreeLayout(true)} aria-pressed={freeLayout} title="Arrange text boxes and objects freely on the artboard"><Move size={12} /> Free</button>
                  </div>
                  <button className="books-page-settings-button" onClick={() => { setSelectedStarts([]); setEditorSelection({ start: -1, end: -1, titleFocused: false }); setInspectorOpen(true); }} title="Page background and document design" aria-label="Page settings"><PaintBucket size={12} /> Page</button>
                </div>
              </ScrollableBar>
            {assetOpen && <BooksAssetDrawer onClose={() => { setAssetOpen(false); setArtworkReplaceTarget(null); }} onInsert={insertAsset} replacing={Boolean(artworkReplaceTarget)} />}
             <div className="books-page-editor" ref={pageEditorRef}>
                <div className="books-page-zoom-shell" style={{ width: frameSize.width * (canvasZoom / 100), height: frameSize.height * (canvasZoom / 100) }}>
                <div ref={pageFrameRef} className={`books-page-frame ${showRulers ? "with-rulers" : ""} ${openingSpread ? "opening-spread-frame" : ""}`} style={{ width: pageFrameWidth, transform: `scale(${canvasZoom / 100})`, transformOrigin: "top left" }}>
                  {showRulers && <CanvasRulers trimWidth={openingSpread ? trimWidth * 2 : trimWidth} trimHeight={trimHeight} />}
                  {openingSpread ? (
                    <div className="books-page-spread" style={{ minHeight: `${spreadHeight}px` }} role="group" aria-label="Opening spread editing canvas" onPointerDown={handlePagePointerDown} onContextMenu={handlePageContextMenu} onDoubleClick={handlePageDoubleClick}>
                      <div className="books-page-spread-pages" aria-hidden="true">
                        {(["left", "right"] as const).map((side) => <div key={side} ref={side === "left" ? pageSheetRef : undefined} className={`books-page-sheet books-page-spread-page ${side} paper-${inspectorLayout.pagePattern} ${showGuides ? "show-guides" : ""} ${inspectorLayout.baselineGrid.enabled ? "show-baseline-grid" : ""} ${inspectorLayout.freeMargins ? "free-margins" : ""} opening-spread`} style={pageSurfaceStyle}>
                          {showGuides && <div className="books-page-margin-lines" aria-hidden="true"><span className="top" /><span className="right" /><span className="bottom" /><span className="left" /></div>}
                        </div>)}
                        <div className="books-page-spread-gutter" />
                      </div>
                      <div className="books-page-spread-content" style={spreadContentStyle}>
                        <div className="books-page-composition-note" contentEditable={false} aria-label="Opening spread composition"><BookOpen size={13} /><span><strong>Opening spread</strong><small>Two-page editing canvas · reserved as a facing-page unit in the Page map</small></span></div>
                        {showCanvasChrome && activeChapter.chapter_kind !== "half_title" && <div className="books-page-chrome books-canvas-page-chrome" contentEditable={false} aria-hidden="true">
                          {activeChrome.header.some(Boolean) && <div className="books-page-chrome-row header">{activeChrome.header.map((slot, index) => <span key={`spread-header-${index}`}>{slot}</span>)}</div>}
                          {activeChrome.footer.some(Boolean) && <div className="books-page-chrome-row footer">{activeChrome.footer.map((slot, index) => <span key={`spread-footer-${index}`}>{slot}</span>)}</div>}
                        </div>}
                        {sectionTitleRow(freeLayout && !openingSpread)}
                        {manuscriptBody}
                      </div>
                    </div>
                  ) : freeLayout ? (
                    <div ref={pageSheetRef} className={`books-page-sheet paper-${inspectorLayout.pagePattern} ${showGuides ? "show-guides" : ""} ${inspectorLayout.baselineGrid.enabled ? "show-baseline-grid" : ""} free-layout ${inspectorLayout.freeMargins ? "free-margins" : ""}`} style={pageSurfaceStyle} onPointerDown={handlePagePointerDown} onContextMenu={handlePageContextMenu} onDoubleClick={handlePageDoubleClick}>
                      {showGuides && <div className="books-page-margin-lines" aria-hidden="true"><span className="top" /><span className="right" /><span className="bottom" /><span className="left" /></div>}
                      {showCanvasChrome && activeChapter.chapter_kind !== "half_title" && <div className="books-page-chrome books-canvas-page-chrome" contentEditable={false} aria-hidden="true">
                        {activeChrome.header.some(Boolean) && <div className="books-page-chrome-row header">{activeChrome.header.map((slot, index) => <span key={`header-${index}`}>{slot}</span>)}</div>}
                        {activeChrome.footer.some(Boolean) && <div className="books-page-chrome-row footer">{activeChrome.footer.map((slot, index) => <span key={`footer-${index}`}>{slot}</span>)}</div>}
                      </div>}
                      {sectionTitleRow(true)}
                      {manuscriptBody}
                    </div>
                  ) : manuscriptBody}
                </div>
                </div>
             </div>
        </div>
        {inspectorOpen && <BooksInspector
          context={editorContext}
          layout={inspectorLayout}
          bookLayout={bookLayout}
          sectionLayoutActive={hasSectionPageLayoutOverride(activeChapter.layout_json)}
          sectionKind={activeChapter.chapter_kind}
          sectionLabel={activeChapter.title || "This section"}
          sectionKey={activeSectionKey}
          freeLayout={freeLayout}
          selectionCount={selectedStarts.length}
          onAlignSelection={alignCanvasSelection}
          onDistributeSelection={distributeCanvasSelection}
          onEnableFreeLayout={() => setFreeLayout(true)}
          onClearSelection={() => { setSelectedStarts([]); setEditorSelection({ start: -1, end: -1, titleFocused: false }); }}
          layers={canvasLayers}
          onSelectLayer={(start, end, additive) => { const block = canvasBlocks(content).find((item) => item.start === start && item.end === end); if (block) selectCanvasBlock(block, additive); }}
          onLayerFront={(start, end) => setLayerForRange(start, end, "front")}
          onLayerBack={(start, end) => setLayerForRange(start, end, "back")}
          onLayoutChange={changeLayout}
          onSectionLayoutChange={changeSectionLayout}
          onResetSectionLayout={resetSectionLayout}
          onApplySectionPageMaster={applySectionPageMaster}
          onApplySectionPageToBook={applySectionPageToBook}
          onApplySectionPageToKind={applySectionPageToKind}
          onReplaceRange={replaceContentRange}
          onMoveRange={moveCanvasRange}
          onDeleteRange={confirmDeleteCanvasRange}
          onDuplicateRange={duplicateCanvasRange}
          onBringToFront={() => setSelectedLayer("front")}
          onSendToBack={() => setSelectedLayer("back")}
          onReplaceImage={() => { const block = canvasBlocks(content).find((item) => item.kind === "image" && item.start === editorContext.start && item.end === editorContext.end); if (block) void replaceCanvasArtwork(block); }}
          onReplaceArtwork={() => { const block = canvasBlocks(content).find((item) => item.kind === "image" && item.start === editorContext.start && item.end === editorContext.end); if (block) openArtworkReplacement(block); }}
          onInlineFormat={applyInlineFormat}
          onConvertRole={applyHeading}
          chapterWords={chapterWords}
          totalWords={totalWords}
          wordGoal={wordGoal}
        />}
      </div>
    </div>
    {canvasMenu && (() => {
      const block = canvasMenu.block;
      const left = Math.max(8, Math.min(canvasMenu.x, window.innerWidth - 240));
      const top = Math.max(8, Math.min(canvasMenu.y, window.innerHeight - 330));
      const close = () => setCanvasMenu(null);
      const blockBleed = block ? block.kind === "image" ? Boolean(block.image?.presentation.bleed) : Boolean(block.presentation.bleed) : false;
      const blockLabel = block
        ? block.kind === "text"
          ? block.level ? `Heading ${block.level}` : block.role === "quote" ? "Quote" : "Text box"
          : block.kind === "image" ? "Artwork" : block.kind === "table" ? "Table" : block.kind === "chart" ? "Chart" : "Callout"
        : "Page canvas";
      return <div ref={canvasMenuRef} className="books-canvas-context" role="menu" aria-label={`${blockLabel} options`} style={{ left, top }} onPointerDown={(event) => event.stopPropagation()}>
        <span className="books-canvas-context-kicker">{blockLabel}</span>
        {block ? <>
          {block.kind === "text" && <button role="menuitem" onClick={() => { close(); focusCanvasText(block); }}><Type size={13} /> Edit text</button>}
          {block.kind === "image" && <button role="menuitem" onClick={() => { close(); openArtworkReplacement(block); }}><ImagePlus size={13} /> Replace artwork…</button>}
          {block.kind === "image" && <button role="menuitem" onClick={() => { close(); void replaceCanvasArtwork(block); }}><Upload size={13} /> Replace file…</button>}
          <button role="menuitem" onClick={() => { close(); selectCanvasBlock(block); }}><SlidersHorizontal size={13} /> {block.kind === "text" ? "Text settings" : block.kind === "image" ? "Artwork settings" : "Edit data"}</button>
          <button role="menuitem" onClick={() => { close(); openPageGapDiagnosis(); }}><Search size={13} /> Diagnose page gap</button>
          {inspectorLayout.freeMargins && <button role="menuitem" onClick={() => { close(); changeCanvasPresentation(block, { bleed: !blockBleed }); }}><Unlock size={13} /> {blockBleed ? "Remove full bleed" : "Full bleed"}</button>}
          <div className="books-canvas-context-divider" />
          <button role="menuitem" onClick={() => { close(); duplicateCanvasRange(block.start, block.end); }}><Copy size={13} /> Duplicate</button>
          {!freeLayout && <>
            <button role="menuitem" onClick={() => { close(); moveCanvasRange(block.start, block.end, -1); }}><ArrowUp size={13} /> Move earlier</button>
            <button role="menuitem" onClick={() => { close(); moveCanvasRange(block.start, block.end, 1); }}><ArrowDown size={13} /> Move later</button>
          </>}
          {freeLayout && <>
            <button role="menuitem" onClick={() => { close(); changeCanvasLayer(block, "front"); }}><BringToFront size={13} /> Bring to front</button>
            <button role="menuitem" onClick={() => { close(); changeCanvasLayer(block, "back"); }}><SendToBack size={13} /> Send to back</button>
          </>}
          <div className="books-canvas-context-divider" />
          <button role="menuitem" className="danger" onClick={() => { close(); confirmDeleteCanvasRange(block.start, block.end); }}><Trash2 size={13} /> Delete</button>
        </> : <>
          <button role="menuitem" onClick={() => { close(); addTextBlock(); }}><Type size={13} /> Add text box</button>
          <button role="menuitem" onClick={() => { close(); setSelectedStarts([]); setEditorSelection({ start: -1, end: -1, titleFocused: false }); setInspectorOpen(true); }}><PaintBucket size={13} /> Page settings</button>
          {onOpenContents && <button role="menuitem" onClick={() => { close(); onOpenContents(); }}><ListTree size={13} /> Customize contents</button>}
          <button role="menuitem" onClick={() => { close(); openPageGapDiagnosis(); }}><Search size={13} /> Diagnose page gap</button>
          <div className="books-canvas-context-divider" />
          <button role="menuitem" onClick={() => { close(); setShowRulers((value) => !value); }}><Ruler size={13} /> {showRulers ? "Hide rulers" : "Show rulers"}</button>
          <button role="menuitem" onClick={() => { close(); setShowGuides((value) => !value); }}><Grid3X3 size={13} /> {showGuides ? "Hide guides" : "Show guides"}</button>
          <button role="menuitem" onClick={() => { close(); changeLayout((current) => ({ ...current, freeMargins: !current.freeMargins })); }}>{inspectorLayout.freeMargins ? <Lock size={13} /> : <Unlock size={13} />} {inspectorLayout.freeMargins ? "Lock margins" : "Free margins"}</button>
          <button role="menuitem" onClick={() => { close(); fitCanvasToWidth(); }}><Move size={13} /> Fit page to width</button>
        </>}
      </div>;
    })()}
    {pageGapOpen && <BooksPageGapDiagnostics diagnostics={pageGapDiagnostics} trimLabel={`${trimWidth} × ${trimHeight} in`} onInspect={inspectPageGap} onClose={() => setPageGapOpen(false)} />}
    {emptyObjectsOpen && <BooksEmptyObjectsDialog candidates={emptyObjectCandidates} selectedKeys={selectedEmptyObjectKeys} activeChapterId={activeChapter.id} busy={emptyObjectsBusy} onToggle={toggleEmptyObject} onSelectAll={() => setSelectedEmptyObjectKeys(emptyObjectCandidates.map((candidate) => candidate.key))} onClear={() => setSelectedEmptyObjectKeys([])} onRemove={() => void removeSelectedEmptyObjects()} onOpenHistory={() => { setEmptyObjectsOpen(false); openHistory(); }} onClose={() => setEmptyObjectsOpen(false)} />}
    {historyOpen && <ManuscriptHistory key={activeChapter.id} title={title} content={content} saveState={saveState}
      snapshots={snapshots} loading={snapshotLoading} saving={snapshotSaving || restoringSnapshot} error={snapshotError}
      onRetry={() => void loadSnapshots()} onSave={() => void createChapterSnapshot("manual")}
      onRestore={restoreSnapshot} onDelete={deleteSnapshot} onClose={() => setHistoryOpen(false)} />}
    {confirmation.dialog}
    </>
  );
}
