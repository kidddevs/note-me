import { Fragment, memo, useCallback, useEffect, useId, useMemo, useRef, useState, type ChangeEvent } from "react";
import { createPortal, flushSync } from "react-dom";
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileCode2,
  FileText,
  FolderOpen,
  History,
  Images,
  Info,
  Layers,
  LayoutGrid,
  ListTree,
  LoaderCircle,
  NotebookPen,
  Printer,
  ScanLine,
  Type,
} from "lucide-react";
import type { Book, Chapter } from "../lib/types";
import {
  BOOK_OUTPUT_OPTIONS,
  bookExportChecks,
  bookForExport,
  bookPackageSummary,
  groupBookExportChecks,
  customFontRequests,
  matchingFontAssetMatches,
  saveBookExport,
  type BookExportCheck,
  type BookExportChoices,
  type BookExportReceipt,
  type BookOutputFormat,
} from "../lib/bookExport";
import { clearBookExportHistory, readBookExportHistory, recordBookExport, type BookExportHistoryEntry } from "../lib/bookExportHistory";
import { DEFAULT_HALF_TITLE_POSITION_Y, layoutForBook, layoutForChapter, layoutSectionKey, sectionTitlePositionY, serializeBookLayout } from "../lib/bookLayout";
import { coverMetrics, hasCoverDocument, renderCoverCanvas } from "../lib/bookCoverDoc";
import { readBookImageSource } from "../lib/bookImageLibrary";
import { loadSystemFontAssets, type SystemFontAsset } from "../lib/systemFonts";
import { fontAxisSummary, fontRequestKey, fontRequestLabel, fontWeightLabel, type FontRequest } from "../lib/fontEmbedding";
import { inspectPdfFontEmbedding, inspectPdfPageContent, inspectPdfPageSizes, inspectPdfProof, pdfPageParity, pdfPageSizeParity, type PdfFontEmbedding, type PdfPageContent, type PdfPageSize, type PdfProof } from "../lib/bookPdfProof";
import { buildBookFlatPlan, inspectOpeningSpreadParity, type BookFlatPlanPage } from "../lib/bookPagination";
import { readBookPaginationProof, saveBookPaginationProof, type BookPaginationProof } from "../lib/bookPaginationProof";
import { readBookPaginationMeasurement, saveBookPaginationMeasurement, type BookPaginationMeasurement, type BookPaginationMeasurementInput } from "../lib/bookPaginationMeasure";
import { prepareBookPrint, type PreparedBookPrint } from "../lib/bookPrintPagination";
import { bookPagePlan } from "../lib/bookPagination";
import { contentsPageReference } from "../lib/bookContents";
import { bookReaderSections, buildBookToc, isContentsChapter, matterAnchorId, orderBookChapters, sectionAnchorId, type TocEntry } from "../lib/bookToc";
import { chapterBandOrdinal, chapterDisplayLabel, chapterHasDistinctTitle, chapterPageBand, chapterTitleHeading, bookMarkdown, bookText, freeLayoutCss, isDocxImageSource, markdownToHtml, manuscriptTitleHtml, openingSpreadPaginationCss, paginationBoundaryCss, paginationBreakRule, parseImageLine, paragraphStylesCss, tocTitle, trimCssSize, TRIM_SIZES, wrapFreeLayoutHtml } from "../lib/bookPublishing";
import { chapterIsHalfTitlePage, chapterIsTitlePage } from "../lib/chapterKinds";
import { notify } from "../store/toast";
import {
  BooksPageChrome,
  handleTabListKeyDown,
  manuscriptStyle,
} from "./BooksStudio";
import { CoverArtwork } from "./BooksCoverStudio";
import type { StudioScreen } from "./BooksStudio";

function ContentsPreview({ book, chapters, entries, epub }: { book: Book; chapters: Chapter[]; entries: TocEntry[]; epub: boolean }) {
  const plan = bookPagePlan(book, chapters);
  const measured = readBookPaginationMeasurement(book, chapters);
  const showReferences = !epub && layoutForBook(book).contents.pageNumbers;
  return (
    <div className="books-preview-page books-preview-contents-page" style={manuscriptStyle(book)}>
      <h2 className="book-heading-1">{tocTitle(book)}</h2>
      {entries.length > 0 ? (
        <ol className="books-preview-contents-list">
          {entries.map((entry) => (
            <li key={entry.id} style={{ marginInlineStart: Math.max(0, entry.level - 1) * 11, display: "flex", gap: 16, justifyContent: "space-between" }}><span>{entry.label}</span>{showReferences && <span>{contentsPageReference(entry, plan, measured?.sections)?.label}</span>}</li>
          ))}
        </ol>
      ) : (
        <p>{epub ? "Start reading opens the title page in the ebook reader." : "Include sections in Outline to build the contents."}</p>
      )}
      {showReferences && <p className="books-preview-note">{measured ? "Browser proof references" : "Estimated references · measure the print proof to resolve page numbers."} Word resolves its own page fields when opened.</p>}
    </div>
  );
}

function InteriorPreview({ book, chapters, chapterId, format }: {
  book: Book;
  chapters: Chapter[];
  chapterId: number | null;
  format: BookOutputFormat;
}) {
  const chapterIndex = chapters.findIndex((item) => item.id === chapterId);
  const chapter = chapters[chapterIndex];
  if (!chapter) {
    return <div className="books-preview-empty-state"><BookOpen size={20} /><strong>Add a section to preview the interior.</strong></div>;
  }
  if (isContentsChapter(chapter)) return <ContentsPreview book={book} chapters={chapters} entries={buildBookToc(book, chapters)} epub={format === "epub"} />;
  const band = chapterPageBand(chapter);
  const layout = format === "docx" ? layoutForBook(book) : layoutForChapter(book, chapter);
  const label = chapterTitleHeading(chapter, chapterIndex, chapters);
  const showKicker = band === "story" && chapterHasDistinctTitle(chapter, chapterIndex, chapters);
  const content = format === "docx" ? chapter.content.split(/\r?\n/).map((line) => {
    const image = parseImageLine(line);
    if (!image || isDocxImageSource(image.source)) return line;
    return [image.alt || "Artwork", image.presentation.caption, image.presentation.credit].filter(Boolean).join(" — ");
  }).join("\n") : chapter.content;
  const renderedContent = markdownToHtml(format === "docx" ? content.replace(/<!--\s*note-me:free-layout\s*-->/gi, "") : content, sectionAnchorId(chapter.id), layout.typography, layout.paragraphStyles);
  const previewContent = format === "docx" ? renderedContent : wrapFreeLayoutHtml(content, renderedContent, book.trim_size);
  return (
    <div className="books-interior-preview" style={manuscriptStyle({ ...book, layout_json: serializeBookLayout(layout) })}>
      <BooksPageChrome book={book} layout={layout} keyName={layoutSectionKey(band, chapter.id)} section={label} band={band} ordinal={chapterBandOrdinal(chapters, chapterIndex)} />
      {showKicker && <span className="books-preview-kicker">{chapterDisplayLabel(chapter, chapterIndex, chapters)}</span>}
      <div dangerouslySetInnerHTML={{ __html: manuscriptTitleHtml(label, layout) }} />
      <article dangerouslySetInnerHTML={{ __html: previewContent }} />
    </div>
  );
}

function flatPlanBandLabel(band: BookFlatPlanPage["section"]["band"]) {
  if (band === "opening") return "Opening";
  if (band === "contents") return "Contents";
  if (band === "closing") return "Closing";
  return "Story";
}

function flatPlanStatusLabel(status: BookFlatPlanPage["section"]["status"]) {
  if (status === "matter") return "Editorial matter";
  return status[0].toUpperCase() + status.slice(1);
}

function flatPlanVisualLabel(count: number) {
  return count > 0 ? `${count} visual ${count === 1 ? "block" : "blocks"}` : "Text-led";
}

function flatPlanConstraintLabel(section: BookFlatPlanPage["section"]) {
  const labels = [] as string[];
  if (section.forcedBreaks > 0) labels.push(`${section.forcedBreaks} explicit ${section.forcedBreaks === 1 ? "break" : "breaks"}`);
  if (section.protectedBlocks > 0) labels.push(`${section.protectedBlocks} protected ${section.protectedBlocks === 1 ? "block" : "blocks"}`);
  return labels.join(" · ") || "Natural flow";
}

function FlatPlanPage({ page, emptyLabel, onOpenChapter }: { page: BookFlatPlanPage | null; emptyLabel: string; onOpenChapter: (id: number) => void }) {
  if (!page) return <div className="books-flat-plan-page blank" aria-hidden="true"><span>{emptyLabel}</span></div>;
  if (page.blank) {
    const detail = page.section.blankReason === "measured-gap" ? "Measured gap between sections" : "Reserved before opening spread";
    return <div className="books-flat-plan-page blank intentional" aria-label={`Blank page ${page.pageNumber} · ${detail}`}><strong>Blank page</strong><small>{detail}</small></div>;
  }
  const { section } = page;
  return <div className={`books-flat-plan-page ${section.status} ${section.openingSpread ? "opening-spread" : ""}`}>
    <header><span>Page {page.pageNumber}</span><small>{page.folio ? `Folio ${page.folio}` : "Unnumbered"} · {page.sectionPage} / {section.pageCount}</small></header>
    <div className="books-flat-plan-page-copy">
      <span className="books-flat-plan-band">{section.openingSpread ? "Opening spread" : flatPlanBandLabel(section.band)}</span>
      <strong>{section.label}</strong>
      <small>{section.openingSpread ? "Facing-page unit · " : ""}{section.words.toLocaleString()} words · {flatPlanVisualLabel(section.visualBlocks)} · {flatPlanConstraintLabel(section)}</small>
    </div>
    <div className="books-flat-plan-lines" aria-hidden="true"><i /><i /><i /><i /><i className="short" /></div>
    {section.chapterId !== undefined && <button type="button" onClick={() => onOpenChapter(section.chapterId!)}>Open section <ChevronRight size={11} /></button>}
  </div>;
}

function FlatPlanPreview({ book, chapters, onOpenChapter, verifiedPageCount, browserMeasurement, onMeasureBrowserProof, measuringBrowserProof }: {
  book: Book;
  chapters: Chapter[];
  onOpenChapter: (id: number) => void;
  verifiedPageCount?: number;
  browserMeasurement?: BookPaginationMeasurement | null;
  onMeasureBrowserProof?: () => void;
  measuringBrowserProof?: boolean;
}) {
  const plan = useMemo(() => buildBookFlatPlan(book, chapters, browserMeasurement?.sections ?? [], browserMeasurement?.interiorPageCount), [book, browserMeasurement?.interiorPageCount, browserMeasurement?.sections, chapters]);
  const hasVerifiedPageCount = Number.isInteger(verifiedPageCount) && (verifiedPageCount ?? 0) > 0;
  const hasBrowserProof = Boolean(browserMeasurement && plan.sections.length > 0 && plan.sections.every((section) => section.rangeSource === "browser"));
  const openingSpreadReviews = inspectOpeningSpreadParity(plan);
  const openingSpreadIssues = openingSpreadReviews.filter((review) => review.rangeSource === "browser" && (!review.startsOnLeftPage || !review.reservesFacingPair));
  const firstOpeningSpreadIssue = openingSpreadIssues[0];
  const openingSpreadReviewDetail = firstOpeningSpreadIssue
    ? `${firstOpeningSpreadIssue.label} ${[
      !firstOpeningSpreadIssue.startsOnLeftPage ? `starts on page ${firstOpeningSpreadIssue.startPage}, not a left page` : "",
      !firstOpeningSpreadIssue.reservesFacingPair ? `measures as ${firstOpeningSpreadIssue.pageCount} page` : "",
    ].filter(Boolean).join(" and ")}. Re-measure after checking the print break.`
    : "";
  const readySections = plan.sections.filter((section) => section.status === "ready").length;
  const mappedSections = plan.sections.filter((section) => section.status !== "matter").length;
  const visualBlocks = plan.sections.reduce((total, section) => total + section.visualBlocks, 0);
  const explicitBreaks = plan.sections.reduce((total, section) => total + section.forcedBreaks, 0);
  const protectedBlocks = plan.sections.reduce((total, section) => total + section.protectedBlocks, 0);
  const openingSpreads = plan.sections.filter((section) => section.openingSpread).length;
  if (plan.spreads.length === 0) {
    return <div className="books-preview-empty-state"><LayoutGrid size={20} /><strong>Add a section to build a page map.</strong><span>This planning proof will show facing pages once the manuscript has reader-facing material.</span></div>;
  }
  return <div className="books-flat-plan-preview">
    <header className="books-flat-plan-heading">
      <div><span className="books-eyebrow"><LayoutGrid size={13} /> Planning proof</span><h2>Facing-page map</h2><p>{hasBrowserProof ? `${plan.pageCount.toLocaleString()} browser-measured interior pages · ${plan.estimatedPages.toLocaleString()} estimated` : `${plan.estimatedPages.toLocaleString()} estimated interior pages${hasVerifiedPageCount ? ` · ${verifiedPageCount!.toLocaleString()} verified interior pages` : ""}`} · {plan.spreadCount.toLocaleString()} spreads · {visualBlocks.toLocaleString()} visual blocks · {explicitBreaks.toLocaleString()} explicit breaks · title → contents → matter → sections</p></div>
      <div className="books-flat-plan-heading-actions">
        <span className={`books-flat-plan-estimate${openingSpreadIssues.length > 0 ? " needs-review" : ""}`}>{hasBrowserProof ? openingSpreadIssues.length > 0 ? "Browser proof · review" : "Browser proof" : hasVerifiedPageCount ? "PDF verified" : "Export-aligned"}</span>
        {onMeasureBrowserProof && <button type="button" className="books-flat-plan-measure" onClick={onMeasureBrowserProof} disabled={measuringBrowserProof}><ScanLine size={13} />{measuringBrowserProof ? "Measuring…" : hasBrowserProof ? "Re-measure" : "Measure browser proof"}</button>}
      </div>
    </header>
    <div className="books-flat-plan-summary"><span><strong>{plan.sections.length}</strong> sections</span><span><strong>{readySections} / {mappedSections}</strong> marked ready</span><span><strong>{visualBlocks}</strong> visual blocks</span><span><strong>{explicitBreaks}</strong> explicit breaks</span><span><strong>{protectedBlocks}</strong> protected blocks</span>{openingSpreads > 0 && <span><strong>{openingSpreads}</strong> opening {openingSpreads === 1 ? "spread" : "spreads"}</span>}<span className="books-flat-plan-summary-note">Gutter shown at center</span></div>
    <div className="books-flat-plan-legend" aria-label="Page map status legend">
      <span><i className="draft" /> Draft</span><span><i className="revising" /> Revising</span><span><i className="ready" /> Ready</span><span><i className="matter" /> Editorial matter</span>
    </div>
    {openingSpreadIssues.length > 0 && <div className="books-flat-plan-review" role="status">
      <span className="books-flat-plan-review-icon" aria-hidden="true"><AlertTriangle size={14} /></span>
      <span><strong>{openingSpreadIssues.length === 1 ? "Opening spread needs review" : `${openingSpreadIssues.length} opening spreads need review`}</strong><small>{openingSpreadReviewDetail}{openingSpreadIssues.length > 1 ? ` ${openingSpreadIssues.length - 1} more measured opening spread${openingSpreadIssues.length === 2 ? "" : "s"} also needs review.` : ""}</small></span>
      {firstOpeningSpreadIssue?.chapterId !== undefined && <button type="button" onClick={() => onOpenChapter(firstOpeningSpreadIssue.chapterId!)}>Open section <ChevronRight size={11} /></button>}
    </div>}
    <div className="books-flat-plan-spreads" aria-label="Facing-page spreads">
      {plan.spreads.map((spread) => <article className="books-flat-plan-spread" key={spread.spreadNumber}>
        <span className="books-flat-plan-spread-label">Spread {String(spread.spreadNumber).padStart(2, "0")}</span>
        <div className="books-flat-plan-pages"><FlatPlanPage page={spread.left} emptyLabel="Opening verso" onOpenChapter={onOpenChapter} /><span className="books-flat-plan-gutter" aria-hidden="true" /><FlatPlanPage page={spread.right} emptyLabel="Blank recto" onOpenChapter={onOpenChapter} /></div>
      </article>)}
    </div>
    <section className="books-flat-plan-sections" aria-labelledby="books-flat-plan-sections-heading">
      <div className="books-flat-plan-sections-head"><span className="books-eyebrow">Section map</span><strong id="books-flat-plan-sections-heading">Where the manuscript lands</strong></div>
      <div className="books-flat-plan-section-list">
        {plan.sections.map((section) => {
          const rangeSource = section.rangeSource === "browser" ? `${section.pageCount} measured ${section.pageCount === 1 ? "page" : "pages"} · ${section.estimatedPages} estimated` : `${section.estimatedPages} ${section.estimatedPages === 1 ? "page" : "pages"} estimated`;
          const summary = <><span className={`books-flat-plan-section-mark ${section.status}`} /><span><strong>{section.label}</strong><small>pp. {section.startPage}–{section.endPage} · {rangeSource} · {section.openingSpread ? "opening spread · " : ""}{flatPlanVisualLabel(section.visualBlocks)} · {flatPlanConstraintLabel(section)} · {flatPlanStatusLabel(section.status)}</small></span>{section.chapterId !== undefined && <ChevronRight size={12} />}</>;
          return section.chapterId !== undefined ? <button type="button" key={section.id} onClick={() => onOpenChapter(section.chapterId!)}>{summary}</button> : <div key={section.id}>{summary}</div>;
        })}
      </div>
    </section>
    <p className="books-flat-plan-note">{openingSpreadIssues.length > 0 ? <AlertTriangle size={13} /> : hasBrowserProof || hasVerifiedPageCount ? <Check size={13} /> : <Info size={13} />} {openingSpreadIssues.length > 0 ? "The browser proof did not preserve the opening-spread left-page/two-page contract for every opener. Review the flagged section before relying on its measured range." : openingSpreads > 0 ? "Opening-spread sections reserve a facing pair in the plan; any required alignment page is shown explicitly. Browser proof or system print remains authoritative for final line wrapping and exported page totals." : hasBrowserProof ? "Browser proof maps each section's current boundaries with the installed type and layout. The saved PDF remains authoritative for the final exported page total." : hasVerifiedPageCount ? "The saved PDF verifies the interior page total. Section ranges remain planning ranges until a browser proof maps their individual boundaries." : "This planning estimate includes explicit paragraph breaks and reports keep-together blocks from the saved styles. Measure a browser proof or use system print for final line wrapping and page parity."}</p>
  </div>;
}

const OUTPUT_ICONS = {
  epub: BookOpen,
  docx: FileText,
  html: FileCode2,
  markdown: NotebookPen,
  txt: FileText,
  print: Printer,
};

type PreviewMode = "cover" | "interior" | "flat-plan" | "contents";
const PREVIEW_LABELS: Record<PreviewMode, string> = { cover: "Cover", interior: "Interior", "flat-plan": "Page map", contents: "Contents" };
const SOURCE_PREVIEW_LIMIT = 16000;

type SelectedPdfProof = PdfProof & Pick<BookPaginationProof, "interiorPageCount" | "includesCover" | "includesContents" | "savedAt"> & { name: string; pageSizes: PdfPageSize[]; fontEmbedding?: PdfFontEmbedding; pageContent?: PdfPageContent };

function fontVariantMatchDetail(request: FontRequest, match: ReturnType<typeof matchingFontAssetMatches>[number] | undefined) {
  if (!match) return `No readable TTF or OTF face was found for ${fontRequestLabel(request)} in this native session.`;
  const extension = match.asset.extension.toUpperCase();
  const assetVariant = `${fontWeightLabel(match.asset.weight)}${match.asset.style === "italic" ? " italic" : ""}`;
  const axes = fontAxisSummary(match.asset.axes);
  if (!match.exact) return `Nearest ${extension} face: ${assetVariant}${axes ? ` · ${axes}` : ""}. Install ${fontRequestLabel(request)} or a variable face that covers it.`;
  if (axes) return `Matched variable ${extension} face · ${axes}`;
  return `Matched ${extension} face · ${assetVariant}`;
}

function exportHistoryDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown time" : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}

function exportHistorySize(bytes: number) {
  if (bytes < 1024) return `${bytes.toLocaleString()} B`;
  return `${(bytes / 1024).toLocaleString(undefined, { maximumFractionDigits: 1 })} KB`;
}

function pdfFontEmbeddingLabel(embedding: PdfFontEmbedding) {
  if (embedding.status === "embedded") return `Fonts embedded · ${embedding.embeddedFontCount} ${embedding.embeddedFontCount === 1 ? "resource" : "resources"}`;
  if (embedding.status === "mixed") return `Fonts partly embedded · ${embedding.embeddedFontCount} of ${embedding.fontCount} resources`;
  if (embedding.status === "unembedded") return `Fonts not embedded · ${embedding.fontCount} ${embedding.fontCount === 1 ? "resource" : "resources"}`;
  return "Font embedding not inspected";
}

function pdfPageContentLabel(content: PdfPageContent) {
  if (content.status === "complete") return `Content streams found on all ${content.pageCount} pages`;
  if (content.status === "partial") return `Content streams found on ${content.contentPageCount} of ${content.pageCount} page dictionaries`;
  return "Page content entries not inspected";
}

export function ExportScreen({ book, chapters, onNavigate, onOpenChapter }: {
  book: Book;
  chapters: Chapter[];
  onNavigate: (screen: StudioScreen) => void;
  onOpenChapter: (id: number) => void;
}) {
  const [format, setFormat] = useState<BookOutputFormat>("epub");
  const [choices, setChoices] = useState<BookExportChoices>({});
  const [previewMode, setPreviewMode] = useState<PreviewMode>("cover");
  const [previewChapterId, setPreviewChapterId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<BookExportReceipt | null>(null);
  const [exportHistory, setExportHistory] = useState<BookExportHistoryEntry[]>([]);
  const [exportError, setExportError] = useState("");
  const [printCover, setPrintCover] = useState<{ book: Book; source: string } | null>(null);
  const printJob = useRef<{ resolve: (prepared: PreparedBookPrint) => void; reject: (error: Error) => void } | null>(null);
  const [pdfProof, setPdfProof] = useState<SelectedPdfProof | null>(null);
  const [pdfProofError, setPdfProofError] = useState("");
  const [browserMeasurement, setBrowserMeasurement] = useState<BookPaginationMeasurement | null>(null);
  const [browserMeasureError, setBrowserMeasureError] = useState("");
  const [measuringBrowserProof, setMeasuringBrowserProof] = useState(false);
  const [fontAssets, setFontAssets] = useState<SystemFontAsset[]>([]);
  const [fontAssetsLoaded, setFontAssetsLoaded] = useState(false);
  const screenRef = useRef<HTMLDivElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const saving = useRef(false);
  const formatName = useId();

  useEffect(() => {
    setExportHistory(readBookExportHistory(book.id));
  }, [book.id]);
  useEffect(() => () => {
    printJob.current?.reject(new Error("Print preparation was cancelled because Export studio closed."));
    printJob.current = null;
  }, [book.id]);

  const selected = BOOK_OUTPUT_OPTIONS.find((option) => option.value === format)!;
  const sourceLayout = useMemo(() => layoutForBook(book), [book]);
  const edition = useMemo(() => bookForExport(book, format, choices), [book, format, choices]);
  const layout = useMemo(() => layoutForBook(edition), [edition]);
  const summary = useMemo(() => bookPackageSummary(edition, chapters, format), [edition, chapters, format]);
  const toc = useMemo(() => buildBookToc(edition, chapters), [edition, chapters]);
  const proofSourceKey = useMemo(() => JSON.stringify({
    format,
    bookId: edition.id,
    updatedAt: edition.updated_at,
    tocEnabled: edition.toc_enabled,
    layout: edition.layout_json,
    chapters: chapters.map((chapter) => ({
      id: chapter.id,
      title: chapter.title,
      content: chapter.content,
      position: chapter.position,
      chapterKind: chapter.chapter_kind,
      tocInclude: chapter.toc_include,
      tocHeadingExclusions: chapter.toc_heading_exclusions,
      layout: chapter.layout_json,
    })),
  }), [chapters, edition]);
  useEffect(() => {
    setPdfProofError("");
    if (format !== "print") {
      setPdfProof(null);
      return;
    }
    const stored = readBookPaginationProof(edition, chapters, {
      includesCover: layout.cover.enabled,
      includesContents: edition.toc_enabled,
    });
    setPdfProof(stored ? {
      name: stored.filename,
      bytes: stored.bytes,
      pageCount: stored.totalPageCount,
      interiorPageCount: stored.interiorPageCount,
      includesCover: stored.includesCover,
      includesContents: stored.includesContents,
      savedAt: stored.savedAt,
      pageSizes: stored.pageSizes ?? [],
      fontEmbedding: stored.fontEmbedding,
      pageContent: stored.pageContent,
    } : null);
  }, [chapters, edition, format, layout.cover.enabled, proofSourceKey]);
  useEffect(() => {
    setBrowserMeasureError("");
    setMeasuringBrowserProof(false);
    if (format !== "print") {
      setBrowserMeasurement(null);
      return;
    }
    setBrowserMeasurement(readBookPaginationMeasurement(edition, chapters, {
      includesCover: layout.cover.enabled,
      includesContents: edition.toc_enabled,
    }));
  }, [chapters, edition, format, layout.cover.enabled, proofSourceKey]);
  const portableFontFormat = format === "epub" || format === "docx" || format === "html";
  useEffect(() => {
    if (!portableFontFormat || summary.customFonts.length === 0) {
      setFontAssets([]);
      setFontAssetsLoaded(false);
      return;
    }
    let active = true;
    setFontAssetsLoaded(false);
    void loadSystemFontAssets().then((assets) => {
      if (active) {
        setFontAssets(assets);
        setFontAssetsLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, [portableFontFormat, summary.customFonts.join("\u0000")]);
  const fontRequests = useMemo(() => customFontRequests(edition, layout, chapters), [edition, layout, chapters]);
  const fontMatches = useMemo(() => matchingFontAssetMatches(fontRequests, fontAssets), [fontRequests, fontAssets]);
  const fontDiagnostics = useMemo(() => fontRequests.map((request) => ({
    request,
    match: fontMatches.find((candidate) => fontRequestKey(candidate.request) === fontRequestKey(request)),
  })), [fontMatches, fontRequests]);
  const canEmbedFonts = fontAssetsLoaded && fontRequests.length > 0 && fontMatches.length === fontRequests.length && fontMatches.every((match) => match.exact);
  const embeddedFontRequests = useMemo(() => fontMatches.filter((match) => match.exact).map((match) => match.request), [fontMatches]);
  useEffect(() => {
    if (choices.embedFonts && !canEmbedFonts) {
      setChoices((current) => current.embedFonts ? { ...current, embedFonts: false } : current);
    }
  }, [canEmbedFonts, choices.embedFonts]);
  const pdfGeometryParity = pdfProof ? pdfPageSizeParity(pdfProof.pageSizes, edition.trim_size, pdfProof.includesCover) : "unknown";
  const preflight = useMemo(() => bookExportChecks(edition, chapters, format, {
    embedFonts: Boolean(choices.embedFonts),
    embeddedFontRequests: choices.embedFonts ? embeddedFontRequests : [],
    pdfPageCount: pdfProof?.interiorPageCount,
    browserPageCount: browserMeasurement?.interiorPageCount,
    pdfPageSizeParity: pdfGeometryParity,
    pdfFontEmbedding: pdfProof?.fontEmbedding,
    pdfPageContent: pdfProof?.pageContent,
    browserSectionRanges: browserMeasurement?.sections,
  }), [edition, chapters, format, choices.embedFonts, embeddedFontRequests, pdfGeometryParity, pdfProof?.fontEmbedding, pdfProof?.pageContent, pdfProof?.interiorPageCount, browserMeasurement?.interiorPageCount, browserMeasurement?.sections]);
  const groups = useMemo(() => groupBookExportChecks(preflight), [preflight]);
  const attentionCount = groups.attention.length;
  const orderedChapters = useMemo(() => orderBookChapters(chapters), [chapters]);
  const selectedChapterId = orderedChapters.find((chapter) => chapter.id === previewChapterId)?.id ?? orderedChapters[0]?.id ?? null;
  const trimLabel = TRIM_SIZES.find((size) => size.value === book.trim_size)?.label ?? book.trim_size;
  const coverAvailable = sourceLayout.cover.enabled || hasCoverDocument(sourceLayout.cover);
  const showCover = Boolean(selected.coverPanel && layout.cover.enabled);
  const modes: PreviewMode[] = [
    ...(showCover ? ["cover" as const] : []),
    "interior",
    "flat-plan",
    ...(toc.length > 0 || format === "epub" ? ["contents" as const] : []),
  ];
  const mode = modes.includes(previewMode) ? previewMode : modes[0];
  const sourcePreview = useMemo(() => {
    if (format === "txt") return bookText(edition, chapters);
    if (format === "markdown") {
      return bookMarkdown(edition, chapters).replace(/(data:image\/[\w+.-]+;base64,)[A-Za-z0-9+/=]+/gi, "$1[embedded image]");
    }
    return null;
  }, [format, edition, chapters]);
  const printEdition = format === "print" ? edition : book;
  const printToc = useMemo(() => buildBookToc(printEdition, chapters), [printEdition, chapters]);
  const blocked = preflight.some((check) => check.severity === "error");
  const ActionIcon = busy ? LoaderCircle : format === "print" ? Printer : Download;
  const pdfParity = pdfProof ? pdfPageParity(summary.estimatedPages, pdfProof.interiorPageCount) : "unknown";
  const browserPdfParity = browserMeasurement && pdfProof ? pdfPageParity(browserMeasurement.interiorPageCount, pdfProof.interiorPageCount) : "unknown";
  const proofParity = pdfProof && (pdfParity === "mismatch" || browserPdfParity === "mismatch") ? "mismatch" : pdfProof ? "match" : "unknown";
  const proofHeading = browserPdfParity === "mismatch"
    ? "Browser proof differs"
    : browserPdfParity === "match" && pdfParity === "mismatch"
      ? "Browser proof and PDF agree"
      : pdfParity === "match"
        ? "Matches planning estimate"
        : "Review planning estimate";
  const proofPageLabel = pdfProof
    ? pdfProof.includesCover
      ? `${pdfProof.pageCount.toLocaleString()} total · ${pdfProof.interiorPageCount.toLocaleString()} interior + 1 cover`
      : `${pdfProof.interiorPageCount.toLocaleString()} interior ${pdfProof.interiorPageCount === 1 ? "page" : "pages"}`
    : "";

  const applyPdfProof = (name: string, bytes: Uint8Array) => {
    const proof = inspectPdfProof(bytes);
    if (!proof) {
      setPdfProof(null);
      setPdfProofError("That file does not contain a readable PDF page tree. Choose the PDF saved by the print dialog.");
      return;
    }
    const pageSizes = inspectPdfPageSizes(bytes);
    const fontEmbedding = inspectPdfFontEmbedding(bytes);
    const pageContent = inspectPdfPageContent(bytes);
    const stored = saveBookPaginationProof(edition, chapters, {
      filename: name,
      bytes: proof.bytes,
      totalPageCount: proof.pageCount,
      includesCover: layout.cover.enabled,
      includesContents: edition.toc_enabled,
      pageSizes,
      fontEmbedding,
      pageContent,
    });
    setPdfProof({
      name: stored.filename,
      bytes: stored.bytes,
      pageCount: stored.totalPageCount,
      interiorPageCount: stored.interiorPageCount,
      includesCover: stored.includesCover,
      includesContents: stored.includesContents,
      savedAt: stored.savedAt,
      pageSizes: stored.pageSizes ?? [],
      fontEmbedding: stored.fontEmbedding,
      pageContent: stored.pageContent,
    });
    setPdfProofError("");
  };

  const choosePdfProof = async () => {
    setPdfProofError("");
    try {
      if ("__TAURI_INTERNALS__" in window) {
        const { open } = await import("@tauri-apps/plugin-dialog");
        const selectedPath = await open({ multiple: false, directory: false, filters: [{ name: "PDF", extensions: ["pdf"] }] });
        if (!selectedPath || Array.isArray(selectedPath)) return;
        const { readFile } = await import("@tauri-apps/plugin-fs");
        const bytes = await readFile(selectedPath);
        applyPdfProof(selectedPath.split(/[\\/]/).pop() || "Selected PDF", bytes);
        return;
      }
      pdfInputRef.current?.click();
    } catch (error) {
      setPdfProofError(error instanceof Error ? error.message : String(error));
    }
  };

  const handlePdfInput = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      applyPdfProof(file.name, new Uint8Array(await file.arrayBuffer()));
    } catch (error) {
      setPdfProofError(error instanceof Error ? error.message : String(error));
    }
  };

  const startBrowserMeasurement = useCallback(() => {
    if (format !== "print" || measuringBrowserProof) return;
    setBrowserMeasureError("");
    setMeasuringBrowserProof(true);
  }, [format, measuringBrowserProof]);

  const handleBrowserMeasured = useCallback((input: BookPaginationMeasurementInput, prepared?: PreparedBookPrint) => {
    if (printJob.current && prepared) { const job = printJob.current; printJob.current = null; job.resolve(prepared); return; }
    if (input.sections.length === 0 || input.interiorPageCount < 1) {
      setMeasuringBrowserProof(false);
      setBrowserMeasureError("The browser did not return any measurable interior sections. Try the proof again after the manuscript finishes loading.");
      return;
    }
    const stored = saveBookPaginationMeasurement(edition, chapters, input);
    setBrowserMeasurement(stored);
    setBrowserMeasureError("");
    setMeasuringBrowserProof(false);
  }, [chapters, edition]);

  const handleBrowserMeasurementError = useCallback((message: string) => {
    if (printJob.current) { printJob.current.reject(new Error(message)); printJob.current = null; }
    setMeasuringBrowserProof(false);
    setBrowserMeasureError(message);
  }, []);

  const handleExport = async () => {
    if (saving.current || blocked) return;
    setExportError("");
    saving.current = true;
    setBusy(true);
    try {
      if (format === "print") {
        if (layout.cover.enabled && hasCoverDocument(layout.cover) && printCover?.book !== book) {
          // A flattened cover keeps its blend effects without rasterizing the interior.
          const metrics = coverMetrics(edition.trim_size, layout.cover);
          const dpi = Math.min(300, Math.floor(Math.sqrt(12_000_000 / (metrics.fullWidth * metrics.fullHeight))));
          const canvas = await renderCoverCanvas(edition, layout.cover, "wrap", { dpi, bleed: true });
          const source = canvas.toDataURL("image/png");
          await readBookImageSource(source);
          if (!screenRef.current) return;
          flushSync(() => setPrintCover({ book, source }));
        }
        const prepared = await new Promise<PreparedBookPrint>((resolve, reject) => { printJob.current = { resolve, reject }; setMeasuringBrowserProof(true); });
        let cleanup: (() => void) | undefined;
        try { cleanup = prepared.mount(); await window.print(); }
        finally { cleanup?.(); setMeasuringBrowserProof(false); }
        setBrowserMeasurement(saveBookPaginationMeasurement(edition, chapters, prepared.measurement));
        return;
      }
      const saved = await saveBookExport(edition, chapters, format, choices.embedFonts ? { embedFonts: true, fontAssets } : undefined);
      if (saved) {
        setReceipt(saved);
        setExportHistory(recordBookExport(book.id, format, saved));
      }
    } catch (error) {
      setExportError(error instanceof Error ? error.message : String(error));
    } finally {
      printJob.current = null;
      if (format === "print") setMeasuringBrowserProof(false);
      saving.current = false;
      setBusy(false);
    }
  };
  const revealPath = async (path: string) => {
    try {
      const { revealItemInDir } = await import("@tauri-apps/plugin-opener");
      await revealItemInDir(path);
    } catch (error) {
      notify("error", "Exported file could not be shown", String(error));
    }
  };
  const revealExport = async () => {
    if (receipt?.path) await revealPath(receipt.path);
  };
  const openPreflightItem = (check: BookExportCheck) => {
    if (check.chapterId !== undefined) onOpenChapter(check.chapterId);
    else onNavigate(check.target);
  };
  const renderCheck = (check: BookExportCheck) => (
    <button key={check.id} type="button" onClick={() => openPreflightItem(check)}>
      <span className={"books-export-preflight-icon " + check.severity}>{check.severity === "info" ? <Info size={14} /> : <AlertTriangle size={14} />}</span>
      <span><strong>{check.label}</strong><small>{check.detail}</small></span>
      <ChevronRight size={13} />
    </button>
  );

  return (
    <>
      <div ref={screenRef} className="books-screen books-export-screen">
        <header className="books-screen-heading">
          <div>
            <span className="books-eyebrow"><Download size={13} /> Publishing desk</span>
            <h1>Export studio</h1>
            <p>{book.title || "Untitled manuscript"} · {trimLabel} · {summary.words.toLocaleString()} words</p>
          </div>
          <button type="button" className="books-primary-action" onClick={() => void handleExport()} disabled={busy || blocked} aria-busy={busy}>
            <ActionIcon size={15} className={busy ? "cover-tool-busy" : undefined} />
            {busy ? (format === "print" ? "Preparing print…" : "Saving export…") : format === "print" ? "Print / Save as PDF" : "Export " + selected.label}
          </button>
        </header>
        {(receipt || exportError) && <div className="books-export-feedback">
          {exportError && <div className="books-export-feedback-row error" role="alert">
            <AlertTriangle size={16} />
            <span><strong>{format === "print" ? "Print could not be prepared" : "Export could not be saved"}</strong><small>{exportError}</small></span>
          </div>}
          {receipt && <div className="books-export-feedback-row">
            <Check size={16} />
            <span role="status"><strong>{receipt.filename}</strong><small>Last export · {(receipt.bytes / 1024).toLocaleString(undefined, { maximumFractionDigits: 1 })} KB</small></span>
            {receipt.path && <button type="button" onClick={() => void revealExport()}><FolderOpen size={15} /> Show file</button>}
          </div>}
        </div>}
        {exportHistory.length > 0 && <section className="books-export-history" aria-labelledby="books-export-history-heading">
          <header className="books-export-history-heading">
            <div><span className="books-eyebrow"><History size={13} /> Recent exports</span><h2 id="books-export-history-heading">Local handoffs</h2></div>
            <button type="button" onClick={() => { clearBookExportHistory(book.id); setExportHistory([]); }}>Clear history</button>
          </header>
          <ul>
            {exportHistory.map((entry) => {
              const option = BOOK_OUTPUT_OPTIONS.find((candidate) => candidate.value === entry.format);
              return <li key={entry.id}>
                <span className="books-export-history-icon" aria-hidden="true"><Download size={13} /></span>
                <span className="books-export-history-copy"><strong title={entry.filename}>{entry.filename}</strong><small>{option?.label ?? entry.format} · {exportHistoryDate(entry.exportedAt)} · {exportHistorySize(entry.bytes)}</small></span>
                {entry.path ? <button type="button" onClick={() => void revealPath(entry.path!)} aria-label={`Show ${entry.filename}`}><FolderOpen size={13} /> Show file</button> : <span className="books-export-history-local">Browser download</span>}
              </li>;
            })}
          </ul>
          <p>Only export metadata is kept locally; manuscript contents are never added to this history.</p>
        </section>}
        <div className="books-export-layout">
          <div className="books-export-options">
            <fieldset className="books-export-format-list" disabled={busy}>
              <legend className="books-eyebrow">Output format</legend>
              {BOOK_OUTPUT_OPTIONS.map((option) => {
                const Icon = OUTPUT_ICONS[option.value];
                return (
                  <label key={option.value} className={"books-export-option" + (format === option.value ? " active" : "")}>
                    <input type="radio" name={formatName} checked={format === option.value} onChange={() => { setFormat(option.value); setExportError(""); }} />
                    <span className="books-export-option-icon"><Icon size={16} /></span>
                    <span><strong>{option.label}</strong><small>{option.description}</small></span>
                    {format === option.value && <Check size={14} />}
                  </label>
                );
              })}
            </fieldset>
            <fieldset className="books-export-choices" disabled={busy}>
              <legend className="books-eyebrow">Include in this export</legend>
              <div className="books-export-choice-card">
                {selected.coverPanel && (coverAvailable ? (
                  <label>
                    <input type="checkbox" checked={layout.cover.enabled} onChange={(event) => setChoices((current) => ({ ...current, includeCover: event.target.checked }))} />
                    <span><strong>{selected.coverPanel === "wrap" && hasCoverDocument(layout.cover) ? "Full cover spread" : "Front cover"}</strong><small>Use your saved cover artwork</small></span>
                  </label>
                ) : (
                  <button type="button" className="books-export-setting-link" onClick={() => onNavigate("cover")}><Layers size={14} /> Design a cover <ChevronRight size={13} /></button>
                ))}
                <label>
                  <input type="checkbox" checked={edition.toc_enabled} onChange={(event) => setChoices((current) => ({ ...current, includeContents: event.target.checked }))} />
                  <span><strong>Generated contents</strong><small>Use the sections and headings included in Outline</small></span>
                </label>
                {(choices.includeCover !== undefined || choices.includeContents !== undefined || choices.embedFonts !== undefined) && (
                  <button type="button" className="books-export-setting-link" onClick={() => setChoices({})}>Use manuscript defaults</button>
                )}
                {portableFontFormat && summary.customFonts.length > 0 && <div className="books-export-font-embedding">
                  <label className={!canEmbedFonts ? "disabled" : undefined}>
                    <input type="checkbox" checked={Boolean(choices.embedFonts)} disabled={!canEmbedFonts} onChange={(event) => setChoices((current) => ({ ...current, embedFonts: event.target.checked }))} />
                    <span><strong>Embed selected font files</strong><small>{!fontAssetsLoaded ? "Reading installed font metadata…" : canEmbedFonts ? "I have permission to redistribute these font files with this export." : "Matching readable TTF or OTF weight/style assets are not available in this native session."}</small></span>
                  </label>
                  <p>NoteMe cannot determine a font license automatically. Keep this off unless your font license allows redistribution.</p>
                  {fontAssetsLoaded && fontDiagnostics.length > 0 && <div className={`books-export-font-status ${canEmbedFonts ? "ready" : "needs-attention"}`} aria-live="polite">
                    <div className="books-export-font-status-head">
                      <span className="books-export-font-status-icon">{canEmbedFonts ? <Check size={13} /> : <AlertTriangle size={13} />}</span>
                      <strong>{canEmbedFonts ? "Every selected variant is available" : "Review selected font variants"}</strong>
                    </div>
                    <ul>
                      {fontDiagnostics.map(({ request, match }) => (
                        <li key={fontRequestKey(request)} className={match?.exact ? "matched" : "missing"}>
                          <span className="books-export-font-status-dot">{match?.exact ? <Check size={11} /> : <AlertTriangle size={11} />}</span>
                          <span><strong>{fontRequestLabel(request)}</strong><small>{fontVariantMatchDetail(request, match)}</small></span>
                        </li>
                      ))}
                    </ul>
                  </div>}
                </div>}
              </div>
            </fieldset>
            <section className="books-export-package" aria-labelledby="books-export-package-heading">
              <div className="books-export-package-heading">
                <div><span className="books-eyebrow">Package summary</span><h2 id="books-export-package-heading">{selected.label}</h2></div>
                <span className="books-export-package-extension">{selected.extension}</span>
              </div>
              <div className="books-export-metrics">
                <div><strong>{summary.sections}</strong><span>sections</span></div>
                <div><strong>{summary.words.toLocaleString()}</strong><span>words</span></div>
                <div><strong>{summary.readingMinutes ? summary.readingMinutes + " min" : "—"}</strong><span>estimated read</span></div>
                <div><strong>{summary.estimatedPages || "—"}</strong><span>estimated pages</span></div>
                <div><strong>{summary.readySections} / {summary.sections}</strong><span>marked ready</span></div>
              </div>
              <div className="books-export-includes">
                {showCover && <span className="ready"><Layers size={13} />{summary.cover === "layered" && selected.coverPanel === "wrap" ? "Full cover spread" : "Front cover"}</span>}
                <span className={summary.contentsEntries ? "ready" : "muted"}>
                  <ListTree size={13} />
                  {summary.contentsEntries ? summary.contentsEntries + (summary.contentsEntries === 1 ? " contents entry" : " contents entries") : format === "epub" ? "Reader start link" : "Generated contents omitted"}
                </span>
                {summary.images > 0 && <span className="ready"><Images size={13} />{summary.images} manuscript {summary.images === 1 ? "image" : "images"}{summary.imageCredits ? " · credits included" : ""}</span>}
                {summary.imageReferences > 0 && <span className="ready"><Images size={13} />{summary.imageReferences} image {summary.imageReferences === 1 ? "reference" : "references"}</span>}
                {summary.imageDescriptions > 0 && <span><Info size={13} />{summary.imageDescriptions} {summary.imageDescriptions === 1 ? "image described" : "images described"} in text</span>}
                {summary.customFonts.length > 0 && <span className={portableFontFormat && !choices.embedFonts ? "muted" : undefined}>
                  <Type size={13} />
                  {summary.customFonts.length === 1 ? `Custom family: ${summary.customFonts[0]}` : `${summary.customFonts.length} custom font families selected`}
                  {portableFontFormat ? (choices.embedFonts && canEmbedFonts ? " · embedded with permission" : " · not embedded") : " · local selection"}
                </span>}
              </div>
              <p className="books-export-format-note">{selected.note}</p>
            </section>
            {format === "print" && <section className={`books-export-proof ${pdfProof ? `is-${proofParity}` : "pending"}`} aria-labelledby="books-export-proof-heading">
              <div className="books-export-proof-heading">
                <div><span className="books-eyebrow"><Printer size={12} /> PDF proof</span><h2 id="books-export-proof-heading">Verify saved pagination</h2></div>
                <button type="button" className="books-export-proof-button" onClick={() => void choosePdfProof()} disabled={busy}>{pdfProof ? "Choose another PDF" : "Choose saved PDF"}</button>
                <input ref={pdfInputRef} type="file" accept="application/pdf,.pdf" hidden onChange={(event) => void handlePdfInput(event)} />
              </div>
              <div className="books-export-proof-ledger" aria-label="Pagination evidence">
                <div><span>Planning estimate</span><strong>{summary.estimatedPages.toLocaleString()} {summary.estimatedPages === 1 ? "page" : "pages"}</strong><small>Advisory map</small></div>
                <div className={browserMeasurement ? "has-proof" : "is-pending"}><span>Browser proof</span><strong>{browserMeasurement ? `${browserMeasurement.interiorPageCount.toLocaleString()} ${browserMeasurement.interiorPageCount === 1 ? "page" : "pages"}` : "Not measured"}</strong><small>{browserMeasurement ? "Section-boundary diagnostic" : "Optional diagnostic"}</small></div>
                <div className={pdfProof ? "has-proof" : "is-pending"}><span>Saved PDF</span><strong>{pdfProof ? `${pdfProof.interiorPageCount.toLocaleString()} ${pdfProof.interiorPageCount === 1 ? "page" : "pages"}` : "Not selected"}</strong><small>{pdfProof ? "Authoritative total" : "Select after Save as PDF"}</small></div>
              </div>
              {pdfProof ? <div className="books-export-proof-result" role="status">
                <span className="books-export-proof-icon">{proofParity === "match" ? <Check size={13} /> : <AlertTriangle size={13} />}</span>
                <span><strong>{proofHeading}</strong><small>{pdfProof.name} · {proofPageLabel} saved · planning estimate {summary.estimatedPages.toLocaleString()} interior</small><small className={`books-export-proof-geometry ${pdfGeometryParity}`}>{pdfGeometryParity === "match" ? `Trim geometry matches ${trimLabel}` : pdfGeometryParity === "mismatch" ? `PDF interior pages do not match ${trimLabel}; check the system paper size` : "Paper geometry unavailable in this saved proof"}</small>{pdfProof.fontEmbedding && <small className={`books-export-proof-fonts ${pdfProof.fontEmbedding.status}`}>{pdfFontEmbeddingLabel(pdfProof.fontEmbedding)}{pdfProof.fontEmbedding.families.length > 0 ? ` · ${pdfProof.fontEmbedding.families.join(", ")}` : ""}</small>}{pdfProof.pageContent && <small className={`books-export-proof-content ${pdfProof.pageContent.status}`}>{pdfPageContentLabel(pdfProof.pageContent)} · literal page preflight</small>}</span>
              </div> : <p className="books-export-proof-note">Native print owns final line wrapping. After choosing Save as PDF, verify the saved file here to compare its real page count with the planning estimate.</p>}
              {browserMeasurement && <div className="books-export-proof-result browser" role="status">
                <span className="books-export-proof-icon"><ScanLine size={13} /></span>
                <span><strong>Browser section map saved</strong><small>{browserMeasurement.interiorPageCount.toLocaleString()} measured interior {browserMeasurement.interiorPageCount === 1 ? "page" : "pages"} · {browserMeasurement.sections.length} section ranges · {new Date(browserMeasurement.savedAt).toLocaleString()}</small></span>
                <button type="button" onClick={() => setPreviewMode("flat-plan")}>Open page map</button>
              </div>}
              {browserMeasureError && <p className="books-export-proof-error" role="alert">{browserMeasureError}</p>}
              {pdfProofError && <p className="books-export-proof-error" role="alert">{pdfProofError}</p>}
            </section>}
            <section className={"books-export-preflight " + (attentionCount ? "needs-attention" : "ready")} aria-labelledby="books-export-preflight-heading">
              <div className="books-export-preflight-heading">
                <div>
                  <span className="books-eyebrow">Package check</span>
                  <h2 id="books-export-preflight-heading">{attentionCount ? attentionCount + " " + (attentionCount === 1 ? "item needs attention" : "items need attention") : groups.suggestions.length ? "Finishing touches" : "Ready for readers"}</h2>
                </div>
                <span className="books-export-preflight-count">{preflight.length || <Check size={14} />}</span>
              </div>
              {preflight.length > 0 ? <div className="books-export-preflight-list">
                {groups.attention.length > 0 && <div className="books-export-preflight-group"><span>Needs attention</span><small>{groups.attention.length}</small></div>}
                {groups.attention.map(renderCheck)}
                {groups.suggestions.length > 0 && <div className="books-export-preflight-group"><span>Finishing touches</span><small>{groups.suggestions.length}</small></div>}
                {groups.suggestions.map(renderCheck)}
              </div> : <p>Core metadata, sections and reader navigation look complete.</p>}
              <button type="button" className="books-export-plan-link" onClick={() => onNavigate("plan")} aria-label={`Open section plan: ${summary.readySections} of ${summary.sections} sections marked ready`}>
                <span className="books-export-plan-link-icon" aria-hidden="true"><ClipboardCheck size={15} /></span>
                <span className="books-export-plan-link-copy"><strong>{summary.readySections} / {summary.sections} sections marked ready</strong><small>Review section readiness</small></span>
                <ChevronRight size={13} aria-hidden="true" />
              </button>
            </section>
          </div>
          <section className="books-export-preview" aria-label="Output preview">
            <div className="books-preview-toolbar">
              <span>{sourcePreview === null ? "Output preview" : selected.label + " preview"}</span>
              {sourcePreview === null && <div className="books-preview-mode" role="tablist" aria-label="Preview" onKeyDown={handleTabListKeyDown}>
                {modes.map((item) => <button type="button" key={item} role="tab" className={mode === item ? "active" : ""} aria-selected={mode === item} tabIndex={mode === item ? 0 : -1} onClick={() => setPreviewMode(item)}>{PREVIEW_LABELS[item]}</button>)}
              </div>}
            </div>
            {sourcePreview !== null ? (
              <div className="books-source-preview">
                <pre>{sourcePreview.slice(0, SOURCE_PREVIEW_LIMIT)}</pre>
                {(format === "markdown" || sourcePreview.length > SOURCE_PREVIEW_LIMIT) && <p>
                  {sourcePreview.length > SOURCE_PREVIEW_LIMIT ? "Showing the first 16,000 preview characters. " : ""}
                  {format === "markdown" ? "The saved file contains the full image data." : "The saved file contains the full text."}
                </p>}
              </div>
            ) : mode === "cover" ? (
              <div className={"books-preview-cover-art " + (selected.coverPanel === "wrap" && summary.cover === "layered" ? "spread" : "front")}>
                <CoverArtwork book={edition} layout={layout} panel={selected.coverPanel ?? "front"} />
              </div>
            ) : mode === "flat-plan" ? (
              <FlatPlanPreview book={edition} chapters={chapters} onOpenChapter={onOpenChapter} verifiedPageCount={pdfProof?.interiorPageCount} browserMeasurement={browserMeasurement} onMeasureBrowserProof={startBrowserMeasurement} measuringBrowserProof={measuringBrowserProof} />
            ) : mode === "contents" ? (
              <ContentsPreview book={edition} chapters={chapters} entries={toc} epub={format === "epub"} />
            ) : (
              <>
                {selectedChapterId !== null && <div className="books-preview-section-bar">
                  <label className="books-preview-section-picker">
                    <span>Section</span>
                    <select aria-label="Preview section" value={selectedChapterId} onChange={(event) => setPreviewChapterId(Number(event.target.value))}>
                      {orderedChapters.map((chapter, index) => <option key={chapter.id} value={chapter.id}>{chapterTitleHeading(chapter, index, orderedChapters)}</option>)}
                    </select>
                  </label>
                  <button type="button" onClick={() => onOpenChapter(selectedChapterId)}>Edit section <ChevronRight size={13} /></button>
                </div>}
                <InteriorPreview book={edition} chapters={orderedChapters} chapterId={selectedChapterId} format={format} />
              </>
            )}
          </section>
        </div>
      </div>
      <PrintBook book={printEdition} chapters={chapters} toc={printToc} coverImage={format === "print" && printCover?.book === book ? printCover.source : undefined} measure={measuringBrowserProof} onMeasured={handleBrowserMeasured} onMeasureError={handleBrowserMeasurementError} />
    </>
  );
}

export const PrintBook = memo(function PrintBook({ book, chapters, toc, coverImage, measure = false, onMeasured, onMeasureError }: {
  book: Book;
  chapters: Chapter[];
  toc: TocEntry[];
  coverImage?: string;
  measure?: boolean;
  onMeasured?: (measurement: BookPaginationMeasurementInput, prepared?: PreparedBookPrint) => void;
  onMeasureError?: (message: string) => void;
}) {
  const layout = layoutForBook(book);
  const [rawTrimWidth, rawTrimHeight] = (book.trim_size || "6x9").split("x").map((part) => Number.parseFloat(part));
  const trimWidth = Number.isFinite(rawTrimWidth) && rawTrimWidth > 0 ? rawTrimWidth : 6;
  const trimHeight = Number.isFinite(rawTrimHeight) && rawTrimHeight > 0 ? rawTrimHeight : 9;
  const measureContentRef = useRef<HTMLDivElement>(null);
  const orderedChapters = orderBookChapters(chapters);
  const chapterLayouts = new Map(orderedChapters.map((chapter) => [chapter.id, layoutForChapter(book, chapter)]));
  const titlePage = orderedChapters.find((chapter) => chapterIsTitlePage(chapter.chapter_kind));
  const titleLayout = titlePage ? chapterLayouts.get(titlePage.id) ?? layout : layout;
  const flatPlan = useMemo(() => buildBookFlatPlan(book, chapters), [book, chapters]);
  const alignmentBlankBefore = useMemo(() => new Set(flatPlan.sections.filter((section) => section.alignmentBlankBefore && section.chapterId !== undefined).map((section) => section.chapterId)), [flatPlan]);
  const namedPageCss = orderedChapters.map((chapter) => {
    const page = chapterLayouts.get(chapter.id) ?? layout;
    const name = `book-page-${chapter.id}`;
    return `@page ${name}{size:${trimCssSize(book.trim_size)};margin:${page.pageMargins.top}in ${page.pageMargins.right}in ${page.pageMargins.bottom}in ${page.pageMargins.left}in;}.${name}{page:${name};}`;
  }).join("");
  const coverMetricsForPrint = coverMetrics(book.trim_size, layout.cover);
  const coverPageSize = hasCoverDocument(layout.cover) ? `${coverMetricsForPrint.fullWidth}in ${coverMetricsForPrint.fullHeight}in` : trimCssSize(book.trim_size);
  const renderContent = (value: string, prefix: string, page = layout) => wrapFreeLayoutHtml(value, markdownToHtml(value, prefix, page.typography, page.paragraphStyles), book.trim_size);
  const blankPageHeight = Math.max(1, trimHeight - layout.pageMargins.top - layout.pageMargins.bottom);
  const intentionalBlankFlow: "page" | "column" = measure ? "column" : "page";
  const intentionalBlankCss = `.print-intentional-blank{box-sizing:border-box;min-height:${blankPageHeight}in;height:${blankPageHeight}in;}${paginationBreakRule(".print-intentional-blank", "before", intentionalBlankFlow, measure)}${paginationBreakRule(".print-intentional-blank", "after", intentionalBlankFlow, measure)}`;
  const openingSpreadCss = openingSpreadPaginationCss(book.trim_size, { selector: ".book-print-content .opening-spread", reserveTwoPages: true });
  const openingSpreadMeasureCss = measure ? openingSpreadPaginationCss(book.trim_size, { selector: ".book-pagination-measure-root .book-print-content>.opening-spread", reserveTwoPages: true, columnFlow: true, important: true }) : "";
  const measurementBreakCss = measure ? [
    paginationBreakRule(".book-pagination-measure-root .book-print-content>.print-page-break", "before", "column", true),
    paginationBreakRule(".book-pagination-measure-root .book-print-content .book-break-before", "before", "column", true),
    paginationBreakRule(".book-pagination-measure-root .book-print-content .book-break-after", "after", "column", true),
  ].join("") : "";
  const printBoundaryCss = [
    paginationBoundaryCss(".book-print-content"),
    paginationBreakRule(".book-print-content>.print-page-break", "before"),
    paginationBreakRule(".book-print-content .book-break-before", "before"),
    paginationBreakRule(".book-print-content .book-break-after", "after"),
  ].join("");
  const measurementBoundaryCss = measure ? paginationBoundaryCss(".book-pagination-measure-root .book-print-content", "column", true) : "";
  const measurementCss = measure ? `.book-pagination-measure-root{display:block!important;position:fixed!important;left:-10000px!important;top:0!important;width:${trimWidth}in!important;height:${trimHeight}in!important;visibility:hidden!important;pointer-events:none!important;z-index:-1!important;}.book-pagination-measure-root .book-print-content{box-sizing:border-box!important;display:block!important;width:${trimWidth}in!important;height:${trimHeight}in!important;column-width:${trimWidth}in!important;column-gap:0!important;column-fill:auto!important;overflow:visible!important;color:#24211e;font-family:var(--book-font);font-size:var(--book-font-size);line-height:var(--book-line-height);}.book-pagination-measure-root .book-print-content>.book-print-cover{display:none!important;}.book-pagination-measure-root .book-print-content>section{box-sizing:border-box!important;width:${trimWidth}in!important;min-height:${trimHeight}in!important;margin:0!important;break-inside:auto!important;page-break-inside:auto!important;}${measurementBreakCss}.book-pagination-measure-root .book-print-content .books-page-chrome{margin-bottom:18pt;color:#6f6259;font-family:var(--font);font-size:8pt;letter-spacing:.08em;text-transform:uppercase;}.book-pagination-measure-root .book-print-content .books-page-chrome-row{display:grid;grid-template-columns:1fr 1fr 1fr;gap:1em;min-height:12pt;}.book-pagination-measure-root .book-print-content .books-page-chrome-row span:nth-child(2){text-align:center;}.book-pagination-measure-root .book-print-content .books-page-chrome-row span:last-child{text-align:right;}.book-pagination-measure-root .book-print-content .print-toc{margin-top:24pt;padding:0 18pt;}.book-pagination-measure-root .book-print-content .print-toc h2{margin-bottom:22pt;text-align:center;}.book-pagination-measure-root .book-print-content .print-toc div{margin:6pt 0;font-family:var(--book-font);font-size:10pt;}.book-pagination-measure-root .book-print-content h2{margin:0 0 20pt;font-family:var(--book-font);font-size:18pt;}.book-pagination-measure-root .book-print-content p{margin:0 0 var(--book-paragraph-spacing);text-align:justify;}.book-pagination-measure-root .book-print-content .print-matter h2{margin-top:35vh;text-align:center;}` : "";
  const printCss = `@page{size:${trimCssSize(book.trim_size)};margin:${layout.pageMargins.top}in ${layout.pageMargins.right}in ${layout.pageMargins.bottom}in ${layout.pageMargins.left}in;}@page book-cover{size:${coverPageSize};margin:0;}.book-print-cover{page:book-cover;break-after:page;page-break-after:always;}.print-half-title-page{container-type:inline-size;text-align:center;break-after:page;page-break-after:always;}.book-print-cover .cover-doc{box-shadow:none!important;}@media print{.book-print-cover .cover-doc{width:${coverMetricsForPrint.fullWidth}in!important;height:${coverMetricsForPrint.fullHeight}in!important;}}${namedPageCss}${paragraphStylesCss(layout, ".book-print-content")}${freeLayoutCss(book.trim_size)}${printBoundaryCss}${intentionalBlankCss}${openingSpreadCss}${openingSpreadMeasureCss}${measurementBoundaryCss}${measurementCss}`;
  const pageStyle = (page: typeof layout, background = page.pageColor) => ({
    ...manuscriptStyle({ ...book, layout_json: serializeBookLayout(page) }),
    backgroundColor: background,
    ...(measure ? {
      boxSizing: "border-box" as const,
      width: `${trimWidth}in`,
      minHeight: `${trimHeight}in`,
      padding: `${page.pageMargins.top}in ${page.pageMargins.right}in ${page.pageMargins.bottom}in ${page.pageMargins.left}in`,
    } : {}),
  });
  useEffect(() => {
    if (!measure || !onMeasured) return;
    const content = measureContentRef.current;
    if (!content) return;
    let cancelled = false;
    const run = async () => {
      try {
        if (document.fonts?.ready) await document.fonts.ready;
        await new Promise<void>((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve())));
        if (cancelled) return;
        const prepared = await prepareBookPrint(content, book, chapters);
        if (!cancelled) onMeasured(prepared.measurement, prepared);
      } catch (error) {
        if (!cancelled) onMeasureError?.(error instanceof Error ? error.message : String(error));
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [book, chapters, coverImage, layout.cover.enabled, measure, onMeasureError, onMeasured, toc]);
  return createPortal(
    <div className={`book-print-root${measure ? " book-pagination-measure-root" : ""}`} style={{ ...manuscriptStyle(book), ...(measure ? {
      display: "block",
      position: "fixed",
      left: "-10000px",
      top: 0,
      width: `${trimWidth}in`,
      height: `${trimHeight}in`,
      visibility: "hidden",
      pointerEvents: "none",
      zIndex: -1,
    } : {}) }}>
      <style dangerouslySetInnerHTML={{ __html: printCss }} />
      <div ref={measureContentRef} className="book-print-content" data-pagination-content={measure ? "browser" : undefined} style={measure ? { width: `${trimWidth}in`, height: `${trimHeight}in`, columnWidth: `${trimWidth}in`, columnGap: 0, columnFill: "auto", overflow: "visible" } : undefined}>
        <section className={`book-print-cover ${layout.cover.enabled ? "cover-included" : "cover-disabled"}`}>
          {coverImage ? <img className="book-print-cover-image" src={coverImage} alt={`${book.title || "Manuscript"} cover spread`} style={{ width: `${coverMetricsForPrint.fullWidth}in` }} />
            : <CoverArtwork book={book} layout={layout} fit={false} />}
        </section>
        {bookReaderSections(book, chapters).map((section) => {
          const folio = flatPlan.sections.find((item) => item.id === section.id)?.numbering?.first ?? null;
          if (section.kind === "contents") return <section key={section.id} data-pagination-section="contents" data-pagination-role="contents" className="print-toc print-page-break" style={pageStyle(layout)}><BooksPageChrome book={book} layout={layout} keyName="contents" section={tocTitle(book)} band="contents" ordinal={0} folio={folio} /><h2 className="book-heading-2">{tocTitle(book)}</h2>{toc.map((entry) => <div key={entry.id} data-toc-entry={entry.id} style={{ paddingLeft: `${Math.max(0, entry.level - 1) * 14}pt` }}><span data-toc-label>{entry.label}</span>{layout.contents.pageNumbers && <span data-toc-folio />}</div>)}</section>;
          if (section.kind === "matter") {
            const matter = section.matter, band = matter.group === "front" ? "opening" : "closing";
            return <section key={section.id} id={matterAnchorId(matter.key)} data-pagination-section={section.id} data-pagination-role="matter" className="print-matter print-page-break" style={pageStyle(layout)}><BooksPageChrome book={book} layout={layout} keyName={band} section={matter.title} band={band} ordinal={0} folio={folio} /><h2 className="book-heading-1">{matter.title}</h2><div dangerouslySetInnerHTML={{ __html: renderContent(matter.content, matterAnchorId(matter.key)) }} /></section>;
          }
          if (section.kind === "title" || section.kind === "chapter" && section.chapter.id === titlePage?.id) return <Fragment key={section.id}>
            {titlePage && alignmentBlankBefore.has(titlePage.id) && <section className="print-intentional-blank" data-pagination-blank="opening-spread" aria-hidden="true" style={pageStyle(titleLayout)} />}
            <section id={titlePage ? sectionAnchorId(titlePage.id) : undefined} data-pagination-section={section.id} data-pagination-role="title" data-page-composition={titlePage ? titleLayout.pageComposition : undefined} className={`print-title-page ${titlePage ? `book-page-${titlePage.id}` : ""}${titlePage && titleLayout.pageComposition === "opening-spread" ? " opening-spread" : ""}`} style={pageStyle(titleLayout)}><BooksPageChrome book={book} layout={titleLayout} keyName={titlePage ? layoutSectionKey("opening", titlePage.id) : "opening"} section={titlePage?.title || "Title page"} band="opening" ordinal={0} folio={folio} /><div dangerouslySetInnerHTML={{ __html: manuscriptTitleHtml(titlePage?.title || book.title, titleLayout, 1) }} />{!titlePage && book.subtitle && <p className="print-subtitle">{book.subtitle}</p>}{!titlePage && book.author && <p className="print-author">{book.author}</p>}{titlePage && <div dangerouslySetInnerHTML={{ __html: renderContent(titlePage.content, sectionAnchorId(titlePage.id), titleLayout) }} />}</section>
          </Fragment>;
          const chapter = section.chapter;
          const index = orderedChapters.indexOf(chapter), band = chapterPageBand(chapter);
          const chapterLayout = chapterLayouts.get(chapter.id) ?? layout;
          const label = chapterTitleHeading(chapter, index, orderedChapters);
          if (chapterIsHalfTitlePage(chapter.chapter_kind)) return <section key={section.id} id={sectionAnchorId(chapter.id)} data-pagination-section={section.id} data-pagination-role="title" className={`print-half-title-page book-page-${chapter.id}`} style={{ ...pageStyle(chapterLayout), containerType: "inline-size" }}><div style={{ marginTop: `${sectionTitlePositionY(chapter.layout_json) ?? DEFAULT_HALF_TITLE_POSITION_Y}cqw` }} dangerouslySetInnerHTML={{ __html: manuscriptTitleHtml(chapter.title || book.title, chapterLayout, 1) }} /></section>;
          const showKicker = band === "story" && chapterHasDistinctTitle(chapter, index, orderedChapters);
          return <Fragment key={section.id}>{alignmentBlankBefore.has(chapter.id) && <section className="print-intentional-blank" data-pagination-blank="opening-spread" aria-hidden="true" style={pageStyle(chapterLayout)} />}<section id={sectionAnchorId(chapter.id)} data-pagination-section={section.id} data-pagination-role="chapter" data-page-composition={chapterLayout.pageComposition} className={`${band === "story" ? "" : "print-matter "}print-page-break book-page-${chapter.id}${chapterLayout.pageComposition === "opening-spread" ? " opening-spread" : ""}`} style={pageStyle(chapterLayout)}><BooksPageChrome book={book} layout={chapterLayout} keyName={layoutSectionKey(band, chapter.id)} section={label} band={band} ordinal={0} folio={folio} />{showKicker && <p className="print-chapter-kicker">{chapterDisplayLabel(chapter, index, orderedChapters)}</p>}<div dangerouslySetInnerHTML={{ __html: manuscriptTitleHtml(label, chapterLayout) }} /><div dangerouslySetInnerHTML={{ __html: renderContent(chapter.content, sectionAnchorId(chapter.id), chapterLayout) }} /></section></Fragment>;
        })}
      </div>
    </div>,
    document.body,
  );
});
