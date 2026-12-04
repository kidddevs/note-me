import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Quote, Sparkles, X } from "lucide-react";
import type { Book, Chapter } from "../lib/types";
import { applyChapterOpenerStyle, chapterHasOpeningQuote, DEFAULT_CHAPTER_OPENER, ensureChapterOpenerStyles, setChapterOpener } from "../lib/bookChapterOpener";
import { bookInputFromBook, chapterGroup, wordCount } from "../lib/bookPublishing";
import { api } from "../lib/api";
import { layoutForBook, serializeBookLayout } from "../lib/bookLayout";
import { orderBookChapters } from "../lib/bookToc";
import { useBooks } from "../store/books";
import { notify } from "../store/toast";

export function BooksChapterOpenerModal({ book, chapters, open, onClose }: { book: Book; chapters: Chapter[]; open: boolean; onClose: () => void }) {
  const updateBook = useBooks((state) => state.updateBook);
  const updateChapter = useBooks((state) => state.updateChapter);
  const updateChapterLayout = useBooks((state) => state.updateChapterLayout);
  const candidates = useMemo(() => orderBookChapters(chapters).filter((chapter) => chapterGroup(chapter.chapter_kind) === "story"), [chapters]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [dropCapLines, setDropCapLines] = useState<2 | 3 | 4 | 5>(DEFAULT_CHAPTER_OPENER.dropCapLines);
  const [titleAlign, setTitleAlign] = useState<"left" | "center">(DEFAULT_CHAPTER_OPENER.titleAlign);
  const [showLabel, setShowLabel] = useState(DEFAULT_CHAPTER_OPENER.showLabel);
  const [showOrnament, setShowOrnament] = useState(DEFAULT_CHAPTER_OPENER.showOrnament);
  const [quoteExpected, setQuoteExpected] = useState(DEFAULT_CHAPTER_OPENER.quoteExpected);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelectedIds(candidates.map((chapter) => chapter.id));
    setDropCapLines(DEFAULT_CHAPTER_OPENER.dropCapLines); setTitleAlign(DEFAULT_CHAPTER_OPENER.titleAlign); setShowLabel(DEFAULT_CHAPTER_OPENER.showLabel); setShowOrnament(DEFAULT_CHAPTER_OPENER.showOrnament); setQuoteExpected(DEFAULT_CHAPTER_OPENER.quoteExpected);
  }, [book.id, candidates, open]);

  const selected = candidates.filter((chapter) => selectedIds.includes(chapter.id));
  const missingQuotes = selected.filter((chapter) => !chapterHasOpeningQuote(chapter));
  const toggle = (id: number) => setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);

  const apply = async () => {
    if (busy || selected.length === 0) return;
    setBusy(true);
    try {
      const layout = ensureChapterOpenerStyles(layoutForBook(book));
      await updateBook(book.id, bookInputFromBook(book, serializeBookLayout(layout)));
      const config = { ...DEFAULT_CHAPTER_OPENER, enabled: true, titleAlign, showLabel, showOrnament, quoteExpected, dropCapLines, styleId: `chapter-opener-${dropCapLines}` as string };
      let changedContent = 0;
      for (const chapter of selected) {
        const styled = applyChapterOpenerStyle(chapter.content, config.styleId);
        if (styled.changed) {
          await api.createChapterSnapshot(chapter.id, { title: chapter.title || "Untitled section", content: chapter.content, reason: "safety", wordCount: wordCount(chapter.content) });
          await updateChapter(chapter.id, chapter.title, styled.content, chapter.chapter_kind, chapter.toc_include, chapter.toc_heading_exclusions ?? []);
          changedContent += 1;
        }
        await updateChapterLayout(chapter.id, setChapterOpener(chapter.layout_json, config));
      }
      notify("success", "Chapter opener applied", `${selected.length} ${selected.length === 1 ? "section" : "sections"} styled${changedContent ? ` · ${changedContent} drop caps added` : ""}.`);
      onClose();
    } catch (reason) {
      notify("error", "Chapter opener could not be applied", reason instanceof Error ? reason.message : String(reason));
    } finally { setBusy(false); }
  };

  if (!open) return null;
  return <div className="modal-overlay books-opener-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <section className="books-opener-dialog" role="dialog" aria-modal="true" aria-labelledby="books-opener-title">
      <header className="books-opener-head"><div><span className="books-eyebrow"><Sparkles size={13} /> Chapter opener</span><h2 id="books-opener-title">Give the first page a rhythm.</h2><p>Apply a reusable opening treatment without replacing prose or existing quotes. Each changed section receives a safety checkpoint.</p></div><button className="books-new-close" onClick={onClose} disabled={busy} aria-label="Close chapter opener"><X size={15} /></button></header>
      <div className="books-opener-body"><div className="books-opener-controls"><div className="books-opener-control-group"><span className="books-opener-label">Opening treatment</span><label><input type="checkbox" checked={showLabel} onChange={(event) => setShowLabel(event.target.checked)} disabled={busy} /><span>Centered section label</span></label><label><input type="checkbox" checked={showOrnament} onChange={(event) => setShowOrnament(event.target.checked)} disabled={busy} /><span>Ornament below title</span></label><label><input type="checkbox" checked={quoteExpected} onChange={(event) => setQuoteExpected(event.target.checked)} disabled={busy} /><span>Track opening quote coverage</span></label></div><div className="books-opener-control-group"><span className="books-opener-label">Title alignment</span><div className="books-opener-segmented" role="group" aria-label="Chapter title alignment"><button type="button" className={titleAlign === "left" ? "active" : ""} onClick={() => setTitleAlign("left")} disabled={busy}>Left</button><button type="button" className={titleAlign === "center" ? "active" : ""} onClick={() => setTitleAlign("center")} disabled={busy}>Center</button></div><label className="books-opener-select"><span>Drop-cap height</span><select value={dropCapLines} onChange={(event) => setDropCapLines(Number(event.target.value) as typeof dropCapLines)} disabled={busy}>{[2, 3, 4, 5].map((lines) => <option key={lines} value={lines}>{lines} lines</option>)}</select></label></div></div><div className="books-opener-selection"><div className="books-opener-selection-head"><div><strong>Apply to sections</strong><small>{selected.length} of {candidates.length} story sections selected</small></div><div><button type="button" onClick={() => setSelectedIds(candidates.map((chapter) => chapter.id))} disabled={busy}><ChevronUp size={12} /> All</button><button type="button" onClick={() => setSelectedIds([])} disabled={busy}><ChevronDown size={12} /> None</button></div></div><div className="books-opener-section-list">{candidates.map((chapter) => { const selectedState = selectedIds.includes(chapter.id); const hasQuote = chapterHasOpeningQuote(chapter); return <label key={chapter.id} className={`books-opener-section ${selectedState ? "selected" : ""}`}><input type="checkbox" checked={selectedState} onChange={() => toggle(chapter.id)} disabled={busy} /><span><strong>{chapter.title || "Untitled section"}</strong><small>{chapter.chapter_kind.replace(/_/g, " ")} · {hasQuote ? "Opening quote found" : quoteExpected ? "No opening quote found" : "Quote not tracked"}</small></span>{hasQuote ? <Quote size={13} /> : <span className="books-opener-no-quote">—</span>}</label>; })}</div></div></div>
      <footer className="books-opener-foot"><span>{quoteExpected && missingQuotes.length ? `${missingQuotes.length} selected ${missingQuotes.length === 1 ? "section is" : "sections are"} missing an opening quote.` : "Existing quotes and exceptions stay untouched."}</span><div><button className="books-new-cancel" onClick={onClose} disabled={busy}>Cancel</button><button className="books-primary-action" onClick={() => void apply()} disabled={busy || selected.length === 0}>{busy ? "Applying…" : `Apply to ${selected.length || "selected"}`}</button></div></footer>
    </section>
  </div>;
}

