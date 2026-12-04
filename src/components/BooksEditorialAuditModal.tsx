import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, Eye, EyeOff, FileText, Trash2, X } from "lucide-react";
import type { Book, Chapter } from "../lib/types";
import { scanEditorialFindings, type EditorialAuditFinding } from "../lib/bookEditorialAudit";
import { api } from "../lib/api";
import { wordCount } from "../lib/bookPublishing";
import { useBooks } from "../store/books";
import { notify } from "../store/toast";

function kindLabel(kind: EditorialAuditFinding["kind"]) {
  return kind === "hidden-note" ? "Hidden annotation" : kind === "suspicious-heading" ? "Suspicious heading" : "Reader-visible marker";
}

export function BooksEditorialAuditModal({ book, chapters, open, onClose, onOpenChapter }: { book: Book; chapters: Chapter[]; open: boolean; onClose: () => void; onOpenChapter?: (id: number) => void }) {
  const updateChapter = useBooks((state) => state.updateChapter);
  const [filter, setFilter] = useState<"all" | "hidden" | "visible">("all");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const findings = useMemo(() => scanEditorialFindings(book, chapters), [book, chapters]);
  const filtered = findings.filter((finding) => filter === "all" || (filter === "hidden" ? !finding.readerVisible : finding.readerVisible));
  const hiddenCount = findings.filter((finding) => !finding.readerVisible).length;
  const visibleCount = findings.length - hiddenCount;

  useEffect(() => {
    if (!open) return;
    setFilter("all"); setConfirmId(null);
    requestAnimationFrame(() => dialogRef.current?.querySelector<HTMLElement>("button, select")?.focus());
  }, [open]);

  const removeHiddenMarker = async (finding: EditorialAuditFinding) => {
    if (!finding.chapterId || finding.readerVisible || busyId) return;
    const chapter = chapters.find((item) => item.id === finding.chapterId);
    if (!chapter) return;
    setBusyId(finding.id);
    try {
      await api.createChapterSnapshot(chapter.id, { title: chapter.title || "Untitled section", content: chapter.content, reason: "safety", wordCount: wordCount(chapter.content) });
      const nextContent = `${chapter.content.slice(0, finding.start)}${chapter.content.slice(finding.end)}`;
      await updateChapter(chapter.id, chapter.title, nextContent, chapter.chapter_kind, chapter.toc_include, chapter.toc_heading_exclusions ?? []);
      setConfirmId(null);
      notify("success", "Hidden annotation removed", "A safety checkpoint was saved in section history.");
    } catch (reason) {
      notify("error", "Annotation could not be removed", reason instanceof Error ? reason.message : String(reason));
    } finally { setBusyId(null); }
  };

  if (!open) return null;
  return <div className="modal-overlay books-editorial-audit-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={dialogRef} className="books-editorial-audit-dialog" role="dialog" aria-modal="true" aria-labelledby="books-editorial-audit-title">
      <header className="books-editorial-audit-head"><div><span className="books-eyebrow"><FileText size={13} /> Editorial audit</span><h2 id="books-editorial-audit-title">Review the reader-facing manuscript.</h2><p>NoteMe reports hidden annotations and suspicious reader-visible markers. Nothing is rewritten until you choose a section or confirm a cleanup.</p></div><button className="books-new-close" onClick={onClose} aria-label="Close editorial audit"><X size={15} /></button></header>
      <div className="books-editorial-audit-toolbar"><div className="books-editorial-audit-counts"><span><strong>{findings.length}</strong> findings</span><span><EyeOff size={12} /> {hiddenCount} hidden</span><span><Eye size={12} /> {visibleCount} visible</span></div><select aria-label="Filter editorial findings" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}><option value="all">All findings</option><option value="hidden">Hidden annotations</option><option value="visible">Reader-visible review</option></select></div>
      {filtered.length === 0 ? <div className="books-editorial-audit-empty"><Check size={22} /><strong>No findings in this view.</strong><span>The audit leaves authored prose unchanged and will report again after your next edit.</span></div> : <div className="books-editorial-audit-list">{filtered.map((finding) => <article key={finding.id} className={`books-editorial-finding ${finding.readerVisible ? "visible" : "hidden"}`}><div className="books-editorial-finding-icon">{finding.readerVisible ? <AlertTriangle size={15} /> : <EyeOff size={15} />}</div><div className="books-editorial-finding-copy"><div className="books-editorial-finding-top"><strong>{kindLabel(finding.kind)}</strong><span>{finding.sectionTitle} · {finding.location}</span></div><code>{finding.excerpt || "Empty annotation"}</code><p>{finding.suggestion}</p><div className="books-editorial-finding-actions">{finding.chapterId !== undefined && <button type="button" onClick={() => { onClose(); onOpenChapter?.(finding.chapterId!); }}>Open section</button>}{finding.kind === "hidden-note" && finding.chapterId !== undefined && (confirmId === finding.id ? <><span className="books-editorial-confirm">Remove this exact hidden marker?</span><button type="button" className="danger" onClick={() => void removeHiddenMarker(finding)} disabled={busyId === finding.id}>{busyId === finding.id ? "Removing…" : "Confirm removal"}</button><button type="button" onClick={() => setConfirmId(null)} disabled={busyId === finding.id}>Keep it</button></> : <button type="button" onClick={() => setConfirmId(finding.id)}><Trash2 size={12} /> Remove hidden marker</button>)}</div></div></article>)}</div>}
      <footer className="books-editorial-audit-foot"><span><Check size={12} /> Cleanup creates a recoverable section checkpoint.</span><button type="button" className="books-primary-action" onClick={onClose}>Done reviewing</button></footer>
    </section>
  </div>;
}

