import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Check, ChevronRight, FileText, FolderOpen, Search, ShieldCheck, StickyNote, Upload, X } from "lucide-react";
import type { Book, Note } from "../lib/types";
import { importDocumentFormat, importDocumentFormatLabel, type ImportDocumentFormat } from "../lib/bookImport";
import { defaultImportDestination, importPlanError, type ImportDestination, type ImportSectionComparison } from "../lib/bookImportPlan";
import type { ImportedMarkdownBook, MarkdownImportSourceKind } from "../lib/bookMarkdownImport";

interface ImportScreenProps {
  books: Book[];
  notes: Note[];
  preview: ImportedMarkdownBook[];
  destinations: ImportDestination[];
  busy: boolean;
  onChooseFile: (format?: ImportDocumentFormat) => void;
  onChooseFolder: (singleBook?: boolean) => void;
  onChooseNotes: (notes: Note[]) => void;
  onDestinationChange: (index: number, destination: ImportDestination) => void;
  onLoadComparison: (index: number, targetBookId: number) => Promise<ImportSectionComparison>;
  onClear: () => void;
  onImport: () => void;
}

const FILE_SOURCES: { format: ImportDocumentFormat; label: string; description: string }[] = [
  { format: "markdown", label: "Markdown", description: "Keep headings, emphasis, links, images, and layout comments editable." },
  { format: "text", label: "Plain text", description: "Bring in a clean draft and turn it into one editable manuscript section." },
  { format: "html", label: "HTML", description: "Convert web-ready headings, paragraphs, lists, and links into Markdown blocks." },
  { format: "docx", label: "Word document", description: "Keep headings, emphasis, lists, links, tables, and embedded images editable." },
];

function sourceKindLabel(book: ImportedMarkdownBook) {
  if (book.sourceKind === "multiple-folder" || book.sourceKind === "series-folder") return "Multiple-book folder";
  if (book.sourceKind === "notes") return "Notes workspace";
  const format = importDocumentFormat(book.sourceFolder);
  return format ? importDocumentFormatLabel(format) : "Document file";
}

function noteUpdatedLabel(value: string) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return "Updated recently";
  return `Updated ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(timestamp))}`;
}

function noteUpdatedTimestamp(value: string) {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

export function ImportScreen({ books, notes, preview, destinations, busy, onChooseFile, onChooseFolder, onChooseNotes, onDestinationChange, onLoadComparison, onClear, onImport }: ImportScreenProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [notesPickerOpen, setNotesPickerOpen] = useState(false);
  const [noteQuery, setNoteQuery] = useState("");
  const [selectedNoteIds, setSelectedNoteIds] = useState<number[]>([]);
  const [advancedIndex, setAdvancedIndex] = useState<number | null>(null);
  const [comparisons, setComparisons] = useState<Record<number, { status: "loading" | "ready" | "error"; value?: ImportSectionComparison }>>({});
  const comparisonRevision = useRef(0);
  const notesDialogRef = useRef<HTMLElement>(null);
  const notesTriggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!notesPickerOpen) return;
    const previous = notesTriggerRef.current;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setNotesPickerOpen(false); }
      if (event.key !== "Tab") return;
      const focusable = Array.from(notesDialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), [tabindex="0"]') ?? []);
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => { document.removeEventListener("keydown", onKey, true); previous?.focus(); };
  }, [notesPickerOpen]);
  useEffect(() => setSelectedIndex((current) => Math.min(current, Math.max(0, preview.length - 1))), [preview.length]);
  useEffect(() => {
    setAdvancedIndex(null);
    setComparisons({});
    comparisonRevision.current += 1;
  }, [preview]);
  const selected = preview[selectedIndex] ?? preview[0] ?? null;
  const importableNotes = useMemo(() => notes.filter((note) => !note.trashed && Boolean(note.content.trim())).sort((left, right) => noteUpdatedTimestamp(right.updated_at) - noteUpdatedTimestamp(left.updated_at)), [notes]);
  const filteredNotes = useMemo(() => {
    const query = noteQuery.trim().toLocaleLowerCase();
    if (!query) return importableNotes;
    return importableNotes.filter((note) => `${note.title} ${note.content} ${note.category_name ?? ""}`.toLocaleLowerCase().includes(query));
  }, [importableNotes, noteQuery]);
  const selectedNoteSet = useMemo(() => new Set(selectedNoteIds), [selectedNoteIds]);
  const allVisibleNotesSelected = filteredNotes.length > 0 && filteredNotes.every((note) => selectedNoteSet.has(note.id));
  const totalSections = preview.reduce((sum, book) => sum + book.sections.length, 0);
  const totalWords = preview.reduce((sum, book) => sum + book.wordCount, 0);
  const resolvedDestination = (book: ImportedMarkdownBook, index: number) => destinations[index] ?? defaultImportDestination(book, books);
  const createCount = preview.filter((book, index) => resolvedDestination(book, index).kind === "create").length;
  const updateCount = preview.filter((book, index) => resolvedDestination(book, index).kind === "update").length;
  const insertCount = preview.filter((book, index) => resolvedDestination(book, index).kind === "insert").length;
  const sourceLabel = selected ? sourceKindLabel(selected) : "No source selected";
  const planError = importPlanError(preview, destinations, books);
  const toggleNote = (id: number) => setSelectedNoteIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  const toggleVisibleNotes = () => setSelectedNoteIds((current) => {
    if (allVisibleNotesSelected) {
      const visible = new Set(filteredNotes.map((note) => note.id));
      return current.filter((id) => !visible.has(id));
    }
    return Array.from(new Set([...current, ...filteredNotes.map((note) => note.id)]));
  });
  const confirmNotes = () => {
    const chosen = importableNotes.filter((note) => selectedNoteSet.has(note.id));
    if (chosen.length === 0) return;
    onChooseNotes(chosen);
    setNotesPickerOpen(false);
    setSelectedNoteIds([]);
    setNoteQuery("");
  };
  const changeDestination = (index: number, destination: ImportDestination) => {
    comparisonRevision.current += 1;
    onDestinationChange(index, destination);
    setComparisons({});
    if (advancedIndex === index) setAdvancedIndex(null);
  };
  const showComparison = (index: number, targetBookId: number) => {
    if (advancedIndex === index) { setAdvancedIndex(null); return; }
    setAdvancedIndex(index);
    const existing = comparisons[index];
    if (existing?.status === "loading" || existing?.status === "ready") return;
    setComparisons((current) => ({ ...current, [index]: { status: "loading" } }));
    const revision = comparisonRevision.current;
    void onLoadComparison(index, targetBookId)
      .then((value) => { if (revision === comparisonRevision.current) setComparisons((current) => ({ ...current, [index]: { status: "ready", value } })); })
      .catch(() => { if (revision === comparisonRevision.current) setComparisons((current) => ({ ...current, [index]: { status: "error" } })); });
  };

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
              <button type="button" className="books-import-source-card folder" onClick={() => onChooseFolder(true)} disabled={busy}>
                <span className="books-import-source-card-icon"><FolderOpen size={17} /></span>
                <span><strong>One book folder</strong><small>Combine supported files directly inside a folder into one manuscript.</small></span>
                <ChevronRight size={14} />
              </button>
              <button type="button" className={`books-import-source-card folder ${selected && (selected.sourceKind === "multiple-folder" || selected.sourceKind === "series-folder") ? "selected" : ""}`} onClick={() => onChooseFolder()} disabled={busy}>
                <span className="books-import-source-card-icon"><FolderOpen size={17} /></span>
                <span><strong>Multiple-book folder</strong><small>Import any number of child book folders; each folder becomes one manuscript.</small></span>
                <ChevronRight size={14} />
              </button>
              <button ref={notesTriggerRef} type="button" className={`books-import-source-card notes ${selected?.sourceKind === "notes" ? "selected" : ""}`} onClick={() => setNotesPickerOpen(true)} disabled={busy}>
                <span className="books-import-source-card-icon"><StickyNote size={17} /></span>
                <span><strong>Notes workspace</strong><small>Bring one or more saved Notes into Books Studio; headings become editable sections.</small></span>
                <span className="books-import-source-card-count">{importableNotes.length} ready</span>
              </button>
            </div>
          </section>

          {preview.length > 0 ? (
            <section className="books-import-panel" aria-labelledby="books-import-review-title">
              <div className="books-import-panel-head"><div><span className="books-import-kicker">02 · Review the plan</span><h2 id="books-import-review-title">Detected manuscripts</h2></div><span className="books-import-step">No writes yet</span></div>
              <div className="books-import-book-list" role="list" aria-label="Detected manuscripts">
                {preview.map((book, index) => {
                  const destination = resolvedDestination(book, index);
                  const operationLabel = destination.kind === "create" ? "Create" : destination.kind === "insert" ? "Merge" : "Update";
                  return <button key={`${book.sourceFolder}-${book.input.title}`} type="button" className={`books-import-book-row ${selectedIndex === index ? "selected" : ""}`} onClick={() => setSelectedIndex(index)} disabled={busy} aria-pressed={selectedIndex === index}>
                    <span className="books-import-book-index">{String(index + 1).padStart(2, "0")}</span>
                    <span className="books-import-book-row-copy"><strong>{book.input.title || "Untitled manuscript"}</strong><small>{sourceKindLabel(book)} · {book.sections.length} sections · {book.wordCount.toLocaleString()} words</small></span>
                    <span className={`books-import-operation ${destination.kind}`}>{operationLabel}</span>
                    <ChevronRight size={14} />
                  </button>;
                })}
              </div>
              {selected && <div className="books-import-detail">
                <div className="books-import-detail-head"><div><span className="books-import-kicker">Selected manuscript</span><h3>{selected.input.title || "Untitled manuscript"}</h3></div><span className="books-import-detail-source">{sourceKindLabel(selected)}</span></div>
                <div className="books-import-metadata"><span><small>Author</small><strong>{selected.input.author || "Not provided"}</strong></span><span><small>Genre</small><strong>{selected.input.genre || "Manuscript"}</strong></span><span><small>Trim</small><strong>{selected.input.trimSize.replace("x", " × ")} in</strong></span><span><small>Sections</small><strong>{selected.sections.length}</strong></span></div>
                {(() => {
                  const destination = resolvedDestination(selected, selectedIndex);
                  const matches = books.filter((book) => book.title.trim().toLowerCase() === selected.input.title.trim().toLowerCase());
                  const detected = matches.length === 1 ? matches[0] : undefined;
                  const comparison = comparisons[selectedIndex];
                  const destinationValue = destination.kind === "insert" ? "insert" : destination.kind === "update" ? `update:${destination.bookId ?? detected?.id ?? ""}` : "create";
                  return <div className="books-import-destination">
                    <div className="books-import-destination-head"><div><span className="books-import-kicker">03 · Choose where it goes</span><strong>{detected ? `A title match was found: ${detected.title || "Untitled manuscript"}.` : matches.length > 1 ? "Several manuscripts share this title. Choose the destination explicitly." : "No title match was found in your shelf."}</strong></div><span className={`books-import-destination-status ${destination.kind}`}>{destination.kind === "create" ? "New manuscript" : destination.kind === "insert" ? "Merge into shelf" : "Detected match"}</span></div>
                    <label><span>Import destination</span><select value={destinationValue} onChange={(event) => {
                      const value = event.target.value;
                      if (value === "create") changeDestination(selectedIndex, { kind: "create" });
                      else if (value === "insert") changeDestination(selectedIndex, { kind: "insert", bookId: destination.bookId ?? detected?.id ?? books[0]?.id });
                      else changeDestination(selectedIndex, { kind: "update", bookId: Number(value.replace("update:", "")) });
                    }} disabled={busy}>
                      <option value="create">Create a new manuscript</option>
                      {books.length > 0 && <optgroup label="Update matching sections in an existing manuscript">{books.map((book) => <option key={book.id} value={`update:${book.id}`}>{book.title || "Untitled manuscript"}{book.id === detected?.id ? " · detected match" : ""}</option>)}</optgroup>}
                      {books.length > 0 && <option value="insert">Insert / merge into an existing manuscript…</option>}
                    </select></label>
                    {destination.kind === "insert" && <label><span>Existing manuscript</span><select value={destination.bookId ?? ""} onChange={(event) => changeDestination(selectedIndex, { kind: "insert", bookId: Number(event.target.value) })} disabled={busy}>{books.map((book) => <option key={book.id} value={book.id}>{book.title || "Untitled manuscript"}</option>)}</select></label>}
                    <p className="books-import-destination-help">{destination.kind === "create" ? "The source becomes a new manuscript. Nothing on your shelf is changed." : destination.kind === "insert" ? "All imported sections are appended after the existing sections. No existing section or book setting is replaced." : "Matching sections are updated with safety checkpoints. Unmatched sections, book settings, cover, and section styles are kept."}</p>
                    {destination.kind !== "create" && destination.bookId && <div className="books-import-advanced-review"><button type="button" className="books-quiet-button" onClick={() => showComparison(selectedIndex, destination.bookId!)}>{advancedIndex === selectedIndex ? "Hide advanced review" : "Show advanced review"}</button>{advancedIndex === selectedIndex && <div className="books-import-comparison">
                      {comparison?.status === "loading" && <span>Comparing source sections with the target…</span>}
                      {comparison?.status === "error" && <span>Comparison could not be loaded. Hide and reopen this review to retry before importing.</span>}
                      {comparison?.status === "ready" && comparison.value && <><strong>Detected changes</strong><div className="books-import-comparison-grid"><span><b>{comparison.value.added.length}</b> added</span><span><b>{comparison.value.changed.length}</b> changed</span><span><b>{comparison.value.unchanged.length}</b> unchanged</span><span><b>{comparison.value.preserved.length}</b> preserved</span></div><div className="books-import-diff-list">{comparison.value.details.map((detail, index) => <details key={`${detail.status}-${index}`} className={`books-import-diff ${detail.status}`}><summary><span>{detail.title || "Untitled section"}</span><small>{detail.status}</small></summary><div className="books-import-diff-columns">{detail.before !== undefined && <div><strong>Existing text</strong><pre>{detail.before || "Empty section"}</pre></div>}{detail.after !== undefined && <div><strong>Imported text</strong><pre>{detail.after || "Empty section"}</pre></div>}</div></details>)}</div></>}
                    </div>}</div>}
                  </div>;
                })()}
                <div className="books-import-section-plan"><span className="books-import-kicker">Section plan</span>{selected.sections.map((section, index) => <div key={`${section.title}-${index}`}><span>{String(index + 1).padStart(2, "0")}</span><strong>{section.title || "Untitled section"}</strong><small>{section.chapterKind.replace(/_/g, " ")}{section.tocInclude ? " · contents" : " · hidden"}</small></div>)}</div>
                <div className="books-import-transformations"><span className="books-import-kicker">Explicit transformations</span><ul>{selected.transformations.map((transformation) => <li key={transformation}>{transformation}</li>)}</ul></div>
              </div>}
            </section>
          ) : (
            <section className="books-import-empty books-import-panel"><div className="books-import-empty-mark"><Upload size={22} /></div><h2>Nothing is written until you review it.</h2><p>Choose a document or a multiple-book folder above. The preview will show detected metadata, section boundaries, conversions, and whether each manuscript will be created or updated.</p></section>
          )}
        </main>

        <aside className="books-import-studio-aside">
          <section className="books-import-panel books-import-metrics-panel"><span className="books-import-kicker">Import snapshot</span><div className="books-import-metrics"><span><strong>{preview.length}</strong><small>{preview.length === 1 ? "manuscript" : "manuscripts"}</small></span><span><strong>{totalSections}</strong><small>sections</small></span><span><strong>{totalWords.toLocaleString()}</strong><small>words</small></span></div><div className="books-import-operations"><span><Check size={13} /> {createCount} to create</span><span><Check size={13} /> {updateCount} to update</span><span><Check size={13} /> {insertCount} to merge</span></div></section>
          <section className="books-import-panel books-import-safety-panel"><div className="books-import-panel-icon"><ShieldCheck size={17} /></div><div><strong>Safety checkpoints stay on.</strong><p>Update saves a checkpoint before replacing changed sections. Insert keeps existing writing untouched. The entire batch saves together; a failure leaves the shelf unchanged.</p></div></section>
          <section className="books-import-panel books-import-notes-panel"><span className="books-import-kicker">Before you commit</span><ul><li>Confirm the title and trim size.</li><li>Scan the section plan for accidental splits.</li><li>Review conversions from HTML, Word, or plain text.</li><li>Each selected child folder is reviewed as its own manuscript.</li></ul></section>
          {planError && <p className="books-import-plan-error" role="alert">{planError}</p>}
          <button type="button" className="books-primary-action books-import-submit" onClick={onImport} disabled={busy || preview.length === 0 || Boolean(planError)}><BookOpen size={15} />{busy ? "Working…" : preview.length ? `Import ${preview.length === 1 ? "manuscript" : `${preview.length} manuscripts`}` : "Choose a source first"}</button>
        </aside>
      </div>
      {notesPickerOpen && <div className="books-import-notes-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setNotesPickerOpen(false); }}>
        <section ref={notesDialogRef} className="books-import-notes-dialog" role="dialog" aria-modal="true" aria-labelledby="books-import-notes-title" onMouseDown={(event) => event.stopPropagation()}>
          <header className="books-import-notes-dialog-head">
            <div><span className="books-import-kicker">Notes workspace</span><h2 id="books-import-notes-title">Bring your notes into a manuscript.</h2><p>Select one or more saved Notes. Each one becomes a separate reviewable manuscript; your original Notes stay untouched.</p></div>
            <button type="button" className="books-new-close" onClick={() => setNotesPickerOpen(false)} aria-label="Close Notes import picker"><X size={16} /></button>
          </header>
          <div className="books-import-notes-toolbar">
            <label className="books-import-notes-search"><Search size={14} /><input value={noteQuery} onChange={(event) => setNoteQuery(event.target.value)} placeholder="Search Notes by title or text" aria-label="Search Notes" autoFocus /></label>
            <button type="button" className="books-quiet-button" onClick={toggleVisibleNotes} disabled={filteredNotes.length === 0}>{allVisibleNotesSelected ? "Clear visible" : "Select visible"}</button>
          </div>
          <div className="books-import-notes-list" role="group" aria-label="Notes available for import">
            {filteredNotes.length > 0 ? filteredNotes.map((note) => {
              const checked = selectedNoteSet.has(note.id);
              return <label key={note.id} className={`books-import-note-option ${checked ? "selected" : ""}`}>
                <input type="checkbox" checked={checked} onChange={() => toggleNote(note.id)} />
                <span className="books-import-note-option-copy"><strong>{note.title || "Untitled note"}</strong><small>{note.category_name || "Unsorted"} · {noteUpdatedLabel(note.updated_at)}{note.archived ? " · Archived" : ""}</small><span>{note.snippet || "No preview text"}</span></span>
                <span className="books-import-note-option-mark"><Check size={13} /></span>
              </label>;
            }) : <div className="books-import-notes-empty"><StickyNote size={20} /><strong>{importableNotes.length === 0 ? "No non-empty Notes yet" : "No Notes match this search"}</strong><span>{importableNotes.length === 0 ? "Write a Note first, then return here to shape it into a manuscript." : "Try a different title, category, or phrase."}</span></div>}
          </div>
          <footer className="books-import-notes-dialog-foot"><span>{selectedNoteIds.length} selected · {importableNotes.length} ready</span><div><button type="button" className="books-new-cancel" onClick={() => setNotesPickerOpen(false)}>Cancel</button><button type="button" className="books-primary-action" onClick={confirmNotes} disabled={selectedNoteIds.length === 0}><Check size={14} /> Review selected</button></div></footer>
        </section>
      </div>}
    </div>
  );
}

export type { MarkdownImportSourceKind };
