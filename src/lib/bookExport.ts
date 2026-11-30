import { backMatterSections, buildBookToc, frontMatterSections } from "./bookToc";
import { layoutForBook, layoutForChapter, serializeBookLayout, type BookTextStyle } from "./bookLayout";
import { downloadBlob, hasCoverDocument } from "./bookCoverDoc";
import { bookExportPayload, EXPORT_OPTIONS, filenameFor, hasManuscriptContent, isDocxImageSource, parseImageLine, wordCount, type BookExportFormat, type BookPublishingOptions } from "./bookPublishing";
import { buildBookFlatPlan, estimateBookPagination, inspectOpeningSpreadParity } from "./bookPagination";
import { FONT_OPTIONS, normalizeFontFamily } from "./fontFamilies";
import { fontAssetMatches, fontRequestKey, fontRequestLabel, primaryFontFamily, type EmbeddedFont, type FontRequest } from "./fontEmbedding";
import type { BookPaginationSectionRange } from "./bookPaginationMeasure";
import { readSystemFontAsset, type SystemFontAsset } from "./systemFonts";
import type { PdfFontEmbedding, PdfPageContent } from "./bookPdfProof";
import { parseChapterWorkflow } from "./bookWorkflow";
import type { Book, Chapter } from "./types";

export { estimateBookPagination, estimatedCoverPageCount } from "./bookPagination";

export type BookExportCheckSeverity = "error" | "warning" | "info";
export type BookExportCheckTarget = "settings" | "outline" | "manuscript";

export type BookOutputFormat = BookExportFormat | "print";

interface BookOutputOption extends Omit<(typeof EXPORT_OPTIONS)[number], "value"> {
  value: BookOutputFormat;
  coverPanel: "front" | "wrap" | null;
}

export const BOOK_OUTPUT_OPTIONS: BookOutputOption[] = [
  ...EXPORT_OPTIONS.map((option): BookOutputOption => ({
    ...option,
    coverPanel: option.value === "epub" || option.value === "html" ? "front" : null,
  })),
  { value: "print", label: "Print / PDF", description: "Paginated proof with an optional cover", extension: ".pdf", mime: "application/pdf", coverPanel: "wrap", note: "Choose Save as PDF in the print dialog. On macOS, the selected paper size sets the dimensions of every page." },
];

export interface BookExportChoices {
  includeCover?: boolean;
  includeContents?: boolean;
  embedFonts?: boolean;
}

/** Resolve one edition without writing the manuscript's publication settings. */
export function bookForExport(book: Book, format: BookOutputFormat, choices: BookExportChoices = {}): Book {
  const layout = layoutForBook(book);
  const supportsCover = Boolean(BOOK_OUTPUT_OPTIONS.find((option) => option.value === format)?.coverPanel);
  const coverAvailable = layout.cover.enabled || hasCoverDocument(layout.cover);
  const coverEnabled = supportsCover && coverAvailable && (choices.includeCover ?? layout.cover.enabled);
  const tocEnabled = choices.includeContents ?? book.toc_enabled;
  if (coverEnabled === layout.cover.enabled && tocEnabled === book.toc_enabled) return book;
  return {
    ...book,
    toc_enabled: tocEnabled,
    layout_json: coverEnabled === layout.cover.enabled ? book.layout_json : serializeBookLayout({ ...layout, cover: { ...layout.cover, enabled: coverEnabled } }),
  };
}

export interface BookExportCheck {
  id: string;
  label: string;
  detail: string;
  severity: BookExportCheckSeverity;
  target: BookExportCheckTarget;
  chapterId?: number;
}

const STORY_KINDS = new Set(["editorial", "prologue", "introduction", "part", "chapter", "feature", "department", "column", "profile", "interview", "review", "photo_essay", "recipe", "listing", "interlude", "epilogue"]);

function normalizedFontWeight(value: number) {
  return Math.min(900, Math.max(100, Math.round(value / 100) * 100));
}

export function customFontRequests(book: Book, layout: ReturnType<typeof layoutForBook>, chapters: Chapter[] = []) {
  const requests: FontRequest[] = [];
  const seen = new Set<string>();
  const add = (value: string, weight = 400, style: "normal" | "italic" = "normal") => {
    const normalized = normalizeFontFamily(value);
    if (!normalized || FONT_OPTIONS.some((option) => option.value === value.trim())) return;
    const request = { family: normalized, weight: normalizedFontWeight(weight), style } satisfies FontRequest;
    const key = fontRequestKey(request);
    if (seen.has(key)) return;
    seen.add(key);
    requests.push(request);
  };

  const addStyle = (style: BookTextStyle) => {
    add(style.fontFamily, style.fontWeight, style.fontStyle);
    add(style.dropCapFontFamily, Math.max(400, style.fontWeight), style.fontStyle);
    const nestedWeight = style.nestedStyle === "bold" ? 700 : style.fontWeight;
    const nestedStyle = style.nestedStyle === "italic" ? "italic" : style.fontStyle;
    add(style.nestedFontFamily, nestedWeight, nestedStyle);
  };

  const addLayoutFonts = (source: ReturnType<typeof layoutForBook>) => {
    for (const style of Object.values(source.typography)) addStyle(style);
    for (const preset of source.paragraphStyles) addStyle(preset.style);
    for (const layer of source.cover.doc.layers) {
      if (layer.type === "text") add(layer.customFont, layer.fontWeight, layer.italic ? "italic" : "normal");
    }
  };

  add(book.font_family, 400, "normal");
  addLayoutFonts(layout);
  for (const chapter of chapters) addLayoutFonts(layoutForChapter(book, chapter));
  return requests;
}

export function customFontFamilies(book: Book, layout: ReturnType<typeof layoutForBook>, chapters: Chapter[] = []) {
  const families: string[] = [];
  const seen = new Set<string>();
  for (const request of customFontRequests(book, layout, chapters)) {
    const key = primaryFontFamily(request.family).toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    families.push(request.family);
  }
  return families;
}

export function matchingFontAssets(customFonts: string[], assets: SystemFontAsset[]) {
  return fontAssetMatches(customFonts.map((family) => ({ family, weight: 400, style: "normal" })), assets)
    .filter((match) => match.exact)
    .map((match) => match.asset);
}

export function matchingFontAssetMatches(requests: FontRequest[], assets: SystemFontAsset[]) {
  return fontAssetMatches(requests, assets);
}

function paginationRuleWarning(book: Book, layout: ReturnType<typeof layoutForBook>, chapters: Chapter[]) {
  const layouts = [
    { label: "Book", layout },
    ...chapters.map((chapter) => ({ label: chapter.title.trim() || `Section ${chapter.id}`, layout: layoutForChapter(book, chapter) })),
  ];
  const styles = layouts.flatMap(({ label: layoutLabel, layout: source }) => [
    ...Object.entries(source.typography).map(([label, style]) => ({ label: `${layoutLabel} · ${label}`, style })),
    ...source.paragraphStyles.map((preset) => ({ label: `${layoutLabel} · ${preset.name}`, style: preset.style })),
  ]);
  const bothBreaks = styles.filter(({ style }) => style.breakBefore && style.breakAfter).map(({ label }) => label);
  const keepAfterBreak = styles.filter(({ style }) => style.keepWithNext && style.breakAfter).map(({ label }) => label);
  if (!bothBreaks.length && !keepAfterBreak.length) return null;
  const labels = [...new Set([...bothBreaks, ...keepAfterBreak])].slice(0, 3).join(", ");
  const suffix = labels ? ` (${labels}${bothBreaks.length + keepAfterBreak.length > 3 ? ", …" : ""})` : "";
  return {
    id: "pagination-rules",
    label: "Review pagination rules",
    detail: `One or more styles force a break alongside another page-keeping rule${suffix}. Check the result in Print / PDF before sharing.`,
    severity: "warning" as const,
    target: "settings" as const,
  };
}

export function bookExportChecks(book: Book, chapters: Chapter[], format: BookOutputFormat = "html", options: { embedFonts?: boolean; embeddedFontFamilies?: string[]; embeddedFontRequests?: FontRequest[]; pdfPageCount?: number; pdfPageSizeParity?: "match" | "mismatch" | "unknown"; pdfFontEmbedding?: PdfFontEmbedding; pdfPageContent?: PdfPageContent; browserPageCount?: number; browserSectionRanges?: BookPaginationSectionRange[] } = {}): BookExportCheck[] {
  const checks: BookExportCheck[] = [];
  const title = book.title.trim();

  if (!title || title.toLocaleLowerCase() === "untitled manuscript") {
    checks.push({ id: "title", label: "Name the manuscript", detail: "Replace the working title before sharing a reader copy.", severity: "warning", target: "settings" });
  }
  if (!book.author.trim()) {
    checks.push({ id: "author", label: "Add the author name", detail: "Set the author credited on the reader copy.", severity: "warning", target: "settings" });
  }
  if (!book.description.trim()) {
    checks.push({ id: "description", label: "Add a book description", detail: "A short description improves ebook metadata and the exported cover page.", severity: "info", target: "settings" });
  }
  if (chapters.length === 0) {
    checks.push({ id: "sections", label: "Add a manuscript section", detail: "There is no writing to include in an exported file yet.", severity: "error", target: "manuscript" });
    return checks;
  }

  const emptyStorySections = chapters.filter((chapter) => STORY_KINDS.has(chapter.chapter_kind) && !hasManuscriptContent(chapter.content));
  if (emptyStorySections.length) {
    checks.push({
      id: "empty-sections",
      label: `${emptyStorySections.length} empty story ${emptyStorySections.length === 1 ? "section" : "sections"}`,
      detail: "Review empty chapters before sending the manuscript to a reader.",
      severity: "warning",
      target: "manuscript",
      chapterId: emptyStorySections[0].id,
    });
  }

  if (book.toc_enabled && buildBookToc(book, chapters).length === 0) {
    checks.push({ id: "contents", label: "Contents has no entries", detail: "Include a section or heading, or turn off the generated contents page.", severity: "warning", target: "outline" });
  }

  const normalizedTitles = chapters.map((chapter) => chapter.title.trim().toLocaleLowerCase()).filter(Boolean);
  const duplicateTitles = new Set(normalizedTitles.filter((titleValue, index) => normalizedTitles.indexOf(titleValue) !== index));
  if (duplicateTitles.size) {
    checks.push({ id: "duplicate-titles", label: "Review repeated section titles", detail: "Repeated titles can make the contents and reader navigation ambiguous.", severity: "info", target: "outline" });
  }

  if (!chapters.some((chapter) => chapter.chapter_kind === "title_page" || chapter.chapter_kind === "cover")) {
    checks.push({ id: "title-page", label: "Consider a title page", detail: "A dedicated title page gives print and editable exports a finished opening.", severity: "info", target: "outline" });
  }

  const layout = layoutForBook(book);
  const fontRequests = customFontRequests(book, layout, chapters);
  const embeddedFamilies = new Set((options.embeddedFontFamilies ?? []).map((family) => primaryFontFamily(family).toLocaleLowerCase()));
  const embeddedRequests = new Set((options.embeddedFontRequests ?? []).map(fontRequestKey));
  const missingEmbeddedRequests = fontRequests.filter((request) => !embeddedRequests.has(fontRequestKey(request)) && !embeddedFamilies.has(primaryFontFamily(request.family).toLocaleLowerCase()));
  const missingEmbeddedFonts = [...new Set(missingEmbeddedRequests.map((request) => request.family))];
  const missingVariantLabels = missingEmbeddedRequests.map(fontRequestLabel);
  const missingVariantSummary = missingVariantLabels.length > 0
    ? ` Missing exact ${missingVariantLabels.length === 1 ? "variant" : "variants"}: ${missingVariantLabels.slice(0, 4).join(", ")}${missingVariantLabels.length > 4 ? ", …" : ""}.`
    : "";
  if (missingEmbeddedRequests.length > 0 && ["epub", "docx", "html"].includes(format)) {
    checks.push({
      id: "font-portability",
      label: `${missingEmbeddedFonts.length} custom font ${missingEmbeddedFonts.length === 1 ? "family" : "families"} need a fallback`,
      detail: options.embedFonts
        ? `${missingVariantSummary} One or more selected families has no matching readable TTF or OTF weight/style asset in this app session. The remaining family names will travel with the export and need a fallback.`
        : `Portable exports preserve the selected family name, but the default export does not embed font binaries.${missingVariantSummary} Enable licensed embedding below when you have permission to redistribute the matching files.`,
      severity: "warning",
      target: "settings",
    });
  }

  const paginationWarning = paginationRuleWarning(book, layout, chapters);
  if (paginationWarning) checks.push(paginationWarning);

  if (format === "print" && Number.isFinite(options.pdfPageCount) && (options.pdfPageCount ?? 0) > 0) {
    const estimatedPages = estimateBookPagination(book, chapters).estimatedPages;
    const savedPages = options.pdfPageCount ?? 0;
    const browserPages = Number.isFinite(options.browserPageCount) && (options.browserPageCount ?? 0) > 0 ? options.browserPageCount ?? 0 : 0;
    if (estimatedPages > 0 && savedPages !== estimatedPages) {
      checks.push({
        id: "pdf-page-parity",
        label: "Review saved PDF pagination",
        detail: `The saved PDF contains ${savedPages.toLocaleString()} pages of interior content, while the page map estimates ${estimatedPages.toLocaleString()}${browserPages > 0 ? ` and the browser proof measures ${browserPages.toLocaleString()}` : ""}. Review the print proof for intentional breaks, overflow, or engine-specific wrapping.`,
        severity: "warning",
        target: "manuscript",
      });
    }
    if (browserPages > 0 && savedPages !== browserPages) {
      checks.push({
        id: "browser-pdf-parity",
        label: "Review browser-to-PDF pagination",
        detail: `The browser proof measures ${browserPages.toLocaleString()} interior pages, but the saved PDF contains ${savedPages.toLocaleString()}. Browser proof helps map section boundaries; native print and the saved PDF remain authoritative for the final exported total.`,
        severity: "warning",
        target: "manuscript",
      });
    }
  }

  if (format === "print" && options.pdfPageSizeParity === "mismatch") {
    checks.push({
      id: "pdf-page-geometry",
      label: "Review saved PDF trim geometry",
      detail: `The saved PDF page size does not match the selected ${book.trim_size} trim. Reopen Print / PDF and choose the matching paper size before relying on opening-spread or page-count parity.`,
      severity: "warning",
      target: "settings",
    });
  }

  if (format === "print" && options.pdfFontEmbedding?.status === "unembedded") {
    checks.push({
      id: "pdf-font-embedding",
      label: "Review PDF font embedding",
      detail: `The saved PDF exposes ${options.pdfFontEmbedding.fontCount} font ${options.pdfFontEmbedding.fontCount === 1 ? "resource" : "resources"}, but none contains an embedded font program. Verify the print settings or the printer's preflight before sending it out.`,
      severity: "warning",
      target: "settings",
    });
  } else if (format === "print" && options.pdfFontEmbedding?.status === "mixed") {
    checks.push({
      id: "pdf-font-embedding",
      label: "Review PDF font embedding",
      detail: `The saved PDF embeds ${options.pdfFontEmbedding.embeddedFontCount} of ${options.pdfFontEmbedding.fontCount} font resources. Check the missing faces in a printer's preflight before relying on this proof.`,
      severity: "warning",
      target: "settings",
    });
  } else if (format === "print" && options.pdfFontEmbedding?.status === "unknown") {
    checks.push({
      id: "pdf-font-embedding-unknown",
      label: "Confirm PDF font embedding",
      detail: "This saved PDF did not expose readable font descriptors to NoteMe. A printer's PDF preflight remains the authority for embedded-font verification.",
      severity: "info",
      target: "settings",
    });
  }

  if (format === "print" && options.pdfPageContent?.status === "partial") {
    checks.push({
      id: "pdf-page-content",
      label: "Review PDF page content coverage",
      detail: `NoteMe found literal content streams on ${options.pdfPageContent.contentPageCount} of ${options.pdfPageContent.pageCount} page dictionaries. Some entries may be inherited or compressed; verify the affected pages in a PDF preflight tool before sending the proof out.`,
      severity: "warning",
      target: "settings",
    });
  } else if (format === "print" && options.pdfPageContent?.status === "unknown") {
    checks.push({
      id: "pdf-page-content-unknown",
      label: "Confirm PDF page content",
      detail: "This saved PDF did not expose readable literal page content entries to NoteMe. Inherited or compressed PDF objects remain outside the local inspection; verify the finished proof in a printer's preflight tool.",
      severity: "info",
      target: "settings",
    });
  }

  if (format === "print" && (options.browserSectionRanges?.length ?? 0) > 0) {
    const measuredPlan = buildBookFlatPlan(book, chapters, options.browserSectionRanges, options.browserPageCount);
    const openingIssues = inspectOpeningSpreadParity(measuredPlan).filter((review) => review.rangeSource === "browser" && (!review.startsOnLeftPage || !review.reservesFacingPair));
    const firstOpeningIssue = openingIssues[0];
    if (firstOpeningIssue) {
      const reasons = [
        !firstOpeningIssue.startsOnLeftPage ? `starts on page ${firstOpeningIssue.startPage}, not a left page` : "",
        !firstOpeningIssue.reservesFacingPair ? `measures as ${firstOpeningIssue.pageCount} page` : "",
      ].filter(Boolean).join(" and ");
      checks.push({
        id: "opening-spread-parity",
        label: "Review opening-spread print parity",
        detail: `${firstOpeningIssue.label} ${reasons}. Re-measure the browser proof after checking the print break.${openingIssues.length > 1 ? ` ${openingIssues.length - 1} more opening spreads also need review.` : ""}`,
        severity: "warning",
        target: "manuscript",
        chapterId: firstOpeningIssue.chapterId,
      });
    }
  }

  return checks;
}

export type BookPackageCover = "layered" | "template" | "off";

export interface BookPackageSummary {
  sections: number;
  words: number;
  readingMinutes: number;
  readySections: number;
  cover: BookPackageCover;
  contentsEntries: number;
  images: number;
  imageReferences: number;
  imageDescriptions: number;
  imageCredits: boolean;
  estimatedPages: number;
  customFonts: string[];
}

/** Describe the selected edition using the same artwork rules as its builder. */
export function bookPackageSummary(book: Book, chapters: Chapter[], format: BookOutputFormat = "html"): BookPackageSummary {
  const layout = layoutForBook(book);
  const words = chapters.reduce((total, chapter) => total + wordCount(chapter.content), 0);
  const sections = [...chapters, ...frontMatterSections(book, chapters), ...backMatterSections(book, chapters)];
  const artwork = sections.flatMap((section) => section.content.split(/\r?\n/).map(parseImageLine).filter((image) => image !== null));
  const placedArtwork = format === "docx" ? artwork.filter((image) => isDocxImageSource(image.source))
    : format === "txt" || format === "markdown" ? [] : artwork;
  const supportsCover = Boolean(BOOK_OUTPUT_OPTIONS.find((option) => option.value === format)?.coverPanel);
  const pagination = estimateBookPagination(book, chapters);
  return {
    sections: chapters.length,
    words,
    readingMinutes: words > 0 ? Math.max(1, Math.round(words / 250)) : 0,
    readySections: chapters.filter((chapter) => parseChapterWorkflow(chapter.workflow_json).status === "ready").length,
    cover: !supportsCover || !layout.cover.enabled ? "off" : hasCoverDocument(layout.cover) ? "layered" : "template",
    contentsEntries: buildBookToc(book, chapters).length,
    images: placedArtwork.length,
    imageReferences: format === "markdown" ? artwork.length : 0,
    imageDescriptions: format === "txt" || format === "docx" ? artwork.length - placedArtwork.length : 0,
    imageCredits: (format === "txt" ? [] : artwork).some((image) => Boolean(image.presentation.credit)),
    estimatedPages: pagination.estimatedPages,
    customFonts: customFontFamilies(book, layout, chapters),
  };
}

export interface BookExportCheckGroups {
  attention: BookExportCheck[];
  suggestions: BookExportCheck[];
}

/** Errors and warnings stay together above the optional finishing suggestions. */
export function groupBookExportChecks(checks: BookExportCheck[]): BookExportCheckGroups {
  return {
    attention: checks.filter((check) => check.severity !== "info"),
    suggestions: checks.filter((check) => check.severity === "info"),
  };
}

export interface BookExportReceipt {
  filename: string;
  path: string | null;
  bytes: number;
}

export interface BookExportOptions {
  embedFonts?: boolean;
  fontAssets?: SystemFontAsset[];
}

export interface BookBatchExportResult {
  bookId: number;
  title: string;
  filename?: string;
  path?: string | null;
  bytes?: number;
  error?: string;
}

export interface BookBatchExportReport {
  format: BookExportFormat;
  directory: string | null;
  results: BookBatchExportResult[];
}

/** Keep a batch readable when several manuscripts resolve to the same title. */
export function uniqueBookExportFilename(book: Book, format: BookExportFormat, used: Set<string>) {
  const option = EXPORT_OPTIONS.find((item) => item.value === format);
  if (!option) throw new Error(`Unsupported book export format: ${format}`);
  const base = filenameFor(book, option.extension);
  const stem = base.endsWith(option.extension) ? base.slice(0, -option.extension.length) : base;
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate.toLocaleLowerCase())) candidate = `${stem}-${suffix++}${option.extension}`;
  used.add(candidate.toLocaleLowerCase());
  return candidate;
}

async function fontOptionsForExport(book: Book, chapters: Chapter[], options: BookExportOptions): Promise<BookPublishingOptions> {
  if (!options.embedFonts) return {};
  const requests = customFontRequests(book, layoutForBook(book), chapters);
  if (requests.length === 0) return {};
  const matches = matchingFontAssetMatches(requests, options.fontAssets ?? []);
  const missing = matches.filter((match) => !match.exact).map((match) => `${match.request.family} (${match.request.weight} ${match.request.style})`);
  const matchedKeys = new Set(matches.map((match) => fontRequestKey(match.request)));
  const missingRequests = requests.filter((request) => !matchedKeys.has(fontRequestKey(request)));
  missing.push(...missingRequests.map((request) => `${request.family} (${request.weight} ${request.style})`));
  if (missing.length > 0) {
    throw new Error(`Could not match every selected font variant. Choose readable TTF or OTF files for ${missing.join(", ")}, or export with embedding off.`);
  }
  const embeddedFonts: EmbeddedFont[] = await Promise.all(matches.map(async (match) => {
    const data = await readSystemFontAsset(match.asset);
    if (data.extension !== "ttf" && data.extension !== "otf") throw new Error(`The ${match.asset.family} font file is not embeddable in this export.`);
    return { family: primaryFontFamily(match.request.family), format: data.extension, bytes: data.bytes, weight: match.request.weight, style: match.request.style };
  }));
  return { embeddedFonts };
}

interface BookExportArtifact {
  filename: string;
  mime: string;
  payload: string | Uint8Array;
  bytes: number;
}

async function buildBookExportArtifact(book: Book, chapters: Chapter[], format: BookExportFormat, options: BookExportOptions = {}, filename = filenameFor(book, EXPORT_OPTIONS.find((item) => item.value === format)?.extension ?? "")): Promise<BookExportArtifact> {
  const option = EXPORT_OPTIONS.find((item) => item.value === format);
  if (!option) throw new Error(`Unsupported book export format: ${format}`);
  const payload = await bookExportPayload(book, chapters, format, await fontOptionsForExport(book, chapters, options));
  const bytes = typeof payload === "string" ? new TextEncoder().encode(payload).byteLength : payload.byteLength;
  return { filename, mime: option.mime, payload, bytes };
}

/** Save the resolved edition using the system dialog or the browser downloader. */
export async function saveBookExport(book: Book, chapters: Chapter[], format: BookExportFormat, options: BookExportOptions = {}, filenameOverride?: string): Promise<BookExportReceipt | null> {
  const option = EXPORT_OPTIONS.find((item) => item.value === format);
  if (!option) throw new Error(`Unsupported book export format: ${format}`);
  const artifact = await buildBookExportArtifact(book, chapters, format, options, filenameOverride ?? filenameFor(book, option.extension));
  if (!("__TAURI_INTERNALS__" in window)) {
    const blob = new Blob([typeof artifact.payload === "string" ? artifact.payload : new Uint8Array(artifact.payload)], { type: artifact.mime });
    downloadBlob(blob, artifact.filename);
    return { filename: artifact.filename, path: null, bytes: blob.size };
  }

  const { save } = await import("@tauri-apps/plugin-dialog");
  const path = await save({ defaultPath: artifact.filename, filters: [{ name: option.label, extensions: [option.extension.slice(1)] }] });
  if (!path) return null;
  const { writeFile, writeTextFile } = await import("@tauri-apps/plugin-fs");
  if (typeof artifact.payload === "string") await writeTextFile(path, artifact.payload);
  else await writeFile(path, artifact.payload);
  return {
    filename: path.split(/[\\/]/).pop() || artifact.filename,
    path,
    bytes: artifact.bytes,
  };
}

/** Write one resolved export into a user-selected native directory. */
export async function saveBookExportToDirectory(book: Book, chapters: Chapter[], format: BookExportFormat, directory: string, options: BookExportOptions = {}, filename?: string): Promise<BookExportReceipt> {
  if (!("__TAURI_INTERNALS__" in window)) throw new Error("A native export folder is required for directory handoffs.");
  const folder = directory.trim().replace(/[\\/]+$/, "");
  if (!folder) throw new Error("Choose a destination folder before exporting.");
  const artifact = await buildBookExportArtifact(book, chapters, format, options, filename ?? filenameFor(book, EXPORT_OPTIONS.find((item) => item.value === format)?.extension ?? ""));
  const safeFilename = artifact.filename.replace(/[\\/]/g, "-");
  const extensionIndex = safeFilename.lastIndexOf(".");
  const stem = extensionIndex > 0 ? safeFilename.slice(0, extensionIndex) : safeFilename;
  const extension = extensionIndex > 0 ? safeFilename.slice(extensionIndex) : "";
  const { exists, writeFile, writeTextFile } = await import("@tauri-apps/plugin-fs");
  let resolvedFilename = safeFilename;
  let path = `${folder}/${resolvedFilename}`;
  let suffix = 2;
  while (await exists(path)) {
    resolvedFilename = `${stem}-${suffix++}${extension}`;
    path = `${folder}/${resolvedFilename}`;
  }
  if (typeof artifact.payload === "string") await writeTextFile(path, artifact.payload);
  else await writeFile(path, artifact.payload);
  return { filename: resolvedFilename, path, bytes: artifact.bytes };
}
