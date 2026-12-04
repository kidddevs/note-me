import { AlertTriangle, ArrowRight, CheckCircle2, SlidersHorizontal, X } from "lucide-react";
import type { PageGapDiagnostic } from "../lib/bookGapDiagnostics";

interface BooksPageGapDiagnosticsProps {
  diagnostics: PageGapDiagnostic[];
  trimLabel: string;
  onInspect: (diagnostic: PageGapDiagnostic) => void;
  onClose: () => void;
}

export function BooksPageGapDiagnostics({ diagnostics, trimLabel, onInspect, onClose }: BooksPageGapDiagnosticsProps) {
  return (
    <div className="books-gap-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="books-gap-dialog" role="dialog" aria-modal="true" aria-labelledby="books-gap-dialog-title">
        <header className="books-gap-dialog-header">
          <div>
            <span className="books-eyebrow"><AlertTriangle size={13} /> Page diagnosis</span>
            <h2 id="books-gap-dialog-title">Why is this page gap here?</h2>
            <p>Read-only guidance for the {trimLabel} trim. Nothing is compressed or changed automatically.</p>
          </div>
          <button type="button" className="books-history-close" onClick={onClose} aria-label="Close page diagnosis"><X size={15} /></button>
        </header>
        <div className="books-gap-dialog-summary"><CheckCircle2 size={14} /><span>{diagnostics.length === 1 ? "One likely cause" : `${diagnostics.length} likely causes`} · inspect the responsible block before changing a style.</span></div>
        <div className="books-gap-dialog-list">
          {diagnostics.map((diagnostic) => (
            <article key={diagnostic.id} className={`books-gap-diagnostic-card ${diagnostic.cause}`}>
              <div className="books-gap-diagnostic-icon"><AlertTriangle size={14} /></div>
              <div className="books-gap-diagnostic-copy">
                <div className="books-gap-diagnostic-heading"><strong>{diagnostic.title}</strong>{diagnostic.pageIndex && <span>Page {diagnostic.pageIndex}</span>}</div>
                <p>{diagnostic.detail}</p>
                <small>Responsible control · {diagnostic.control}</small>
                {diagnostic.blockStart !== undefined && <button type="button" className="books-gap-inspect" onClick={() => onInspect(diagnostic)}><SlidersHorizontal size={12} /> Inspect responsible block <ArrowRight size={12} /></button>}
              </div>
            </article>
          ))}
        </div>
        <footer className="books-gap-dialog-footer"><span>Normal page-end whitespace is often the correct result of trim, margins, and type scale.</span><button type="button" className="books-outline-button" onClick={onClose}>Done</button></footer>
      </section>
    </div>
  );
}
