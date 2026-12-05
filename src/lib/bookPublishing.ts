import type { Book, BookInput, Chapter, ChapterKind } from "./types";
import type { CoverImageAsset, CoverImageInput } from "./bookImageLibrary";
import { chapterGroup, chapterIsHalfTitlePage, chapterIsTitlePage, chapterKindLabel } from "./chapterKinds";
import {
  DEFAULT_BOOK_TYPOGRAPHY,
  layoutForBook,
  titleStyleForLayout,
  layoutForChapter,
  layoutSectionKey,
  layoutTokenText,
  pageNumberForSection,
  pagePatternBackgroundCss,
  sectionTitlePositionY,
  DEFAULT_HALF_TITLE_POSITION_Y,
  type BookLayout,
  type BookPageNumberStyle,
  type BookParagraphStyle,
  type BookTextRole,
  type BookTextStyle,
  type BookTypography,
} from "./bookLayout";
import { hasStyledChapterOpening } from "./bookMarkdownImport";
import {
  addMarkdownHeadingAnchors,
  backMatterSections,
  buildBookToc,
  bookReaderSections,
  frontMatterSections,
  headingAnchorId,
  extractMarkdownHeadings,
  isContentsChapter,
  matterAnchorId,
  orderBookChapters,
  sectionAnchorId,
  type TocEntry,
} from "./bookToc";
import { coverCss, coverPageHtml } from "./bookCover";
import { fontCss } from "./fontFamilies";
import { bookPagePlan } from "./bookPagination";
import { contentsPageReference } from "./bookContents";
import { readBookPaginationMeasurement } from "./bookPaginationMeasure";
import { docxFontPackage, embeddedFontFaceCss, fontMimeType, type EmbeddedFont } from "./fontEmbedding";

export { FONT_OPTIONS, fontCss, normalizeFontFamily } from "./fontFamilies";

export type BookExportFormat = "markdown" | "html" | "epub" | "docx" | "txt";
type ExportFormat = BookExportFormat;
export type PageBand = "opening" | "contents" | "story" | "closing";

export interface BookPublishingOptions {
  embeddedFonts?: EmbeddedFont[];
}

export const TRIM_SIZES = [
  { value: "5x8", label: "5 x 8 in", description: "Compact trade" },
  { value: "5.25x8", label: "5.25 x 8 in", description: "Classic paperback" },
  { value: "5.5x8.5", label: "5.5 x 8.5 in", description: "Digest / zine" },
  { value: "6x9", label: "6 x 9 in", description: "Standard novel" },
  { value: "5.83x8.27", label: "A5", description: "International trade" },
  { value: "7.5x9.75", label: "7.5 x 9.75 in", description: "Newsstand magazine" },
  { value: "8x10", label: "8 x 10 in", description: "Annual / catalogue" },
  { value: "8.27x11.69", label: "A4", description: "Workbook / newsletter" },
  { value: "8.5x11", label: "US Letter", description: "Magazine / print" },
  { value: "9x12", label: "9 x 12 in", description: "Portfolio / art book" },
];

export const STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "revising", label: "In revision" },
  { value: "ready", label: "Ready for export" },
  { value: "published", label: "Published" },
];

export { CHAPTER_KIND_OPTIONS, chapterGroup, chapterKindLabel, chapterIsOpeningPage } from "./chapterKinds";

export const EXPORT_OPTIONS: { value: ExportFormat; label: string; description: string; extension: string; mime: string; note: string }[] = [
  { value: "epub", label: "EPUB 3", description: "Reflowable ebook with reader navigation", extension: ".epub", mime: "application/epub+zip", note: "Readers can adjust the text to fit their device. The front cover and manuscript styling travel with the ebook." },
  { value: "docx", label: "Word document", description: "Editable, reflowable manuscript for collaborators", extension: ".docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", note: "Word keeps editable text, headings, tables and compatible artwork in a reflowable handoff; Word and Pages may paginate it differently. Use Print / PDF when fixed page parity matters." },
  { value: "html", label: "Styled HTML", description: "Web edition with linked contents", extension: ".html", mime: "text/html;charset=utf-8", note: "HTML carries the front cover, section styles and running furniture into a single file." },
  { value: "markdown", label: "Markdown", description: "Portable source with front matter", extension: ".md", mime: "text/markdown;charset=utf-8", note: "Markdown keeps the source, section headings, image references and portable layout attributes." },
  { value: "txt", label: "Plain text", description: "Text for submissions and review", extension: ".txt", mime: "text/plain;charset=utf-8", note: "Plain text keeps the writing, section order and text descriptions of artwork." },
];

export const PAGE_NUMBER_STYLE_OPTIONS: { value: BookPageNumberStyle; label: string }[] = [
  { value: "arabic", label: "Arabic · 1, 2, 3" },
  { value: "roman-lower", label: "Lowercase Roman · i, ii, iii" },
  { value: "roman-upper", label: "Uppercase Roman · I, II, III" },
  { value: "custom", label: "Custom format" },
];

export const PAGE_START_OPTIONS = [
  { value: "opening", label: "Opening pages" },
  { value: "contents", label: "Contents page" },
  { value: "story", label: "Story" },
  { value: "closing", label: "Closing pages" },
] as const;

export function bookTrimDimensions(trimSize = "6x9") {
  const [rawWidth, rawHeight] = trimSize.split("x").map(Number);
  const width = Number.isFinite(rawWidth) && rawWidth > 0 ? rawWidth : 6;
  const height = Number.isFinite(rawHeight) && rawHeight > 0 ? rawHeight : 9;
  return { width, height };
}

export function bookTrimAspectRatio(trimSize = "6x9") {
  const { width, height } = bookTrimDimensions(trimSize);
  return `${width} / ${height}`;
}

export function trimCssSize(trimSize = "6x9") {
  const { width, height } = bookTrimDimensions(trimSize);
  return `${width}in ${height}in`;
}

export interface OpeningSpreadPaginationCssOptions {
  selector?: string;
  reserveTwoPages?: boolean;
  columnFlow?: boolean;
  important?: boolean;
}

export type PaginationBreakEdge = "before" | "after";
export type PaginationBreakFlow = "page" | "column";
export type PaginationSectionRole = "title" | "contents" | "matter" | "chapter";

/**
 * Keep modern and legacy pagination declarations together across every
 * publishing surface. Browser measurement swaps page breaks for columns;
 * the standalone document and native print portal keep physical pages.
 */
export function paginationBreakRule(selector: string, edge: PaginationBreakEdge, flow: PaginationBreakFlow = "page", important = false) {
  const suffix = important ? " !important" : "";
  const legacyValue = flow === "page" ? "always" : "auto";
  const declarations = [
    `break-${edge}: ${flow}${suffix}`,
    `page-break-${edge}: ${legacyValue}${suffix}`,
  ];
  if (flow === "column") {
    declarations.push(`column-break-${edge}: always${suffix}`, `-webkit-column-break-${edge}: always${suffix}`);
  }
  return `${selector} { ${declarations.join("; ")}; }`;
}

/**
 * Give every reader-facing section the same semantic role across HTML, the
 * native print portal, and the hidden browser proof. Keeping this as data
 * rather than presentation classes lets each surface choose page or column
 * flow without drifting in its section boundaries.
 */
export function paginationBoundaryCss(scope = "", flow: PaginationBreakFlow = "page", important = false) {
  const prefix = scope.trim() ? `${scope.trim()} ` : "";
  const selector = (role: PaginationSectionRole) => `${prefix}[data-pagination-role="${role}"]`;
  return [
    paginationBreakRule(selector("title"), "after", flow, important),
    paginationBreakRule(selector("contents"), "after", flow, important),
    paginationBreakRule(`${selector("matter")}, ${selector("chapter")}`, "before", flow, important),
  ].join("");
}

/**
 * Keep an opening spread on a facing pair in print-capable pagination engines.
 * Reflowable HTML/EPUB can keep the base left-page break without reserving a
 * physical pair; the print portal and browser proof opt into the reservation.
 */
export function openingSpreadPaginationCss(trimSize = "6x9", options: OpeningSpreadPaginationCssOptions = {}) {
  const rawHeight = Number.parseFloat(trimSize.split("x")[1] ?? "9");
  const height = Number.isFinite(rawHeight) && rawHeight > 0 ? rawHeight : 9;
  const selector = options.selector ?? ".opening-spread";
  const suffix = options.important ? "!important" : "";
  const declarations = [`break-before:left${suffix}`, `page-break-before:left${suffix}`];
  if (options.reserveTwoPages) {
    declarations.push(`min-height:${height * 2}in${suffix}`, `break-inside:auto${suffix}`, `page-break-inside:auto${suffix}`);
  }
  if (options.columnFlow) {
    declarations.push(`height:auto${suffix}`, `break-after:column${suffix}`, `page-break-after:auto${suffix}`);
  }
  return `${selector}{${declarations.join(";")};}`;
}

export function wordCount(text: string) {
  const clean = text.replace(/<!--[\s\S]*?-->/g, "").replace(/\u200B/g, "").trim();
  return clean ? clean.split(/\s+/).length : 0;
}

export function hasManuscriptContent(text: string) {
  return Boolean(text.replace(/\u200B/g, "").replace(/<!--[\s\S]*?-->/g, "").trim());
}

export function imageMimeType(path: string) {
  const extension = path.split(".").pop()?.toLocaleLowerCase();
  return ({
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
  } as Record<string, string>)[extension ?? ""] ?? "application/octet-stream";
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

export function imageAltText(path: string) {
  return (path.split(/[\\/]/).pop() ?? "Image")
    .replace(/\.[^.]+$/, "")
    .replace(/[\[\]]/g, " ")
    .trim() || "Image";
}

export function imageDataUri(mime: string, bytes: Uint8Array) {
  return `data:${mime};base64,${bytesToBase64(bytes)}`;
}

export async function imageFileToMarkdown(file: File) {
  const mime = file.type || imageMimeType(file.name);
  const supported = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml"];
  if (!supported.includes(mime)) throw new Error("Choose a PNG, JPEG, GIF, WebP, or SVG image.");
  if (file.size > 12 * 1024 * 1024) throw new Error("Choose an image smaller than 12 MB.");
  return `![${imageAltText(file.name)}](${imageDataUri(mime, new Uint8Array(await file.arrayBuffer()))})\n`;
}

export function plainTextContent(value: string) {
  return normalizeRichBlockBoundaries(value)
    .replace(/\u200B/g, "")
    .replace(/:::\s*(chart|graph)\s*\n([\s\S]*?)\n:::/gi, (_match, _kind: string, body: string) => {
      const chart = chartDataFromJson(body);
      return chart?.title ? `[Chart: ${chart.title}]` : "[Chart]";
    })
    .replace(/:::\s*table\s*\n([\s\S]*?)\n:::/gi, (_match, body: string) => {
      const parsed = richJsonLine(body);
      const options = objectValue(parsed.value) && typeof parsed.value.caption === "string" ? parsed.value.caption : "Table";
      return `[${options}]`;
    })
    .replace(/:::\s*callout\s*\n([\s\S]*?)\n:::/gi, (_match, body: string) => {
      const parsed = richJsonLine(body);
      const lines = body.split(/\r?\n/).filter((_line, index) => index !== parsed.index);
      return lines.join(" ").trim();
    })
    .replace(/!\[([^\]]*)\]\([^)]+\)(?:\{[^}]*\})?/g, (_match, alt: string) => alt ? `[Image: ${alt}]` : "[Image]")
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|mailto:)[^)]+\)/gi, "$1")
    .replace(/\s*<!--\s*note-me:layout\s+[^>]*?-->/gi, "")
    .replace(/<!--\s*note-me:free-layout\s*-->/gi, "");
}

export function findOccurrences(text: string, query: string) {
  const normalizedQuery = query.toLocaleLowerCase();
  if (!normalizedQuery) return [];
  const normalizedText = text.toLocaleLowerCase();
  const matches: { start: number; end: number }[] = [];
  let start = 0;
  while (start < normalizedText.length) {
    const match = normalizedText.indexOf(normalizedQuery, start);
    if (match === -1) break;
    matches.push({ start: match, end: match + normalizedQuery.length });
    start = match + Math.max(1, normalizedQuery.length);
  }
  return matches;
}

export function chapterPageBand(chapter: Chapter) {
  const group = chapterGroup(chapter.chapter_kind);
  return group === "front" ? "opening" : group === "back" ? "closing" : "story";
}

export function chapterBandOrdinal(chapters: Chapter[], index: number) {
  const band = chapterPageBand(chapters[index]);
  return chapters.slice(0, index).filter((chapter) => chapterPageBand(chapter) === band).length;
}

export function chapterDisplayLabel(chapter: Chapter, index: number, chapters?: Chapter[]) {
  return chapter.chapter_kind === "chapter" ? `Chapter ${chapters ? chapterNumberFor(chapters, index) : index + 1}` : chapterKindLabel(chapter.chapter_kind);
}

function sameSectionLabel(left: string, right: string) {
  const normalize = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  return normalize(left) === normalize(right);
}

export function chapterHeading(chapter: Chapter, index: number, chapters: Chapter[]) {
  const label = chapterDisplayLabel(chapter, index, chapters);
  const title = chapter.title.trim();
  return !title || sameSectionLabel(title, label) ? label : `${label}: ${title}`;
}

export function chapterTitleHeading(chapter: Chapter, index: number, chapters: Chapter[]) {
  const label = chapterDisplayLabel(chapter, index, chapters);
  const title = chapter.title.trim();
  return !title || sameSectionLabel(title, label) ? label : title;
}

export function chapterHasDistinctTitle(chapter: Chapter, index: number, chapters: Chapter[]) {
  const title = chapter.title.trim();
  return Boolean(title) && !sameSectionLabel(title, chapterDisplayLabel(chapter, index, chapters));
}

export function defaultChapterTitle(kind: ChapterKind, chapterNumber: number) {
  if (kind === "chapter") return `Chapter ${chapterNumber}`;
  return chapterKindLabel(kind);
}

export function formatUpdated(value: string) {
  const date = new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) return "Recently edited";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

export function bookInputFromBook(book: Book, layoutJson = book.layout_json): BookInput {
  return {
    title: book.title,
    subtitle: book.subtitle,
    author: book.author,
    description: book.description,
    genre: book.genre,
    status: book.status,
    trimSize: book.trim_size,
    fontFamily: book.font_family,
    fontSize: book.font_size,
    lineHeight: book.line_height,
    paragraphSpacing: book.paragraph_spacing,
    margin: book.margin,
    wordGoal: book.word_goal,
    coverColor: book.cover_color,
    dedication: book.dedication,
    epigraph: book.epigraph,
    copyrightText: book.copyright_text,
    acknowledgements: book.acknowledgements,
    tocEnabled: book.toc_enabled,
    tocTitle: book.toc_title,
    tocDepth: book.toc_depth,
    tocIncludeFrontMatter: book.toc_include_front_matter,
    tocIncludeBackMatter: book.toc_include_back_matter,
    layoutJson,
  };
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

type ImageRadius = "none" | "soft" | "round";
type ImageAlign = "left" | "center" | "right";
export type ImageAspect = "auto" | "square" | "portrait" | "landscape" | "wide";
export type ImageFrame = "none" | "hairline" | "mat";
export type RichAlign = "left" | "center" | "right";

export interface ImagePresentation {
  radius: ImageRadius;
  align: ImageAlign;
  width: number;
  height?: number;
  x?: number;
  y?: number;
  z?: number;
  aspect: ImageAspect;
  fit: "contain" | "cover";
  frame: ImageFrame;
  caption: string;
  wrap?: "left" | "right";
  wrapGap?: number;
  bleed?: boolean;
  backgroundColor?: string;
  cornerRadius?: number;
  borderWidth?: number;
  borderColor?: string;
  borderStyle?: "solid" | "dashed" | "dotted";
  shadow?: "none" | "soft" | "medium" | "strong";
  opacity?: number;
  rotation?: number;
  focusX?: number;
  focusY?: number;
  sourceWidth?: number;
  sourceHeight?: number;
  credit?: string;
  license?: string;
}

export interface RichPresentation {
  width: number;
  align: RichAlign;
  x?: number;
  y?: number;
  height?: number;
  z?: number;
  bleed?: boolean;
  styleId?: string;
}

export const DEFAULT_RICH_PRESENTATION: RichPresentation = { width: 100, align: "left" };

export function clampPresentationX(value: number | undefined, width: number) {
  if (value === undefined || !Number.isFinite(value)) return undefined;
  return Math.round(Math.min(100 - width, Math.max(0, value)) * 10) / 10;
}

export function clampPresentationHeight(value: number | undefined) {
  if (value === undefined || !Number.isFinite(value)) return undefined;
  return Math.round(Math.min(400, Math.max(4, value)) * 10) / 10;
}

export function clampPresentationY(value: number | undefined) {
  if (value === undefined || !Number.isFinite(value)) return undefined;
  return Math.round(Math.min(400, Math.max(0, value)) * 10) / 10;
}

export function clampPresentationZ(value: number | undefined) {
  if (value === undefined || !Number.isFinite(value)) return undefined;
  return Math.round(Math.min(9999, Math.max(-999, value)));
}

export function clampStyleId(value: unknown) {
  const clean = String(value ?? "").replace(/[^a-z0-9_-]/gi, "-").replace(/^-+|-+$/g, "").slice(0, 64);
  return clean || undefined;
}

export function richPresentationLeft(presentation: RichPresentation) {
  const width = Math.min(100, Math.max(20, presentation.width));
  if (presentation.x !== undefined && Number.isFinite(presentation.x)) {
    return Math.min(100 - width, Math.max(0, presentation.x));
  }
  if (presentation.align === "center") return Math.max(0, (100 - width) / 2);
  if (presentation.align === "right") return Math.max(0, 100 - width);
  return 0;
}

export type CanvasAlignMode = "left" | "center" | "right" | "top" | "middle" | "bottom";

export interface CanvasBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function alignedCanvasBox(box: CanvasBox, bounds: { left: number; top: number; right: number; bottom: number }, mode: CanvasAlignMode) {
  let x = box.left;
  let y = box.top;
  if (mode === "left") x = bounds.left;
  if (mode === "center") x = (bounds.left + bounds.right) / 2 - box.width / 2;
  if (mode === "right") x = bounds.right - box.width;
  if (mode === "top") y = bounds.top;
  if (mode === "middle") y = (bounds.top + bounds.bottom) / 2 - box.height / 2;
  if (mode === "bottom") y = bounds.bottom - box.height;
  return { x, y };
}

export function richAlignForLeft(left: number, width: number): RichAlign {
  if (width >= 99.5) return "left";
  const maxLeft = Math.max(0, 100 - width);
  const centerLeft = maxLeft / 2;
  if (Math.abs(left - centerLeft) <= 1.5) return "center";
  if (left <= 1.5) return "left";
  if (maxLeft - left <= 1.5) return "right";
  return left + width / 2 < 50 ? "left" : "right";
}

const DEFAULT_IMAGE_PRESENTATION: ImagePresentation = { radius: "none", align: "center", width: 100, aspect: "auto", fit: "contain", frame: "none", caption: "" };

function decodeAttribute(value: string) {
  try {
    return decodeURIComponent(value.replace(/\+/g, "%20"));
  } catch {
    return value;
  }
}

function parseImageAttributes(value?: string): ImagePresentation {
  const result = { ...DEFAULT_IMAGE_PRESENTATION };
  let requestedX: number | undefined;
  let requestedY: number | undefined;
  for (const token of (value ?? "").split(/\s+/).filter(Boolean)) {
    const [key, raw] = token.split("=");
    if (key === "radius" && ["none", "soft", "round"].includes(raw as string)) result.radius = raw as ImageRadius;
    if (key === "align" && ["left", "center", "right"].includes(raw as string)) result.align = raw as ImageAlign;
    if (key === "width" && raw) result.width = Math.min(100, Math.max(20, Number(raw) || 100));
    if (key === "h" && raw) result.height = Math.min(240, Math.max(5, Number(raw) || 0));
    if (key === "x" && raw) requestedX = Number(raw);
    if (key === "y" && raw) requestedY = Number(raw);
    if (key === "z" && raw) result.z = clampPresentationZ(Number(raw));
    if (key === "aspect" && ["auto", "square", "portrait", "landscape", "wide"].includes(raw as string)) result.aspect = raw as ImageAspect;
    if (key === "fit" && ["contain", "cover"].includes(raw as string)) result.fit = raw as "contain" | "cover";
    if (key === "frame" && ["none", "hairline", "mat"].includes(raw as string)) result.frame = raw as ImageFrame;
    if (key === "wrap" && ["left", "right"].includes(raw as string)) result.wrap = raw as "left" | "right";
    if (key === "wrapgap" && raw) result.wrapGap = Math.min(6, Math.max(0, Number(raw) || 0));
    if (key === "bleed" && ["1", "true", "yes"].includes(raw as string)) result.bleed = true;
    if (key === "bg" && raw) {
      const decoded = decodeAttribute(raw);
      if (/^#[0-9a-f]{3,8}$/i.test(decoded)) result.backgroundColor = decoded;
    }
    if (key === "caption" && raw) result.caption = decodeAttribute(raw).slice(0, 240);
    if ((key === "fx" || key === "fy") && raw && Number.isFinite(Number(raw))) result[key === "fx" ? "focusX" : "focusY"] = Math.max(0, Math.min(1, Number(raw)));
    if ((key === "sw" || key === "sh") && raw && Number.isFinite(Number(raw))) result[key === "sw" ? "sourceWidth" : "sourceHeight"] = Math.max(0, Math.min(100_000, Math.round(Number(raw))));
    if (key === "credit" && raw) result.credit = decodeAttribute(raw).slice(0, 240);
    if (key === "license" && raw) result.license = decodeAttribute(raw).slice(0, 500);
    if (key === "corner" && raw) result.cornerRadius = Math.min(120, Math.max(0, Number(raw) || 0));
    if (key === "bw" && raw) result.borderWidth = Math.min(20, Math.max(0, Number(raw) || 0));
    if (key === "bc" && raw) result.borderColor = raw === "accent" || raw.startsWith("#") ? raw : undefined;
    if (key === "bs" && ["solid", "dashed", "dotted"].includes(raw as string)) result.borderStyle = raw as ImagePresentation["borderStyle"];
    if (key === "shadow" && ["none", "soft", "medium", "strong"].includes(raw as string)) result.shadow = raw as ImagePresentation["shadow"];
    if (key === "opacity" && raw) result.opacity = Math.min(1, Math.max(0.05, Number(raw) || 1));
    if (key === "rotate" && raw) result.rotation = Math.min(180, Math.max(-180, Number(raw) || 0));
  }
  result.x = clampPresentationX(requestedX, result.width);
  result.y = clampPresentationY(requestedY);
  return result;
}

function imageAttributesText(presentation: ImagePresentation) {
  const attributes = [
    presentation.radius !== "none" ? `radius=${presentation.radius}` : "",
    presentation.align !== "center" ? `align=${presentation.align}` : "",
    presentation.width !== 100 ? `width=${presentation.width}` : "",
    presentation.height !== undefined ? `h=${presentation.height}` : "",
    presentation.x !== undefined ? `x=${clampPresentationX(presentation.x, presentation.width)}` : "",
    presentation.y !== undefined ? `y=${clampPresentationY(presentation.y)}` : "",
    presentation.z !== undefined ? `z=${clampPresentationZ(presentation.z)}` : "",
    presentation.aspect !== "auto" ? `aspect=${presentation.aspect}` : "",
    presentation.fit !== "contain" ? `fit=${presentation.fit}` : "",
    presentation.frame !== "none" ? `frame=${presentation.frame}` : "",
    presentation.wrap ? `wrap=${presentation.wrap}` : "",
    presentation.wrap ? `wrapgap=${presentation.wrapGap ?? 1.4}` : "",
    presentation.bleed ? "bleed=1" : "",
    presentation.backgroundColor ? `bg=${encodeURIComponent(presentation.backgroundColor)}` : "",
    presentation.caption ? `caption=${encodeURIComponent(presentation.caption)}` : "",
    presentation.focusX !== undefined && Number.isFinite(presentation.focusX) ? `fx=${Math.max(0, Math.min(1, presentation.focusX))}` : "",
    presentation.focusY !== undefined && Number.isFinite(presentation.focusY) ? `fy=${Math.max(0, Math.min(1, presentation.focusY))}` : "",
    presentation.sourceWidth ? `sw=${Math.round(presentation.sourceWidth)}` : "",
    presentation.sourceHeight ? `sh=${Math.round(presentation.sourceHeight)}` : "",
    presentation.credit ? `credit=${encodeURIComponent(presentation.credit.slice(0, 240))}` : "",
    presentation.license ? `license=${encodeURIComponent(presentation.license.slice(0, 500))}` : "",
    presentation.cornerRadius !== undefined ? `corner=${presentation.cornerRadius}` : "",
    presentation.borderWidth !== undefined ? `bw=${presentation.borderWidth}` : "",
    presentation.borderColor ? `bc=${presentation.borderColor}` : "",
    presentation.borderStyle ? `bs=${presentation.borderStyle}` : "",
    presentation.shadow && presentation.shadow !== "none" ? `shadow=${presentation.shadow}` : "",
    presentation.opacity !== undefined && presentation.opacity !== 1 ? `opacity=${presentation.opacity}` : "",
    presentation.rotation !== undefined && presentation.rotation !== 0 ? `rotate=${presentation.rotation}` : "",
  ].filter(Boolean);
  return attributes.length ? `{${attributes.join(" ")}}` : "";
}

export function imageMarkdown(alt: string, source: string, presentation: ImagePresentation) {
  return `![${alt.replace(/[\[\]\r\n]/g, " ")}](${source})${imageAttributesText(presentation)}`;
}

/** Library details are copied into portable Markdown, independent of library lifetime. */
export function imageMarkdownFromAsset(asset: CoverImageInput | CoverImageAsset, presentation?: ImagePresentation) {
  return imageMarkdown(asset.alt ?? asset.name, asset.src, {
    ...DEFAULT_IMAGE_PRESENTATION, ...presentation,
    sourceWidth: asset.width, sourceHeight: asset.height,
    credit: asset.credit ?? "", license: asset.license ?? "",
  });
}

/** Height uses the page content width, matching the manuscript canvas. */
export function imageFrameAspectRatio(presentation: ImagePresentation): number | undefined {
  if (presentation.height && presentation.height > 0) return presentation.width / presentation.height;
  const ratios = { square: 1, portrait: 3 / 4, landscape: 4 / 3, wide: 16 / 9 };
  if (presentation.aspect !== "auto") return ratios[presentation.aspect];
  return presentation.sourceWidth && presentation.sourceHeight ? presentation.sourceWidth / presentation.sourceHeight : undefined;
}

function publishingPresentationStyles(presentation: RichPresentation | ImagePresentation, freeLayout: boolean, options: { alwaysWidth?: boolean; maxWidth?: boolean; alignMargins?: boolean; minimumHeight?: boolean } = {}) {
  const width = presentation.bleed ? 100 : presentation.width;
  const styles: string[] = [];
  if (freeLayout) {
    const left = presentation.bleed ? 0 : richPresentationLeft(presentation);
    styles.push(`position:absolute`, `top:${presentation.y ?? 0}cqw`, `left:${left}%`, `width:${width}%`, "max-width:none", "margin:0");
    if (presentation.height !== undefined && !options.minimumHeight) styles.push(`height:${presentation.height}cqw`);
    if (presentation.z !== undefined) styles.push(`z-index:${Math.round(presentation.z + 100)}`);
  } else {
    if (presentation.bleed) {
      styles.push("width:calc(100% + var(--book-page-margin-left,0px) + var(--book-page-margin-right,0px))", "max-width:none", "margin-left:calc(-1 * var(--book-page-margin-left,0px))", "margin-right:0");
    } else if (options.maxWidth) styles.push(`max-width:${width}%`);
    else if (options.alwaysWidth || width !== 100) styles.push(`width:${width}%`);
    if (!presentation.bleed && options.alignMargins && presentation.x !== undefined) {
      styles.push(`margin-left:${richPresentationLeft(presentation)}%`, "margin-right:auto");
    } else if (!presentation.bleed && options.alignMargins && presentation.align === "center") {
      styles.push("margin-left:auto", "margin-right:auto");
    } else if (!presentation.bleed && options.alignMargins && presentation.align === "right") {
      styles.push("margin-left:auto", "margin-right:0");
    } else if (!presentation.bleed && options.alignMargins && width !== 100) {
      styles.push("margin-left:0", "margin-right:auto");
    }
  }
  if (options.minimumHeight && presentation.height !== undefined) styles.push(`min-height:${presentation.height}cqw`);
  return styles;
}

function styleAttribute(styles: string[]) {
  return styles.length ? ` style="${styles.join(";")}"` : "";
}

function imageFrameCss(presentation: ImagePresentation, freeLayout = false) {
  const styles: string[] = [];
  if (presentation.height) styles.push(freeLayout ? `height:${presentation.height}cqw` : `aspect-ratio:${presentation.width}/${presentation.height}`);
  if (presentation.backgroundColor) styles.push(`background-color:${presentation.backgroundColor}`);
  if (presentation.cornerRadius !== undefined) styles.push(`border-radius:${presentation.cornerRadius}px`);
  if (presentation.borderWidth) styles.push(`border:${presentation.borderWidth}px ${presentation.borderStyle ?? "solid"} ${/^#[0-9a-f]{3,8}$/i.test(presentation.borderColor ?? "") ? presentation.borderColor : "var(--book-accent,#a56b3e)"}`);
  if (presentation.opacity !== undefined) styles.push(`opacity:${presentation.opacity}`);
  if (presentation.rotation) styles.push(`transform:rotate(${presentation.rotation}deg)`);
  if (presentation.shadow && presentation.shadow !== "none") styles.push(`box-shadow:${presentation.shadow === "soft" ? "0 6px 18px rgba(0,0,0,.12)" : presentation.shadow === "medium" ? "0 12px 30px rgba(0,0,0,.18)" : "0 18px 46px rgba(0,0,0,.26)"}`);
  return styleAttribute(styles);
}

function pageMarginVariables(layout: BookLayout) {
  return `--book-page-margin-top:${layout.pageMargins.top}in;--book-page-margin-right:${layout.pageMargins.right}in;--book-page-margin-bottom:${layout.pageMargins.bottom}in;--book-page-margin-left:${layout.pageMargins.left}in;`;
}

export function parseImageLine(line: string) {
  const match = /^(\s*)!\[([^\]]*)\]\(([^)]+)\)(?:\{([^}]*)\})?\s*$/.exec(line);
  if (!match) return null;
  return { indent: match[1], alt: match[2], source: match[3], presentation: parseImageAttributes(match[4]) };
}

/** Replacing a photo preserves its frame and caption, while replacing source details. */
export function replaceImageMarkdown(original: string, replacement: string): string | null {
  const previous = parseImageLine(original);
  const next = parseImageLine(replacement);
  if (!previous || !next) return null;
  return `${previous.indent}${imageMarkdown(next.alt, next.source, {
    ...previous.presentation, sourceWidth: next.presentation.sourceWidth, sourceHeight: next.presentation.sourceHeight,
    credit: next.presentation.credit ?? "", license: next.presentation.license ?? "",
  })}`;
}

function inlineTextHtml(value: string) {
  return escapeHtml(value)
    .replace(/(?:[ \t]*\u2028[ \t]*)+/g, "<br />")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/_([^_]+)_/g, "<em>$1</em>")
    .replace(/~~([^~]+)~~/g, "<s>$1</s>")
    .replace(/\+\+([^+]+)\+\+/g, "<u>$1</u>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label: string, source: string) => /^(?:https?:\/\/|mailto:|#)/i.test(source) ? `<a href="${source}">${label}</a>` : label);
}

function inlineHtml(value: string, freeLayout = false) {
  // Parse image sources/details before inline emphasis can alter their attributes.
  let cursor = 0;
  let html = "";
  const pieces = /(`[^`]+`)|!\[([^\]]*)\]\(([^)]+)\)(?:\{([^}]*)\})?/g;
  for (const match of value.matchAll(pieces)) {
    const start = match.index ?? 0;
    html += inlineTextHtml(value.slice(cursor, start));
    cursor = start + match[0].length;
    if (match[1]) { html += inlineTextHtml(match[1]); continue; }
    const [, , alt, source, attributes] = match;
    if (!/^(?:https?:\/\/|data:image\/)/i.test(source)) continue;
    const presentation = parseImageAttributes(attributes);
    const frameClass = presentation.frame === "none" ? "" : ` frame-${presentation.frame}`;
    const flowClass = `${presentation.wrap && !presentation.bleed ? ` wrap-${presentation.wrap}` : ""}${presentation.bleed ? " bleed" : ""}`;
    const styles = publishingPresentationStyles(presentation, freeLayout, { alwaysWidth: true });
    if (!freeLayout && presentation.wrap && !presentation.bleed) styles.push(`margin-${presentation.wrap === "left" ? "right" : "left"}:${presentation.wrapGap ?? 1.4}em`);
    const position = `${(presentation.focusX ?? 0.5) * 100}% ${(presentation.focusY ?? 0.5) * 100}%`;
    const caption = presentation.caption ? `<span class="book-image-caption">${escapeHtml(presentation.caption)}</span>` : "";
    const credit = presentation.credit ? `<span class="book-image-credit">${escapeHtml(presentation.credit)}</span>` : "";
    const captionRail = [caption, credit].filter(Boolean).join("");
    html += `<figure class="book-figure align-${presentation.align}${flowClass}"${styleAttribute(styles)}><span class="book-image-frame radius-${presentation.radius} aspect-${presentation.aspect} fit-${presentation.fit}${frameClass}"${imageFrameCss(presentation, freeLayout)}><img class="book-image" src="${escapeHtml(source)}" alt="${escapeHtml(alt)}" loading="lazy" style="object-position:${position}" /></span>${captionRail ? `<figcaption>${captionRail}</figcaption>` : ""}</figure>`;
  }
  return html + inlineTextHtml(value.slice(cursor));
}

function paragraphInlineHtml(value: string, style: BookTextStyle, freeLayout = false) {
  if (style.nestedStyle === "none" || style.nestedWords < 1) return inlineHtml(value, freeLayout);
  let words = style.nestedWords;
  const nestedClass = `book-nested-style nested-${style.nestedStyle}`;
  return inlineHtml(value, freeLayout).split(/(<[^>]*>)/g).map((part) => {
    if (part.startsWith("<")) return part;
    return part.replace(/\S+/g, (word) => {
      if (words < 1) return word;
      words -= 1;
      return `<span class="${nestedClass}">${word}</span>`;
    });
  }).join("");
}

export type RichBlockKind = "table" | "chart" | "callout";
export type ChartKind = "bar" | "line" | "area" | "donut" | "stat";
export type ChartPalette = "earth" | "botanical" | "berry" | "ink" | "sunset";
export type TableAlign = "left" | "center" | "right";

export interface ChartSeries {
  name: string;
  values: number[];
}

export interface ChartData {
  type: ChartKind;
  title: string;
  subtitle: string;
  labels: string[];
  series: ChartSeries[];
  palette: ChartPalette;
  showLegend: boolean;
  showGrid: boolean;
  width: number;
  align: RichAlign;
  x?: number;
  y?: number;
  z?: number;
  bleed?: boolean;
}

export interface TableData {
  caption: string;
  align: TableAlign;
  striped: boolean;
  compact: boolean;
  width: number;
  x?: number;
  y?: number;
  z?: number;
  bleed?: boolean;
}

const CHART_PALETTES: Record<ChartPalette, string[]> = {
  earth: ["#a56b3e", "#6f7f6d", "#874e47", "#b6956e", "#4c5a4a"],
  botanical: ["#5e7560", "#9a6b4f", "#758b78", "#c1a67d", "#405548"],
  berry: ["#874e47", "#b77870", "#6d3e47", "#cf9a8f", "#4d3037"],
  ink: ["#29231e", "#756e62", "#aaa092", "#4c4640", "#c8c0b6"],
  sunset: ["#bb7046", "#d19a54", "#8f5b57", "#6e7166", "#d0b59a"],
};

const CHART_KINDS: ChartKind[] = ["bar", "line", "area", "donut", "stat"];
export const CHART_PALETTE_NAMES: ChartPalette[] = ["earth", "botanical", "berry", "ink", "sunset"];

export function objectValue(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function richPresentationFromValue(value: unknown, fallback: RichPresentation = DEFAULT_RICH_PRESENTATION): RichPresentation {
  if (!objectValue(value)) return { ...fallback };
  const width = typeof value.width === "number" && Number.isFinite(value.width) ? Math.min(100, Math.max(20, value.width)) : fallback.width;
  return {
    width,
    align: ["left", "center", "right"].includes(String(value.align)) ? String(value.align) as RichAlign : fallback.align,
    x: clampPresentationX(typeof value.x === "number" ? value.x : undefined, width),
    y: clampPresentationY(typeof value.y === "number" ? value.y : undefined),
    height: clampPresentationHeight(typeof value.height === "number" ? value.height : undefined),
    z: clampPresentationZ(typeof value.z === "number" ? value.z : undefined),
    bleed: value.bleed === true ? true : undefined,
    styleId: clampStyleId(value.styleId),
  };
}

function chartDataFromValue(value: unknown): ChartData | null {
  if (!objectValue(value)) return null;
  const type = CHART_KINDS.includes(value.type as ChartKind) ? value.type as ChartKind : "bar";
  const palette = CHART_PALETTE_NAMES.includes(value.palette as ChartPalette) ? value.palette as ChartPalette : "earth";
  const labels = Array.isArray(value.labels) ? value.labels.slice(0, 16).map((label) => String(label).slice(0, 40)) : [];
  const sourceSeries = Array.isArray(value.series) ? value.series : [];
  const series = sourceSeries.slice(0, 5).map((item, index) => {
    const source = objectValue(item) ? item : {};
    const values = Array.isArray(source.values) ? source.values.slice(0, 16).map((number) => typeof number === "number" && Number.isFinite(number) ? number : 0) : [];
    return { name: String(source.name ?? `Series ${index + 1}`).slice(0, 40), values };
  }).filter((item) => item.values.length > 0);
  const safeLabels = labels.length ? labels : (series[0]?.values.map((_value, index) => `Item ${index + 1}`) ?? []);
  const safeSeries = series.length ? series : [{ name: "Value", values: safeLabels.map(() => 0) }];
  const labelCount = Math.max(1, Math.min(16, safeLabels.length || Math.max(...safeSeries.map((item) => item.values.length), 1)));
  return {
    type,
    title: String(value.title ?? "").slice(0, 120),
    subtitle: String(value.subtitle ?? "").slice(0, 180),
    labels: Array.from({ length: labelCount }, (_item, index) => safeLabels[index] ?? `Item ${index + 1}`),
    series: safeSeries.map((item) => ({ ...item, values: Array.from({ length: labelCount }, (_value, index) => item.values[index] ?? 0) })),
    palette,
    showLegend: typeof value.showLegend === "boolean" ? value.showLegend : safeSeries.length > 1,
    showGrid: typeof value.showGrid === "boolean" ? value.showGrid : true,
    ...richPresentationFromValue(value),
  };
}

function chartDataFromJson(value: string) {
  try {
    return chartDataFromValue(JSON.parse(value));
  } catch {
    return null;
  }
}

export function defaultChartData(): ChartData {
  return {
    type: "bar",
    title: "A considered comparison",
    subtitle: "Replace the sample values in the inspector.",
    labels: ["First", "Second", "Third", "Fourth"],
    series: [{ name: "Value", values: [28, 42, 35, 54] }],
    palette: "earth",
    showLegend: false,
    showGrid: true,
    width: 100,
    align: "center",
  };
}

export function richJsonLine(value: string) {
  const index = value.split(/\r?\n/).findIndex((line) => line.trim());
  if (index === -1) return { value: null, index: -1 };
  const lines = value.split(/\r?\n/);
  const candidate = lines[index].trim();
  if (!candidate.startsWith("{")) return { value: null, index: -1 };
  try {
    return { value: JSON.parse(candidate) as unknown, index };
  } catch {
    return { value: null, index };
  }
}

export function splitTableCells(line: string) {
  const source = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
  let cell = "";
  let escaped = false;
  for (const character of source) {
    if (character === "|" && !escaped) {
      cells.push(cell.trim().replace(/\\\|/g, "|"));
      cell = "";
      continue;
    }
    if (character === "\\" && !escaped) {
      escaped = true;
      cell += character;
      continue;
    }
    escaped = false;
    cell += character;
  }
  cells.push(cell.trim().replace(/\\\|/g, "|"));
  return cells;
}

export function tableSeparator(line: string) {
  const cells = splitTableCells(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function tableRow(line: string) {
  return line.includes("|") && line.trim().length > 0;
}

function tableAlignments(separator: string) {
  return splitTableCells(separator).map((cell): TableAlign => cell.startsWith(":") ? (cell.endsWith(":") ? "center" : "left") : cell.endsWith(":") ? "right" : "left");
}

function renderTable(lines: string[], options: TableData = { caption: "", align: "left", striped: false, compact: false, width: 100 }, freeLayout = false) {
  if (lines.length < 2 || !tableSeparator(lines[1])) return `<pre class="rich-block-fallback">${escapeHtml(lines.join("\n"))}</pre>`;
  const headers = splitTableCells(lines[0]);
  const alignments = tableAlignments(lines[1]);
  const rows = lines.slice(2).filter(tableRow).map(splitTableCells);
  const classes = ["rich-table", `align-${options.align}`, options.striped ? "striped" : "", options.compact ? "compact" : ""].filter(Boolean).join(" ");
  const cellStyle = (index: number) => ` style="text-align:${alignments[index] ?? "left"}"`;
  return `<figure class="rich-table-figure align-${options.align}"${styleAttribute(publishingPresentationStyles(options, freeLayout, { maxWidth: true }))}>${options.caption ? `<figcaption>${inlineHtml(options.caption)}</figcaption>` : ""}<div class="rich-table-scroll"><table class="${classes}"><thead><tr>${headers.map((header, index) => `<th scope="col"${cellStyle(index)}>${inlineHtml(header)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${headers.map((_header, index) => `<td${cellStyle(index)}>${inlineHtml(row[index] ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table></div></figure>`;
}

function chartNumber(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, "");
}

function chartLabelLines(value: string, maxCharacters: number) {
  const normalized = value.trim().replace(/\s+/g, " ");
  if (!normalized) return [""];
  const limit = Math.max(4, Math.floor(maxCharacters));
  const lines: string[] = [];
  let current = "";
  for (const word of normalized.split(" ")) {
    const characters = Array.from(word);
    if (characters.length > limit) {
      if (current) lines.push(current);
      while (characters.length > limit) lines.push(characters.splice(0, limit).join(""));
      current = characters.join("");
      continue;
    }
    if (!current) {
      current = word;
    } else if (Array.from(current).length + 1 + characters.length <= limit) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length <= 2) return lines;
  const remainder = Array.from(lines.slice(1).join(" "));
  return [lines[0], `${remainder.slice(0, Math.max(1, limit - 1)).join("")}…`];
}

function chartDonutPath(cx: number, cy: number, radius: number, start: number, end: number) {
  const startX = cx + radius * Math.cos(start);
  const startY = cy + radius * Math.sin(start);
  const endX = cx + radius * Math.cos(end);
  const endY = cy + radius * Math.sin(end);
  const largeArc = end - start > Math.PI ? 1 : 0;
  return `M ${cx} ${cy} L ${startX.toFixed(2)} ${startY.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${endX.toFixed(2)} ${endY.toFixed(2)} Z`;
}

function renderChart(data: ChartData, freeLayout = false) {
  const colors = CHART_PALETTES[data.palette];
  const width = 620;
  const height = data.type === "stat" ? 260 : 330;
  const left = 54;
  const right = 48;
  const top = data.title ? 58 : 28;
  const bottom = data.type === "donut" ? 24 : 48;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const maxValue = Math.max(1, ...data.series.flatMap((series) => series.values.map((value) => Math.abs(value))));
  const scaleY = (value: number) => top + chartHeight - (value / maxValue) * chartHeight;
  const labelMaxCharacters = Math.max(4, Math.floor((chartWidth / Math.max(1, data.labels.length) - 12) / 7));
  const labels = data.labels.map((label, index) => {
    const x = (left + (index + 0.5) * (chartWidth / data.labels.length)).toFixed(1);
    const lines = chartLabelLines(label, labelMaxCharacters);
    const y = height - (lines.length > 1 ? 27 : 13);
    const tspans = lines.map((line, lineIndex) => `<tspan x="${x}" dy="${lineIndex ? 14 : 0}">${escapeHtml(line)}</tspan>`).join("");
    return `<text x="${x}" y="${y}" text-anchor="middle" class="chart-label" aria-label="${escapeHtml(label)}">${tspans}</text>`;
  }).join("");
  const grid = data.showGrid && data.type !== "donut" ? Array.from({ length: 5 }, (_item, index) => {
    const value = maxValue * (index / 4);
    const y = scaleY(value);
    return `<line x1="${left}" y1="${y.toFixed(1)}" x2="${width - right}" y2="${y.toFixed(1)}" class="chart-grid"/><text x="${left - 9}" y="${(y + 3).toFixed(1)}" text-anchor="end" class="chart-value">${escapeHtml(chartNumber(value))}</text>`;
  }).join("") : "";
  let marks = "";
  if (data.type === "bar") {
    const groupWidth = chartWidth / data.labels.length;
    const barWidth = Math.min(34, (groupWidth * 0.72) / data.series.length);
    marks = data.series.map((series, seriesIndex) => series.values.map((value, index) => {
      const x = left + index * groupWidth + groupWidth * 0.14 + seriesIndex * barWidth;
      const y = scaleY(Math.max(0, value));
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(3, barWidth - 3).toFixed(1)}" height="${Math.max(0, top + chartHeight - y).toFixed(1)}" rx="3" fill="${colors[seriesIndex % colors.length]}"/>`;
    }).join("")).join("");
  } else if (data.type === "line" || data.type === "area") {
    const step = data.labels.length > 1 ? chartWidth / (data.labels.length - 1) : chartWidth;
    marks = data.series.map((series, seriesIndex) => {
      const points = series.values.map((value, index) => `${(left + (data.labels.length > 1 ? index * step : chartWidth / 2)).toFixed(1)},${scaleY(Math.max(0, value)).toFixed(1)}`).join(" ");
      const area = data.type === "area" ? `<polygon points="${left},${top + chartHeight} ${points} ${left + chartWidth},${top + chartHeight}" fill="${colors[seriesIndex % colors.length]}" opacity=".13"/>` : "";
      const dots = series.values.map((value, index) => `<circle cx="${(left + (data.labels.length > 1 ? index * step : chartWidth / 2)).toFixed(1)}" cy="${scaleY(Math.max(0, value)).toFixed(1)}" r="4" fill="${colors[seriesIndex % colors.length]}"/>`).join("");
      return `${area}<polyline points="${points}" fill="none" stroke="${colors[seriesIndex % colors.length]}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${dots}`;
    }).join("");
  } else if (data.type === "donut") {
    const values = data.series[0].values.map((value) => Math.max(0, value));
    const total = Math.max(1, values.reduce((sum, value) => sum + value, 0));
    let cursor = -Math.PI / 2;
    marks = values.map((value, index) => {
      const next = cursor + (value / total) * Math.PI * 2;
      const path = chartDonutPath(width / 2, top + chartHeight / 2, Math.min(92, chartHeight / 2), cursor, next);
      cursor = next;
      return `<path d="${path}" fill="${colors[index % colors.length]}"/>`;
    }).join("") + `<circle cx="${width / 2}" cy="${top + chartHeight / 2}" r="48" fill="var(--book-paper, #fffaf3)"/>`;
  } else {
    const first = data.series[0]?.values[0] ?? 0;
    marks = `<text x="${width / 2}" y="${top + 103}" text-anchor="middle" class="chart-stat-value">${escapeHtml(chartNumber(first))}</text><text x="${width / 2}" y="${top + 135}" text-anchor="middle" class="chart-stat-label">${escapeHtml(data.labels[0] ?? "Value")}</text>`;
  }
  const legend = data.showLegend ? `<div class="rich-chart-legend">${data.series.map((series, index) => `<span><i style="background:${colors[index % colors.length]}"></i>${escapeHtml(series.name)}</span>`).join("")}</div>` : "";
  return `<figure class="rich-chart rich-chart-${data.type} align-${data.align}"${styleAttribute(publishingPresentationStyles(data, freeLayout, { maxWidth: true }))}>${data.title ? `<figcaption><strong>${escapeHtml(data.title)}</strong>${data.subtitle ? `<small>${escapeHtml(data.subtitle)}</small>` : ""}</figcaption>` : ""}<svg class="rich-chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(data.title || `${data.type} chart`)}" style="overflow:visible">${grid}${marks}${labels}</svg>${legend}</figure>`;
}

function renderCallout(body: string, typography: BookTypography = DEFAULT_BOOK_TYPOGRAPHY, freeLayout = false) {
  const parsed = richJsonLine(body);
  const options = objectValue(parsed.value) ? parsed.value : {};
  const contentLines = body.split(/\r?\n/).filter((_line, index) => index !== parsed.index);
  const tone = ["note", "tip", "warning", "quote"].includes(String(options.tone)) ? String(options.tone) : "note";
  const title = typeof options.title === "string" ? options.title : "Note";
  const presentation = richPresentationFromValue(options);
  return `<aside class="rich-callout ${tone} align-${presentation.align}"${styleAttribute(publishingPresentationStyles(presentation, freeLayout, { maxWidth: true }))}><strong>${escapeHtml(title)}</strong><div>${markdownToHtml(contentLines.join("\n"), undefined, typography)}</div></aside>`;
}

export function tableDataFromValue(value: unknown): TableData {
  if (!objectValue(value)) return { caption: "", align: "left", striped: false, compact: false, width: 100 };
  const width = typeof value.width === "number" && Number.isFinite(value.width) ? Math.min(100, Math.max(20, value.width)) : 100;
  return {
    caption: typeof value.caption === "string" ? value.caption.slice(0, 120) : "",
    align: ["left", "center", "right"].includes(String(value.align)) ? String(value.align) as TableAlign : "left",
    striped: value.striped === true,
    compact: value.compact === true,
    width,
    x: clampPresentationX(typeof value.x === "number" ? value.x : undefined, width),
    y: clampPresentationY(typeof value.y === "number" ? value.y : undefined),
    z: clampPresentationZ(typeof value.z === "number" ? value.z : undefined),
    bleed: value.bleed === true ? true : undefined,
  };
}

export type RichBlockFallback = "source" | "placeholder";

export interface MarkdownToHtmlOptions {
  /** Keep portable source visible in exports, or use a quiet recovery card in the editor canvas. */
  richBlockFallback?: RichBlockFallback;
}

function richBlockFallback(kind: RichBlockKind, body: string, mode: RichBlockFallback) {
  if (mode === "placeholder") {
    const label = kind === "chart" ? "Chart" : kind === "table" ? "Table" : "Callout";
    return `<aside class="rich-block-placeholder rich-block-placeholder-${kind}" role="status"><span class="rich-block-placeholder-mark" aria-hidden="true">${kind === "chart" ? "↗" : kind === "table" ? "▦" : "✦"}</span><strong>${label} preview unavailable</strong><small>Select this block to repair its data in the inspector.</small></aside>`;
  }
  return `<pre class="rich-block-fallback">${escapeHtml(body)}</pre>`;
}

function renderRichBlock(kind: RichBlockKind, body: string, typography: BookTypography = DEFAULT_BOOK_TYPOGRAPHY, freeLayout = false, fallback: RichBlockFallback = "source") {
  if (kind === "chart") {
    const data = chartDataFromJson(body);
    return data ? renderChart(data, freeLayout) : richBlockFallback(kind, body, fallback);
  }
  if (kind === "callout") return renderCallout(body, typography, freeLayout);
  const parsed = richJsonLine(body);
  const options = tableDataFromValue(parsed.value);
  const lines = body.split(/\r?\n/).filter((_line, index) => index !== parsed.index);
  if (lines.length < 2 || !tableSeparator(lines[1])) return richBlockFallback(kind, body, fallback);
  return renderTable(lines, options, freeLayout);
}

export function markdownToHtml(markdown: string, anchorPrefix?: string, typography: BookTypography = DEFAULT_BOOK_TYPOGRAPHY, paragraphStyles: BookParagraphStyle[] = [], options: MarkdownToHtmlOptions = {}) {
  const richFallback = options.richBlockFallback ?? "source";
  const freeLayout = chapterUsesFreeLayout(markdown);
  const parsedLines = normalizeRichBlockBoundaries(stripCanvasModeMarkers(markdown))
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => canvasLayoutFromSource(line));
  const lines = parsedLines.map((line) => line.clean);
  const presentations = parsedLines.map((line) => line.presentation);
  const html: string[] = [];
  let list: "ul" | "ol" | null = null;
  let paragraph: string[] = [];
  let paragraphPresentation: RichPresentation = DEFAULT_RICH_PRESENTATION;
  let fencedCode: string[] | null = null;
  let richBlock: { kind: RichBlockKind; lines: string[]; closing: string } | null = null;
  let headingOrdinal = 0;

  const presetFor = (presentation: RichPresentation) => {
    if (!presentation.styleId) return null;
    return paragraphStyles.find((preset) => preset.id === presentation.styleId) ?? null;
  };
  const styledClass = (base: string, preset: ReturnType<typeof presetFor>, style: BookTextStyle) => [
    base,
    style.dropCap ? "has-drop-cap" : "",
    preset ? `book-style-${preset.id}` : "",
    ...paginationStyleClassNames(style),
  ].filter(Boolean).join(" ");
  const styledAttributes = (presentation: RichPresentation, style?: BookTextStyle) => {
    return styleAttribute([
      ...publishingPresentationStyles(presentation, freeLayout, { alignMargins: true, minimumHeight: true }),
      ...(style ? [paginationStyleDeclarations(style)] : []),
    ]);
  };

  const closeList = () => {
    if (list) {
      html.push(`</${list}>`);
      list = null;
    }
  };
  const flushParagraph = () => {
    if (paragraph.length) {
      const preset = presetFor(paragraphPresentation);
      const style = preset?.style ?? typography.paragraph;
      const classes = styledClass("book-paragraph", preset, style);
      if (paragraph.join("").replace(/\u200B/g, "").trim()) {
        html.push(`<p class="${classes}"${styledAttributes(paragraphPresentation, style)}>${paragraphInlineHtml(paragraph.join(" "), style, freeLayout)}</p>`);
      }
      paragraph = [];
      paragraphPresentation = DEFAULT_RICH_PRESENTATION;
    }
  };

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex];
    const trimmed = line.trim();
    if (richBlock) {
      if (trimmed === richBlock.closing) {
        html.push(renderRichBlock(richBlock.kind, richBlock.lines.join("\n"), typography, freeLayout, richFallback));
        richBlock = null;
      } else {
        richBlock.lines.push(line);
      }
      continue;
    }
    const directive = /^:::\s*(table|chart|callout)\s*$/i.exec(trimmed);
    const chartFence = /^```(?:chart|graph)\s*$/i.test(trimmed);
    if (!fencedCode && (directive || chartFence)) {
      flushParagraph();
      closeList();
      richBlock = { kind: (directive?.[1].toLocaleLowerCase() ?? "chart") as RichBlockKind, lines: [], closing: directive ? ":::" : "```" };
      continue;
    }
    if (!fencedCode && tableRow(line) && lineIndex + 1 < lines.length && tableSeparator(lines[lineIndex + 1])) {
      flushParagraph();
      closeList();
      const tableLines = [line, lines[lineIndex + 1]];
      lineIndex += 2;
      while (lineIndex < lines.length && tableRow(lines[lineIndex])) {
        tableLines.push(lines[lineIndex]);
        lineIndex += 1;
      }
      lineIndex -= 1;
      html.push(renderTable(tableLines, undefined, freeLayout));
      continue;
    }
    if (/^(?:```|~~~)/.test(trimmed)) {
      flushParagraph();
      closeList();
      if (fencedCode) {
        html.push(`<pre><code>${escapeHtml(fencedCode.join("\n"))}</code></pre>`);
        fencedCode = null;
      } else {
        fencedCode = [];
      }
      continue;
    }
    if (fencedCode) {
      fencedCode.push(line);
      continue;
    }
    const heading = /^(#{1,6})\s+([\s\S]+)$/.exec(trimmed);
    const bullet = /^[-*+]\s+(.+)$/.exec(trimmed);
    const numbered = /^\d+[.)]\s+(.+)$/.exec(trimmed);
    if (!trimmed) {
      flushParagraph();
      closeList();
    } else if (heading) {
      flushParagraph();
      closeList();
      const level = Math.min(heading[1].length, 6);
      headingOrdinal += 1;
      const id = anchorPrefix ? ` id="${headingAnchorId(anchorPrefix, headingOrdinal)}"` : "";
      const headingRole = `heading${level}` as BookTextRole;
      const preset = presetFor(presentations[lineIndex]);
      const style = preset?.style ?? typography[headingRole];
      html.push(`<h${level} class="${styledClass(`book-heading-${level}`, preset, style)}"${id}${styledAttributes(presentations[lineIndex], style)}>${paragraphInlineHtml(heading[2], style, freeLayout)}</h${level}>`);
    } else if (/^(---|\*\*\*)$/.test(trimmed)) {
      flushParagraph();
      closeList();
      html.push("<div class=\"scene-break\">❧</div>");
    } else if (parseImageLine(line)) {
      flushParagraph();
      closeList();
      html.push(inlineHtml(trimmed, freeLayout));
    } else if (bullet || numbered) {
      flushParagraph();
      const nextList = bullet ? "ul" : "ol";
      if (list !== nextList) {
        closeList();
        list = nextList;
        html.push(`<${list}>`);
      }
      const preset = presetFor(presentations[lineIndex]);
      const style = preset?.style ?? typography.paragraph;
      const classes = paginationStyleClassNames(style);
      html.push(`<li${classes.length ? ` class="${classes.join(" ")}"` : ""}${styledAttributes(presentations[lineIndex], style)}>${inlineHtml((bullet ?? numbered)![1], freeLayout)}</li>`);
    } else if (trimmed.startsWith(">")) {
      flushParagraph();
      closeList();
      const preset = presetFor(presentations[lineIndex]);
      const style = preset?.style ?? typography.quote;
      html.push(`<blockquote class="${styledClass("book-quote", preset, style)}"${styledAttributes(presentations[lineIndex], style)}>${paragraphInlineHtml(trimmed.replace(/^>\s?/, ""), style, freeLayout)}</blockquote>`);
    } else {
      const presentation = presentations[lineIndex];
      if (presentation.styleId || presentation.width !== 100 || presentation.align !== "left" || presentation.x !== undefined || presentation.y !== undefined || presentation.height !== undefined || presentation.z !== undefined || presentation.bleed) {
        paragraphPresentation = presentation;
      }
      paragraph.push(trimmed);
    }
  }
  if (richBlock) html.push(richBlockFallback(richBlock.kind, [`${richBlock.closing === ":::" ? `:::${richBlock.kind}` : "```chart"}`, ...richBlock.lines].join("\n"), richFallback));
  if (fencedCode) html.push(`<pre><code>${escapeHtml(fencedCode.join("\n"))}</code></pre>`);
  flushParagraph();
  closeList();
  return html.join("\n");
}

export interface RichBlockRange {
  kind: RichBlockKind;
  start: number;
  end: number;
  body: string;
}

export interface EditorContext {
  kind: "none" | "title" | "heading" | "paragraph" | "quote" | "image" | RichBlockKind;
  role?: BookTextRole;
  label: string;
  start: number;
  end: number;
  source: string;
  blockBody?: string;
  image?: ReturnType<typeof parseImageLine>;
  tableLines?: string[];
  tableOptions?: TableData;
  chart?: ChartData | null;
  calloutTitle?: string;
  calloutTone?: string;
  calloutPresentation?: RichPresentation;
  presentation?: RichPresentation;
}

const RICH_BLOCK_TAIL = /^(?:#{1,6}\s+|>\s?|[-+*]\s+|\d+[.)]\s+|!\[[^\]]*\]\(|\|)/;

function splitRichBlockBoundary(text: string, start: number) {
  const match = /^(\s*:::[ \t]*)/.exec(text);
  if (!match || !RICH_BLOCK_TAIL.test(text.slice(match[1].length))) return null;
  const markerEnd = start + match[1].length;
  return [
    { text: text.slice(0, match[1].length), start, end: markerEnd },
    { text: text.slice(match[1].length), start: markerEnd, end: start + text.length },
  ];
}

function normalizeRichBlockBoundaries(value: string) {
  return value.replace(/(^|\n)([ \t]*:::[ \t]*)(?=(?:#{1,6}\s+|>\s?|[-+*]\s+|\d+[.)]\s+|!\[[^\]]*\]\(|\|))/gm, "$1$2\n");
}

function contentLines(value: string) {
  const lines = value.split("\n");
  let offset = 0;
  return lines.flatMap((text) => {
    const line = { text, start: offset, end: offset + text.length };
    offset += text.length + 1;
    return splitRichBlockBoundary(text, line.start) ?? [line];
  });
}

function selectionIntersects(start: number, end: number, rangeStart: number, rangeEnd: number) {
  return start <= rangeEnd && end >= rangeStart;
}

function richBlockAt(value: string, selectionStart: number, selectionEnd: number): RichBlockRange | null {
  const lines = contentLines(value);
  for (let index = 0; index < lines.length; index += 1) {
    const directive = /^:::\s*(table|chart|callout)\s*$/i.exec(lines[index].text.trim());
    const chartFence = /^```(?:chart|graph)\s*$/i.test(lines[index].text.trim());
    if (!directive && !chartFence) continue;
    const closing = directive ? ":::" : "```";
    const closingIndex = lines.findIndex((line, lineIndex) => lineIndex > index && line.text.trim() === closing);
    if (closingIndex === -1) continue;
    const start = lines[index].start;
    const end = lines[closingIndex].end;
    if (!selectionIntersects(selectionStart, selectionEnd, start, end)) continue;
    const bodyStart = lines[index].end + (lines[index].end < value.length ? 1 : 0);
    return { kind: (directive?.[1].toLocaleLowerCase() ?? "chart") as RichBlockKind, start, end, body: value.slice(bodyStart, lines[closingIndex].start) };
  }
  return null;
}

function tableContentFromBody(body: string) {
  const lines = body.split(/\r?\n/);
  const parsed = richJsonLine(body);
  return {
    lines: lines.filter((_line, index) => index !== parsed.index),
    options: tableDataFromValue(parsed.value),
  };
}

function tableAt(value: string, selectionStart: number, selectionEnd: number) {
  const lines = contentLines(value);
  const lineIndex = lines.findIndex((line) => selectionStart >= line.start && selectionStart <= line.end) ?? -1;
  if (lineIndex < 0 || !tableRow(lines[lineIndex].text)) return null;
  let first = lineIndex;
  while (first > 0 && tableRow(lines[first - 1].text)) first -= 1;
  if (!tableSeparator(lines[first + 1]?.text ?? "")) return null;
  let last = first + 1;
  while (last + 1 < lines.length && tableRow(lines[last + 1].text)) last += 1;
  const start = lines[first].start;
  const end = lines[last].end;
  if (!selectionIntersects(selectionStart, selectionEnd, start, end)) return null;
  return { start, end, source: value.slice(start, end), lines: lines.slice(first, last + 1).map((line) => line.text), options: tableDataFromValue(null) };
}

export function editorContextFor(value: string, selectionStart: number, selectionEnd: number, titleFocused = false): EditorContext {
  if (titleFocused) return { kind: "title", role: "title", label: "Section title", start: 0, end: value.length, source: value };
  const rich = richBlockAt(value, selectionStart, selectionEnd);
  if (rich) {
    if (rich.kind === "table") {
      const table = tableContentFromBody(rich.body);
      return { kind: "table", label: "Data table", start: rich.start, end: rich.end, source: value.slice(rich.start, rich.end), blockBody: rich.body, tableLines: table.lines, tableOptions: table.options };
    }
    if (rich.kind === "chart") return { kind: "chart", label: "Chart / graph", start: rich.start, end: rich.end, source: value.slice(rich.start, rich.end), blockBody: rich.body, chart: chartDataFromJson(rich.body) };
    const parsed = richJsonLine(rich.body);
    const options = objectValue(parsed.value) ? parsed.value : {};
    return { kind: "callout", label: "Callout", start: rich.start, end: rich.end, source: value.slice(rich.start, rich.end), blockBody: rich.body, calloutTitle: typeof options.title === "string" ? options.title : "Note", calloutTone: typeof options.tone === "string" ? options.tone : "note", calloutPresentation: richPresentationFromValue(options) };
  }
  const table = tableAt(value, selectionStart, selectionEnd);
  if (table) return { kind: "table", label: "Data table", start: table.start, end: table.end, source: table.source, tableLines: table.lines, tableOptions: table.options };
  const block = canvasBlocks(value).find((item) => selectionIntersects(selectionStart, selectionEnd, item.start, item.end));
  if (!block) return { kind: "none", label: "Nothing selected", start: selectionStart, end: selectionEnd, source: "" };
  if (block.kind === "image" && block.image) return { kind: "image", label: "Image", start: block.start, end: block.end, source: block.source, image: block.image };
  if (block.kind === "text") {
    const heading = block.level;
    if (heading) return { kind: "heading", role: `heading${heading}` as BookTextRole, label: `Heading ${heading}`, start: block.start, end: block.end, source: block.source, presentation: block.presentation };
    if (block.role === "quote") return { kind: "quote", role: "quote", label: "Quote", start: block.start, end: block.end, source: block.source, presentation: block.presentation };
    return { kind: "paragraph", role: "paragraph", label: "Paragraph", start: block.start, end: block.end, source: block.source, presentation: block.presentation };
  }
  return { kind: "none", label: "Nothing selected", start: selectionStart, end: selectionEnd, source: "" };
}

export function tableBlockText(lines: string[], options: TableData) {
  return `:::table\n${JSON.stringify(options)}\n${lines.join("\n")}\n:::`;
}

export function chartBlockText(data: ChartData) {
  return `:::chart\n${JSON.stringify(data)}\n:::`;
}

export function calloutBlockText(title: string, tone: string, content: string, presentation: RichPresentation = DEFAULT_RICH_PRESENTATION) {
  return `:::callout\n${JSON.stringify({ title, tone, ...presentation })}\n${content}\n:::`;
}

const CANVAS_LAYOUT_PATTERN = /\s*<!--\s*note-me:layout\s+([^>]*?)\s*-->\s*$/i;

function layoutAttributes(value: string) {
  const attributes = new Map<string, string>();
  for (const token of value.split(/\s+/).filter(Boolean)) {
    const separator = token.indexOf("=");
    if (separator <= 0) continue;
    attributes.set(token.slice(0, separator).toLocaleLowerCase(), token.slice(separator + 1));
  }
  return attributes;
}

function canvasLayoutFromSource(source: string) {
  const match = CANVAS_LAYOUT_PATTERN.exec(source);
  if (!match || match.index === undefined) return { clean: source, suffix: "", presentation: { ...DEFAULT_RICH_PRESENTATION } };
  const clean = source.slice(0, match.index).replace(/\s+$/, "");
  const attributes = layoutAttributes(match[1]);
  const width = Math.min(100, Math.max(20, Number(attributes.get("width")) || 100));
  const alignValue = attributes.get("align");
  const align = ["left", "center", "right"].includes(alignValue ?? "") ? alignValue as RichAlign : "left";
  return {
    clean,
    suffix: source.slice(clean.length),
    presentation: {
      width,
      align,
      ...(attributes.has("x") ? { x: clampPresentationX(Number(attributes.get("x")), width) } : {}),
      ...(attributes.has("y") ? { y: clampPresentationY(Number(attributes.get("y"))) } : {}),
      ...(attributes.has("height") ? { height: clampPresentationHeight(Number(attributes.get("height"))) } : {}),
      ...(attributes.has("z") ? { z: clampPresentationZ(Number(attributes.get("z"))) } : {}),
      ...(attributes.has("bleed") ? { bleed: true } : {}),
      ...(attributes.has("style") ? { styleId: clampStyleId(attributes.get("style")) } : {}),
    },
  };
}

function canvasLayoutComment(presentation: RichPresentation) {
  const hasCustomX = presentation.x !== undefined && !(presentation.x === 0 && presentation.align === "left");
  const hasLayout = presentation.width !== 100 || presentation.align !== "left" || hasCustomX || presentation.y !== undefined || presentation.height !== undefined || presentation.z !== undefined || presentation.bleed || Boolean(presentation.styleId);
  if (!hasLayout) return "";
  const attributes = [`width=${presentation.width}`, `align=${presentation.align}`];
  if (hasCustomX) attributes.push(`x=${clampPresentationX(presentation.x, presentation.width)}`);
  if (presentation.y !== undefined) attributes.push(`y=${clampPresentationY(presentation.y)}`);
  if (presentation.height !== undefined) attributes.push(`height=${clampPresentationHeight(presentation.height)}`);
  if (presentation.z !== undefined) attributes.push(`z=${clampPresentationZ(presentation.z)}`);
  if (presentation.bleed) attributes.push("bleed=1");
  if (presentation.styleId) attributes.push(`style=${clampStyleId(presentation.styleId)}`);
  return ` <!-- note-me:layout ${attributes.join(" ")} -->`;
}

export const EMPTY_CANVAS_PARAGRAPH = "\u200B";

/** Replace one editing frame and hand multi-paragraph pastes to their new frames. */
export function canvasTextEdit(content: string, block: CanvasBlock, value: string, cursor: number) {
  const clean = value.replace(/\u200B/g, "") || EMPTY_CANVAS_PARAGRAPH;
  const replacement = `${block.editPrefix}${clean}${block.editSuffix}`;
  const parsed = canvasBlocks(replacement);
  const offset = block.editPrefix.length + Math.max(0, Math.min(clean.length, cursor));
  const target = parsed.find((candidate) => candidate.end >= offset) ?? parsed[parsed.length - 1];
  return {
    content: content.slice(0, block.start) + replacement + content.slice(block.end),
    split: parsed.length > 1,
    focus: target ? { start: block.start + target.start, cursor: plainTextContent(replacement.slice(target.start + target.editPrefix.length, Math.max(target.start + target.editPrefix.length, offset))).length } : null,
  };
}
export const CANVAS_SOFT_BREAK = "\u2028";
export const CANVAS_FREE_LAYOUT_MARKER = "<!-- note-me:free-layout -->";
const CANVAS_FREE_LAYOUT_PATTERN = /<!--\s*note-me:free-layout\s*-->/gi;

export function chapterUsesFreeLayout(content: string) {
  return /<!--\s*note-me:free-layout\s*-->/i.test(content);
}

export function setChapterFreeLayout(content: string, free: boolean) {
  const clean = content.replace(CANVAS_FREE_LAYOUT_PATTERN, "").replace(/\s+$/, "");
  return free ? `${clean}\n\n${CANVAS_FREE_LAYOUT_MARKER}` : clean;
}

function stripCanvasModeMarkers(value: string) {
  return value.replace(CANVAS_FREE_LAYOUT_PATTERN, (match) => " ".repeat(match.length));
}

export function canvasTextSource(source: string, presentation: RichPresentation) {
  const clean = canvasLayoutFromSource(source).clean.replace(/\s+$/, "");
  return `${clean}${canvasLayoutComment(presentation)}`;
}

export function restyleCanvasTextSource(source: string, role: BookTextRole, presentation: RichPresentation = DEFAULT_RICH_PRESENTATION) {
  const clean = canvasLayoutFromSource(source).clean.trim();
  const body = clean.replace(/^#{1,6}\s+/, "").replace(/^>\s?/gm, "").trim();
  if (!body) return canvasTextSource(source, presentation);
  if (role === "quote") {
    return canvasTextSource(body.split(/\r?\n/).map((line) => `> ${line}`).join("\n"), presentation);
  }
  if (role.startsWith("heading")) {
    const level = Math.min(6, Math.max(1, Number(role.slice(-1)) || 1));
    return canvasTextSource(`${"#".repeat(level)} ${body.replace(/\r?\n+/g, " ").trim()}`, presentation);
  }
  return canvasTextSource(body, presentation);
}

export function canvasParagraphBreak(block: CanvasBlock, selectionStart: number, selectionEnd: number, afterPresentation: Partial<RichPresentation> = {}) {
  if (block.kind !== "text") return null;
  const display = block.display.replace(/\u200B/g, "");
  const localStart = Math.max(0, Math.min(display.length, selectionStart));
  const localEnd = Math.max(localStart, Math.min(display.length, selectionEnd));
  const before = display.slice(0, localStart);
  const after = display.slice(localEnd);
  if (!before.trim() && !after.trim()) return null;
  const role = block.role ?? "paragraph";
  const nextRole: BookTextRole = block.level ? "paragraph" : role === "quote" ? "quote" : "paragraph";
  const presentation = block.presentation;
  const afterStyle = { ...presentation, ...afterPresentation };
  const beforeSource = before.trim() ? restyleCanvasTextSource(before, role, presentation) : canvasTextSource(EMPTY_CANVAS_PARAGRAPH, presentation);
  const afterSource = after.trim() ? restyleCanvasTextSource(after, nextRole, afterStyle) : canvasTextSource(EMPTY_CANVAS_PARAGRAPH, afterStyle);
  return { source: `${beforeSource}\n\n${afterSource}`, afterOffset: beforeSource.length + 2 };
}

/** Keep inserted structured blocks on their own source lines beside prose. */
export function canvasBlockInsertion(content: string, selectionStart: number, selectionEnd: number, block: string) {
  const start = Math.max(0, Math.min(content.length, selectionStart));
  const end = Math.max(start, Math.min(content.length, selectionEnd));
  const source = block.trim();
  const before = content.slice(0, start);
  const after = content.slice(end);
  const prefix = before && !/\n\s*$/.test(before) ? "\n\n" : "";
  const suffix = after && !/^\s*\n/.test(after) ? "\n\n" : "";
  const replacement = `${prefix}${source}${suffix}`;
  const cursor = prefix.length + Math.max(0, source.length - 4);
  return { replacement, selectionStart: cursor, selectionEnd: cursor };
}

export function addTableRow(lines: string[]) {
  const columnCount = splitTableCells(lines[0] ?? "").length;
  return [...lines, `| ${Array.from({ length: Math.max(1, columnCount) }, () => "").join(" | ")} |`];
}

export function addTableColumn(lines: string[]) {
  return lines.map((line, index) => {
    const cells = splitTableCells(line);
    cells.push(index === 1 ? "---" : "");
    return `| ${cells.join(" | ")} |`;
  });
}

export function removeTableRow(lines: string[]) {
  return lines.length > 2 ? lines.slice(0, -1) : lines;
}

export function removeTableColumn(lines: string[]) {
  if (splitTableCells(lines[0] ?? "").length <= 1) return lines;
  return lines.map((line) => `| ${splitTableCells(line).slice(0, -1).join(" | ")} |`);
}

function tableCellText(value: string) {
  return value.replace(/[\r\n]+/g, " ").replace(/\|/g, "\\|");
}

export function updateTableCell(lines: string[], rowIndex: number, columnIndex: number, value: string) {
  if (rowIndex === 1 || !lines[rowIndex]) return lines;
  const cells = splitTableCells(lines[rowIndex]);
  if (columnIndex >= cells.length) return lines;
  cells[columnIndex] = tableCellText(value);
  return lines.map((line, index) => index === rowIndex ? `| ${cells.join(" | ")} |` : line);
}

export interface CanvasBlock {
  kind: "text" | "image" | RichBlockKind;
  start: number;
  end: number;
  source: string;
  display: string;
  editPrefix: string;
  editSuffix: string;
  role?: BookTextRole;
  level?: number;
  image?: ReturnType<typeof parseImageLine>;
  tableLines?: string[];
  tableOptions?: TableData;
  chart?: ChartData | null;
  calloutTitle?: string;
  calloutTone?: string;
  calloutPresentation?: RichPresentation;
  presentation: RichPresentation;
}

function canvasBlockSpecial(value: string) {
  const trimmed = canvasLayoutFromSource(value).clean.trim();
  return Boolean(
    /^:::\s*(table|chart|callout)\s*$/i.test(trimmed)
    || /^```(?:chart|graph)\s*$/i.test(trimmed)
    || /^!\[[^\]]*\]\([^)]+\)(?:\{[^}]*\})?\s*$/.test(trimmed)
    || /^(#{1,6})\s+/.test(trimmed)
    || /^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)
    || /^>\s?/.test(trimmed),
  );
}

export function canvasBlocks(value: string): CanvasBlock[] {
  const lines = contentLines(stripCanvasModeMarkers(value));
  const blocks: CanvasBlock[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const lineLayout = canvasLayoutFromSource(line.text);
    const trimmed = lineLayout.clean.trim();
    if (!trimmed) continue;
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({
        kind: "text",
        start: line.start,
        end: line.end,
        source: line.text,
        display: "❧",
        editPrefix: "",
        editSuffix: lineLayout.suffix,
        role: "paragraph",
        presentation: { ...lineLayout.presentation, width: 100, align: "center", styleId: lineLayout.presentation.styleId ?? "scene-break" },
      });
      continue;
    }
    const directive = /^:::\s*(table|chart|callout)\s*$/i.exec(trimmed);
    const chartFence = /^```(?:chart|graph)\s*$/i.test(trimmed);
    if (directive || chartFence) {
      const closing = directive ? ":::" : "```";
      const closingIndex = lines.findIndex((_candidate, candidateIndex) => candidateIndex > index && lines[candidateIndex].text.trim() === closing);
      if (closingIndex !== -1) {
        const start = line.start;
        const end = lines[closingIndex].end;
        const source = value.slice(start, end);
        const body = lines.slice(index + 1, closingIndex).map((item) => item.text).join("\n");
        const kind = (directive?.[1].toLocaleLowerCase() ?? "chart") as RichBlockKind;
        if (kind === "table") {
          const table = tableContentFromBody(body);
          blocks.push({ kind, start, end, source, display: source, editPrefix: "", editSuffix: "", tableLines: table.lines, tableOptions: table.options, presentation: { width: table.options.width, align: table.options.align, ...(table.options.x !== undefined ? { x: table.options.x } : {}), ...(table.options.y !== undefined ? { y: table.options.y } : {}), ...(table.options.z !== undefined ? { z: table.options.z } : {}), ...(table.options.bleed ? { bleed: true } : {}) } });
        } else if (kind === "chart") {
          const chart = chartDataFromJson(body);
          blocks.push({ kind, start, end, source, display: source, editPrefix: "", editSuffix: "", chart, presentation: chart ? { width: chart.width, align: chart.align, ...(chart.x !== undefined ? { x: chart.x } : {}), ...(chart.y !== undefined ? { y: chart.y } : {}), ...(chart.z !== undefined ? { z: chart.z } : {}), ...(chart.bleed ? { bleed: true } : {}) } : { ...DEFAULT_RICH_PRESENTATION, align: "center" } });
        } else {
          const parsed = richJsonLine(body);
          const options = objectValue(parsed.value) ? parsed.value : {};
          const presentation = richPresentationFromValue(options);
          blocks.push({ kind, start, end, source, display: source, editPrefix: "", editSuffix: "", calloutTitle: typeof options.title === "string" ? options.title : "Note", calloutTone: typeof options.tone === "string" ? options.tone : "note", calloutPresentation: presentation, presentation });
        }
        index = closingIndex;
        continue;
      }
    }
    if (tableRow(line.text) && tableSeparator(lines[index + 1]?.text ?? "")) {
      const start = line.start;
      const tableLines = [line.text, lines[index + 1].text];
      index += 2;
      while (index < lines.length && tableRow(lines[index].text)) {
        tableLines.push(lines[index].text);
        index += 1;
      }
      index -= 1;
      const end = lines[index].end;
      blocks.push({ kind: "table", start, end, source: value.slice(start, end), display: value.slice(start, end), editPrefix: "", editSuffix: "", tableLines, tableOptions: tableDataFromValue(null), presentation: { ...DEFAULT_RICH_PRESENTATION } });
      continue;
    }
    const image = parseImageLine(line.text);
    if (image) {
      blocks.push({ kind: "image", start: line.start, end: line.end, source: line.text, display: line.text, editPrefix: "", editSuffix: "", image, presentation: { width: image.presentation.width, align: image.presentation.align, ...(image.presentation.x !== undefined ? { x: image.presentation.x } : {}), ...(image.presentation.y !== undefined ? { y: image.presentation.y } : {}), ...(image.presentation.z !== undefined ? { z: image.presentation.z } : {}), ...(image.presentation.bleed ? { bleed: true } : {}) } });
      continue;
    }
    const heading = /^(#{1,6})\s+([\s\S]+?)(\s*)$/.exec(trimmed);
    if (heading) {
      const display = heading[2];
      const displayStart = lineLayout.clean.indexOf(display);
      blocks.push({ kind: "text", start: line.start, end: line.end, source: line.text, display, editPrefix: lineLayout.clean.slice(0, displayStart), editSuffix: `${heading[3]}${lineLayout.suffix}`, role: `heading${heading[1].length}` as BookTextRole, level: heading[1].length, presentation: lineLayout.presentation });
      continue;
    }
    const quote = /^>\s?(.+?)(\s*)$/.exec(trimmed);
    if (quote) {
      const display = quote[1];
      const displayStart = lineLayout.clean.indexOf(display);
      blocks.push({ kind: "text", start: line.start, end: line.end, source: line.text, display, editPrefix: lineLayout.clean.slice(0, displayStart), editSuffix: `${quote[2]}${lineLayout.suffix}`, role: "quote", presentation: lineLayout.presentation });
      continue;
    }
    const start = line.start;
    let end = line.end;
    while (index + 1 < lines.length && lines[index + 1].text.trim() && !canvasBlockSpecial(lines[index + 1].text)) {
      index += 1;
      end = lines[index].end;
    }
    const source = value.slice(start, end);
    const blockLayout = canvasLayoutFromSource(source);
    blocks.push({ kind: "text", start, end, source, display: blockLayout.clean, editPrefix: "", editSuffix: blockLayout.suffix, role: "paragraph", presentation: blockLayout.presentation });
  }
  return blocks;
}

export function tocTitle(book: Book) {
  return book.toc_title.trim() || "Contents";
}

function tocEntriesMarkdown(book: Book, chapters: Chapter[]) {
  const entries = buildBookToc(book, chapters);
  if (entries.length === 0) return "";
  return [
    `## ${tocTitle(book)}`,
    "",
    ...entries.map((entry) => `${"  ".repeat(Math.max(0, entry.level - 1))}- [${entry.label}](#${entry.id})`),
    "",
  ].join("\n");
}

function tocEntriesText(book: Book, chapters: Chapter[]) {
  const entries = buildBookToc(book, chapters);
  if (entries.length === 0) return [];
  return [tocTitle(book), "", ...entries.map((entry) => `${"  ".repeat(Math.max(0, entry.level - 1))}${entry.label}`), ""];
}

function tocEntriesHtml(book: Book, chapters: Chapter[]) {
  const entries = buildBookToc(book, chapters);
  if (entries.length === 0) return "";
  const showPages = layoutForBook(book).contents.pageNumbers;
  const plan = bookPagePlan(book, chapters);
  const measured = readBookPaginationMeasurement(book, chapters);
  const references = entries.map((entry) => showPages ? contentsPageReference(entry, plan, measured?.sections) : null);
  const estimated = references.some((reference) => reference?.source === "estimate");
  return `<nav class="book-toc" aria-label="${escapeHtml(tocTitle(book))}"><h2>${escapeHtml(tocTitle(book))}</h2><ol>${entries.map((entry, index) => `<li style="--toc-indent: ${Math.max(0, entry.level - 1)}"><a href="#${entry.id}"><span>${escapeHtml(entry.label)}</span>${references[index] ? `<span class="toc-page-reference" data-reference-source="${references[index]!.source}">${escapeHtml(references[index]!.label)}</span>` : ""}</a></li>`).join("")}</ol>${estimated ? '<p class="toc-page-reference-note">Page references are planning estimates. Re-measure the browser proof after layout changes.</p>' : ""}</nav>`;
}

function chapterNumberFor(chapters: Chapter[], index: number) {
  return chapters.slice(0, index + 1).filter((chapter) => chapter.chapter_kind === "chapter").length;
}

export function bookMarkdown(book: Book, chapters: Chapter[]) {
  const frontMatter = [
    "---",
    `title: ${JSON.stringify(book.title)}`,
    `subtitle: ${JSON.stringify(book.subtitle)}`,
    `author: ${JSON.stringify(book.author)}`,
    `genre: ${JSON.stringify(book.genre)}`,
    `trim_size: \"${book.trim_size}\"`,
    `word_goal: ${book.word_goal}`,
    "---",
    "",
  ].join("\n");
  const orderedChapters = orderBookChapters(chapters);
  const sections = bookReaderSections(book, chapters).map((section) => {
    if (section.kind === "contents") return tocEntriesMarkdown(book, chapters);
    if (section.kind === "title") return `# ${book.title}\n\n${[book.subtitle, book.author].filter(Boolean).join("\n\n")}`;
    if (section.kind === "matter") return `<a id="${matterAnchorId(section.matter.key)}"></a>\n## ${section.matter.title}\n\n${addMarkdownHeadingAnchors(section.matter.content.trim(), matterAnchorId(section.matter.key))}\n`;
    const chapter = section.chapter;
    return `<a id="${sectionAnchorId(chapter.id)}"></a>\n# ${chapterHeading(chapter, orderedChapters.indexOf(chapter), orderedChapters)}\n\n${addMarkdownHeadingAnchors(chapter.content.replace(/\u200B/g, "").replace(/<!--\s*note-me:free-layout\s*-->/gi, "").trim(), sectionAnchorId(chapter.id))}\n`;
  });
  return [frontMatter, ...sections].filter(Boolean).join("\n\n");
}

function sectionPageStyle(layout: BookLayout) {
  return `${pageMarginVariables(layout)}--document-accent:${layout.accentColor};background-color:${layout.pageColor};${pagePatternBackgroundCss(layout)}`;
}

function sectionPageRules(book: Book, chapters: Chapter[], layouts: Map<number, BookLayout>) {
  return chapters.map((chapter) => {
    const layout = layouts.get(chapter.id);
    if (!layout) return "";
    const name = `book-page-${chapter.id}`;
    return `@page ${name}{size:${trimCssSize(book.trim_size)};margin:${layout.pageMargins.top}in ${layout.pageMargins.right}in ${layout.pageMargins.bottom}in ${layout.pageMargins.left}in;}.${name}{page:${name};}`;
  }).join("");
}

export function bookHtml(book: Book, chapters: Chapter[], options: BookPublishingOptions = {}) {
  const title = escapeHtml(book.title || "Untitled manuscript");
  const layout = layoutForBook(book);
  const coverPage = layout.cover.enabled ? coverPageHtml(book, layout) : "";
  const orderedChapters = orderBookChapters(chapters);
  const chapterLayouts = new Map(orderedChapters.map((chapter) => [chapter.id, layoutForChapter(book, chapter)]));
  const renderMarkdown = (value: string, prefix?: string, pageLayout: BookLayout = layout) => wrapFreeLayoutHtml(value, markdownToHtml(value, prefix, pageLayout.typography, pageLayout.paragraphStyles), book.trim_size);
  const pageRules = sectionPageRules(book, orderedChapters, chapterLayouts);
  const subtitle = book.subtitle ? `<p class="subtitle">${escapeHtml(book.subtitle)}</p>` : "";
  const author = book.author ? `<p class="author">${escapeHtml(book.author)}</p>` : "";
  const titlePageChapter = orderedChapters.find((chapter) => chapterIsTitlePage(chapter.chapter_kind));
  const explicitBlackInk = layout.typography.paragraph.color.toLocaleLowerCase() === "#000000";
  const bodyInk = explicitBlackInk ? "#000000" : "#24211e";
  const footerInk = explicitBlackInk ? "#000000" : "#6f6259";
  const plan = bookPagePlan(book, chapters);
  const folios = new Map(plan.sections.map((section) => [section.id, section.numbering?.first ?? null]));
  const titlePageHtml = titlePageChapter
     ? (() => {
         const titleLayout = chapterLayouts.get(titlePageChapter.id) ?? layout;
         return `<section id="${sectionAnchorId(titlePageChapter.id)}" data-pagination-section="chapter:${titlePageChapter.id}" data-pagination-role="title" class="title-page book-page-${titlePageChapter.id}" style="${sectionPageStyle(titleLayout)}">${bookChromeHtml(book, titleLayout, layoutSectionKey("opening", titlePageChapter.id), titlePageChapter.title || "Title page", "opening", 0, folios.get(`chapter:${titlePageChapter.id}`))}${manuscriptTitleHtml(titlePageChapter.title || book.title || "Untitled manuscript", titleLayout, 1)}${renderMarkdown(titlePageChapter.content, sectionAnchorId(titlePageChapter.id), titleLayout)}</section>`;
       })()
    : `<section data-pagination-section="matter:title-page" data-pagination-role="title" class="title-page">${bookChromeHtml(book, layout, layoutSectionKey("opening"), "Title page", "opening", 0, folios.get("matter:title-page"))}${manuscriptTitleHtml(book.title || "Untitled manuscript", layout, 1)}${subtitle}${author}</section>`;
  const interior = bookReaderSections(book, chapters).map((section) => {
    if (section.kind === "title" || section.kind === "chapter" && section.chapter.id === titlePageChapter?.id) return titlePageHtml;
    if (section.kind === "contents") {
      const contents = tocEntriesHtml(book, chapters);
      return contents ? `<section data-pagination-section="contents" data-pagination-role="contents" class="page-break">${bookChromeHtml(book, layout, "contents", tocTitle(book), "contents", 0, folios.get(section.id))}${contents}</section>` : "";
    }
    if (section.kind === "matter") {
      const matter = section.matter;
      const band = matter.group === "front" ? "opening" : "closing";
      return `<section id="${matterAnchorId(matter.key)}" data-pagination-section="${section.id}" data-pagination-role="matter" class="book-matter page-break">${bookChromeHtml(book, layout, band, matter.title, band, 0, folios.get(section.id))}<h2 class="book-heading-1">${escapeHtml(matter.title)}</h2>${renderMarkdown(matter.content, matterAnchorId(matter.key))}</section>`;
    }
    const chapter = section.chapter;
    const chapterLayout = chapterLayouts.get(chapter.id) ?? layout;
    if (chapterIsHalfTitlePage(chapter.chapter_kind)) {
      const y = sectionTitlePositionY(chapter.layout_json) ?? DEFAULT_HALF_TITLE_POSITION_Y;
      return `<section id="${sectionAnchorId(chapter.id)}" data-pagination-section="${section.id}" data-pagination-role="title" class="title-page half-title-page book-page-${chapter.id}" style="${sectionPageStyle(chapterLayout)}"><div class="half-title-placement" style="margin-top:${y}cqw">${manuscriptTitleHtml(chapter.title || book.title, chapterLayout, 1)}</div></section>`;
    }
    const index = orderedChapters.indexOf(chapter);
    const band = chapterPageBand(chapter);
    const label = chapterTitleHeading(chapter, index, orderedChapters);
    const customOpening = hasStyledChapterOpening(chapter.content);
    const opener = chapterOpenerForPublishing(chapter.layout_json);
    const showKicker = !customOpening && !opener?.enabled && band === "story" && chapterHasDistinctTitle(chapter, index, orderedChapters);
    return `<section id="${sectionAnchorId(chapter.id)}" data-pagination-section="${section.id}" data-pagination-role="chapter" data-page-composition="${chapterLayout.pageComposition}" class="${band === "story" ? "chapter" : "book-matter"}${chapterLayout.pageComposition === "opening-spread" ? " opening-spread" : ""} book-page-${chapter.id} page-break" style="${sectionPageStyle(chapterLayout)}">${bookChromeHtml(book, chapterLayout, layoutSectionKey(band, chapter.id), label, band, 0, folios.get(section.id))}${showKicker ? `<p class="chapter-kicker">${chapterDisplayLabel(chapter, index, orderedChapters)}</p>` : ""}${customOpening ? "" : opener?.enabled ? chapterOpenerHtml(chapter, index, orderedChapters, chapterLayout, opener) : manuscriptTitleHtml(label, chapterLayout)}${renderMarkdown(chapter.content, sectionAnchorId(chapter.id), chapterLayout)}</section>`;
  }).join("\n");
  const embeddedFontsCss = embeddedFontFaceCss(options.embeddedFonts ?? [], (font) => `data:${fontMimeType(font.format)};base64,${bytesToBase64(font.bytes)}`);
  const paginationCss = [
    paginationBoundaryCss(),
    paginationBreakRule(".title-page", "after"),
    paginationBreakRule(".page-break", "before"),
    paginationBreakRule(".book-toc", "after"),
  ].join(" ");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<style>
@page { size: ${trimCssSize(book.trim_size)}; margin: ${layout.pageMargins.top}in ${layout.pageMargins.right}in ${layout.pageMargins.bottom}in ${layout.pageMargins.left}in; }
@page book-cover { size: ${trimCssSize(book.trim_size)}; margin: 0; }
${pageRules}
${embeddedFontsCss}
* { box-sizing: border-box; }
 body { ${pageMarginVariables(layout)}--document-accent: ${layout.accentColor}; margin: 0; color: ${bodyInk}; background-color: ${layout.pageColor}; ${pagePatternBackgroundCss(layout)} print-color-adjust: exact; -webkit-print-color-adjust: exact; font-family: ${fontCss(book.font_family)}; font-size: ${book.font_size}pt; line-height: ${book.line_height}; } ${typographyCss(layout)}${paragraphStylesCss(layout)}${imagePresentationCss()}${richBlockCss(layout)}${freeLayoutCss(book.trim_size)}${coverCss()} .opening-spread { break-before: left; page-break-before: left; } ${paginationCss}
 .title-page { min-height: 70vh; display: flex; flex-direction: column; justify-content: center; text-align: center; }
.half-title-page { container-type: inline-size; min-height: 100vh; margin: 0; justify-content: flex-start; break-after: page; page-break-after: always; }
h1 { margin: 0; font-size: 2.6em; line-height: 1.05; } .subtitle { margin: 1.3em 0 0; font-size: 1.15em; } .author { margin-top: 5em; font-size: .9em; text-transform: uppercase; letter-spacing: .16em; }
 .chapter, .book-matter { max-width: 100%; } .chapter-kicker { color: ${explicitBlackInk ? "#000000" : "#8b6a43"}; font-size: .7em; letter-spacing: .18em; text-align: center; text-transform: uppercase; } .chapter-opener { margin-bottom: 2.3em; } .chapter-opener-center { text-align: center; } .chapter-opener-label { margin: 0 0 .7em; color: ${explicitBlackInk ? "#000000" : "#8b6a43"}; font-size: .7em; font-weight: 700; letter-spacing: .2em; text-transform: uppercase; } .chapter-opener-ornament { margin-top: .7em; color: ${explicitBlackInk ? "#000000" : "#8b6a43"}; font-size: 1.25em; text-align: center; } h2 { margin: .45em 0 1.6em; font-size: 1.8em; } p { margin: 0 0 ${book.paragraph_spacing}em; text-align: justify; } img { display: block; max-width: 100%; height: auto; margin: 1.4em auto; } blockquote { margin: 1.4em 2em; font-style: italic; color: ${bodyInk}; } .scene-break { margin: 1.8em 0; text-align: center; letter-spacing: .08em; color: ${bodyInk}; } .book-toc a{display:flex;align-items:baseline;gap:1em;text-decoration:none;color:inherit}.book-toc a>span:first-child{flex:1;min-width:0}.toc-page-reference{min-width:5ch;text-align:right;font-variant-numeric:tabular-nums}.toc-page-reference-note{font-size:.7em;text-align:left;color:inherit}.book-toc li { margin: .35em 0; margin-left: calc(var(--toc-indent) * 1.2em); list-style: none; } .book-chrome { margin: 0 0 2em; font-size: .68em; letter-spacing: .08em; text-transform: uppercase; color: ${bodyInk}; } .book-chrome-row { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1em; min-height: 1.4em; } .book-chrome-row span:nth-child(2) { text-align: center; } .book-chrome-row span:last-child { text-align: right; } .book-chrome-row.footer { margin-top: .7em; color: ${footerInk}; }
</style></head><body>
${coverPage}
${interior}
</body></html>`;
}

export function bookText(book: Book, chapters: Chapter[]) {
  const ordered = orderBookChapters(chapters);
  return bookReaderSections(book, chapters).flatMap((section) => {
    if (section.kind === "contents") return tocEntriesText(book, chapters);
    if (section.kind === "title") return [book.title, book.subtitle, book.author, ""];
    if (section.kind === "matter") return [section.matter.title, "", plainTextContent(section.matter.content), ""];
    return [chapterHeading(section.chapter, ordered.indexOf(section.chapter), ordered), "", plainTextContent(section.chapter.content), ""];
  }).filter((line, index, all) => !(line === "" && all[index - 1] === "")).join("\n");
}

function docxXml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&apos;");
}

function docxPageMarker(layout: BookLayout) {
  return layout.pageNumbering.style === "custom"
    ? (layout.pageNumbering.customFormat.replace(/\{n\}/g, "{{page}}") || "{{page}}")
    : "{{page}}";
}

function docxRuns(value: string, layout: BookLayout) {
  return value.split(/(\{\{page\}\})/gi).map((part) => {
    if (part.toLocaleLowerCase() === "{{page}}") {
      const switchValue = layout.pageNumbering.style === "roman-lower" ? "PAGE \\* roman" : layout.pageNumbering.style === "roman-upper" ? "PAGE \\* ROMAN" : "PAGE";
      return `<w:fldSimple w:instr="${switchValue}"><w:r><w:t>1</w:t></w:r></w:fldSimple>`;
    }
    return part ? `<w:r><w:t xml:space="preserve">${docxXml(part)}</w:t></w:r>` : "";
  }).join("");
}

function docxPropertyBody(properties: string) {
  return properties.replace(/^<w:rPr>/, "").replace(/<\/w:rPr>$/, "");
}

function docxMergeProperties(...properties: string[]) {
  const body = properties.filter(Boolean).map(docxPropertyBody).join("");
  return body ? `<w:rPr>${body}</w:rPr>` : "";
}

type DocxInlineSegment = { text: string; properties: string };
type DocxInlineKind = "bold" | "italic" | "strike" | "underline" | "code";

function docxInlineProperties(kind: "bold" | "italic" | "strike" | "underline" | "code") {
  if (kind === "bold") return "<w:rPr><w:b/></w:rPr>";
  if (kind === "italic") return "<w:rPr><w:i/></w:rPr>";
  if (kind === "strike") return "<w:rPr><w:strike/></w:rPr>";
  if (kind === "underline") return "<w:rPr><w:u w:val=\"single\"/></w:rPr>";
  return "<w:rPr><w:rFonts w:ascii=\"Consolas\" w:hAnsi=\"Consolas\"/><w:shd w:fill=\"F4EEE7\"/></w:rPr>";
}

function docxInlineSegments(value: string, inherited = "", depth = 0): DocxInlineSegment[] {
  if (!value) return [];
  if (depth > 8) return [{ text: value, properties: inherited }];
  const patterns: Array<{ kind: DocxInlineKind; pattern: RegExp }> = [
    { kind: "bold", pattern: /\*\*([^*]+)\*\*/ },
    { kind: "bold", pattern: /__([^_]+)__/ },
    { kind: "strike", pattern: /~~([^~]+)~~/ },
    { kind: "underline", pattern: /\+\+([^+]+)\+\+/ },
    { kind: "code", pattern: /`([^`]+)`/ },
    { kind: "italic", pattern: /\*([^*]+)\*/ },
    { kind: "italic", pattern: /(?<![\w])_([^_]+)_(?![\w])/ },
  ];
  let next: { index: number; end: number; kind: DocxInlineKind; match: RegExpExecArray } | null = null;
  for (const entry of patterns) {
    const match = entry.pattern.exec(value);
    if (!match) continue;
    if (!next || match.index < next.index) next = { index: match.index, end: match.index + match[0].length, kind: entry.kind, match };
  }
  if (!next) return [{ text: value, properties: inherited }];
  const properties = docxMergeProperties(inherited, docxInlineProperties(next.kind));
  return [
    ...(next.index ? docxInlineSegments(value.slice(0, next.index), inherited, depth + 1) : []),
    ...docxInlineSegments(next.match[1], properties, depth + 1),
    ...docxInlineSegments(value.slice(next.end), inherited, depth + 1),
  ];
}

function docxStyledRuns(value: string, style: BookTextStyle, layout: BookLayout) {
  let wordIndex = 0;
  let dropCapUsed = false;
  const nestedProperties = style.nestedStyle === "none" ? "" : `<w:rPr><w:rFonts w:ascii="${docxXml(docxFontFamily({ ...style, fontFamily: style.nestedFontFamily }))}" w:hAnsi="${docxXml(docxFontFamily({ ...style, fontFamily: style.nestedFontFamily }))}"/>${style.nestedStyle === "small-caps" ? "<w:smallCaps/>" : style.nestedStyle === "bold" ? "<w:b/>" : style.nestedStyle === "italic" ? "<w:i/>" : ""}${style.nestedStyle === "accent" ? `<w:color w:val="${style.nestedColor.slice(1).toUpperCase()}"/>` : ""}</w:rPr>`;
  return docxInlineSegments(value).map((segment) => segment.text.split(/(\s+)/).map((token) => {
    if (!token) return "";
    if (token.includes(CANVAS_SOFT_BREAK)) {
      return token.replace(/[ \t]*\u2028[ \t]*/g, CANVAS_SOFT_BREAK).split(CANVAS_SOFT_BREAK).map((part, index) => `${index ? "<w:br/>" : ""}${part ? docxRuns(part, layout) : ""}`).join("");
    }
    if (/\s+/.test(token)) return docxRuns(token, layout);
    const nested = style.nestedStyle !== "none" && wordIndex < style.nestedWords;
    wordIndex += 1;
    const inlineProperties = segment.properties;
    if (style.dropCap && !dropCapUsed) {
      dropCapUsed = true;
      const first = token.slice(0, 1);
      const rest = token.slice(1);
      const dropCapProperties = `<w:rPr><w:rFonts w:ascii="${docxXml(docxFontFamily({ ...style, fontFamily: style.dropCapFontFamily }))}" w:hAnsi="${docxXml(docxFontFamily({ ...style, fontFamily: style.dropCapFontFamily }))}"/><w:sz w:val="${Math.round(style.fontSize * style.dropCapLines * 0.82 * 2)}"/><w:color w:val="${style.dropCapColor.slice(1).toUpperCase()}"/></w:rPr>`;
      return `${docxRunsWithProperties(first, layout, docxMergeProperties(inlineProperties, dropCapProperties))}${rest ? docxRunsWithProperties(rest, layout, docxMergeProperties(inlineProperties, nested ? nestedProperties : "")) : ""}`;
    }
    return docxRunsWithProperties(token, layout, docxMergeProperties(inlineProperties, nested ? nestedProperties : ""));
  }).join("")).join("");
}

function docxRunsWithProperties(value: string, layout: BookLayout, properties: string) {
  return value.split(/(\{\{page\}\})/gi).map((part) => {
    if (part.toLocaleLowerCase() === "{{page}}") {
      const switchValue = layout.pageNumbering.style === "roman-lower" ? "PAGE \\* roman" : layout.pageNumbering.style === "roman-upper" ? "PAGE \\* ROMAN" : "PAGE";
      return `<w:fldSimple w:instr="${switchValue}"><w:r>${properties}<w:t>1</w:t></w:r></w:fldSimple>`;
    }
    if (!part) return "";
    return part.split(CANVAS_SOFT_BREAK).map((line, index) => `${index ? "<w:br/>" : ""}<w:r>${properties}<w:t xml:space="preserve">${docxXml(line)}</w:t></w:r>`).join("");
  }).join("");
}

function docxTitleRuns(title: string) {
  return title.split(/\r?\n/).map((line, index) => `<w:r>${index ? "<w:br/>" : ""}<w:t xml:space="preserve">${docxXml(line)}</w:t></w:r>`).join("");
}

function docxFontFamily(style: BookTextStyle) {
  return (fontCss(style.fontFamily).split(",")[0] ?? "Georgia").trim().replace(/^['"]|['"]$/g, "") || "Georgia";
}

function docxStyleXml(styleId: string, name: string, style: BookTextStyle, afterTwips = 0, basedOn?: string, accent = "#a56b3e") {
  const alignment = style.textAlign === "justify" ? "both" : style.textAlign;
  const font = docxXml(docxFontFamily(style));
  const fontSize = Math.max(12, Math.round(style.fontSize * 2));
  const lineHeight = Math.max(120, Math.round(style.lineHeight * 240));
  const letterSpacing = Math.round(style.letterSpacing * style.fontSize * 20);
  const before = Math.round(style.spaceBefore * style.fontSize * 20);
  const after = style.spaceAfter > 0 ? Math.round(style.spaceAfter * style.fontSize * 20) : afterTwips;
  const firstLine = Math.round(style.firstLineIndent * style.fontSize * 20);
  const left = Math.round(style.leftIndent * style.fontSize * 20);
  const right = Math.round(style.rightIndent * style.fontSize * 20);
  const indent = firstLine || left || right ? `<w:ind${firstLine ? ` w:firstLine="${firstLine}"` : ""}${left ? ` w:left="${left}"` : ""}${right ? ` w:right="${right}"` : ""}/>` : "";
  return `<w:style w:type="paragraph" w:styleId="${styleId}"><w:name w:val="${name}"/>${basedOn ? `<w:basedOn w:val="${basedOn}"/>` : ""}<w:pPr>${style.keepWithNext ? "<w:keepNext/>" : ""}${style.keepLines ? "<w:keepLines/>" : ""}${style.breakBefore ? "<w:pageBreakBefore/>" : ""}<w:widowControl/><w:jc w:val="${alignment}"/><w:spacing w:line="${lineHeight}" w:lineRule="auto"${before || styleId === "Title" ? ` w:before="${before}"` : ""}${after || styleId === "Title" ? ` w:after="${after}"` : ""}/>${indent}</w:pPr><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/><w:sz w:val="${fontSize}"/><w:szCs w:val="${fontSize}"/>${style.color !== "inherit" ? `<w:color w:val="${(style.color === "accent" ? accent : style.color).slice(1).toUpperCase()}"/>` : ""}${style.fontWeight >= 600 ? "<w:b/>" : ""}${style.fontStyle === "italic" ? "<w:i/>" : ""}${style.textCase === "small-caps" ? "<w:smallCaps/>" : ""}${style.textCase === "uppercase" ? "<w:caps/>" : ""}${style.underline ? "<w:u w:val=\"single\"/>" : ""}${style.strikethrough ? "<w:strike/>" : ""}${letterSpacing ? `<w:spacing w:val="${letterSpacing}"/>` : ""}</w:rPr></w:style>`;
}

function docxTextParagraph(line: string, layout: BookLayout) {
  const trimmed = canvasLayoutFromSource(line).clean.trim();
  const heading = /^(#{1,6})\s+([\s\S]+)$/.exec(trimmed);
  const quote = /^>\s?(.+)$/.exec(trimmed);
  const role = heading ? `heading${Math.min(6, heading[1].length)}` as BookTextRole : quote ? "quote" : "paragraph";
  const styleId = role === "paragraph" ? "Normal" : role === "quote" ? "Quote" : `Heading${role.replace("heading", "")}`;
  const text = heading?.[2] ?? quote?.[1] ?? trimmed;
  return `<w:p><w:pPr><w:pStyle w:val="${styleId}"/></w:pPr>${docxStyledRuns(text, layout.typography[role], layout)}</w:p>`;
}

function docxChromeXml(book: Book, layout: BookLayout, kind: "header" | "footer", sectionName = "") {
  const pageMarker = docxPageMarker(layout);
  const chrome = kind === "header" ? layout.header : layout.footer;
  const values = [chrome.left, chrome.center, chrome.right].map((value) => layoutTokenText(value, book, sectionName, layout.pageNumbering.enabled ? pageMarker : "", layout.publication));
  if (kind === "footer" && layout.pageNumbering.enabled && !layout.footer[layout.pageNumbering.placement].includes("{{page}}")) {
    const placementIndex = layout.pageNumbering.placement === "left" ? 0 : layout.pageNumbering.placement === "center" ? 1 : 2;
    values[placementIndex] = [values[placementIndex], pageMarker].filter(Boolean).join(" · ");
  }
  if (!values.some(Boolean)) return `<w:p xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"/>`;
  const alignments = ["left", "center", "right"];
  const cells = values.map((value, index) => `<w:tc><w:tcPr><w:tcW w:w="3000" w:type="dxa"/></w:tcPr><w:p><w:pPr><w:jc w:val="${alignments[index]}"/></w:pPr>${docxRuns(value, layout)}</w:p></w:tc>`).join("");
  return `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders></w:tblPr><w:tr>${cells}</w:tr></w:tbl>`;
}

interface DocxAssetState {
  imageCount: number;
  relationshipOffset: number;
  media: Record<string, Uint8Array>;
  relationships: string[];
}

function docxDrawingParagraph(label: string, bytes: Uint8Array, extension: string, assets: DocxAssetState, width = 4572000, height = 3000000) {
  assets.imageCount += 1;
  const mediaPath = `word/media/image${assets.imageCount}.${extension}`;
  const relationshipId = `rId${assets.imageCount + 3 + assets.relationshipOffset}`;
  assets.media[mediaPath] = bytes;
  assets.relationships.push(`<Relationship Id="${relationshipId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image${assets.imageCount}.${extension}"/>`);
  const safeLabel = docxXml(label || `Image ${assets.imageCount}`);
  return `<w:p><w:pPr><w:pStyle w:val="Normal"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${width}" cy="${height}"/><wp:docPr id="${assets.imageCount}" name="${safeLabel}" descr="${safeLabel}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${assets.imageCount}" name="${safeLabel}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${relationshipId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${width}" cy="${height}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}

const DOCX_IMAGE_SOURCE = /^data:(image\/(?:png|jpeg|jpg|gif|svg\+xml));base64,([A-Za-z0-9+/=]+)$/i;

export function isDocxImageSource(source: string) {
  return DOCX_IMAGE_SOURCE.test(source);
}

function docxImageParagraph(line: string, assets: DocxAssetState) {
  const image = parseImageLine(line);
  if (!image) return null;
  const caption = [image.presentation.caption, image.presentation.credit].filter(Boolean).join(" — ");
  const captionXml = caption ? `<w:p><w:pPr><w:pStyle w:val="Caption"/></w:pPr><w:r><w:rPr><w:i/></w:rPr><w:t>${docxXml(caption)}</w:t></w:r></w:p>` : "";
  const label = image.alt || "Artwork";
  const placeholder = `<w:p><w:pPr><w:pStyle w:val="Normal"/></w:pPr><w:r><w:t>${docxXml(label)}</w:t></w:r></w:p>${captionXml}`;
  const match = DOCX_IMAGE_SOURCE.exec(image.source);
  if (!match) return placeholder;
  try {
    const mime = match[1].toLowerCase();
    const bytes = Uint8Array.from(atob(match[2]), (value) => value.charCodeAt(0));
    const extension = mime === "image/jpeg" || mime === "image/jpg" ? "jpg" : mime === "image/svg+xml" ? "svg" : mime === "image/gif" ? "gif" : "png";
    return `${docxDrawingParagraph(label, bytes, extension, assets)}${captionXml}`;
  } catch {
    return placeholder;
  }
}

function docxTableXml(lines: string[], options: TableData, layout: BookLayout) {
  if (lines.length < 2 || !tableSeparator(lines[1])) return docxTextParagraph(lines.join(" "), layout);
  const headers = splitTableCells(lines[0]);
  const alignments = tableAlignments(lines[1]);
  const rows = lines.slice(2).filter(tableRow).map(splitTableCells);
  const cell = (value: string, index: number, header = false, rowIndex = 0) => `<w:tc><w:tcPr><w:shd w:fill="${header ? "E9DED0" : options.striped && rowIndex % 2 === 1 ? "F4EEE7" : "FBF8F3"}"/>${options.compact ? "<w:tcMar><w:top w:w=\"60\" w:type=\"dxa\"/><w:bottom w:w=\"60\" w:type=\"dxa\"/></w:tcMar>" : ""}<w:tcW w:w="1800" w:type="dxa"/></w:tcPr><w:p><w:pPr><w:jc w:val="${alignments[index] ?? "left"}"/></w:pPr><w:r>${header ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t xml:space="preserve">${docxXml(value)}</w:t></w:r></w:p></w:tc>`;
  const row = (values: string[], header = false, rowIndex = 0) => `<w:tr>${headers.map((_header, index) => cell(values[index] ?? "", index, header, rowIndex)).join("")}</w:tr>`;
  const caption = options.caption ? `<w:p><w:pPr><w:pStyle w:val="Caption"/></w:pPr><w:r><w:rPr><w:i/></w:rPr><w:t>${docxXml(options.caption)}</w:t></w:r></w:p>` : "";
  return `${caption}<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:jc w:val="${options.align}"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="C8B8A8"/><w:left w:val="single" w:sz="4" w:color="C8B8A8"/><w:bottom w:val="single" w:sz="4" w:color="C8B8A8"/><w:right w:val="single" w:sz="4" w:color="C8B8A8"/><w:insideH w:val="single" w:sz="4" w:color="D9CEC2"/><w:insideV w:val="single" w:sz="4" w:color="D9CEC2"/></w:tblBorders></w:tblPr>${row(headers, true)}${rows.map((values, index) => row(values, false, index)).join("")}</w:tbl>`;
}

function docxChartParagraph(data: ChartData, assets: DocxAssetState) {
  const rendered = renderChart(data).match(/<svg[\s\S]*<\/svg>/)?.[0];
  const svg = rendered
    ?.replace(/<svg\s/, '<svg xmlns="http://www.w3.org/2000/svg" ')
    .replace(/<svg([^>]*)>/, (_match, attributes: string) => {
      const viewBox = attributes.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
      const svgWidth = viewBox?.[1] ?? "620";
      const svgHeight = viewBox?.[2] ?? "330";
      return `<svg${attributes}><rect x="0" y="0" width="${svgWidth}" height="${svgHeight}" fill="#fffaf3"/>`;
    })
    .replace(/var\(--book-paper,\s*#fffaf3\)/g, "#fffaf3")
    .replace(/ class="chart-grid"/g, ' stroke="#d8cbbd" stroke-width="1" opacity="0.72"')
    .replace(/ class="chart-value"/g, ' fill="#6f6259" font-family="Arial,Helvetica,sans-serif" font-size="12"')
    .replace(/ class="chart-label"/g, ' fill="#29231e" font-family="Arial,Helvetica,sans-serif" font-size="13"')
    .replace(/ class="chart-stat-value"/g, ' fill="#29231e" font-family="Arial,Helvetica,sans-serif" font-size="64" font-weight="700"')
    .replace(/ class="chart-stat-label"/g, ' fill="#6f6259" font-family="Arial,Helvetica,sans-serif" font-size="18"');
  if (!svg) return null;
  return docxDrawingParagraph(data.title || `${data.type} chart`, new TextEncoder().encode(svg), "svg", assets, 4800000, data.type === "stat" ? 2000000 : 2556000);
}

function docxCalloutParagraph(body: string, layout: BookLayout) {
  const parsed = richJsonLine(body);
  const options = objectValue(parsed.value) ? parsed.value : {};
  const title = typeof options.title === "string" ? options.title : "Note";
  const content = body.split(/\r?\n/).filter((_line, index) => index !== parsed.index).join(" ").trim();
  return `<w:p><w:pPr><w:pStyle w:val="Quote"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>${docxXml(`${title}: `)}</w:t></w:r>${docxRuns(content, layout)}</w:p>`;
}

function docxContentParagraphs(content: string, assets: DocxAssetState, layout: BookLayout) {
  const lines = normalizeRichBlockBoundaries(stripCanvasModeMarkers(content)).split(/\r?\n/);
  const paragraphs: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();
    const directive = /^:::\s*(table|chart|callout)\s*$/i.exec(trimmed);
    const chartFence = /^```(?:chart|graph)\s*$/i.test(trimmed);
    if (directive || chartFence) {
      const closing = directive ? ":::" : "```";
      const closingIndex = lines.findIndex((_candidate, candidateIndex) => candidateIndex > index && lines[candidateIndex].trim() === closing);
      if (closingIndex !== -1) {
        const body = lines.slice(index + 1, closingIndex).join("\n");
        const kind = (directive?.[1].toLocaleLowerCase() ?? "chart") as RichBlockKind;
        if (kind === "chart") {
          const chart = chartDataFromJson(body);
          paragraphs.push(chart ? (docxChartParagraph(chart, assets) ?? docxTextParagraph(body, layout)) : docxTextParagraph(body, layout));
        } else if (kind === "callout") {
          paragraphs.push(docxCalloutParagraph(body, layout));
        } else {
          const table = tableContentFromBody(body);
          paragraphs.push(docxTableXml(table.lines, table.options, layout));
        }
        index = closingIndex;
        continue;
      }
    }
    if (tableRow(line) && tableSeparator(lines[index + 1] ?? "")) {
      const tableLines = [line, lines[index + 1]];
      index += 2;
      while (index < lines.length && tableRow(lines[index])) {
        tableLines.push(lines[index]);
        index += 1;
      }
      index -= 1;
      paragraphs.push(docxTableXml(tableLines, tableDataFromValue(null), layout));
      continue;
    }
    if (!trimmed) continue;
    paragraphs.push(docxImageParagraph(line, assets) ?? docxTextParagraph(line, layout));
  }
  return paragraphs;
}

export async function bookDocx(book: Book, chapters: Chapter[], options: BookPublishingOptions = {}) {
  const { zipSync, strToU8 } = await import("fflate");
  const layout = layoutForBook(book);
  const orderedChapters = orderBookChapters(chapters);
  const embeddedFonts = options.embeddedFonts ?? [];
  const assets: DocxAssetState = { imageCount: 0, relationshipOffset: embeddedFonts.length, media: {}, relationships: [] };
  const pageSizes: Record<string, { width: number; height: number }> = {
    "5x8": { width: 7200, height: 11520 },
    "5.25x8": { width: 7560, height: 11520 },
    "5.5x8.5": { width: 7920, height: 12240 },
    "6x9": { width: 8640, height: 12960 },
    "5.83x8.27": { width: 8395, height: 11909 },
    "7.5x9.75": { width: 10800, height: 14040 },
    "8x10": { width: 11520, height: 14400 },
    "8.27x11.69": { width: 11909, height: 16834 },
    "8.5x11": { width: 12240, height: 15840 },
    "9x12": { width: 12960, height: 17280 },
  };
  const pageSize = pageSizes[book.trim_size] ?? pageSizes["6x9"];
  const toc = buildBookToc(book, chapters);
  const paragraphAfter = Math.max(0, Math.round(layout.typography.paragraph.fontSize * book.paragraph_spacing * 20));
  const plan = bookPagePlan(book, chapters);
  const sections = bookReaderSections(book, chapters);
  const sectionFiles: Record<string, Uint8Array> = {};
  const sectionRelationships: string[] = [];
  const sectionContentTypes: string[] = [];
  let bookmarkId = 0;
  const bookmarkName = (id: string) => `nm_${id.replace(/[^a-zA-Z0-9_]/g, "_")}`.slice(0, 40);
  const bookmark = (id: string) => { const index = ++bookmarkId; return `<w:bookmarkStart w:id="${index}" w:name="${bookmarkName(id)}"/><w:bookmarkEnd w:id="${index}"/>`; };
  const contentParagraphs = (source: string, prefix: string, page: BookLayout) => {
    const headings = extractMarkdownHeadings(source, prefix);
    let index = 0;
    return docxContentParagraphs(source, assets, page).map((xml) => {
      if (/<w:pStyle w:val="Heading[1-6]"\/>/.test(xml) && headings[index]) return xml.replace('</w:pPr>', `</w:pPr>${bookmark(headings[index++].id)}`);
      return xml;
    });
  };
  const paragraphs = sections.map((section, index) => {
    const chapter = section.kind === "chapter" ? section.chapter : undefined;
    const page = chapter ? layoutForChapter(book, chapter) : layout;
    const numbering = plan.sections.find((item) => item.id === section.id)?.numbering;
    const enabled = numbering?.start !== null && numbering?.start !== undefined;
    const chromeLayout: BookLayout = { ...page, pageNumbering: { ...page.pageNumbering, enabled, style: numbering?.rule.style ?? page.pageNumbering.style, customFormat: numbering?.rule.customFormat ?? page.pageNumbering.customFormat } };
    const number = index + 1;
    const headerId = index === 0 ? "rId2" : `rIdHeader${number}`;
    const footerId = index === 0 ? "rId3" : `rIdFooter${number}`;
    const label = chapter ? chapterHeading(chapter, orderedChapters.indexOf(chapter), orderedChapters) : section.kind === "contents" ? tocTitle(book) : section.kind === "matter" ? section.matter.title : book.title;
    sectionFiles[`word/header${number}.xml`] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${docxChromeXml(book, chromeLayout, "header", label)}</w:hdr>`);
    sectionFiles[`word/footer${number}.xml`] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${docxChromeXml(book, chromeLayout, "footer", label)}</w:ftr>`);
    if (index > 0) {
      sectionRelationships.push(`<Relationship Id="${headerId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header${number}.xml"/><Relationship Id="${footerId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer${number}.xml"/>`);
      sectionContentTypes.push(`<Override PartName="/word/header${number}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer${number}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>`);
    }
    let body: string;
    if (section.kind === "contents") {
      const width = pageSize.width - Math.round((page.pageMargins.left + page.pageMargins.right) * 1440);
      body = `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>${docxXml(tocTitle(book))}</w:t></w:r></w:p>` + toc.map((entry) => {
        const reference = layout.contents.pageNumbers ? contentsPageReference(entry, plan) : null;
        return `<w:p><w:pPr><w:ind w:left="${Math.max(0, entry.level - 1) * 360}"/><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${width}"/></w:tabs></w:pPr><w:hyperlink w:anchor="${bookmarkName(entry.id)}" w:history="1"><w:r><w:t>${docxXml(entry.label)}</w:t></w:r></w:hyperlink>${reference ? `<w:r><w:tab/></w:r><w:fldSimple w:instr=" PAGEREF ${bookmarkName(entry.id)} \\h "><w:r><w:t>${docxXml(reference?.label ?? "")}</w:t></w:r></w:fldSimple>` : ""}</w:p>`;
      }).join("");
    } else if (section.kind === "title") {
      body = `<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr>${docxTitleRuns(book.title)}</w:p>` + [book.subtitle, book.author].filter(Boolean).map((value) => `<w:p><w:r><w:t>${docxXml(value)}</w:t></w:r></w:p>`).join("");
    } else {
      const source = section.kind === "chapter" ? section.chapter.content : section.matter.content;
      const anchor = section.kind === "chapter" ? sectionAnchorId(section.chapter.id) : matterAnchorId(section.matter.key);
      const titleProperties = chapter?.chapter_kind === "half_title" ? `<w:spacing w:before="${Math.round(((sectionTitlePositionY(chapter.layout_json) ?? DEFAULT_HALF_TITLE_POSITION_Y) / 100) * pageSize.width)}"/>` : "";
      body = `<w:p><w:pPr><w:pStyle w:val="${chapter ? "Title" : "Heading1"}"/>${titleProperties}</w:pPr>${bookmark(anchor)}${docxTitleRuns(label)}</w:p>`;
      if (chapter?.chapter_kind !== "half_title") body += contentParagraphs(source, anchor, page).join("");
    }
    const format = numbering?.rule.style === "roman-lower" ? "lowerRoman" : numbering?.rule.style === "roman-upper" ? "upperRoman" : "decimal";
    const pageNumberType = `<w:pgNumType w:fmt="${format}"${numbering?.restart ? ` w:start="${numbering.counterStart}"` : ""}/>`;
    const properties = `<w:sectPr><w:headerReference w:type="default" r:id="${headerId}"/><w:footerReference w:type="default" r:id="${footerId}"/><w:type w:val="nextPage"/><w:pgSz w:w="${pageSize.width}" w:h="${pageSize.height}"/><w:pgMar w:top="${Math.round(page.pageMargins.top * 1440)}" w:right="${Math.round(page.pageMargins.right * 1440)}" w:bottom="${Math.round(page.pageMargins.bottom * 1440)}" w:left="${Math.round(page.pageMargins.left * 1440)}"/>${pageNumberType}</w:sectPr>`;
    return body + (index === sections.length - 1 ? properties : `<w:p><w:pPr>${properties}</w:pPr></w:p>`);
  }).join("");
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${paragraphs}</w:body></w:document>`;
  const captionStyle: BookTextStyle = { ...layout.typography.heading3, fontSize: Math.max(8, layout.typography.heading3.fontSize - 2), fontWeight: 400, fontStyle: "italic", textAlign: "left" };
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr>${docxStyleXml("NormalDefaults", "Normal defaults", layout.typography.paragraph).match(/<w:rPr>([\s\S]*)<\/w:rPr>/)?.[1] ?? ""}</w:rPr></w:rPrDefault></w:docDefaults>${docxStyleXml("Normal", "Normal", layout.typography.paragraph, paragraphAfter)}${docxStyleXml("Title", "Title", titleStyleForLayout(layout), 0, "Normal", layout.accentColor)}${([1, 2, 3, 4, 5, 6] as const).map((level) => docxStyleXml(`Heading${level}`, `heading ${level}`, layout.typography[`heading${level}`], paragraphAfter, "Normal")).join("")}${docxStyleXml("Quote", "Quote", layout.typography.quote, paragraphAfter, "Normal")}${docxStyleXml("Caption", "Caption", captionStyle, 40, "Normal")}</w:styles>`;
  const fontPackage = docxFontPackage(embeddedFonts);
  return zipSync({
     "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/><Default Extension="svg" ContentType="image/svg+xml"/>${fontPackage?.contentTypeDefaults ?? ""}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>${fontPackage?.contentTypeOverride ?? ""}${sectionContentTypes.join("")}<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
    "word/_rels/document.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${fontPackage?.documentRelationship ?? ""}${assets.relationships.join("")}${sectionRelationships.join("")}<Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/></Relationships>`),
    "word/document.xml": strToU8(documentXml),
    "word/styles.xml": strToU8(stylesXml),
    "word/header1.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${docxChromeXml(book, layout, "header")}</w:hdr>`),
    "word/footer1.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${docxChromeXml(book, layout, "footer")}</w:ftr>`),
    ...sectionFiles,
    "word/settings.xml": strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:updateFields w:val="true"/></w:settings>'),
    ...assets.media,
    ...(fontPackage ? { "word/fontTable.xml": strToU8(fontPackage.fontTableXml), "word/_rels/fontTable.xml.rels": strToU8(fontPackage.fontTableRelationshipsXml), ...fontPackage.files } : {}),
  });
}

/** A saved edition must carry the bundled template photos it displays. */
async function embedBundledCoverImages(markup: string) {
  const references = /(src="|url\(')(\/cover-templates\/[a-z0-9-]+\.jpg)(?="|'\))/gi;
  const sources = [...new Set(Array.from(markup.matchAll(references), (match) => match[2]))];
  if (sources.length === 0) return markup;
  const images = new Map(await Promise.all(sources.map(async (source) => {
    try {
      const response = await fetch(source);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new Error("Invalid JPEG");
      return [source, imageDataUri("image/jpeg", bytes)] as const;
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`Could not include ${source.split("/").pop()} in the export. ${detail}`);
    }
  })));
  return markup.replace(references, (match, prefix: string, source: string) => images.has(source) ? `${prefix}${images.get(source)}` : match);
}

export async function bookEpub(book: Book, chapters: Chapter[], options: BookPublishingOptions = {}) {
  const { zipSync, strToU8 } = await import("fflate");
  const bookId = `noteme-book-${book.id}`;
  const layout = layoutForBook(book);
  const coverPage = layout.cover.enabled ? await embedBundledCoverImages(coverPageHtml(book, layout)) : "";
  const epubChrome = (manuscript: Book, page: BookLayout, key: string, label: string, band: PageBand, ordinal: number) => bookChromeHtml(manuscript, page, key, label, band, ordinal, null);
  const orderedChapters = orderBookChapters(chapters);
  const chapterLayouts = new Map(orderedChapters.map((chapter) => [chapter.id, layoutForChapter(book, chapter)]));
  const renderMarkdown = (value: string, prefix?: string, pageLayout: BookLayout = layout) => wrapFreeLayoutHtml(value, markdownToHtml(value, prefix, pageLayout.typography, pageLayout.paragraphStyles), book.trim_size);
  const chapterFiles: Record<string, Uint8Array> = {};
  const epubImages = new Map<string, string>();
  const manifest: string[] = [];
  const spine: string[] = [];
  const embeddedFonts = options.embeddedFonts ?? [];
  embeddedFonts.forEach((font, index) => {
    const filename = `font${index + 1}.${font.format}`;
    chapterFiles[`OEBPS/fonts/${filename}`] = font.bytes;
    manifest.push(`<item id="font-${index + 1}" href="fonts/${filename}" media-type="${fontMimeType(font.format)}"/>`);
  });
  const epubFontCss = embeddedFontFaceCss(embeddedFonts, (_font, index) => `fonts/font${index + 1}.${embeddedFonts[index].format}`);
  const explicitBlackInk = layout.typography.paragraph.color.toLocaleLowerCase() === "#000000";
  const bodyInk = explicitBlackInk ? "#000000" : "#24211e";
  const footerInk = explicitBlackInk ? "#000000" : "#6f6259";
  const epubCss = `${epubFontCss}body{${pageMarginVariables(layout)}--document-accent:${layout.accentColor};color:${bodyInk};font-family:${fontCss(book.font_family)};font-size:${book.font_size}pt;line-height:${book.line_height};margin:${layout.pageMargins.top}in ${layout.pageMargins.right}in ${layout.pageMargins.bottom}in ${layout.pageMargins.left}in;background-color:${layout.pageColor};${pagePatternBackgroundCss(layout)}}${typographyCss(layout)}${paragraphStylesCss(layout)}${imagePresentationCss()}${richBlockCss(layout)}${freeLayoutCss(book.trim_size)}h1{font-size:1.8em}h2{font-size:1.4em}p{margin-bottom:${book.paragraph_spacing}em}img{display:block;max-width:100%;height:auto;margin:1.4em auto}.title-page{text-align:center;margin-top:30vh}.half-title-page{container-type:inline-size;margin-top:0;min-height:90vh}.matter{text-align:left}.chapter-opener{margin-bottom:2.3em}.chapter-opener-center{text-align:center}.chapter-opener-label{margin:0 0 .7em;color:${bodyInk};font-size:.7em;font-weight:700;letter-spacing:.2em;text-transform:uppercase}.chapter-opener-ornament{margin-top:.7em;color:${bodyInk};font-size:1.25em;text-align:center}.book-toc li{margin:.35em 0;margin-left:calc(var(--toc-indent) * 1.2em);list-style:none}.book-chrome{margin:0 0 2em;font-size:.68em;letter-spacing:.08em;text-transform:uppercase;color:${bodyInk}}.book-chrome-row{display:grid;grid-template-columns:1fr 1fr 1fr;gap:1em;min-height:1.4em}.book-chrome-row span:nth-child(2){text-align:center}.book-chrome-row span:last-child{text-align:right}.book-chrome-row.footer{margin-top:.7em;color:${footerInk}}${coverCss()}`;
  const embedImages = (body: string) => body.replace(/(src="|url\(')(data:(image\/(?:png|jpeg|jpg|gif|webp|svg\+xml));base64,([A-Za-z0-9+/=]+))(?="|'\))/gi, (_match, prefix: string, dataUri: string, mime: string, encoded: string) => {
    const existingPath = epubImages.get(dataUri);
    if (existingPath) return `${prefix}${existingPath}`;
    const extension = mime === "image/jpeg" || mime === "image/jpg" ? "jpg" : mime === "image/svg+xml" ? "svg" : mime === "image/gif" ? "gif" : mime === "image/webp" ? "webp" : "png";
    const imageNumber = epubImages.size + 1;
    const imagePath = `images/image${imageNumber}.${extension}`;
    epubImages.set(dataUri, imagePath);
    chapterFiles[`OEBPS/${imagePath}`] = Uint8Array.from(atob(encoded), (value) => value.charCodeAt(0));
    manifest.push(`<item id="image-${imageNumber}" href="${imagePath}" media-type="${mime}"/>`);
    return `${prefix}${imagePath}`;
  });
  const addSection = (id: string, title: string, body: string, pageLayout: BookLayout = layout) => {
    const file = `OEBPS/${id}.xhtml`;
    const properties = /<svg\b/i.test(body) ? ' properties="svg"' : "";
    manifest.push(`<item id="${id}" href="${id}.xhtml" media-type="application/xhtml+xml"${properties}/>`);
    spine.push(`<itemref idref="${id}"/>`);
    const bodyStyle = `${pageMarginVariables(pageLayout)}margin:${pageLayout.pageMargins.top}in ${pageLayout.pageMargins.right}in ${pageLayout.pageMargins.bottom}in ${pageLayout.pageMargins.left}in;background-color:${pageLayout.pageColor};--document-accent:${pageLayout.accentColor};${pagePatternBackgroundCss(pageLayout)}`;
    chapterFiles[file] = strToU8(`<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${escapeHtml(title)}</title><style>${epubCss}</style></head><body style="${bodyStyle}">${embedImages(body)}</body></html>`);
  };
  if (coverPage) addSection("cover", "Cover", coverPage, layout);
  const halfTitleChapters = orderedChapters.filter((chapter) => chapterIsHalfTitlePage(chapter.chapter_kind));
  const titlePageChapter = orderedChapters.find((chapter) => chapterIsTitlePage(chapter.chapter_kind));
  const openingPageIds = new Set([...halfTitleChapters.map((chapter) => chapter.id), ...(titlePageChapter ? [titlePageChapter.id] : [])]);
  halfTitleChapters.forEach((chapter) => {
    const halfLayout = chapterLayouts.get(chapter.id) ?? layout;
    const positionY = sectionTitlePositionY(chapter.layout_json) ?? DEFAULT_HALF_TITLE_POSITION_Y;
    addSection(`half-title-${chapter.id}`, chapter.title || "Half title", `<section id="${sectionAnchorId(chapter.id)}" class="title-page half-title-page"><div style="margin-top:${positionY}cqw">${manuscriptTitleHtml(chapter.title || book.title || "Untitled manuscript", halfLayout, 1)}</div></section>`, halfLayout);
  });
  if (titlePageChapter) {
     const titleLayout = chapterLayouts.get(titlePageChapter.id) ?? layout;
     addSection("title-page", titlePageChapter.title || book.title || "Untitled manuscript", `<section id="${sectionAnchorId(titlePageChapter.id)}" class="title-page">${epubChrome(book, titleLayout, layoutSectionKey("opening", titlePageChapter.id), titlePageChapter.title || "Title page", "opening", 0)}${manuscriptTitleHtml(titlePageChapter.title || book.title || "Untitled manuscript", titleLayout, 1)}${renderMarkdown(titlePageChapter.content, sectionAnchorId(titlePageChapter.id), titleLayout)}</section>`, titleLayout);
  } else {
    addSection("title-page", book.title || "Untitled manuscript", `<section class="title-page">${epubChrome(book, layout, layoutSectionKey("opening"), "Title page", "opening", 0)}${manuscriptTitleHtml(book.title || "Untitled manuscript", layout, 1)}${book.subtitle ? `<p class="book-paragraph">${escapeHtml(book.subtitle)}</p>` : ""}${book.author ? `<p class="book-paragraph">${escapeHtml(book.author)}</p>` : ""}</section>`);
  }
  const front = frontMatterSections(book, chapters);
   if (front.length) addSection("front-matter", "Front matter", `<section class="matter">${front.map((section, index) => `<section id="${matterAnchorId(section.key)}">${epubChrome(book, layout, "opening", section.title, "opening", index)}<h1 class="book-heading-1">${escapeHtml(section.title)}</h1>${renderMarkdown(section.content, matterAnchorId(section.key))}</section>`).join("")}</section>`);
  orderedChapters.filter((chapter) => !openingPageIds.has(chapter.id) && !isContentsChapter(chapter)).forEach((chapter) => {
    const index = orderedChapters.indexOf(chapter);
    const id = `chapter-${chapter.id}`;
    const band = chapterPageBand(chapter);
    const label = chapterTitleHeading(chapter, index, orderedChapters);
    const customOpening = hasStyledChapterOpening(chapter.content);
    const opener = chapterOpenerForPublishing(chapter.layout_json);
    const showKicker = !customOpening && !opener?.enabled && band === "story" && chapterHasDistinctTitle(chapter, index, orderedChapters);
    const chapterLayout = chapterLayouts.get(chapter.id) ?? layout;
     addSection(id, label, `<section id="${sectionAnchorId(chapter.id)}" data-page-composition="${chapterLayout.pageComposition}" class="${chapterLayout.pageComposition === "opening-spread" ? "opening-spread" : ""}">${epubChrome(book, chapterLayout, layoutSectionKey(band, chapter.id), label, band, chapterBandOrdinal(orderedChapters, index))}${showKicker ? `<p>${escapeHtml(chapterDisplayLabel(chapter, index, orderedChapters))}</p>` : ""}${customOpening ? "" : opener?.enabled ? chapterOpenerHtml(chapter, index, orderedChapters, chapterLayout, opener) : manuscriptTitleHtml(label, chapterLayout, 1)}${renderMarkdown(chapter.content, sectionAnchorId(chapter.id), chapterLayout)}</section>`, chapterLayout);
  });
  const back = backMatterSections(book, chapters);
   if (back.length) addSection("back-matter", "Back matter", `<section class="matter">${back.map((section, index) => `<section id="${matterAnchorId(section.key)}">${epubChrome(book, layout, "closing", section.title, "closing", index)}<h1 class="book-heading-1">${escapeHtml(section.title)}</h1>${renderMarkdown(section.content, matterAnchorId(section.key))}</section>`).join("")}</section>`);
  const toc = buildBookToc(book, chapters);
  const tocHref = (entry: TocEntry) => {
    if (halfTitleChapters.some((chapter) => chapter.id === entry.chapterId)) return `half-title-${entry.chapterId}.xhtml#${entry.id}`;
    if (titlePageChapter && entry.chapterId === titlePageChapter.id) return `title-page.xhtml#${entry.id}`;
    if (entry.chapterId !== undefined) return `chapter-${entry.chapterId}.xhtml#${entry.id}`;
    return `${entry.matterKey && front.some((section) => section.key === entry.matterKey) ? "front-matter" : "back-matter"}.xhtml#${entry.id}`;
  };
  // EPUB navigation requires a destination even when the generated contents are off.
  const navItems = toc.length > 0
    ? toc.map((entry) => `<li style="--toc-indent: ${Math.max(0, entry.level - 1)}"><a href="${tocHref(entry)}">${escapeHtml(entry.label)}</a></li>`).join("")
    : '<li><a href="title-page.xhtml">Start reading</a></li>';
  if (toc.length) addSection("contents", tocTitle(book), `<nav class="book-toc"><h1>${escapeHtml(tocTitle(book))}</h1><ol>${navItems}</ol></nav>`);
  const readingIds = bookReaderSections(book, chapters).map((section) => {
    if (section.kind === "contents") return "contents";
    if (section.kind === "title") return "title-page";
    if (section.kind === "matter") return section.matter.group === "front" ? "front-matter" : "back-matter";
    return chapterIsHalfTitlePage(section.chapter.chapter_kind) ? `half-title-${section.chapter.id}` : section.chapter.id === titlePageChapter?.id ? "title-page" : `chapter-${section.chapter.id}`;
  });
  const rank = new Map<string, number>([["cover", -1]]);
  readingIds.forEach((id, index) => { if (!rank.has(id)) rank.set(id, index); });
  spine.sort((left, right) => (rank.get(/idref="([^"]+)"/.exec(left)?.[1] ?? "") ?? 99999) - (rank.get(/idref="([^"]+)"/.exec(right)?.[1] ?? "") ?? 99999));
  const modified = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const opf = `<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" unique-identifier="book-id" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="book-id">${bookId}</dc:identifier><dc:title>${escapeHtml(book.title || "Untitled manuscript")}</dc:title><dc:creator>${escapeHtml(book.author || "Unknown author")}</dc:creator><dc:language>en</dc:language>${book.genre ? `<dc:subject>${escapeHtml(book.genre)}</dc:subject>` : ""}${book.description ? `<dc:description>${escapeHtml(book.description)}</dc:description>` : ""}<meta property="dcterms:modified">${modified}</meta></metadata><manifest><item id="nav" properties="nav" href="nav.xhtml" media-type="application/xhtml+xml"/>${manifest.join("")}</manifest><spine>${spine.join("")}</spine></package>`;
  const nav = `<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${escapeHtml(book.title)}</title></head><body><nav epub:type="toc"><h1>${escapeHtml(tocTitle(book))}</h1><ol>${navItems}</ol></nav></body></html>`;
  return zipSync({
    mimetype: [strToU8("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": strToU8(`<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`),
    "OEBPS/content.opf": strToU8(opf),
    "OEBPS/nav.xhtml": strToU8(nav),
    ...chapterFiles,
  });
}

export function filenameFor(book: Book, extension: string) {
  const title = (book.title || "untitled-manuscript").trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
  return `${title || "untitled-manuscript"}${extension}`;
}

export async function bookExportPayload(book: Book, chapters: Chapter[], format: BookExportFormat, options: BookPublishingOptions = {}): Promise<string | Uint8Array> {
  if (format === "markdown") return bookMarkdown(book, chapters);
  if (format === "html") return embedBundledCoverImages(bookHtml(book, chapters, options));
  if (format === "txt") return bookText(book, chapters);
  if (format === "epub") return bookEpub(book, chapters, options);
  if (format === "docx") return bookDocx(book, chapters, options);
  throw new Error(`Unsupported book export format: ${format}`);
}

function paginationStyleDeclarations(style: BookTextStyle) {
  return [
    `widows:${Math.max(1, style.widows)}`,
    `orphans:${Math.max(1, style.orphans)}`,
    `break-inside:${style.keepLines ? "avoid" : "auto"}`,
    `break-after:${style.breakAfter ? "page" : style.keepWithNext ? "avoid" : "auto"}`,
    `break-before:${style.breakBefore ? "page" : "auto"}`,
  ].join(";");
}

/** Shared semantic hooks for authored page-break rules across canvas and exports. */
export function paginationStyleClassNames(style: BookTextStyle) {
  return [
    style.breakBefore ? "book-break-before" : "",
    style.breakAfter ? "book-break-after" : "",
  ].filter(Boolean);
}

export function typographyCss(layout: BookLayout, scope = "") {
  const prefix = scope ? `${scope} ` : "";
  const styleCss = (role: keyof BookLayout["typography"]) => {
    const style = layout.typography[role];
    return `font-family:${fontCss(style.fontFamily)};font-size:${style.fontSize}pt;font-weight:${style.fontWeight};font-style:${style.fontStyle};text-align:${style.textAlign};line-height:${style.lineHeight};letter-spacing:${style.letterSpacing}em;${paginationStyleDeclarations(style)}`;
  };
  const paragraph = layout.typography.paragraph;
  const paragraphExtras = `text-indent:${paragraph.firstLineIndent}em;padding-left:${paragraph.leftIndent}em;padding-right:${paragraph.rightIndent}em;margin-top:${paragraph.spaceBefore}em;margin-bottom:${paragraph.spaceAfter}em`;
  const dropCap = paragraph.dropCap ? `${prefix}.book-paragraph.has-drop-cap::first-letter{float:left;font-family:${fontCss(paragraph.dropCapFontFamily)};font-size:${paragraph.fontSize * paragraph.dropCapLines * 0.82}pt;line-height:.78;color:${paragraph.dropCapColor};padding-right:${paragraph.dropCapGap}em;margin-top:.06em;font-weight:${Math.max(400, paragraph.fontWeight)}}` : "";
  const nested = `${prefix}.book-nested-style{font-family:${fontCss(paragraph.nestedFontFamily)};color:${paragraph.nestedColor}}${prefix}.book-nested-style.nested-small-caps{font-variant:small-caps;letter-spacing:.06em;text-transform:uppercase}${prefix}.book-nested-style.nested-bold{font-weight:700}${prefix}.book-nested-style.nested-italic{font-style:italic}${prefix}.book-nested-style.nested-accent{color:${paragraph.nestedColor}}`;
  return `${prefix}.book-title{${styleCss("title")}}${prefix}.book-paragraph{${styleCss("paragraph")};${paragraphExtras}}${prefix}.book-quote{${styleCss("quote")}}${([1, 2, 3, 4, 5, 6] as const).map((level) => `${prefix}.book-heading-${level}{${styleCss(`heading${level}`)}}`).join("")}${dropCap}${nested}`;
}

function richBlockCss(layout: BookLayout) {
  const heading = layout.typography.heading3;
  const paragraph = layout.typography.paragraph;
  const accent = cssColor(layout.accentColor);
  const paper = cssColor(layout.pageColor);
  const ink = cssColor(heading.color);
  const muted = "#6f6259";
  const headingFont = fontCss(heading.fontFamily);
  const paragraphFont = fontCss(paragraph.fontFamily);
  return [
    ".rich-table-figure,.rich-chart,.rich-callout{margin:1.8em 0;break-inside:avoid;page-break-inside:avoid}",
    ".rich-table-figure.align-center,.rich-chart.align-center,.rich-callout.align-center{margin-right:auto;margin-left:auto}",
    ".rich-table-figure.align-right,.rich-chart.align-right,.rich-callout.align-right{margin-left:auto}",
    `.rich-table-figure figcaption,.rich-chart figcaption{display:flex;flex-direction:column;gap:.35em;margin-bottom:.6em;color:${ink};font-family:${headingFont};font-size:${heading.fontSize}pt;font-weight:${heading.fontWeight};line-height:${heading.lineHeight}}`,
    `.rich-chart figcaption small{display:block;color:${muted};font-family:${paragraphFont};font-size:.82em;font-weight:400;line-height:${paragraph.lineHeight}}`,
    `.rich-chart{padding:18px 18px 13px;border:1px solid ${accent};border-radius:10px;background:${paper}}`,
    ".rich-chart figcaption{margin:0 0 5px}",
    `.rich-chart figcaption strong{font-family:${headingFont};font-size:${heading.fontSize}pt;font-weight:${heading.fontWeight}}`,
    ".rich-chart-svg{display:block;width:100%;height:auto;max-height:330px;overflow:visible}",
    `.rich-chart-svg .chart-grid{stroke:${accent};stroke-width:1;stroke-opacity:.17}`,
    `.rich-chart-svg .chart-label,.rich-chart-svg .chart-value{fill:${muted};font-family:${paragraphFont};font-size:11px}`,
    `.rich-chart-svg .chart-stat-value{fill:${ink};font-family:${fontCss(layout.typography.heading1.fontFamily)};font-size:76px;font-weight:${layout.typography.heading1.fontWeight}}`,
    `.rich-chart-svg .chart-stat-label{fill:${muted};font-family:${paragraphFont};font-size:15px}`,
    `.rich-chart-legend{display:flex;flex-wrap:wrap;gap:11px 16px;margin-top:5px;color:${muted};font-family:${paragraphFont};font-size:10px}`,
    ".rich-chart-legend span{display:inline-flex;align-items:center;gap:5px}.rich-chart-legend i{width:8px;height:8px;border-radius:50%}",
    `.rich-table-scroll{width:100%;overflow-x:auto;border:1px solid ${accent};border-radius:8px}`,
    `.rich-table{width:100%;border-collapse:collapse;color:${ink};font-family:${paragraphFont};font-size:${paragraph.fontSize}pt;line-height:${paragraph.lineHeight}}`,
    `.rich-table th,.rich-table td{padding:10px 12px;border-bottom:1px solid ${accent};vertical-align:top}.rich-table th{background:${paper};color:${ink};font-weight:700}.rich-table tbody tr:last-child td{border-bottom:0}.rich-table.compact th,.rich-table.compact td{padding:6px 8px}`,
    `.rich-callout{padding:14px 16px;border:1px solid ${accent};border-top:3px solid ${accent};border-radius:8px;background:${paper};color:${ink}}.rich-callout.tip{border-top-color:#6f7f6d}.rich-callout.warning{border-top-color:#a56b3e}.rich-callout.quote{border-top-color:#874e47}.rich-callout>strong{display:block;margin-bottom:7px;font-family:${headingFont};font-size:${heading.fontSize}pt;font-weight:${heading.fontWeight}}`,
    ".rich-callout>div>:first-child{margin-top:0}.rich-callout>div>:last-child{margin-bottom:0}",
    `.rich-block-fallback{padding:12px;border:1px dashed ${accent};border-radius:7px;color:${muted};font-family:monospace;font-size:10px;white-space:pre-wrap}`,
  ].join("");
}

function cssColor(value: string) {
  if (value === "accent") return "var(--document-accent, #a56b3e)";
  if (value === "inherit") return "inherit";
  return value;
}

function paragraphStyleDeclarations(style: BookTextStyle) {
  const declarations = [
    `font-family:${fontCss(style.fontFamily)}`,
    `font-size:${style.fontSize}pt`,
    `font-weight:${style.fontWeight}`,
    `font-style:${style.fontStyle}`,
    `text-align:${style.textAlign}`,
    `line-height:${style.lineHeight}`,
    `letter-spacing:${style.letterSpacing}em`,
    `color:${cssColor(style.color)}`,
    `text-indent:${style.firstLineIndent}em`,
    `padding-left:${style.leftIndent}em`,
    `padding-right:${style.rightIndent}em`,
    `margin-top:${style.spaceBefore}em`,
    `margin-bottom:${style.spaceAfter}em`,
    `hyphens:${style.hyphenation ? "auto" : "manual"}`,
    `-webkit-hyphens:${style.hyphenation ? "auto" : "manual"}`,
    `text-align-last:${style.lastLineAlign}`,
    `font-variant-ligatures:${style.ligatures === "none" ? "no-common-ligatures" : "common-ligatures"}`,
    `font-variant-numeric:${style.figureStyle === "oldstyle" ? "oldstyle-nums" : style.figureStyle === "lining" ? "lining-nums" : style.figureStyle === "tabular" ? "tabular-nums" : "normal"}`,
    `text-decoration-line:${[style.underline ? "underline" : "", style.strikethrough ? "line-through" : ""].filter(Boolean).join(" ") || "none"}`,
    paginationStyleDeclarations(style),
  ];
  if (style.textCase === "small-caps") declarations.push("font-variant-caps:small-caps");
  else if (style.textCase !== "none") declarations.push(`text-transform:${style.textCase}`);
  if (style.hangingPunctuation) declarations.push("hanging-punctuation:first last");
  if (style.columns > 1) declarations.push(`column-count:${style.columns}`, `column-gap:${style.columnGap}em`, "column-fill:balance");
  if (style.tabs.length) declarations.push("white-space:pre-wrap", `tab-size:${style.tabs[0].position}`);
  if (style.border.enabled) {
    declarations.push(
      `border:${style.border.width}px ${style.border.style} ${cssColor(style.border.color)}`,
      `border-radius:${style.border.radius}px`,
      `padding:${style.border.padding}em`,
    );
  }
  if (style.ruleAbove.enabled) {
    declarations.push(
      `border-top:${style.ruleAbove.width}px ${style.ruleAbove.style} ${cssColor(style.ruleAbove.color)}`,
      `padding-top:${style.ruleAbove.offset}em`,
    );
  }
  if (style.ruleBelow.enabled) {
    declarations.push(
      `border-bottom:${style.ruleBelow.width}px ${style.ruleBelow.style} ${cssColor(style.ruleBelow.color)}`,
      `padding-bottom:${style.ruleBelow.offset}em`,
    );
  }
  if (style.shading.enabled) {
    declarations.push(`background-color:color-mix(in srgb, ${cssColor(style.shading.color)} 16%, transparent)`);
  }
  return declarations.join(";");
}

/**
 * Emits one CSS class per named paragraph style so print, HTML, and EPUB stay
 * faithful to the design canvas. `scope` lets the print sheet out-specify the
 * base print styles without duplicating the style rules.
 */
export function paragraphStylesCss(layout: BookLayout, scope = "") {
  const prefix = scope ? `${scope} ` : "";
  return layout.paragraphStyles.map((preset) => {
    const style = preset.style;
    const selector = `${prefix}.book-style-${preset.id}`;
    const rules = [`${selector}{${paragraphStyleDeclarations(style)}}`];
    if (style.dropCap) {
      rules.push(`${selector}.has-drop-cap::first-letter{float:left;margin-top:.06em;padding-right:${style.dropCapGap}em;color:${cssColor(style.dropCapColor)};font-family:${fontCss(style.dropCapFontFamily)};font-size:${style.fontSize * style.dropCapLines * 0.82}pt;font-weight:600;line-height:.78;}`);
    }
    if (style.nestedStyle !== "none") {
      rules.push(`${selector} .book-nested-style{font-family:${fontCss(style.nestedFontFamily)};color:${cssColor(style.nestedColor)}}`);
    }
    return rules.join("");
  }).join("");
}

/** Render a plain section title with its linked paragraph preset or title role defaults. */
export function manuscriptTitleHtml(title: string, layout: BookLayout, level: 1 | 2 = 2) {
  const style = titleStyleForLayout(layout);
  return `<h${level} class="book-title manuscript-title" style="${escapeHtml(paragraphStyleDeclarations(style))};white-space:pre-wrap">${escapeHtml(title)}</h${level}>`;
}

type PublishingChapterOpener = { enabled: boolean; titleAlign: "left" | "center"; showLabel: boolean; showOrnament: boolean };

function chapterOpenerForPublishing(layoutJson?: string): PublishingChapterOpener | null {
  try {
    const value = layoutJson ? JSON.parse(layoutJson) : null;
    const raw = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>).chapterOpener : null;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const config = raw as Record<string, unknown>;
    return { enabled: config.enabled !== false, titleAlign: config.titleAlign === "left" ? "left" : "center", showLabel: config.showLabel !== false, showOrnament: config.showOrnament !== false };
  } catch { return null; }
}

function chapterOpenerHtml(chapter: Chapter, index: number, chapters: Chapter[], layout: BookLayout, config: PublishingChapterOpener) {
  const titleStyle = { ...titleStyleForLayout(layout), textAlign: config.titleAlign, firstLineIndent: 0 };
  const label = config.showLabel ? `<p class="chapter-opener-label">${escapeHtml(chapterDisplayLabel(chapter, index, chapters))}</p>` : "";
  const ornament = config.showOrnament ? `<div class="chapter-opener-ornament" aria-hidden="true">❧</div>` : "";
  const title = chapterTitleHeading(chapter, index, chapters);
  return `<div class="chapter-opener chapter-opener-${config.titleAlign}">${label}<h1 class="book-title manuscript-title" style="${escapeHtml(paragraphStyleDeclarations(titleStyle))};white-space:pre-wrap">${escapeHtml(title)}</h1>${ornament}</div>`;
}

export function imagePresentationCss() {
  return ".book-figure{min-width:0;margin:1.4em auto;max-width:100%}.book-figure.align-left{margin-left:0;margin-right:auto}.book-figure.align-center{margin-left:auto;margin-right:auto}.book-figure.align-right{margin-left:auto;margin-right:0}.book-figure.wrap-left{float:left;margin:.4em 1.4em 1em 0}.book-figure.wrap-right{float:right;margin:.4em 0 1em 1.4em}.book-figure.bleed{width:100%;max-width:none;margin-right:0;margin-left:0}.book-image-frame{display:block;width:100%;max-width:100%;overflow:hidden;box-sizing:border-box}.book-image-frame img{display:block;width:100%;height:auto;margin:0}.book-image-frame.radius-soft{border-radius:7px}.book-image-frame.radius-round{border-radius:18px}.book-image-frame.aspect-square{aspect-ratio:1/1}.book-image-frame.aspect-portrait{aspect-ratio:3/4}.book-image-frame.aspect-landscape{aspect-ratio:4/3}.book-image-frame.aspect-wide{aspect-ratio:16/9}.book-image-frame.fit-cover img{height:100%;object-fit:cover}.book-image-frame.fit-contain img{height:100%;object-fit:contain}.book-image-frame.frame-hairline{padding:5px;border:1px solid #c9c0b4}.book-image-frame.frame-mat{padding:11px;border:1px solid #d8cfc2;background:#f7f2ea}.book-figure figcaption{display:grid;gap:.25em;min-width:0;margin-top:.55em;color:#6f6259;font-size:.72em;font-style:italic;line-height:1.4;text-align:center}.book-image-caption,.book-image-credit{display:block;min-width:0;overflow-wrap:anywhere}.book-image-credit{margin:0;text-align:right;font-size:.9em;font-style:normal}";
}

function freeLayoutAspectRatio(trimSize: string) {
  return bookTrimAspectRatio(trimSize);
}

/** CSS contract for sections whose canvas coordinates are expressed in cqw units. */
export function freeLayoutCss(trimSize = "6x9") {
  return `.book-free-layout{position:relative;display:block;container-type:inline-size;aspect-ratio:${freeLayoutAspectRatio(trimSize)};min-height:1px;break-inside:avoid;page-break-inside:avoid}.book-free-layout>*{box-sizing:border-box}`;
}

export function wrapFreeLayoutHtml(content: string, html: string, trimSize = "6x9") {
  return chapterUsesFreeLayout(content) ? `<div class="book-free-layout" style="aspect-ratio:${freeLayoutAspectRatio(trimSize)}">${html}</div>` : html;
}

export function bookChromeValues(book: Book, layout: BookLayout, key: string, section: string, band: PageBand, ordinal: number, folio?: string | null) {
  const page = folio === undefined ? pageNumberForSection(layout, key, band, ordinal) : folio;
  const resolve = (value: string) => layoutTokenText(value, book, section, page ?? "", layout.publication);
  const header = [layout.header.left, layout.header.center, layout.header.right].map(resolve);
  const footer = [layout.footer.left, layout.footer.center, layout.footer.right].map(resolve);
  if (page && !layout.footer[layout.pageNumbering.placement].includes("{{page}}")) {
    const placementIndex = layout.pageNumbering.placement === "left" ? 0 : layout.pageNumbering.placement === "center" ? 1 : 2;
    footer[placementIndex] = [footer[placementIndex], page].filter(Boolean).join(" · ");
  }
  return { page, header, footer };
}

export function bookChromeHtml(book: Book, layout: BookLayout, key: string, section: string, band: PageBand, ordinal: number, folio?: string | null) {
  const values = bookChromeValues(book, layout, key, section, band, ordinal, folio);
  const row = (name: string, slots: string[]) => slots.some(Boolean) ? `<div class="book-chrome-row ${name}">${slots.map((slot) => `<span>${escapeHtml(slot)}</span>`).join("")}</div>` : "";
  const markup = `${row("header", values.header)}${row("footer", values.footer)}`;
  return markup ? `<div class="book-chrome">${markup}</div>` : "";
}
export function bookPrintHtml(book: Book, chapters: Chapter[]) {
  const layout = layoutForBook(book);
  const printStyles = `<style id="noteme-print-contract">@media print { html, body { background-color: ${layout.pageColor}; print-color-adjust: exact; -webkit-print-color-adjust: exact; } ${paginationBreakRule(".title-page", "after")} ${paginationBreakRule(".page-break", "before")} ${openingSpreadPaginationCss(book.trim_size, { reserveTwoPages: true })} }</style>`;
  return bookHtml(book, chapters).replace("</head>", `${printStyles}</head>`);
}
