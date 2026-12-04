import { Check, History, ShieldCheck, Trash2, X } from "lucide-react";

export interface EmptyObjectCandidate {
  key: string;
  chapterId: number;
  chapterTitle: string;
  objectNumber: number;
  preview: string;
}

interface BooksEmptyObjectsDialogProps {
  candidates: EmptyObjectCandidate[];
  selectedKeys: string[];
  activeChapterId: number;
  busy: boolean;
  onToggle: (key: string) => void;
  onSelectAll: () => void;
  onClear: () => void;
  onRemove: () => void;
  onOpenHistory: () => void;
  onClose: () => void;
}

export function BooksEmptyObjectsDialog({ candidates, selectedKeys, activeChapterId, busy, onToggle, onSelectAll, onClear, onRemove, onOpenHistory, onClose }: BooksEmptyObjectsDialogProps) {
  const selected = new Set(selectedKeys);
  const activeSelected = candidates.some((candidate) => candidate.chapterId === activeChapterId && selected.has(candidate.key));
  return (
    <div className="books-empty-objects-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="books-empty-objects-dialog" role="dialog" aria-modal="true" aria-labelledby="books-empty-objects-title" aria-busy={busy}>
        <header className="books-empty-objects-header">
          <div><span className="books-eyebrow"><Trash2 size={13} /> Manuscript cleanup</span><h2 id="books-empty-objects-title">Review empty objects</h2><p>Only empty text frames are listed. Non-empty prose, artwork, tables, charts, and callouts stay out of this cleanup.</p></div>
          <button type="button" className="books-history-close" onClick={onClose} disabled={busy} aria-label="Close empty object review"><X size={15} /></button>
        </header>
        <div className="books-empty-objects-summary"><ShieldCheck size={14} /><span>{candidates.length} empty {candidates.length === 1 ? "object" : "objects"} across this manuscript · {selectedKeys.length} selected</span><div><button type="button" onClick={onSelectAll} disabled={busy || selectedKeys.length === candidates.length}>Select all</button><button type="button" onClick={onClear} disabled={busy || selectedKeys.length === 0}>Clear</button></div></div>
        <div className="books-empty-objects-list" role="list" aria-label="Empty manuscript objects">
          {candidates.map((candidate) => <label key={candidate.key} className={`books-empty-object-row ${selected.has(candidate.key) ? "selected" : ""}`}><input type="checkbox" checked={selected.has(candidate.key)} onChange={() => onToggle(candidate.key)} disabled={busy} /><span className="books-empty-object-check" aria-hidden="true"><Check size={11} /></span><span className="books-empty-object-copy"><strong>{candidate.chapterTitle || "Untitled section"}<small>Object {candidate.objectNumber}</small></strong><span>{candidate.preview}</span></span></label>)}
          {candidates.length === 0 && <div className="books-empty-objects-empty"><Check size={18} /><strong>No empty objects found</strong><span>Every text frame in this manuscript contains reader-facing text.</span></div>}
        </div>
        <footer className="books-empty-objects-footer"><div><span>Every affected section gets a safety checkpoint before the batch.</span>{activeSelected && <button type="button" className="books-empty-history-link" onClick={onOpenHistory} disabled={busy}><History size={12} /> Open current section history</button>}</div><div className="books-empty-object-actions"><button type="button" className="books-outline-button" onClick={onClose} disabled={busy}>Keep objects</button><button type="button" className="books-primary-action books-empty-remove" onClick={onRemove} disabled={busy || selectedKeys.length === 0}><Trash2 size={13} />{busy ? "Saving checkpoint…" : `Remove ${selectedKeys.length || "selected"}`}</button></div></footer>
      </section>
    </div>
  );
}
