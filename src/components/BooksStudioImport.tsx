import { useEffect, useMemo, useState } from "react";
import { BookOpen, Check, ChevronRight, FileText, FolderOpen, ShieldCheck, Upload } from "lucide-react";
import type { Book } from "../lib/types";
import { importDocumentFormat, importDocumentFormatLabel, type ImportDocumentFormat } from "../lib/bookImport";
import type { ImportedMarkdownBook, MarkdownImportSourceKind } from "../lib/bookMarkdownImport";

interface ImportScreenProps {
  books: Book[];
  preview: ImportedMarkdownBook[];
  hasAuthorPhoto: boolean;
  busy: boolean;
  onChooseFile: (format?: ImportDocumentFormat) => void;
  onChooseFolder: () => void;
  onClear: () => void;
  onImport: () => void;
}

const FILE_SOURCES: { format: ImportDocumentFormat; label: string; description: string }[] = [
  { format: "markdown", label: "Markdown", description: "Keep headings, emphasis, links, images, and layout comments editable." },
  { format: "text", label: "Plain text", description: "Bring in a clean draft and turn it into one editable manuscript section." },
  { format: "html", label: "HTML", description: "Convert web-ready headings, paragraphs, lists, and links into Markdown blocks." },
  { format: "docx", label: "Word document", description: "Read paragraphs and Heading 1–3 styles from a portable Word handoff." },
];

function sourceKindLabel(book: ImportedMarkdownBook) {
  if (book.sourceKind === "multiple-folder" || book.sourceKind === "series-folder") return "Multiple-book folder";
  const format = importDocumentFormat(book.sourceFolder);
  return format ? importDocumentFormatLabel(format) : "Document file";
}

function existingBookKey(title: string) {
  return title.trim().toLocaleLowerCase();
}

export function ImportScreen({ books, preview, hasAuthorPhoto, busy, onChooseFile, onChooseFolder, onClear, onImport }: ImportScreenProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  useEffect(() => setSelectedIndex((current) => Math.min(current, Math.max(0, preview.length - 1))), [preview.length]);
  const selected = preview[selectedIndex] ?? preview[0] ?? null;
  const existingTitles = useMemo(() => new Set(books.map((book) => existingBookKey(book.title))), [books]);
  const totalSections = preview.reduce((sum, book) => sum + book.sections.length, 0);
  const totalWords = preview.reduce((sum, book) => sum + book.wordCount, 0);
  const createCount = preview.filter((book) => !existingTitles.has(existingBookKey(book.input.title))).length;
  const updateCount = preview.length - createCount;
  const sourceLabel = selected ? sourceKindLabel(selected) : "No source selected";

  return (
    <div className="books-import-studio">
      <header className="books-import-studio-hero">
        <div>
          <span className="books-eyebrow"><Upload size={13} /> Import Studio</span>
          <h1>Bring a draft into the room.</h1>
          <p>Review structure before it becomes a manuscript. NoteMe keeps your source local, shows every transformation, and creates safety checkpoints before updating existing sections.</p>
        </div>
        <div className="books-import-studio-hero-mark" aria-hidden="true"><BookOpen size={28} /></div>
      </header>

      <div className="books-import-studio-toolbar">
        <div><span className="books-import-kicker">Source</span><strong>{sourceLabel}</strong>{selected && <small>{selected.sourcePath || selected.sourceFolder}</small>}</div>
        {preview.length > 0 && <button type="button" className="books-import-reset" onClick={onClear} disabled={busy}>Choose another source</button>}
      </div>

      <div className="books-import-studio-grid">
        <main className="books-import-studio-main">
          <section className="books-import-panel books-import-source-panel" aria-labelledby="books-import-source-title">
            <div className="books-import-panel-head"><div><span className="books-import-kicker">01 · Choose a source</span><h2 id="books-import-source-title">Start with the shape of your draft.</h2></div><span className="books-import-step">Local only</span></div>
            <div className="books-import-source-grid">
              {FILE_SOURCES.map((source) => (
                <button key={source.format} type="button" className={`books-import-source-card ${selected && sourceKindLabel(selected) === source.label ? "selected" : ""}`} onClick={() => onChooseFile(source.format)} disabled={busy}>
                  <span className="books-import-source-card-icon"><FileText size={17} /></span>
                  <span><strong>{source.label}</strong><small>{source.description}</small></span>
                  <ChevronRight size={14} />
                </button>
              ))}
              <button type="button" className={`books-import-source-card folder ${selected && (selected.sourceKind === "multiple-folder" || selected.sourceKind === "series-folder") ? "selected" : ""}`} onClick={onChooseFolder} disabled={busy}>
                <span className="books-import-source-card-icon"><FolderOpen size={17} /></span>
                <span><strong>Multiple-book folder</strong><small>Import any number of `book-*` folders, including the existing five-book series structure.</small></span>
                <ChevronRight size={14} />
              </button>
            </div>
          </section>

          {preview.length > 0 ? (
            <section className="books-import-panel" aria-labelledby="books-import-review-title">
              <div className="books-import-panel-head"><div><span className="books-import-kicker">02 · Review the plan</span><h2 id="books-import-review-title">Detected manuscripts</h2></div><span className="books-import-step">No writes yet</span></div>
              <div className="books-import-book-list" role="list" aria-label="Detected manuscripts">
                {preview.map((book, index) => {
                  const exists = existingTitles.has(existingBookKey(book.input.title));
                  return <button key={`${book.sourceFolder}-${book.input.title}`} type="button" className={`books-import-book-row ${selectedIndex === index ? "selected" : ""}`} onClick={() => setSelectedIndex(index)} aria-pressed={selectedIndex === index}>
                    <span className="books-import-book-index">{String(index + 1).padStart(2, "0")}</span>
                    <span className="books-import-book-row-copy"><strong>{book.input.title || "Untitled manuscript"}</strong><small>{sourceKindLabel(book)} · {book.sections.length} sections · {book.wordCount.toLocaleString()} words</small></span>
                    <span className={`books-import-operation ${exists ? "update" : "create"}`}>{exists ? "Update" : "Create"}</span>
                    <ChevronRight size={14} />
                  </button>;
                })}
              </div>
              {selected && <div className="books-import-detail">
                <div className="books-import-detail-head"><div><span className="books-import-kicker">Selected manuscript</span><h3>{selected.input.title || "Untitled manuscript"}</h3></div><span className="books-import-detail-source">{sourceKindLabel(selected)}</span></div>
                <div className="books-import-metadata"><span><small>Author</small><strong>{selected.input.author || "Not provided"}</strong></span><span><small>Genre</small><strong>{selected.input.genre || "Manuscript"}</strong></span><span><small>Trim</small><strong>{selected.input.trimSize.replace("x", " × ")} in</strong></span><span><small>Sections</small><strong>{selected.sections.length}</strong></span></div>
                <div className="books-import-section-plan"><span className="books-import-kicker">Section plan</span>{selected.sections.map((section, index) => <div key={`${section.title}-${index}`}><span>{String(index + 1).padStart(2, "0")}</span><strong>{section.title || "Untitled section"}</strong><small>{section.chapterKind.replace(/_/g, " ")}{section.tocInclude ? " · contents" : " · hidden"}</small></div>)}</div>
                <div className="books-import-transformations"><span className="books-import-kicker">Explicit transformations</span><ul>{selected.transformations.map((transformation) => <li key={transformation}>{transformation}</li>)}</ul></div>
              </div>}
            </section>
          ) : (
            <section className="books-import-empty books-import-panel"><div className="books-import-empty-mark"><Upload size={22} /></div><h2>Nothing is written until you review it.</h2><p>Choose a document or a multiple-book folder above. The preview will show detected metadata, section boundaries, conversions, and whether each manuscript will be created or updated.</p></section>
          )}
        </main>

        <aside className="books-import-studio-aside">
          <section className="books-import-panel books-import-metrics-panel"><span className="books-import-kicker">Import snapshot</span><div className="books-import-metrics"><span><strong>{preview.length}</strong><small>{preview.length === 1 ? "manuscript" : "manuscripts"}</small></span><span><strong>{totalSections}</strong><small>sections</small></span><span><strong>{totalWords.toLocaleString()}</strong><small>words</small></span></div><div className="books-import-operations"><span><Check size={13} /> {createCount} to create</span><span><Check size={13} /> {updateCount} to update</span></div></section>
          <section className="books-import-panel books-import-safety-panel"><div className="books-import-panel-icon"><ShieldCheck size={17} /></div><div><strong>Safety checkpoints stay on.</strong><p>Matching sections receive a local checkpoint before changed prose is updated. Unmatched existing sections remain in the manuscript.</p></div></section>
          <section className="books-import-panel books-import-notes-panel"><span className="books-import-kicker">Before you commit</span><ul><li>Confirm the title and trim size.</li><li>Scan the section plan for accidental splits.</li><li>Review conversions from HTML, Word, or plain text.</li>{selected?.sourceKind === "series-folder" && <li>{hasAuthorPhoto ? "The series author portrait was found." : "The optional series author portrait was not found."}</li>}</ul></section>
          <button type="button" className="books-primary-action books-import-submit" onClick={onImport} disabled={busy || preview.length === 0}><BookOpen size={15} />{busy ? "Importing…" : preview.length ? `Import ${preview.length === 1 ? "manuscript" : `${preview.length} manuscripts`}` : "Choose a source first"}</button>
        </aside>
      </div>
    </div>
  );
}

export type { MarkdownImportSourceKind };
