import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  ClipboardList,
  ChefHat,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  LayoutList,
  Library,
  MoreHorizontal,
  Newspaper,
  NotebookPen,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { ManuscriptDestination, ManuscriptLocation } from "../lib/bookManuscriptNavigation";
import type { Book, Chapter, ChapterKind, Note } from "../lib/types";
import { layoutForBook, sectionLayoutOverrideJson, sectionPageMasterLayout, titleStyleForLayout, type BookLayout } from "../lib/bookLayout";
import { parseImportBookFolders, parseImportDocument, parseNotesWorkspaceDocuments, IMPORT_FILE_EXTENSIONS, type ImportDocumentFormat } from "../lib/bookImport";
import { compareImportedSections, defaultImportDestination, type ImportDestination, type ImportSectionComparison } from "../lib/bookImportPlan";
import type { ImportedMarkdownBook } from "../lib/bookMarkdownImport";
import {
  buildBookToc,
  orderBookChapters,
} from "../lib/bookToc";
import {
  STATUS_OPTIONS,
  bookInputFromBook,
  bookChromeValues,
  chapterKindLabel,
  CANVAS_FREE_LAYOUT_MARKER,
  defaultChapterTitle,
  formatUpdated,
  fontCss,
  TRIM_SIZES,
} from "../lib/bookPublishing";
import { BOOK_OUTPUT_OPTIONS, bookExportChecks, saveBookExport, saveBookExportToDirectory, uniqueBookExportFilename, type BookBatchExportReport, type BookBatchExportResult } from "../lib/bookExport";
import { recordBookExport } from "../lib/bookExportHistory";
import { api } from "../lib/api";
import { coverMetrics, coverPanelRect, hasCoverDocument } from "../lib/bookCoverDoc";
import { filterLibraryBooks, libraryCoverColors, libraryStatusCounts, libraryStatusLabel, LIBRARY_SORT_OPTIONS, type LibrarySort, type LibraryStatusFilter } from "../lib/bookLibrary";
export * from "../lib/bookPublishing";
import type { BookExportFormat, PageBand } from "../lib/bookPublishing";
import { isBooksNotesAction, type BooksNotesAction } from "../lib/workspaceActions";
import { useBooks } from "../store/books";
import { useBookTabs } from "../store/bookTabs";
import { useNotes } from "../store/notes";
import { useWorkspace } from "../store/workspace";
import { notify } from "../store/toast";
import { createNewBook } from "../lib/actions";
import { BOOK_TEMPLATES, bookTemplate, bookTemplateSections, defaultBookTemplateSectionIds, selectedBookTemplateSections, type BookTemplate, type BookTemplateIcon, type BookTemplateId, type BookTemplateSection } from "../lib/bookTemplates";
import { ManuscriptScreen } from "./BooksStudioEditor";
import { CoverArtwork, CoverScreen } from "./BooksCoverStudio";
import { OutlineScreen, SectionsRail } from "./BooksStudioOutline";
import { ExportScreen, PrintBook } from "./BooksStudioExport";
import { ImportScreen } from "./BooksStudioImport";
import { PlanScreen } from "./BooksStudioPlan";
import { SettingsScreen } from "./BooksStudioSettings";
import { BooksContentsModal } from "./BooksContentsModal";
import { BooksEditorialAuditModal } from "./BooksEditorialAuditModal";
import { BooksChapterOpenerModal } from "./BooksChapterOpenerModal";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";

export type StudioScreen = "library" | "manuscript" | "cover" | "outline" | "plan" | "settings" | "export" | "import";
export type ExportFormat = BookExportFormat;
export type MatterFocus = "front" | "back";

interface ConfirmationRequest {
  title: string;
  description: string;
  confirmLabel: string;
  intent?: "restore";
  onConfirm: () => void | Promise<void>;
}

export function useConfirmationDialog() {
  const [request, setRequest] = useState<ConfirmationRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  const close = useCallback(() => {
    if (busy) return;
    setRequest(null);
    setError("");
    requestAnimationFrame(() => restoreFocusRef.current?.focus());
  }, [busy]);

  const ask = useCallback((next: ConfirmationRequest, restoreFocus?: HTMLElement | null) => {
    restoreFocusRef.current = restoreFocus ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setError("");
    setRequest(next);
  }, []);

  useEffect(() => {
    if (request) cancelRef.current?.focus();
  }, [request]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "Tab" || !dialogRef.current) return;
    const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"));
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const accept = async () => {
    if (!request || busy) return;
    setBusy(true);
    setError("");
    try {
      await request.onConfirm();
      setRequest(null);
      requestAnimationFrame(() => restoreFocusRef.current?.focus());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const dialog = request ? (
    <div className="modal-overlay books-confirm-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div ref={dialogRef} className="books-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} aria-busy={busy} onKeyDown={onKeyDown}>
        <div className="books-confirm-mark" aria-hidden="true">{request.intent === "restore" ? <RotateCcw size={18} /> : <Trash2 size={18} />}</div>
        <div className="books-confirm-copy">
          <span className="books-eyebrow">Please confirm</span>
          <h2 id={titleId}>{request.title}</h2>
          <p id={descriptionId}>{request.description}</p>
          {error && <p className="books-confirm-error" role="alert">{error}</p>}
        </div>
        <div className="books-confirm-actions">
          <button ref={cancelRef} className="books-confirm-cancel" onClick={close} disabled={busy}>{request.intent === "restore" ? "Cancel" : "Keep it"}</button>
          <button className="books-confirm-delete" onClick={() => void accept()} disabled={busy}>{busy ? request.intent === "restore" ? "Restoring…" : "Deleting…" : request.confirmLabel}</button>
        </div>
      </div>
    </div>
  ) : null;

  return { ask, dialog };
}

export function handleTabListKeyDown(event: React.KeyboardEvent<HTMLElement>) {
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[role='tab']:not([disabled])"));
  if (!tabs.length) return;
  const current = Math.max(0, tabs.findIndex((tab) => tab === document.activeElement));
  const next = event.key === "Home"
    ? 0
    : event.key === "End"
      ? tabs.length - 1
      : (current + (["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1) + tabs.length) % tabs.length;
  event.preventDefault();
  tabs[next].focus();
  tabs[next].click();
}

export function handleMenuKeyDown(event: React.KeyboardEvent<HTMLElement>, onClose: () => void) {
  if (event.key === "Escape") {
    event.preventDefault();
    onClose();
    return;
  }
  if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[role='menuitem']:not([disabled])"));
  if (!items.length) return;
  const current = Math.max(0, items.findIndex((item) => item === document.activeElement));
  const next = event.key === "Home"
    ? 0
    : event.key === "End"
      ? items.length - 1
      : (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
  event.preventDefault();
  items[next].focus();
}

function hexChannels(value: string) {
  const raw = value.replace("#", "").trim();
  const normalized = raw.length === 3 ? raw.split("").map((part) => `${part}${part}`).join("") : raw.slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(normalized)) return null;
  return [0, 2, 4].map((index) => Number.parseInt(normalized.slice(index, index + 2), 16));
}

function pageLuminance(value: string) {
  const channels = hexChannels(value);
  if (!channels) return 1;
  const [red, green, blue] = channels.map((channel) => {
    const unit = channel / 255;
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function colorWithAlpha(value: string, alpha: number) {
  const channels = hexChannels(value);
  if (!channels) return `rgba(165, 107, 62, ${alpha})`;
  return `rgba(${channels.join(", ")}, ${alpha})`;
}

export function manuscriptStyle(book: Book): CSSProperties {
  const layout = layoutForBook(book);
  const typography = { ...layout.typography, title: titleStyleForLayout(layout) };
  const typographyVars = Object.fromEntries(Object.entries(typography).flatMap(([role, style]) => [
    [`--book-${role}-font`, fontCss(style.fontFamily)],
    [`--book-${role}-size`, `${style.fontSize}pt`],
    [`--book-${role}-weight`, style.fontWeight],
    [`--book-${role}-style`, style.fontStyle],
    [`--book-${role}-align`, style.textAlign],
    [`--book-${role}-line-height`, style.lineHeight],
    [`--book-${role}-letter-spacing`, `${style.letterSpacing}em`],
    [`--book-${role}-first-line-indent`, `${style.firstLineIndent}em`],
    [`--book-${role}-left-indent`, `${style.leftIndent}em`],
    [`--book-${role}-right-indent`, `${style.rightIndent}em`],
    [`--book-${role}-space-before`, `${style.spaceBefore}em`],
    [`--book-${role}-space-after`, `${style.spaceAfter}em`],
    [`--book-${role}-drop-cap-lines`, style.dropCapLines],
    [`--book-${role}-drop-cap-size`, `${style.fontSize * style.dropCapLines * 0.82}pt`],
    [`--book-${role}-drop-cap-gap`, `${style.dropCapGap}em`],
    [`--book-${role}-drop-cap-font`, fontCss(style.dropCapFontFamily)],
    [`--book-${role}-drop-cap-color`, style.dropCapColor],
    [`--book-${role}-nested-words`, style.nestedWords],
    [`--book-${role}-nested-font`, fontCss(style.nestedFontFamily)],
    [`--book-${role}-nested-color`, style.nestedColor],
    [`--book-${role}-widows`, style.widows],
    [`--book-${role}-orphans`, style.orphans],
    [`--book-${role}-break-inside`, style.keepLines ? "avoid" : "auto"],
    [`--book-${role}-break-after`, style.breakAfter ? "page" : style.keepWithNext ? "avoid" : "auto"],
    [`--book-${role}-break-before`, style.breakBefore ? "page" : "auto"],
  ]));
  const pageColor = layout.pageColor || "#ffffff";
  const explicitBlackInk = layout.typography.paragraph.color.toLocaleLowerCase() === "#000000";
  const lightPage = pageLuminance(pageColor) > 0.55;
  const [trimWidth = 6, trimHeight = 9] = (book.trim_size || "6x9").split("x").map((value) => Number(value) || 0);
  return {
    "--book-trim-width": String(trimWidth || 6),
    "--book-trim-height": String(trimHeight || 9),
    "--book-paper": pageColor,
    "--book-ink": explicitBlackInk ? "#000000" : lightPage ? "#29231e" : "#f3e9dc",
    "--book-muted": explicitBlackInk ? "#000000" : lightPage ? "#817970" : "#a99d91",
    "--document-accent": layout.accentColor || "#a56b3e",
    "--document-accent-soft": colorWithAlpha(layout.accentColor || "#a56b3e", 0.12),
    "--book-font": fontCss(book.font_family),
    "--book-font-size": `${book.font_size}pt`,
    "--book-line-height": book.line_height,
    "--book-paragraph-spacing": `${book.paragraph_spacing}em`,
    "--book-margin": `${book.margin}in`,
    "--book-margin-top": String(layout.pageMargins.top),
    "--book-margin-right": String(layout.pageMargins.right),
    "--book-margin-bottom": String(layout.pageMargins.bottom),
    "--book-margin-left": String(layout.pageMargins.left),
    "--book-page-margin-top": `${layout.pageMargins.top}in`,
    "--book-page-margin-right": `${layout.pageMargins.right}in`,
    "--book-page-margin-bottom": `${layout.pageMargins.bottom}in`,
    "--book-page-margin-left": `${layout.pageMargins.left}in`,
    ...typographyVars,
  } as CSSProperties;
}

export function BooksPageChrome({ book, layout, keyName, section, band, ordinal }: { book: Book; layout?: BookLayout; keyName: string; section: string; band: PageBand; ordinal: number }) {
  const values = bookChromeValues(book, layout ?? layoutForBook(book), keyName, section, band, ordinal);
  if (!values.header.some(Boolean) && !values.footer.some(Boolean)) return null;
  const row = (name: string, slots: string[]) => slots.some(Boolean) ? <div className={`books-page-chrome-row ${name}`}>{slots.map((slot, index) => <span key={`${name}-${index}`}>{slot}</span>)}</div> : null;
  return <div className="books-page-chrome">{row("header", values.header)}{row("footer", values.footer)}</div>;
}

function ScreenNav({ screen, hasBook, onChange }: { screen: StudioScreen; hasBook: boolean; onChange: (screen: StudioScreen) => void }) {
  const [workspaceOpen, setWorkspaceOpen] = useState(true);
  const modifier = navigator.userAgent.includes("Macintosh") || navigator.platform?.toLowerCase().includes("mac") ? "⌘" : "Ctrl+";
  const items: { id: StudioScreen; label: string; icon: typeof Library; shortcut: string }[] = [
    { id: "library", label: "Library", icon: Library, shortcut: `${modifier}1` },
    { id: "manuscript", label: "Manuscript", icon: NotebookPen, shortcut: `${modifier}2` },
    { id: "cover", label: "Cover designer", icon: Camera, shortcut: `${modifier}6` },
    { id: "outline", label: "Outline", icon: LayoutList, shortcut: `${modifier}3` },
    { id: "plan", label: "Section plan", icon: ClipboardList, shortcut: `${modifier}7` },
    { id: "settings", label: "Book settings", icon: Settings2, shortcut: `${modifier}4` },
    { id: "export", label: "Export studio", icon: Download, shortcut: `${modifier}5` },
    { id: "import", label: "Import studio", icon: Upload, shortcut: `${modifier}8` },
  ];
  return (
    <nav className="books-nav" aria-label="Books Studio">
      <button className="books-nav-label books-collapsible" onClick={() => setWorkspaceOpen((open) => !open)} aria-expanded={workspaceOpen} title={workspaceOpen ? "Collapse workspace" : "Expand workspace"}>
        <span>Workspace</span>
        {workspaceOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
      </button>
      {workspaceOpen && items.map(({ id, label, icon: Icon, shortcut }) => {
        const disabled = id !== "library" && id !== "import" && !hasBook;
        return (
          <button key={id} className={`books-nav-item ${screen === id ? "active" : ""}`} onClick={() => onChange(id)} title={disabled ? `Choose a manuscript to open ${label.toLocaleLowerCase()}` : `${label} (${shortcut})`} disabled={disabled} aria-current={screen === id ? "page" : undefined}>
            <Icon size={15} /> <span>{label}</span>
            <kbd>{shortcut}</kbd>
            {screen === id && <ChevronRight size={13} className="books-nav-chevron" />}
          </button>
        );
      })}
    </nav>
  );
}

function BooksCommandPalette({ open, bookTitle, chapters, onClose, onNavigate, onNewChapter, onOpenChapter, onOpenContents }: { open: boolean; bookTitle?: string; chapters: Chapter[]; onClose: () => void; onNavigate: (screen: StudioScreen) => void; onNewChapter: (kind?: ChapterKind) => void; onOpenChapter: (id: number) => void; onOpenContents?: () => void }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    restoreFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery("");
    setIndex(0);
    requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      requestAnimationFrame(() => {
        if (restoreFocusRef.current?.isConnected) restoreFocusRef.current.focus();
      });
    };
  }, [open]);

  const items = useMemo(() => {
    const commands = [
      { id: "library", label: "Open library", sub: "⌘1", icon: <Library size={15} />, action: () => onNavigate("library") },
      { id: "import", label: "Open import studio", sub: "⌘8", icon: <Upload size={15} />, action: () => onNavigate("import") },
      ...(bookTitle ? [
        { id: "manuscript", label: "Open manuscript", sub: "⌘2", icon: <NotebookPen size={15} />, action: () => onNavigate("manuscript") },
        { id: "cover", label: "Open cover studio", sub: "⌘6", icon: <Camera size={15} />, action: () => onNavigate("cover") },
        { id: "outline", label: "Open outline", sub: "⌘3", icon: <LayoutList size={15} />, action: () => onNavigate("outline") },
        { id: "plan", label: "Open section plan", sub: "⌘7", icon: <ClipboardList size={15} />, action: () => onNavigate("plan") },
        { id: "settings", label: "Open book settings", sub: "⌘4", icon: <Settings2 size={15} />, action: () => onNavigate("settings") },
        { id: "export", label: "Open export studio", sub: "⌘5", icon: <Download size={15} />, action: () => onNavigate("export") },
        ...(onOpenContents ? [{ id: "contents", label: "Customize generated contents", sub: "Reader map", icon: <LayoutList size={15} />, action: onOpenContents }] : []),
        { id: "new-chapter", label: "Add chapter", sub: "New section", icon: <Plus size={15} />, action: () => onNewChapter("chapter") },
      ] : []),
      ...chapters.map((chapter) => ({
        id: `section-${chapter.id}`,
        label: chapter.title || "Untitled section",
        sub: chapterKindLabel(chapter.chapter_kind),
        icon: <BookOpen size={15} />,
        action: () => onOpenChapter(chapter.id),
      })),
    ];
    const normalized = query.trim().toLocaleLowerCase();
    const filtered = normalized
      ? commands.filter((command) => `${command.label} ${command.sub}`.toLocaleLowerCase().includes(normalized))
      : commands;
    return filtered.length ? filtered : [{ id: "none", label: "No matching commands", sub: "Try a section title or action", icon: <Search size={15} />, action: () => {} }];
  }, [bookTitle, chapters, onNavigate, onNewChapter, onOpenChapter, onOpenContents, query]);

  useEffect(() => {
    if (index >= items.length) setIndex(0);
    listRef.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }, [index, items.length]);

  if (!open) return null;

  const run = (item: (typeof items)[number]) => {
    if (item.id === "none") return;
    item.action();
    onClose();
  };

  return (
    <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }} style={{ alignItems: "flex-start", paddingTop: "10vh" }}>
      <div className="palette books-command-palette" role="dialog" aria-modal="true" aria-label="Books Studio command palette">
        <div className="palette-input">
          <Search size={16} color="var(--book-accent)" />
          <input ref={inputRef} value={query} onChange={(event) => { setQuery(event.target.value); setIndex(0); }} onKeyDown={(event) => { if (event.key === "Escape") onClose(); if (event.key === "ArrowDown") { event.preventDefault(); setIndex((value) => Math.min(value + 1, items.length - 1)); } if (event.key === "ArrowUp") { event.preventDefault(); setIndex((value) => Math.max(value - 1, 0)); } if (event.key === "Enter" && items[index]) { event.preventDefault(); run(items[index]); } }} placeholder="Search sections or commands…" aria-label="Search sections or commands" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls={listId} aria-activedescendant={`books-command-${items[index]?.id ?? "none"}`} />
          <kbd>Esc</kbd>
        </div>
        <div className="palette-list" ref={listRef} id={listId} role="listbox" aria-label="Books Studio commands">
          {items.map((item, itemIndex) => <button key={item.id} id={`books-command-${item.id}`} role="option" aria-selected={itemIndex === index} aria-disabled={item.id === "none"} disabled={item.id === "none"} className={`palette-item ${itemIndex === index ? "active" : ""}`} onMouseEnter={() => setIndex(itemIndex)} onClick={() => run(item)}><span className="books-command-icon">{item.icon}</span><span className="palette-label">{item.label}</span>{item.sub && <span className="palette-sub">{item.sub}</span>}</button>)}
        </div>
      </div>
    </div>
  );
}

function templateIcon(icon: BookTemplateIcon) {
  if (icon === "magazine") return <Newspaper size={17} />;
  if (icon === "newsletter") return <LayoutList size={17} />;
  if (icon === "photo") return <Camera size={17} />;
  if (icon === "recipe") return <ChefHat size={17} />;
  if (icon === "nonfiction") return <NotebookPen size={17} />;
  return <BookOpen size={17} />;
}

const NEW_MANUSCRIPT_GROUPS = [
  { id: "front", label: "Opening pages", description: "The pages before the main text." },
  { id: "story", label: "Main text", description: "The narrative, argument or editorial body." },
  { id: "back", label: "Closing pages", description: "Material that follows the main text." },
] as const;

export function NewManuscriptDialog({ open, creating, onClose, onCreate }: { open: boolean; creating: boolean; onClose: () => void; onCreate: (template: BookTemplateId, title: string, selectedSectionIds: string[]) => void }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedId, setSelectedId] = useState<BookTemplateId>("novel");
  const [title, setTitle] = useState("Untitled novel");
  const [selectedSectionIds, setSelectedSectionIds] = useState<string[]>(defaultBookTemplateSectionIds(bookTemplate("novel")));
  const titleRef = useRef<HTMLInputElement>(null);
  const creatingRef = useRef(creating);
  const closeRef = useRef(onClose);
  creatingRef.current = creating;
  closeRef.current = onClose;
  const selected = bookTemplate(selectedId);
  const sections = bookTemplateSections(selected);
  const selectedSections = selectedBookTemplateSections(selected, selectedSectionIds);
  const selectedSectionSet = new Set(selectedSectionIds);
  const optionalSections = sections.filter((section) => section.optional);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setSelectedId("novel");
    setTitle("Untitled novel");
    setSelectedSectionIds(defaultBookTemplateSectionIds(bookTemplate("novel")));
    const focus = requestAnimationFrame(() => titleRef.current?.select());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !creatingRef.current) closeRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(focus);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    setSelectedSectionIds(defaultBookTemplateSectionIds(selected));
  }, [selectedId]);

  if (!open) return null;

  const choose = (template: BookTemplate) => {
    setSelectedId(template.id);
    setStep(1);
    setTitle((current) => !current.trim() || BOOK_TEMPLATES.some((item) => item.title === current) ? template.title : current);
  };

  const toggleSection = (id: string) => {
    setSelectedSectionIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  };

  const selectAllOptional = () => {
    setSelectedSectionIds((current) => Array.from(new Set([...current, ...optionalSections.map((section) => section.id)])));
  };

  const clearOptional = () => {
    const optionalIds = new Set(optionalSections.map((section) => section.id));
    setSelectedSectionIds((current) => current.filter((id) => !optionalIds.has(id)));
  };

  const selectedCountLabel = `${selectedSections.length} ${selectedSections.length === 1 ? "section" : "sections"} selected`;

  return (
    <div className="modal-overlay books-new-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !creating) onClose(); }}>
      <section className="books-new-dialog" role="dialog" aria-modal="true" aria-labelledby="books-new-title">
        <div className="books-new-head">
          <div>
            <span className="books-eyebrow"><Sparkles size={13} /> New manuscript</span>
            <h2 id="books-new-title">{step === 1 ? "What are you making?" : "Shape your manuscript."}</h2>
            <p>{step === 1 ? "Start with a real-world page system. Every section stays editable as portable Markdown." : "Choose the sections to begin with. You can add, remove, and reorder them later from the manuscript rail."}</p>
          </div>
          <button className="books-new-close" onClick={onClose} disabled={creating} aria-label="Close new manuscript dialog"><X size={15} /></button>
        </div>
        <div className="books-new-steps" aria-label="New manuscript steps">
          <button className={step === 1 ? "active" : "complete"} onClick={() => !creating && setStep(1)} disabled={creating}><span>1</span><strong>Choose format</strong></button>
          <ChevronRight size={13} aria-hidden="true" />
          <button className={step === 2 ? "active" : ""} onClick={() => !creating && setStep(2)} disabled={creating}><span>2</span><strong>Shape sections</strong></button>
        </div>
        <div className="books-new-content">
          <label className="books-new-title-field"><span>Working title</span><input ref={titleRef} value={title} onChange={(event) => setTitle(event.target.value)} disabled={creating} /></label>
          {step === 1 ? <div className="books-template-grid" role="radiogroup" aria-label="Manuscript template">
            {BOOK_TEMPLATES.map((template) => {
              const templateTrim = TRIM_SIZES.find((size) => size.value === template.trimSize);
              const templateSections = bookTemplateSections(template);
              const requiredCount = templateSections.filter((section) => !section.optional).length;
              const optionalCount = templateSections.filter((section) => section.optional).length;
              return <button key={template.id} role="radio" aria-checked={selectedId === template.id} className={`books-template-card ${selectedId === template.id ? "active" : ""}`} onClick={() => choose(template)} onDoubleClick={() => setStep(2)} disabled={creating}>
                <span className="books-template-icon">{templateIcon(template.icon)}</span>
                <span className="books-template-copy"><strong>{template.label}</strong><small>{template.description}</small><em>{templateTrim?.label ?? template.trimSize} · {requiredCount} required · {optionalCount} optional</em></span>
              </button>;
            })}
          </div> : <div className="books-new-sections">
            <div className="books-new-sections-toolbar"><div><strong>{selectedCountLabel}</strong><span>{selected.label} starts with a focused core. Add supporting matter when this manuscript needs it.</span></div><div><button type="button" onClick={selectAllOptional} disabled={creating || optionalSections.length === 0}>Add all optional</button><button type="button" onClick={clearOptional} disabled={creating || optionalSections.length === 0}>Clear optional</button></div></div>
            <div className="books-new-section-grid">
              {NEW_MANUSCRIPT_GROUPS.map((group) => {
                const groupSections = sections.filter((section) => section.group === group.id);
                if (groupSections.length === 0) return null;
                const groupSelected = groupSections.filter((section) => !section.optional || selectedSectionSet.has(section.id)).length;
                return <section key={group.id} className="books-new-section-group" aria-labelledby={`books-new-group-${group.id}`}>
                  <div className="books-new-section-group-head"><div><strong id={`books-new-group-${group.id}`}>{group.label}</strong><small>{group.description}</small></div><span>{groupSelected} / {groupSections.length}</span></div>
                  <div className="books-new-section-options">
                    {groupSections.map((section) => {
                      const enabled = !section.optional || selectedSectionSet.has(section.id);
                      const sectionLabel = section.kind === "chapter" ? (section.title === "Chapter 1" ? "First chapter" : section.title) : chapterKindLabel(section.kind);
                      return <label key={section.id} className={`books-new-section-option ${enabled ? "selected" : ""} ${section.optional ? "" : "required"}`}>
                        <input type="checkbox" checked={enabled} disabled={creating || !section.optional} onChange={() => section.optional && toggleSection(section.id)} />
                        <span><strong>{sectionLabel}</strong><small>{section.description ?? `${chapterKindLabel(section.kind)} section`}</small></span>
                        <em>{section.optional ? (enabled ? "Added" : "Optional") : "Core"}</em>
                      </label>;
                    })}
                  </div>
                </section>;
              })}
            </div>
          </div>}
        </div>
        <div className="books-new-foot">
          <span>{step === 1 ? `${selected.label} · ${selectedSections.length} starting ${selectedSections.length === 1 ? "section" : "sections"}` : selectedCountLabel}</span>
          <div>
            <button className="books-new-cancel" onClick={onClose} disabled={creating}>Cancel</button>
            {step === 2 && <button className="books-new-back" onClick={() => setStep(1)} disabled={creating}><ChevronLeft size={14} /> Back</button>}
            {step === 1 ? <button className="books-primary-action" onClick={() => setStep(2)} disabled={creating || !title.trim()}>Next <ChevronRight size={14} /></button> : <button className="books-primary-action" onClick={() => onCreate(selectedId, title, selectedSectionIds)} disabled={creating || !title.trim() }><Plus size={14} /> {creating ? "Creating…" : `Create ${selected.label}`}</button>}
          </div>
        </div>
      </section>
    </div>
  );
}

function LibraryCover({ book }: { book: Book }) {
  const layout = useMemo(() => layoutForBook(book), [book]);
  const panel = hasCoverDocument(layout.cover) ? "wrap" : "front";
  const hasArtwork = panel === "wrap" || layout.cover.enabled;
  const rect = coverPanelRect(coverMetrics(book.trim_size, layout.cover), panel);
  const style = hasArtwork
    ? { "--card-cover-ratio": rect.width / rect.height } as CSSProperties
    : libraryCoverColors(book.cover_color);
  return (
    <div className={`book-card-cover ${hasArtwork ? "designed" : "fallback"}`} style={style} aria-hidden="true">
      {hasArtwork ? <CoverArtwork book={book} layout={layout} panel={panel} /> : <><BookOpen size={25} /><span>{book.genre || "MANUSCRIPT"}</span></>}
    </div>
  );
}

const BATCH_EXPORT_OPTIONS = BOOK_OUTPUT_OPTIONS.filter((option) => option.value !== "print");

/** Export selected manuscripts through the same publishing and preflight paths as Export Studio. */
export async function runBookBatchExport(books: Book[], bookIds: number[], format: BookExportFormat): Promise<BookBatchExportReport | null> {
  const selectedBooks = books.filter((book) => bookIds.includes(book.id));
  if (selectedBooks.length === 0) return { format, directory: null, results: [] };

  const native = "__TAURI_INTERNALS__" in window;
  let directory: string | null = null;
  if (native) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const selected = await open({ directory: true, multiple: false, title: "Choose batch export folder" });
    if (typeof selected !== "string" || !selected) return null;
    directory = selected;
  }

  const usedFilenames = new Set<string>();
  const results: BookBatchExportResult[] = [];
  for (const book of selectedBooks) {
    const result: BookBatchExportResult = { bookId: book.id, title: book.title || "Untitled manuscript" };
    try {
      const chapters = await api.listChapters(book.id);
      const blockingCheck = bookExportChecks(book, chapters, format).find((check) => check.severity === "error");
      if (blockingCheck) throw new Error(blockingCheck.detail);
      const filename = uniqueBookExportFilename(book, format, usedFilenames);
      const receipt = native
        ? await saveBookExportToDirectory(book, chapters, format, directory!, {}, filename)
        : await saveBookExport(book, chapters, format, {}, filename);
      if (!receipt) throw new Error("Export was cancelled.");
      recordBookExport(book.id, format, receipt);
      results.push({ ...result, filename: receipt.filename, path: receipt.path, bytes: receipt.bytes });
    } catch (error) {
      results.push({ ...result, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return { format, directory, results };
}

export function LibraryScreen({ books, selectedBookId, creating, deletingBookId, onNew, onOpenMarkdownImport, onOpen, onOpenScreen, onDelete, onBatchExport }: { books: Book[]; selectedBookId: number | null; creating: boolean; deletingBookId: number | null; onNew: () => void; onOpenMarkdownImport?: () => void; onOpen: (id: number) => void; onOpenScreen: (id: number, screen: StudioScreen) => void; onDelete: (book: Book) => void; onBatchExport?: (bookIds: number[], format: BookExportFormat) => Promise<BookBatchExportReport | null> }) {
  const [menuBookId, setMenuBookId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<LibraryStatusFilter>("all");
  const [sort, setSort] = useState<LibrarySort>("recent");
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchFormat, setBatchFormat] = useState<BookExportFormat>("epub");
  const [batchSelection, setBatchSelection] = useState<number[]>([]);
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchReport, setBatchReport] = useState<BookBatchExportReport | null>(null);
  const [batchError, setBatchError] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const filtered = useMemo(() => filterLibraryBooks(books, { query, status, sort }), [books, query, status, sort]);
  const counts = useMemo(() => libraryStatusCounts(books), [books]);
  const hasFilters = Boolean(query.trim()) || status !== "all";
  const clearFilters = () => { setQuery(""); setStatus("all"); setSort("recent"); };
  const openBatchExport = () => {
    setMenuBookId(null);
    setBatchSelection(filtered.map((book) => book.id));
    setBatchReport(null);
    setBatchError("");
    setBatchOpen(true);
  };
  const closeBatchExport = () => {
    if (batchBusy) return;
    setBatchOpen(false);
    setBatchReport(null);
    setBatchError("");
  };
  const toggleBatchBook = (bookId: number) => {
    setBatchSelection((current) => current.includes(bookId) ? current.filter((id) => id !== bookId) : [...current, bookId]);
  };
  const submitBatchExport = async () => {
    if (!onBatchExport || batchSelection.length === 0 || batchBusy) return;
    setBatchBusy(true);
    setBatchError("");
    setBatchReport(null);
    try {
      const report = await onBatchExport(batchSelection, batchFormat);
      if (report) setBatchReport(report);
    } catch (error) {
      setBatchError(error instanceof Error ? error.message : String(error));
    } finally {
      setBatchBusy(false);
    }
  };
  const allBooksSelected = books.length > 0 && batchSelection.length === books.length;

  const closeMenu = (restoreFocus = false) => {
    const closingBookId = menuBookId;
    setMenuBookId(null);
    if (restoreFocus && closingBookId !== null) {
      requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-book-menu-trigger='${closingBookId}']`)?.focus());
    }
  };

  useEffect(() => {
    if (menuBookId !== null) requestAnimationFrame(() => menuRef.current?.querySelector<HTMLButtonElement>("[role='menuitem']:not([disabled])")?.focus());
  }, [menuBookId]);

  useEffect(() => {
    const closeOnPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (menuRef.current?.contains(target) || menuTriggerRef.current?.contains(target)) return;
      setMenuBookId(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape" && menuBookId !== null) closeMenu(true); };
    window.addEventListener("pointerdown", closeOnPointerDown);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("pointerdown", closeOnPointerDown);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuBookId]);

  return (
    <div className="books-screen books-library-screen">
      <div className="books-hero">
        <div>
          <span className="books-eyebrow"><Sparkles size={13} /> Long-form workspace</span>
          <h1>A room for the<br /><em>long sentence.</em></h1>
          <p>Shape an idea into a manuscript, one considered page at a time.</p>
        </div>
        <div className="books-hero-actions">
          {onOpenMarkdownImport && <button className="books-new-cancel books-hero-import" onClick={onOpenMarkdownImport}><BookOpen size={14} /> Import manuscript</button>}
          <button className="books-primary-action" onClick={onNew} disabled={creating}><Plus size={16} /> {creating ? "Creating…" : "New manuscript"}</button>
        </div>
      </div>
      <div className="books-section-heading">
        <div><span className="books-eyebrow">Your shelf</span><h2>Manuscripts</h2></div>
        <span className="books-count">{counts.all} {counts.all === 1 ? "book" : "books"}</span>
      </div>
      {books.length > 0 && <div className="books-library-toolbar">
        <label className="books-plan-search books-library-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search manuscripts" placeholder="Search title, author, genre or stage" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear manuscript search"><X size={13} /></button>}</label>
        <select aria-label="Filter manuscripts by stage" value={status} onChange={(event) => setStatus(event.target.value as LibraryStatusFilter)}>
          <option value="all">All stages · {counts.all}</option>
          {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label} · {counts[option.value as Exclude<LibraryStatusFilter, "all">]}</option>)}
        </select>
        <select aria-label="Sort manuscripts" value={sort} onChange={(event) => setSort(event.target.value as LibrarySort)}>
          {LIBRARY_SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        {hasFilters && <button type="button" className="books-plan-reset" onClick={clearFilters}><X size={14} /> Clear filters</button>}
        <span className="books-library-results" aria-live="polite">{filtered.length} of {books.length}</span>
        {onBatchExport && <button type="button" className="books-library-batch-export" onClick={openBatchExport}><Download size={14} /> Batch export</button>}
      </div>}
      {books.length === 0 ? (
        <button className="books-empty-card" onClick={onNew}>
          <div className="books-empty-icon"><BookOpen size={24} /></div>
          <strong>Start your first manuscript</strong>
          <span>Set the voice, build the outline, and write without distraction.</span>
          <span className="books-empty-link">Create a book <ChevronRight size={13} /></span>
        </button>
      ) : filtered.length === 0 ? (
        <div className="books-library-empty">
          <Search size={26} />
          <h3>No manuscripts match</h3>
          <p>Try another title, author, genre or stage.</p>
          <button type="button" className="books-primary-action" onClick={clearFilters}>Clear filters</button>
        </div>
      ) : (
        <div className="books-library-grid">
          {filtered.map((book) => {
            const trimLabel = TRIM_SIZES.find((size) => size.value === book.trim_size)?.label ?? book.trim_size;
            return (
              <article key={book.id} className={`book-library-card ${book.id === selectedBookId ? "active" : ""}`}>
                <button className="book-library-card-main" onClick={() => { setMenuBookId(null); onOpen(book.id); }}>
                  <div className="book-card-topline">
                    <span className={`book-status-pill ${book.status}`}>{libraryStatusLabel(book.status)}</span>
                    {book.id === selectedBookId && <span className="book-card-open"><Check size={11} /> Open</span>}
                  </div>
                  <LibraryCover book={book} />
                  <h3>{book.title || "Untitled manuscript"}</h3>
                  <p>{book.author || "Author not set"}</p>
                  <div className="book-card-meta" aria-label="Manuscript details">
                    <span className="book-card-meta-line">
                      <span className="book-card-meta-kind">{book.genre || "Manuscript"}</span>
                      <span className="book-card-meta-divider" aria-hidden="true" />
                      <span className="book-card-meta-trim">{trimLabel}</span>
                    </span>
                    {book.word_goal > 0 && <span className="book-card-meta-goal">{book.word_goal.toLocaleString()} word goal</span>}
                  </div>
                </button>
                <div className="book-card-footer">
                  <span>Edited {formatUpdated(book.updated_at)}</span>
                  <button data-book-menu-trigger={book.id} ref={menuBookId === book.id ? menuTriggerRef : undefined} onClick={(event) => { menuTriggerRef.current = event.currentTarget; setMenuBookId((current) => current === book.id ? null : book.id); }} aria-label={`Actions for ${book.title || "untitled manuscript"}`} aria-expanded={menuBookId === book.id} aria-haspopup="menu"><MoreHorizontal size={15} /></button>
                </div>
                {menuBookId === book.id && <div ref={menuRef} className="book-library-menu" role="menu" aria-label={`Actions for ${book.title || "untitled manuscript"}`} onKeyDown={(event) => handleMenuKeyDown(event, () => closeMenu(true))}>
                  <button role="menuitem" onClick={() => { setMenuBookId(null); onOpenScreen(book.id, "manuscript"); }}><BookOpen size={13} /> Open manuscript</button>
                  <button role="menuitem" onClick={() => { setMenuBookId(null); onOpenScreen(book.id, "cover"); }}><Palette size={13} /> Cover design</button>
                  <button role="menuitem" onClick={() => { setMenuBookId(null); onOpenScreen(book.id, "export"); }}><Download size={13} /> Export studio</button>
                  <button role="menuitem" onClick={() => { setMenuBookId(null); onOpenScreen(book.id, "settings"); }}><Settings2 size={13} /> Book settings</button>
                  <button role="menuitem" className="danger" disabled={deletingBookId === book.id} onClick={() => { setMenuBookId(null); onDelete(book); }}><Trash2 size={13} /> {deletingBookId === book.id ? "Deleting…" : "Delete manuscript"}</button>
                </div>}
              </article>
            );
          })}
        </div>
      )}
      {batchOpen && onBatchExport && <div className="modal-overlay books-batch-export-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) closeBatchExport(); }}>
        <section className="books-batch-export-dialog" role="dialog" aria-modal="true" aria-labelledby="books-batch-export-title">
          <div className="books-batch-export-head">
            <div>
              <span className="books-eyebrow"><Download size={13} /> Batch export</span>
              <h2 id="books-batch-export-title">Send a shelf to readers.</h2>
              <p>Prepare selected manuscripts with the same publishing checks used by Export Studio.</p>
            </div>
            <button className="books-new-close" onClick={closeBatchExport} disabled={batchBusy} aria-label="Close batch export dialog"><X size={15} /></button>
          </div>
          {!batchReport ? <>
            <label className="books-batch-export-format"><span>Output format</span><select value={batchFormat} onChange={(event) => setBatchFormat(event.target.value as BookExportFormat)} disabled={batchBusy}>{BATCH_EXPORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
            <div className="books-batch-export-selection">
              <div className="books-batch-export-selection-head"><strong>{batchSelection.length} of {books.length} selected</strong><button type="button" onClick={() => setBatchSelection(allBooksSelected ? [] : books.map((book) => book.id))}>{allBooksSelected ? "Clear all" : "Select all"}</button></div>
              <div className="books-batch-export-list" role="group" aria-label="Manuscripts to export">
                {books.map((book) => <label key={book.id} className={`books-batch-export-book ${batchSelection.includes(book.id) ? "selected" : ""}`}><input type="checkbox" checked={batchSelection.includes(book.id)} onChange={() => toggleBatchBook(book.id)} disabled={batchBusy} /><span><strong>{book.title || "Untitled manuscript"}</strong><small>{book.genre || "Manuscript"} · {TRIM_SIZES.find((size) => size.value === book.trim_size)?.label ?? book.trim_size}</small></span></label>)}
              </div>
            </div>
            {batchError && <p className="books-batch-export-error" role="alert">{batchError}</p>}
            <div className="books-batch-export-foot"><button className="books-new-cancel" onClick={closeBatchExport} disabled={batchBusy}>Cancel</button><button className="books-primary-action" onClick={() => void submitBatchExport()} disabled={batchBusy || batchSelection.length === 0}><Download size={14} /> {batchBusy ? "Exporting…" : `Export ${batchSelection.length || "selected"}`}</button></div>
          </> : <>
            {(() => {
              const successful = batchReport.results.filter((result) => !result.error).length;
              const failed = batchReport.results.length - successful;
              return <>
                <div className="books-batch-export-summary"><strong>{successful} exported{failed ? ` · ${failed} failed` : ""}</strong><small>{batchReport.directory ? `Saved to ${batchReport.directory}` : "Downloads started in the browser."}</small></div>
                <div className="books-batch-export-results" aria-live="polite">{batchReport.results.map((result) => <div key={result.bookId} className={`books-batch-export-result ${result.error ? "failed" : "success"}`}><span className="books-batch-export-result-icon">{result.error ? <X size={13} /> : <Check size={13} />}</span><span><strong>{result.title}</strong><small>{result.error || `${result.filename} · ${Math.max(0, result.bytes ?? 0).toLocaleString()} bytes`}</small></span></div>)}</div>
                <div className="books-batch-export-foot"><button className="books-primary-action" onClick={closeBatchExport}>Done</button></div>
              </>;
            })()}
          </>}
        </section>
      </div>}
    </div>
  );
}

export function BooksStudio({ openNewBookRequest = 0, onNewBookRequestHandled, onNotesAction }: { openNewBookRequest?: number; onNewBookRequestHandled?: () => void; onNotesAction: (action: BooksNotesAction) => void }) {
  const books = useBooks((state) => state.books);
  const notes = useNotes((state) => state.notes);
  const archivedNotes = useNotes((state) => state.archived);
  const chapters = useBooks((state) => state.chapters);
  const selectedBookId = useBooks((state) => state.selectedBookId);
  const activeChapterId = useBooks((state) => state.activeChapterId);
  const loaded = useBooks((state) => state.loaded);
  const loadError = useBooks((state) => state.error);
  const init = useBooks((state) => state.init);
  const deleteBook = useBooks((state) => state.deleteBook);
  const createChapter = useBooks((state) => state.createChapter);
  const createBookAction = useBooks((state) => state.createBook);
  const updateBookAction = useBooks((state) => state.updateBook);
  const selectBook = useBooks((state) => state.selectBook);
  const selectChapter = useBooks((state) => state.selectChapter);
  const sidebarCollapsed = useWorkspace((state) => state.booksSidebarCollapsed);
  const sidebarAutoCollapsed = useWorkspace((state) => state.booksSidebarAutoCollapsed);
  const setSidebarAutoCollapsed = useWorkspace((state) => state.setBooksSidebarAutoCollapsed);
  const bookTabs = useBookTabs((state) => state.tabs);
  const activeBookTabId = useBookTabs((state) => state.activeId);
  const [screen, setScreen] = useState<StudioScreen>("library");
  const [manuscriptLocation, setManuscriptLocation] = useState<ManuscriptLocation>();
  const [settingsFocus, setSettingsFocus] = useState<MatterFocus | undefined>();
  const [commandOpen, setCommandOpen] = useState(false);
  const [newBookOpen, setNewBookOpen] = useState(false);
  const [contentsOpen, setContentsOpen] = useState(false);
  const [editorialAuditOpen, setEditorialAuditOpen] = useState(false);
  const [chapterOpenerOpen, setChapterOpenerOpen] = useState(false);
  const [creatingBook, setCreatingBook] = useState(false);
  const [markdownImportPreview, setMarkdownImportPreview] = useState<ImportedMarkdownBook[]>([]);
  const [markdownImportDestinations, setMarkdownImportDestinations] = useState<ImportDestination[]>([]);
  const [markdownImportBusy, setMarkdownImportBusy] = useState(false);
  const [deletingBookId, setDeletingBookId] = useState<number | null>(null);
  const [shelfOpen, setShelfOpen] = useState(false);
  const [editorFocusMode, setEditorFocusMode] = useState(false);
  const confirmation = useConfirmationDialog();
  const selectedBook = useMemo(() => books.find((book) => book.id === selectedBookId) ?? null, [books, selectedBookId]);
  const orderedChapters = useMemo(() => orderBookChapters(chapters), [chapters]);
  const activeChapter = chapters.find((chapter) => chapter.id === activeChapterId) ?? null;
  const selectedToc = useMemo(() => selectedBook ? buildBookToc(selectedBook, chapters) : [], [selectedBook, chapters]);
  const activeBookTab = useMemo(
    () => bookTabs.find((tab) => tab.id === activeBookTabId) ?? null,
    [bookTabs, activeBookTabId]
  );
  const notesForImport = useMemo(() => [...notes, ...archivedNotes].filter((note) => !note.trashed), [archivedNotes, notes]);

  useEffect(() => { void init(); }, [init]);

  useEffect(() => {
    if (openNewBookRequest > 0) {
      setNewBookOpen(true);
      onNewBookRequestHandled?.();
    }
  }, [onNewBookRequestHandled, openNewBookRequest]);

  useEffect(() => {
    if (screen !== "cover") {
      setSidebarAutoCollapsed(false);
      return;
    }
    const available = window.screen?.availWidth ?? window.innerWidth;
    const fullWidthThreshold = Math.min(1440, Math.max(1024, available - 80));
    setSidebarAutoCollapsed(!sidebarCollapsed && window.innerWidth < fullWidthThreshold);
    // Only react to entering or leaving the cover editor, not manual sidebar changes while editing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  useEffect(() => {
    if (!loaded) return;
    if (!activeBookTab) {
      setEditorFocusMode(false);
      setScreen("library");
      return;
    }
    if (activeBookTab.kind === "library") {
      setEditorFocusMode(false);
      setScreen(activeBookTab.screen);
      return;
    }
    const nextScreen: StudioScreen = activeBookTab.screen === "library" ? "manuscript" : activeBookTab.screen;
    setEditorFocusMode(false);
    if (activeBookTab.bookId != null && activeBookTab.bookId !== useBooks.getState().selectedBookId) {
      void selectBook(activeBookTab.bookId)
        .then(() => setScreen(nextScreen))
        .catch((error) => notify("error", "Manuscript could not be opened", String(error)));
    } else {
      setScreen(nextScreen);
    }
  }, [activeBookTabId, loaded, selectBook]);

  useEffect(() => {
    if (!loaded || screen === "library") return;
    const state = useBookTabs.getState();
    const tab = state.tabs.find((item) => item.id === state.activeId);
    if (tab && tab.screen !== screen) state.setScreen(tab.id, screen);
  }, [screen, loaded]);

  const newBook = () => {
    if (creatingBook) return;
    setNewBookOpen(true);
  };
  const setImportPreview = (next: ImportedMarkdownBook[]) => {
    setMarkdownImportPreview(next);
    setMarkdownImportDestinations(next.map((book) => defaultImportDestination(book, books)));
  };
  const openMarkdownImport = () => setScreen("import");
  const chooseMarkdownFile = async (format?: ImportDocumentFormat) => {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const formatExtensions = format === "markdown"
        ? ["md", "markdown"]
        : format === "text"
          ? ["txt", "text"]
          : format === "html"
            ? ["html", "htm"]
            : format === "docx"
              ? ["docx"]
              : IMPORT_FILE_EXTENSIONS;
      const selected = await open({ multiple: false, title: format ? `Choose a ${format === "docx" ? "Word" : format === "html" ? "HTML" : format === "text" ? "plain-text" : "Markdown"} manuscript` : "Choose a manuscript", filters: [{ name: "Supported manuscript", extensions: formatExtensions }] });
      if (!selected || Array.isArray(selected)) return;
      const { readFile, readTextFile } = await import("@tauri-apps/plugin-fs");
      const fileName = selected.split(/[\\/]/).pop() || "manuscript.md";
      const detectedFormat = fileName.toLocaleLowerCase().endsWith(".docx") ? "docx" : format;
      const content = detectedFormat === "docx" ? await readFile(selected) : await readTextFile(selected);
      const imported = parseImportDocument({ name: fileName, content });
      setImportPreview([{ ...imported, sourcePath: selected }]);
    } catch (error) {
      notify("error", "Import could not be prepared", error instanceof Error ? error.message : String(error));
    }
  };
  const chooseNotes = (sources: Note[]) => {
    try {
      setImportPreview(parseNotesWorkspaceDocuments(sources));
    } catch (error) {
      notify("error", "Notes could not be prepared", error instanceof Error ? error.message : String(error));
    }
  };
  const chooseMultipleBookFolder = async () => {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const selected = await open({ directory: true, multiple: false, title: "Choose a folder containing multiple books" });
      if (!selected || Array.isArray(selected)) return;
      const [{ readDir, readFile, readTextFile }, { join }] = await Promise.all([
        import("@tauri-apps/plugin-fs"),
        import("@tauri-apps/api/path"),
      ]);
      const entries = await readDir(selected);
      const folders = entries
        .filter((entry) => entry.isDirectory && Boolean(entry.name?.trim()))
        .sort((left, right) => (left.name ?? "").localeCompare(right.name ?? "", undefined, { numeric: true }));
      if (folders.length === 0) throw new Error("Choose a parent folder containing one or more book folders.");

      const scannedSources = await Promise.all(folders.map(async (folder) => {
        const folderName = folder.name ?? "";
        const folderPath = await join(selected, folderName);
        const sourceEntries = (await readDir(folderPath))
          .filter((entry) => entry.isFile && IMPORT_FILE_EXTENSIONS.includes((entry.name ?? "").split(".").pop()?.toLocaleLowerCase() ?? ""))
          .sort((left, right) => (left.name ?? "").localeCompare(right.name ?? "", undefined, { numeric: true }));
        if (sourceEntries.length === 0) throw new Error(`${folderName} does not contain a supported manuscript file.`);
        const files = await Promise.all(sourceEntries.map(async (entry) => {
          const name = entry.name ?? "";
          const isDocx = name.toLocaleLowerCase().endsWith(".docx");
          return { name, content: isDocx ? await readFile(await join(folderPath, name)) : await readTextFile(await join(folderPath, name)) };
        }));
        return files.length > 0 ? { folderName, folderPath, files } : null;
      }));
      const sources = scannedSources.filter((source): source is { folderName: string; folderPath: string; files: Array<{ name: string; content: string | Uint8Array }> } => source !== null);
      if (sources.length === 0) throw new Error("No child book folder contains a supported Markdown, text, HTML, or Word manuscript.");
      if (sources.length < folders.length) {
        const skipped = folders.length - sources.length;
        notify("info", "Some folders were skipped", `${skipped} child ${skipped === 1 ? "folder has" : "folders have"} no supported manuscript files.`);
      }
      const imported = parseImportBookFolders(sources);
      setImportPreview(imported);
    } catch (error) {
      notify("error", "Folder import could not be prepared", error instanceof Error ? error.message : String(error));
    }
  };
  const loadImportComparison = async (index: number, targetBookId: number): Promise<ImportSectionComparison> => {
    const imported = markdownImportPreview[index];
    if (!imported) throw new Error("The selected import is no longer available.");
    return compareImportedSections(imported, await api.listChapters(targetBookId));
  };
  const importMarkdownBooks = async () => {
    if (markdownImportBusy || markdownImportPreview.length === 0) return;
    setMarkdownImportBusy(true);
    let firstBookId: number | null = null;
    let safetyCheckpointCount = 0;
    try {
      for (let importedIndex = 0; importedIndex < markdownImportPreview.length; importedIndex += 1) {
        const importedBook = markdownImportPreview[importedIndex];
        const currentBooks = useBooks.getState().books;
        const destination = markdownImportDestinations[importedIndex] ?? defaultImportDestination(importedBook, currentBooks);
        const destinationBook = destination.bookId == null ? null : currentBooks.find((book) => book.id === destination.bookId) ?? null;
        let bookId: number;
        if (destination.kind === "create") {
          const created = await createBookAction(importedBook.input);
          bookId = created.id;
        } else if (destinationBook) {
          if (destination.kind === "update") await updateBookAction(destinationBook.id, { ...bookInputFromBook(destinationBook), ...importedBook.input });
          bookId = destinationBook.id;
        } else {
          throw new Error(`The selected destination for “${importedBook.input.title || "Untitled manuscript"}” is no longer available.`);
        }
        if (firstBookId === null) firstBookId = bookId;
        const existingSections = await api.listChapters(bookId);
        const existingByKey = new Map(existingSections.map((section) => [`${section.title.trim().toLocaleLowerCase()}::${section.chapter_kind}`, section]));
        const orderedIds: number[] = [];
        for (let index = 0; index < importedBook.sections.length; index += 1) {
          const section = importedBook.sections[index];
          const sectionKey = `${section.title.trim().toLocaleLowerCase()}::${section.chapterKind}`;
          const current = existingByKey.get(sectionKey);
          if (current) {
            existingByKey.delete(sectionKey);
            const changed = current.title !== section.title || current.content !== section.content || current.chapter_kind !== section.chapterKind || current.toc_include !== section.tocInclude;
            if (changed) {
              const currentWords = current.content.trim() ? current.content.trim().split(/\s+/).length : 0;
              await api.createChapterSnapshot(current.id, { title: current.title, content: current.content, reason: "safety", wordCount: currentWords });
              safetyCheckpointCount += 1;
            }
            await api.updateChapter(current.id, section.title, section.content, section.chapterKind, section.tocInclude, []);
            orderedIds.push(current.id);
          } else {
            const created = await api.createChapter(bookId, {
              title: section.title,
              content: section.content,
              chapterKind: section.chapterKind,
              tocInclude: section.tocInclude,
              tocHeadingExclusions: [],
            });
            orderedIds.push(created.id);
          }
        }
        const importedIds = new Set(orderedIds);
        const extraIds = existingSections.filter((section) => !importedIds.has(section.id)).map((section) => section.id);
        if (orderedIds.length + extraIds.length > 0) await api.reorderChapters(bookId, [...orderedIds, ...extraIds]);
      }
      if (firstBookId !== null) {
        await useBooks.getState().refresh();
        await selectBook(firstBookId);
        const firstBook = useBooks.getState().books.find((book) => book.id === firstBookId);
        if (firstBook) {
          const tabState = useBookTabs.getState();
          const tab = tabState.openBook(firstBook.id, firstBook.title);
          tabState.setScreen(tab.id, "manuscript");
          setScreen("manuscript");
        }
      }
      const destinationSummary = [
        markdownImportDestinations.filter((destination) => destination.kind === "create").length ? `${markdownImportDestinations.filter((destination) => destination.kind === "create").length} created` : "",
        markdownImportDestinations.filter((destination) => destination.kind === "update").length ? `${markdownImportDestinations.filter((destination) => destination.kind === "update").length} updated` : "",
        markdownImportDestinations.filter((destination) => destination.kind === "insert").length ? `${markdownImportDestinations.filter((destination) => destination.kind === "insert").length} merged` : "",
      ].filter(Boolean).join(" · ");
      setImportPreview([]);
      notify("success", `${markdownImportPreview.length === 1 ? "Manuscript" : `${markdownImportPreview.length} manuscripts`} imported`, `${destinationSummary}. ${safetyCheckpointCount > 0
        ? `${safetyCheckpointCount} safety ${safetyCheckpointCount === 1 ? "checkpoint" : "checkpoints"} preserved previous sections. Unmatched existing sections were kept.`
        : "The detected sections are now in Books Studio. No existing section needed a checkpoint."}`);
    } catch (error) {
      notify("error", "Markdown import stopped", error instanceof Error ? error.message : String(error));
    } finally {
      setMarkdownImportBusy(false);
    }
  };
  const createBook = async (template: BookTemplateId, title: string, selectedSectionIds: string[]) => {
    if (creatingBook) return;
    setCreatingBook(true);
    try {
      await createNewBook(template, title, selectedSectionIds);
      setNewBookOpen(false);
      setScreen("manuscript");
    } catch (error) {
      notify("error", "Manuscript could not be created", String(error));
    } finally {
      setCreatingBook(false);
    }
  };
  const removeBook = (book: Book) => {
    const menuTrigger = document.querySelector<HTMLElement>(`[data-book-menu-trigger='${book.id}']`);
    confirmation.ask({
      title: `Delete “${book.title || "Untitled manuscript"}”?`,
      description: "Every section and all manuscript settings in this book will be permanently removed. This cannot be undone.",
      confirmLabel: "Delete manuscript",
      onConfirm: async () => {
        setDeletingBookId(book.id);
        try {
          await deleteBook(book.id);
          useBookTabs.getState().closeBookTabs(book.id);
          setEditorFocusMode(false);
          setScreen("library");
          notify("success", "Manuscript deleted", book.title || "Untitled manuscript");
        } finally {
          setDeletingBookId(null);
        }
      },
    }, menuTrigger);
  };
  const openBook = async (id: number) => {
    try {
      await selectBook(id);
      const book = books.find((item) => item.id === id);
      const tab = useBookTabs.getState().openBook(id, book?.title || "Untitled manuscript");
      setScreen(tab.screen === "library" ? "manuscript" : tab.screen);
    } catch (error) {
      notify("error", "Manuscript could not be opened", String(error));
    }
  };
  const openBookScreen = async (id: number, nextScreen: StudioScreen) => {
    if (nextScreen === "library") {
      useBookTabs.getState().openLibrary();
      return;
    }
    try {
      await selectBook(id);
      const book = books.find((item) => item.id === id);
      const state = useBookTabs.getState();
      const tab = state.openBook(id, book?.title || "Untitled manuscript");
      state.setScreen(tab.id, nextScreen);
      setScreen(nextScreen);
    } catch (error) {
      notify("error", "Manuscript could not be opened", String(error));
    }
  };
  const newChapter = async (kind: ChapterKind = "chapter", templateSection?: BookTemplateSection) => {
    if (selectedBookId !== null) {
      try {
        const chapterNumber = chapters.filter((chapter) => chapter.chapter_kind === "chapter").length + 1;
        const halfTitle = kind === "half_title";
        const halfTitleText = selectedBook?.title || "Untitled manuscript";
        const created = await createChapter(selectedBookId, templateSection?.title || (halfTitle ? halfTitleText : defaultChapterTitle(kind, chapterNumber)), kind, templateSection?.content ?? (halfTitle ? CANVAS_FREE_LAYOUT_MARKER : ""));
        if (halfTitle) await useBooks.getState().updateChapter(created.id, templateSection?.title || halfTitleText, templateSection?.content ?? CANVAS_FREE_LAYOUT_MARKER, kind, false, []);
        if (templateSection?.pageMaster) {
          const templateLayout = selectedBook ? layoutForBook(selectedBook) : null;
          if (templateLayout) {
            const pageLayout = sectionPageMasterLayout(templateLayout, templateSection.pageMaster);
            await useBooks.getState().updateChapterLayout(created.id, sectionLayoutOverrideJson(templateLayout, pageLayout));
          }
        }
        switchScreen("manuscript");
      } catch (error) {
        notify("error", "Section could not be created", String(error));
      }
    }
  };
  const openMatter = (focus: MatterFocus) => { setSettingsFocus(focus); switchScreen("settings"); };
  const openChapter = (id: number, destination?: ManuscriptDestination) => { setManuscriptLocation(destination && selectedBook ? { bookId: selectedBook.id, chapterId: id, destination } : undefined); selectChapter(id); setCommandOpen(false); setSettingsFocus(undefined); switchScreen("manuscript"); };
  const navigateSection = (direction: -1 | 1) => {
    if (!activeChapter) return;
    const index = orderedChapters.findIndex((chapter) => chapter.id === activeChapter.id);
    const next = orderedChapters[index + direction];
    if (next) openChapter(next.id);
  };
  const switchScreen = (next: StudioScreen) => {
    if (next === "manuscript" && !selectedBook) return;
    if (next !== "manuscript") setEditorFocusMode(false);
    setCommandOpen(false);
    setSettingsFocus(undefined);
    if (next === "library") {
      useBookTabs.getState().openLibrary();
      return;
    }
    setScreen(next);
    const state = useBookTabs.getState();
    const tab = state.tabs.find((item) => item.id === state.activeId);
    if (tab) state.setScreen(tab.id, next);
    else if (selectedBook) {
      const bookTab = state.openBook(selectedBook.id, selectedBook.title || "Untitled manuscript");
      state.setScreen(bookTab.id, next);
    }
  };

  const requestScreen = (next: StudioScreen) => {
    if (screen === "manuscript" && next !== "manuscript") {
      window.dispatchEvent(new CustomEvent("request-books-screen", { detail: next }));
      return;
    }
    switchScreen(next);
  };
  const requestBook = (bookId: number) => {
    if (screen === "manuscript") {
      window.dispatchEvent(new CustomEvent("request-books-book", { detail: bookId }));
      return;
    }
    void openBook(bookId);
  };
  const requestChapter = (chapterId: number, destination?: ManuscriptDestination) => {
    if (screen === "manuscript") {
      window.dispatchEvent(new CustomEvent("request-books-chapter", { detail: { chapterId, destination } }));
      return;
    }
    openChapter(chapterId, destination);
  };
  const openContents = () => {
    if (selectedBook) setContentsOpen(true);
  };
  const openEditorialAudit = () => {
    if (selectedBook) setEditorialAuditOpen(true);
  };
  const openChapterOpener = () => {
    if (selectedBook) setChapterOpenerOpen(true);
  };

  useEffect(() => {
    const requestWorkspace = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== "notes" || screen === "manuscript") return;
      useWorkspace.getState().setMode("notes");
    };
    window.addEventListener("request-books-workspace", requestWorkspace);
    return () => window.removeEventListener("request-books-workspace", requestWorkspace);
  }, [screen]);

  useEffect(() => {
    const requestNotesAction = (event: Event) => {
      const action = (event as CustomEvent<unknown>).detail;
      if (screen === "manuscript" || !isBooksNotesAction(action)) return;
      onNotesAction(action);
    };
    window.addEventListener("request-books-notes-action", requestNotesAction);
    return () => window.removeEventListener("request-books-notes-action", requestNotesAction);
  }, [onNotesAction, screen]);

  useEffect(() => {
    const openCommandPalette = () => setCommandOpen(true);
    const openBooksScreen = (event: Event) => {
      const next = (event as CustomEvent<StudioScreen>).detail;
      if (next !== "outline" && next !== "plan" && next !== "settings" && next !== "cover" && next !== "export" && next !== "import") return;
      requestScreen(next);
    };
    const openBooksContents = () => openContents();
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
        return;
      }
      if (selectedBookId === null || !(event.metaKey || event.ctrlKey) || event.altKey) return;
      const nextScreen = ({
        "1": "library",
        "2": "manuscript",
        "3": "outline",
        "4": "settings",
        "5": "export",
        "6": "cover",
        "7": "plan",
        "8": "import",
      } as Record<string, StudioScreen>)[event.key];
      if (!nextScreen) return;
      event.preventDefault();
      requestScreen(nextScreen);
    };
    window.addEventListener("open-books-palette", openCommandPalette);
    window.addEventListener("open-books-screen", openBooksScreen);
    window.addEventListener("open-books-toc", openBooksContents);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("open-books-palette", openCommandPalette);
      window.removeEventListener("open-books-screen", openBooksScreen);
      window.removeEventListener("open-books-toc", openBooksContents);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [screen, selectedBookId, selectedBook]);

  if (!loaded) return <div className="books-loading" role="status"><div className="spinner" /><strong>Opening Books Studio</strong><span>Preparing your local manuscript library…</span></div>;
  if (loadError) return <div className="books-loading books-load-error" role="alert"><BookOpen size={26} /><strong>Books Studio could not open</strong><span>{loadError}</span><button className="books-primary-action" onClick={() => void init()}>Try again</button></div>;
  return (
    <div className={`books-studio ${sidebarCollapsed || sidebarAutoCollapsed ? "sidebar-collapsed" : ""} ${editorFocusMode ? "editor-focus-mode" : ""}`}>
      <aside className="books-sidebar">
        <div className="books-sidebar-workspace"><WorkspaceSwitcher /></div>
        <button className="books-new-button" onClick={() => void newBook()} disabled={creatingBook}><Plus size={15} /> {creatingBook ? "Creating…" : "New manuscript"}</button>
        <ScreenNav screen={screen} hasBook={Boolean(selectedBook)} onChange={requestScreen} />
        <div className="books-sidebar-divider" />
        <div className="books-shelf-heading">
          <button className="books-shelf-toggle" onClick={() => setShelfOpen((open) => !open)} aria-expanded={shelfOpen} title={shelfOpen ? "Collapse shelf" : "Expand shelf"}><span>Your shelf</span>{shelfOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}</button>
          <button className="books-shelf-add" onClick={() => void newBook()} title="New manuscript" aria-label="New manuscript" disabled={creatingBook}><Plus size={13} /></button>
        </div>
         {shelfOpen && <div className="books-sidebar-books">{books.map((book) => <button key={book.id} className={`books-sidebar-book ${book.id === selectedBookId ? "active" : ""}`} onClick={() => requestBook(book.id)}><span>{book.title || "Untitled manuscript"}</span></button>)}{books.length === 0 && <span className="books-no-books">No manuscripts yet</span>}</div>}
         {selectedBook && <SectionsRail book={selectedBook} chapters={chapters} activeChapterId={activeChapterId} onSelect={requestChapter} onNewChapter={(kind, templateSection) => void newChapter(kind, templateSection)} onOpenContents={openContents} />}
       </aside>
       <main className="books-main">
         {screen !== "manuscript" && screen !== "cover" && <div className="books-main-header"><div className="books-breadcrumb"><button onClick={() => switchScreen("library")}>Books Studio</button>{selectedBook && <><ChevronRight size={13} /><strong>{selectedBook.title || "Untitled manuscript"}</strong></>}</div>{selectedBook && <div className="books-header-actions"><span className={`book-status-pill ${selectedBook.status}`}>{selectedBook.status.replace("revising", "in revision")}</span><button className="books-header-icon" onClick={() => switchScreen("settings")} title="Book settings" aria-label="Book settings"><Settings2 size={15} /></button></div>}</div>}
            {!selectedBook && screen !== "library" && screen !== "import" ? <div className="books-no-selection"><ArrowLeft size={20} /><h2>Choose a manuscript first.</h2><button className="books-primary-action" onClick={() => switchScreen("library")}>Back to library</button></div>
              : screen === "library" ? <LibraryScreen books={books} selectedBookId={selectedBookId} creating={creatingBook} deletingBookId={deletingBookId} onNew={() => void newBook()} onOpenMarkdownImport={() => openMarkdownImport()} onOpen={(id) => void openBook(id)} onOpenScreen={(id, next) => void openBookScreen(id, next)} onDelete={(book) => void removeBook(book)} onBatchExport={(ids, format) => runBookBatchExport(books, ids, format)} />
              : screen === "import" ? <ImportScreen books={books} notes={notesForImport} preview={markdownImportPreview} destinations={markdownImportDestinations} busy={markdownImportBusy} onChooseFile={(format) => void chooseMarkdownFile(format)} onChooseFolder={() => void chooseMultipleBookFolder()} onChooseNotes={chooseNotes} onDestinationChange={(index, destination) => setMarkdownImportDestinations((current) => current.map((item, itemIndex) => itemIndex === index ? destination : item))} onLoadComparison={loadImportComparison} onClear={() => setImportPreview([])} onImport={() => void importMarkdownBooks()} />
              : selectedBook && screen === "manuscript" ? <ManuscriptScreen book={selectedBook} chapters={orderedChapters} activeChapter={activeChapter} focusMode={editorFocusMode} onFocusModeChange={setEditorFocusMode} onOpenOutline={() => switchScreen("outline")} onOpenSettings={() => switchScreen("settings")} onOpenScreen={switchScreen} onOpenBook={(id) => void openBook(id)} onNotesAction={onNotesAction} onNewChapter={() => void newChapter()} onNavigateSection={navigateSection} onOpenChapter={openChapter} location={manuscriptLocation} onLocationHandled={() => setManuscriptLocation(undefined)} onOpenPlan={() => switchScreen("plan")} onOpenExport={() => switchScreen("export")} onOpenContents={openContents} />
              : selectedBook && screen === "cover" ? <CoverScreen book={selectedBook} chapters={orderedChapters} onOpenChapter={openChapter} onNavigate={switchScreen} />
              : selectedBook && screen === "outline" ? <OutlineScreen book={selectedBook} chapters={chapters} onNewChapter={(kind) => void newChapter(kind)} onOpenMatter={openMatter} onOpenChapter={openChapter} onOpenContents={openContents} onOpenEditorialAudit={openEditorialAudit} onOpenChapterOpener={openChapterOpener} />
              : selectedBook && screen === "plan" ? <PlanScreen book={selectedBook} chapters={chapters} activeChapterId={activeChapterId} onNewChapter={() => void newChapter()} onOpenChapter={openChapter} onOpenEditorialAudit={openEditorialAudit} />
              : selectedBook && screen === "settings" ? <SettingsScreen book={selectedBook} chapters={chapters} focus={settingsFocus} />
              : selectedBook ? <ExportScreen key={selectedBook.id} book={selectedBook} chapters={chapters} onNavigate={switchScreen} onOpenChapter={openChapter} />
              : null}
          </main>
          {selectedBook && screen !== "export" && screen !== "import" && <PrintBook book={selectedBook} chapters={chapters} toc={selectedToc} />}
           <BooksCommandPalette open={commandOpen} bookTitle={selectedBook ? (selectedBook.title || "Untitled manuscript") : undefined} chapters={orderedChapters} onClose={() => setCommandOpen(false)} onNavigate={requestScreen} onNewChapter={(kind) => void newChapter(kind)} onOpenChapter={requestChapter} onOpenContents={openContents} />
           <NewManuscriptDialog open={newBookOpen} creating={creatingBook} onClose={() => setNewBookOpen(false)} onCreate={(template, title, selectedSectionIds) => void createBook(template, title, selectedSectionIds)} />
           {selectedBook && <BooksContentsModal book={selectedBook} chapters={chapters} open={contentsOpen} onClose={() => setContentsOpen(false)} onOpenOutline={() => { setContentsOpen(false); switchScreen("outline"); }} onOpenChapter={(id) => { setContentsOpen(false); openChapter(id); }} />}
           {selectedBook && <BooksEditorialAuditModal book={selectedBook} chapters={chapters} open={editorialAuditOpen} onClose={() => setEditorialAuditOpen(false)} onOpenChapter={(id) => { setEditorialAuditOpen(false); openChapter(id); }} />}
           {selectedBook && <BooksChapterOpenerModal book={selectedBook} chapters={chapters} open={chapterOpenerOpen} onClose={() => setChapterOpenerOpen(false)} />}
           {confirmation.dialog}
     </div>
  );
}
