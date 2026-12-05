import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, Eye, EyeOff, LayoutList, ListTree, X } from "lucide-react";
import type { Book, Chapter } from "../lib/types";
import { backMatterSections, buildBookToc, frontMatterSections, orderBookChapters, type TocEntry } from "../lib/bookToc";
import { bookInputFromBook, tocTitle } from "../lib/bookPublishing";
import { useBooks } from "../store/books";
import { notify } from "../store/toast";
import { layoutForBook, serializeBookLayout, type BookLayout } from "../lib/bookLayout";

interface ContentsDraft {
  placement: BookLayout["contents"]["placement"];
  pageNumbers: boolean;
  enabled: boolean;
  title: string;
  depth: number;
  includeFrontMatter: boolean;
  includeBackMatter: boolean;
}

function draftForBook(book: Book): ContentsDraft {
  return {
    ...layoutForBook(book).contents,
    enabled: book.toc_enabled,
    title: book.toc_title,
    depth: Math.max(0, Math.min(6, book.toc_depth ?? 3)),
    includeFrontMatter: book.toc_include_front_matter,
    includeBackMatter: book.toc_include_back_matter,
  };
}

function visibleEntries(entries: TocEntry[]) {
  return entries.filter((entry) => entry.included !== false);
}

function focusableElements(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex='-1'])"));
}

export function BooksContentsModal({ book, chapters, open, onClose, onOpenOutline, onOpenChapter, onAddContents }: {
  book: Book;
  chapters: Chapter[];
  open: boolean;
  onClose: () => void;
  onOpenOutline?: () => void;
  onOpenChapter?: (id: number) => void;
  onAddContents?: () => Promise<void>;
}) {
  const updateBook = useBooks((state) => state.updateBook);
  const updateChapter = useBooks((state) => state.updateChapter);
  const [draft, setDraft] = useState<ContentsDraft>(() => draftForBook(book));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLElement | null>(null);
  const firstControlRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;
    setDraft(draftForBook(book));
    setError("");
    closeRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    requestAnimationFrame(() => firstControlRef.current?.focus());
    return () => { requestAnimationFrame(() => { closeRef.current?.focus(); }); };
  }, [book.id, open]);

  const previewBook = useMemo(() => ({
    ...book,
    layout_json: serializeBookLayout({ ...layoutForBook(book), contents: { placement: draft.placement, pageNumbers: draft.pageNumbers } }),
    toc_enabled: draft.enabled,
    toc_title: draft.title,
    toc_depth: draft.depth,
    toc_include_front_matter: draft.includeFrontMatter,
    toc_include_back_matter: draft.includeBackMatter,
  }), [book, draft]);
  const entries = useMemo(() => buildBookToc(previewBook, chapters, { includeExcludedHeadings: true }), [chapters, previewBook]);
  const sectionAudit = useMemo(() => {
    const rows: Array<{ id: string; label: string; kind: "matter" | "section"; chapterId?: number; included: boolean; detail: string }> = [];
    for (const section of frontMatterSections(previewBook, chapters)) rows.push({ id: `matter:${section.key}`, label: section.title, kind: "matter", included: draft.enabled && draft.includeFrontMatter, detail: "Opening matter" });
    for (const chapter of orderBookChapters(chapters)) {
      if (chapter.chapter_kind === "contents_page") continue;
      rows.push({ id: `chapter:${chapter.id}`, label: chapter.title || "Untitled section", kind: "section", chapterId: chapter.id, included: draft.enabled && chapter.toc_include !== false, detail: "Section" });
    }
    for (const section of backMatterSections(previewBook, chapters)) rows.push({ id: `matter:${section.key}`, label: section.title, kind: "matter", included: draft.enabled && draft.includeBackMatter, detail: "Closing matter" });
    return rows;
  }, [chapters, draft]);
  const visibleCount = visibleEntries(entries).length;
  const estimatedPages = Math.max(1, Math.ceil(Math.max(1, visibleCount) / 28));
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftForBook(book));

  const save = async (close = true) => {
    if (saving) return false;
    setSaving(true);
    setError("");
    try {
      await updateBook(book.id, {
        ...bookInputFromBook(book),
        layoutJson: previewBook.layout_json,
        tocEnabled: draft.enabled,
        tocTitle: draft.title.trim() || "Contents",
        tocDepth: draft.depth,
        tocIncludeFrontMatter: draft.includeFrontMatter,
        tocIncludeBackMatter: draft.includeBackMatter,
      });
      notify("success", "Contents updated", `${visibleCount} visible ${visibleCount === 1 ? "entry" : "entries"}`);
      if (close) onClose();
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const toggleHeading = async (entry: TocEntry) => {
    if (entry.chapterId === undefined || entry.headingKey === undefined) return;
    const chapter = chapters.find((item) => item.id === entry.chapterId);
    if (!chapter) return;
    const exclusions = new Set(chapter.toc_heading_exclusions ?? []);
    if (exclusions.has(entry.headingKey)) exclusions.delete(entry.headingKey);
    else exclusions.add(entry.headingKey);
    try {
      await updateChapter(chapter.id, chapter.title, chapter.content, chapter.chapter_kind, chapter.toc_include, Array.from(exclusions).sort());
    } catch (reason) {
      notify("error", "Heading visibility could not be saved", reason instanceof Error ? reason.message : String(reason));
    }
  };

  const toggleSection = async (row: (typeof sectionAudit)[number]) => {
    if (row.chapterId === undefined) {
      setDraft((current) => row.detail === "Opening matter" ? { ...current, includeFrontMatter: !current.includeFrontMatter } : { ...current, includeBackMatter: !current.includeBackMatter });
      return;
    }
    const chapter = chapters.find((item) => item.id === row.chapterId);
    if (!chapter) return;
    try {
      await updateChapter(chapter.id, chapter.title, chapter.content, chapter.chapter_kind, !row.included, chapter.toc_heading_exclusions ?? []);
      notify("success", row.included ? "Section hidden from contents" : "Section included in contents", chapter.title || "Untitled section");
    } catch (reason) {
      notify("error", "Section visibility could not be saved", reason instanceof Error ? reason.message : String(reason));
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      if (!saving) onClose();
      return;
    }
    if (event.key !== "Tab" || !dialogRef.current) return;
    const focusable = focusableElements(dialogRef.current);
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

  if (!open) return null;

  return (
    <div className="modal-overlay books-contents-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <section ref={dialogRef} className="books-contents-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} aria-busy={saving} onKeyDown={onKeyDown}>
        <header className="books-contents-head">
          <div>
            <span className="books-eyebrow"><LayoutList size={13} /> Generated contents</span>
            <h2 id={titleId}>Shape the reader’s map.</h2>
            <p id={descriptionId}>NoteMe rebuilds this map from section titles and Markdown headings. Long contents flow across as many pages as the export needs.</p>
          </div>
          <button className="books-new-close" onClick={onClose} disabled={saving} aria-label="Close contents settings"><X size={15} /></button>
        </header>
        <div className="books-contents-body">
          <div className="books-contents-settings">
            <label className="books-contents-toggle">
              <input ref={firstControlRef} type="checkbox" checked={draft.enabled} onChange={(event) => setDraft((current) => ({ ...current, enabled: event.target.checked }))} />
              <span><strong>Generate a contents page</strong><small>Use the same map in Outline, print, HTML, EPUB, Word and Markdown.</small></span>
              <span className={`books-contents-switch ${draft.enabled ? "on" : ""}`} aria-hidden="true"><span /></span>
            </label>
            <div className="books-contents-field-grid">
              <label><span>Contents title</span><input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Contents" /></label>
              <label><span>Heading depth</span><select value={draft.depth} onChange={(event) => setDraft((current) => ({ ...current, depth: Number(event.target.value) }))}>{[0, 1, 2, 3, 4, 5, 6].map((depth) => <option key={depth} value={depth}>{depth === 0 ? "Section titles only" : `H1–H${depth}`}</option>)}</select></label>
            </div>
            <label className="books-contents-placement"><span>Place contents</span><select value={draft.placement} onChange={(event) => setDraft((current) => ({ ...current, placement: event.target.value as ContentsDraft["placement"] }))}><option value="section">At the Contents section</option><option value="after-title">After the title page</option><option value="before-story">Before the main text</option></select><small>{draft.placement === "section" ? chapters.some((chapter) => chapter.chapter_kind === "contents_page") ? "Move the Contents section in the section rail to choose its place among your opening pages." : "No Contents section exists yet. The generated map will appear before the main text." : "This placement applies to every export and the page plan. A Contents marker will not create a second copy."}</small></label>
            {onAddContents && <button className="books-contents-outline-link" disabled={saving} onClick={() => { void (async () => { if (!await save(false)) return; try { await onAddContents(); onClose(); } catch (reason) { setError(String(reason)); } })(); }}><LayoutList size={14} /> {chapters.some((chapter) => chapter.chapter_kind === "contents_page") ? "Open contents in manuscript" : "Add contents section to manuscript"}</button>}
            <label className="books-contents-toggle"><input type="checkbox" checked={draft.pageNumbers} onChange={(event) => setDraft((current) => ({ ...current, pageNumbers: event.target.checked }))} /><span><strong>Show page references</strong><small>Use manuscript folios in fixed-page previews. Word resolves page references in the document; EPUB remains linked and reflowable.</small></span></label>
            <div className="books-contents-checks">
              <label><input type="checkbox" checked={draft.includeFrontMatter} onChange={(event) => setDraft((current) => ({ ...current, includeFrontMatter: event.target.checked }))} /><span>Include authored opening matter</span></label>
              <label><input type="checkbox" checked={draft.includeBackMatter} onChange={(event) => setDraft((current) => ({ ...current, includeBackMatter: event.target.checked }))} /><span>Include authored closing matter</span></label>
            </div>
            <div className="books-contents-stat"><span><ListTree size={13} /> {draft.enabled ? `${visibleCount} visible of ${entries.length}` : "Contents page off"}</span><strong>{draft.enabled ? `about ${estimatedPages} ${estimatedPages === 1 ? "page" : "pages"}` : "Preview disabled"}</strong></div>
            <section className="books-contents-audit" aria-labelledby="books-contents-audit-title">
              <div className="books-contents-audit-head"><div><strong id="books-contents-audit-title">Section inclusion</strong><small>Every reader-facing section, before heading-level curation.</small></div><span>{sectionAudit.filter((row) => row.included).length}/{sectionAudit.length}</span></div>
              <div className="books-contents-audit-list">{sectionAudit.map((row) => <div key={row.id} className={`books-contents-audit-row ${row.included ? "included" : "excluded"}`}><button type="button" className="books-contents-audit-label" onClick={() => row.chapterId !== undefined && onOpenChapter?.(row.chapterId)} disabled={row.chapterId === undefined}><span>{row.label}</span><small>{row.detail}</small></button><button type="button" className="books-contents-audit-toggle" onClick={() => void toggleSection(row)} aria-pressed={row.included} aria-label={`${row.included ? "Exclude" : "Include"} ${row.label}`} title={row.included ? "Exclude from contents" : "Include in contents"}>{row.included ? <Eye size={13} /> : <EyeOff size={13} />}</button></div>)}</div>
            </section>
            {onOpenOutline && <button className="books-contents-outline-link" onClick={() => { onClose(); onOpenOutline(); }}><ListTree size={13} /> Curate headings in Outline</button>}
          </div>
          <section className="books-contents-preview" aria-label="Contents preview">
            <div className="books-contents-preview-head"><div><span>Live preview</span><strong>{draft.title.trim() || "Contents"}</strong></div><small>{tocTitle(previewBook)}</small></div>
            {!draft.enabled ? <div className="books-contents-empty"><EyeOff size={18} /><strong>Generated contents is off.</strong><span>Turn it on to preview the reader-facing map.</span></div> : entries.length === 0 ? <div className="books-contents-empty"><ListTree size={18} /><strong>No entries yet.</strong><span>Add sections or H1–H{draft.depth || 1} headings to start the map.</span></div> : <div className="books-contents-entry-list">{entries.map((entry) => <ContentsEntry key={entry.id} entry={entry} onToggle={toggleHeading} onOpenChapter={onOpenChapter} />)}</div>}
            <p className="books-contents-note"><Check size={12} /> Section eye controls live in the left rail. Heading eye controls here affect only this map.</p>
          </section>
        </div>
        {error && <p className="books-contents-error" role="alert">{error}</p>}
        <footer className="books-contents-foot">
          <span>{dirty ? "Unsaved contents preferences" : "Saved to this manuscript"}</span>
          <div><button className="books-new-cancel" onClick={onClose} disabled={saving}>Cancel</button><button className="books-primary-action" onClick={() => void save()} disabled={saving || !dirty}>{saving ? "Updating…" : "Update contents"}</button></div>
        </footer>
      </section>
    </div>
  );
}

function ContentsEntry({ entry, onToggle, onOpenChapter }: { entry: TocEntry; onToggle: (entry: TocEntry) => void; onOpenChapter?: (id: number) => void }) {
  const hidden = entry.included === false;
  return <div className={`books-contents-entry ${hidden ? "hidden" : ""}`} style={{ paddingLeft: `${Math.max(0, entry.level - 1) * 14}px` }}>
    <button className="books-contents-entry-label" onClick={() => entry.chapterId !== undefined && onOpenChapter?.(entry.chapterId)} disabled={entry.chapterId === undefined}>
      <span>{entry.label}</span><small>{entry.source === "heading" ? `H${entry.headingLevel}` : entry.source === "matter" ? "Matter" : "Section"}</small>
    </button>
    {entry.source === "heading" && <button className="books-contents-entry-toggle" onClick={() => onToggle(entry)} aria-label={hidden ? `Include ${entry.label} in contents` : `Hide ${entry.label} from contents`} aria-pressed={!hidden} title={hidden ? "Include heading" : "Hide heading"}>{hidden ? <EyeOff size={13} /> : <Eye size={13} />}</button>}
  </div>;
}
