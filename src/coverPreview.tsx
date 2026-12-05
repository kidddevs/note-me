import React, { useMemo, useRef, useState } from "react";
import { BookOpen, ClipboardList, Download, FlaskConical, LayoutList, Library as LibraryIcon, Paintbrush, Upload } from "lucide-react";
import ReactDOM from "react-dom/client";
import "./styles.css";
import { Toasts } from "./components/Toasts";
import { ManuscriptScreen } from "./components/BooksStudioEditor";
import { CoverScreen } from "./components/BooksCoverStudio";
import { ExportScreen } from "./components/BooksStudioExport";
import { ImportScreen } from "./components/BooksStudioImport";
import { PlanScreen } from "./components/BooksStudioPlan";
import { OutlineScreen } from "./components/BooksStudioOutline";
import { SettingsScreen } from "./components/BooksStudioSettings";
import { BooksStudio, LibraryScreen, NewManuscriptDialog, runBookBatchExport, type StudioScreen } from "./components/BooksStudio";
import { BooksContentsModal } from "./components/BooksContentsModal";
import { api } from "./lib/api";
import { orderBookChapters } from "./lib/bookToc";
import { serializeChapterWorkflow } from "./lib/bookWorkflow";
import { layoutForBook, serializeBookLayout } from "./lib/bookLayout";
import { parseMarkdownBookFile, type ImportedMarkdownBook } from "./lib/bookMarkdownImport";
import { parseImportBookFolders, parseImportDocument, parseNotesWorkspaceDocuments, IMPORT_FILE_EXTENSIONS, type ImportDocumentFormat } from "./lib/bookImport";
import { compareImportedSections, defaultImportDestination } from "./lib/bookImportPlan";
import { createCoverDocument } from "./lib/bookCoverDoc";
import { createPreviewSnapshot, deletePreviewSnapshot, listPreviewSnapshots, restorePreviewSnapshot } from "./lib/bookSnapshotPreview";
import { loadCoverPreviewBook, saveCoverPreviewBook, loadCoverPreviewChapters, saveCoverPreviewChapter, patchCoverPreviewChapter, createCoverPreviewChapter, deleteCoverPreviewChapter, reorderCoverPreviewChapters } from "./lib/bookCoverPreview";
import { useBooks } from "./store/books";
import { useBookTabs } from "./store/bookTabs";
import { useWorkspace } from "./store/workspace";
import { notify } from "./store/toast";
import type { ManuscriptDestination, ManuscriptLocation } from "./lib/bookManuscriptNavigation";
import type { ImportDestination } from "./lib/bookImportPlan";
import type { Book, Chapter, Note } from "./lib/types";
import type { BooksNotesAction } from "./lib/workspaceActions";

// Development fixture only. It never opens a native database or uses real book ids.
if (!import.meta.env.DEV) throw new Error("The cover preview is available only in development.");
if (new URLSearchParams(location.search).get("holdPrint") === "1") window.print = () => new Promise<void>((resolve) => {
  const finish = document.createElement("button");
  finish.textContent = "Finish simulated print";
  finish.style.cssText = "position:fixed;right:16px;top:16px;z-index:30000;padding:12px;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:7px";
  finish.onclick = () => { finish.remove(); resolve(); };
  document.body.append(finish);
});
const PREVIEW_BOOK_ID = -701;
const PREVIEW_SCREENS: readonly string[] = ["library", "manuscript", "cover", "plan", "outline", "export", "import", "settings"];
document.documentElement.dataset.theme = new URLSearchParams(window.location.search).get("theme") === "light" ? "light" : "dark";
const baseBook: Book = {
  id: PREVIEW_BOOK_ID, title: "The Salt Archive", subtitle: "A novel", author: "Amelia Hart",
  description: "A tidal family history, told through the objects left behind on a disappearing shore.",
  genre: "Literary fiction", status: "draft", trim_size: "6x9", font_family: "serif", font_size: 12,
  line_height: 1.5, paragraph_spacing: 0, margin: 1, word_goal: 80000, cover_color: "#123b46",
  dedication: "", epigraph: "", copyright_text: "", acknowledgements: "",
  toc_enabled: true, toc_title: "Contents", toc_depth: 3, toc_include_front_matter: false, toc_include_back_matter: false,
  layout_json: "", created_at: "", updated_at: new Date().toISOString(),
};
const baseLayout = layoutForBook(baseBook);
const doc = createCoverDocument("tidewater", baseBook, baseLayout.cover);
const initialBook: Book = { ...baseBook, layout_json: serializeBookLayout({ ...baseLayout, cover: { ...baseLayout.cover, doc } }) };
const initialChapters: Chapter[] = [
  { id: -702, book_id: PREVIEW_BOOK_ID, chapter_kind: "feature", title: "North light", content: "## The coast remembers\n\nAn archive of places and photographs. Add artwork from the studio image library to explore focal crops and captions.", position: 0, toc_include: true, toc_heading_exclusions: [], layout_json: "", created_at: "", updated_at: "" },
];
initialChapters.push(
  { ...initialChapters[0], id: -703, position: 1, chapter_kind: "photo_essay", title: "Shoreline photographs", content: "A visual record of places, light and the people who keep their stories. Collect the photographs and prepare their captions.", workflow_json: serializeChapterWorkflow({ status: "revising", wordGoal: 900, dueDate: "", reviewStatus: "unreviewed", reviewNote: "", nextCheckpoint: "" }) },
  { ...initialChapters[0], id: -704, position: 2, chapter_kind: "colophon", title: "Closing notes", content: "Designed and written beside the coast. Photography and source credits are kept with each image.", toc_include: false, workflow_json: serializeChapterWorkflow({ status: "ready", wordGoal: 0, dueDate: "", reviewStatus: "reviewed", reviewNote: "", nextCheckpoint: "" }) },
);
const initialImportPreview = parseMarkdownBookFile("salt-archive.md", "---\ntitle: The Salt Archive\nauthor: Amelia Hart\ngenre: Literary fiction\ntrim-size: 6x9\n---\n\n# The Salt Archive\n\n## North light\n\nAn archive of places and photographs.\n\n## Chapter 1\n\nThe coast remembers.");

const fixtureNotes: Note[] = [
  { id: -801, title: "Field notes", content: "## Opening\n\nA saved synthetic draft with a coastal observation.", snippet: "A saved synthetic draft.", archived: false },
  { id: -802, title: "Archived draft", content: "A second synthetic manuscript from the archive.", snippet: "A second draft.", archived: true },
  { id: -803, title: "Empty note", content: "", snippet: "", archived: false },
].map((note) => ({ ...note, category_id: null, category_name: null, category_color: null, pinned: false, favorite: false, trashed: false, created_at: "2026-12-01T12:00:00Z", updated_at: "2026-12-04T12:00:00Z", tags: [] }));

function ImportFixture({ book, chapters }: { book: Book; chapters: Chapter[] }) {
  const [preview, setPreview] = useState<ImportedMarkdownBook[]>([initialImportPreview]);
  const [destinations, setDestinations] = useState<ImportDestination[]>([{ kind: "update", bookId: book.id }]);
  const fileInput = useRef<HTMLInputElement>(null);
  const [folderMode, setFolderMode] = useState<"single" | "multiple" | null>(null);
  const [busy, setBusy] = useState(false);
  const prepare = (next: ImportedMarkdownBook[]) => { setPreview(next); setDestinations(next.map((item) => defaultImportDestination(item, [book]))); };
  const choose = (format?: ImportDocumentFormat, folder?: "single" | "multiple") => {
    if (!fileInput.current) return;
    setFolderMode(folder ?? null);
    fileInput.current.accept = folder ? "" : format === "markdown" ? ".md,.markdown" : format === "html" ? ".html,.htm" : format === "text" ? ".txt,.text" : ".docx";
    if (folder) fileInput.current.setAttribute("webkitdirectory", ""); else fileInput.current.removeAttribute("webkitdirectory");
    fileInput.current.click();
  };
  return <>
    <input ref={fileInput} type="file" multiple hidden data-import-fixture-files onChange={async (event) => {
      const files = Array.from(event.target.files ?? []);
      event.target.value = "";
      if (!files.length) return;
      setBusy(true);
      try {
        const sources = await Promise.all(files.filter((file) => IMPORT_FILE_EXTENSIONS.includes(file.name.split(".").pop()?.toLowerCase() ?? "")).map(async (file) => ({ name: file.name, path: file.webkitRelativePath, content: file.name.toLowerCase().endsWith(".docx") ? new Uint8Array(await file.arrayBuffer()) : await file.text() })));
        if (folderMode) {
          const groups = new Map<string, typeof sources>();
          for (const source of sources) {
            const parts = source.path.split("/");
            if ((folderMode === "single" && parts.length !== 2) || (folderMode === "multiple" && parts.length !== 3)) continue;
            const folder = parts[folderMode === "single" ? 0 : 1];
            groups.set(folder, [...(groups.get(folder) ?? []), source]);
          }
          prepare(parseImportBookFolders(Array.from(groups, ([folderName, files]) => ({ folderName, files }))));
        } else prepare(sources.map(parseImportDocument));
      } catch (error) { notify("error", "Fixture import could not be prepared", String(error)); }
      finally { setBusy(false); }
    }} />
    <ImportScreen books={[book]} notes={fixtureNotes} preview={preview} destinations={destinations} busy={busy} onChooseFile={(format) => choose(format)} onChooseFolder={(single) => choose(undefined, single ? "single" : "multiple")} onChooseNotes={(notes) => prepare(parseNotesWorkspaceDocuments(notes))} onDestinationChange={(index, destination) => setDestinations((current) => current.map((item, i) => i === index ? destination : item))} onLoadComparison={async (index) => compareImportedSections(preview[index], chapters, destinations[index]?.kind)} onClear={() => prepare([])} onImport={() => notify("info", "Review validated", "This fixture never writes imported manuscripts. Native transaction behavior is covered by isolated SQLite tests.")} />
  </>;
}
function Preview() {
  const currentBook = useBooks((state) => state.books[0]) ?? initialBook;
  const storedChapters = useBooks((state) => state.chapters);
  const chapters = useMemo(() => orderBookChapters(storedChapters), [storedChapters]);
  const activeChapterId = useBooks((state) => state.activeChapterId);
  const activeChapter = chapters.find((chapter) => chapter.id === activeChapterId) ?? chapters[0];
  const requested = new URLSearchParams(window.location.search).get("screen");
  const [screen, setScreen] = useState<StudioScreen>(requested && PREVIEW_SCREENS.includes(requested) ? requested as StudioScreen : "cover");
  const [newBookOpen, setNewBookOpen] = useState(false);
  const [contentsOpen, setContentsOpen] = useState(false);
  const [manuscriptLocation, setManuscriptLocation] = useState<ManuscriptLocation>();
  const openChapter = (id: number, destination?: ManuscriptDestination) => { setManuscriptLocation(destination ? { bookId: PREVIEW_BOOK_ID, chapterId: id, destination } : undefined); useBooks.setState({ activeChapterId: id }); setScreen("manuscript"); };
  const newChapter = () => void useBooks.getState().createChapter(PREVIEW_BOOK_ID, "New section")
    .then((chapter) => openChapter(chapter.id))
    .catch((error) => notify("error", "Section could not be created", String(error)));
  const [focusMode, setFocusMode] = useState(false);
  if (new URLSearchParams(window.location.search).get("shell") === "1") {
    return <div className="app"><div className="app-body"><BooksStudio onNotesAction={() => undefined} /></div><Toasts /></div>;
  }
  return (
    <div className="app" style={{ height: "100%" }}>
      <nav className="studio-preview-nav" aria-label="Studio development preview"><span><FlaskConical size={14} /> Development preview</span>{([
        ["library", "Library", LibraryIcon], ["manuscript", "Manuscript", BookOpen], ["cover", "Cover designer", Paintbrush], ["plan", "Section plan", ClipboardList], ["outline", "Outline", LayoutList], ["export", "Export studio", Download], ["import", "Import studio", Upload],
      ] as const).map(([value, label, Icon]) => <button key={value} type="button" aria-pressed={screen === value} onClick={() => setScreen(value)}><Icon size={14} />{label}</button>)}</nav>
      <div className="app-body books-studio">
        {screen === "library" ? <LibraryScreen books={[currentBook]} selectedBookId={PREVIEW_BOOK_ID} creating={false} deletingBookId={null} onNew={() => setNewBookOpen(true)} onOpen={() => { const id = activeChapterId ?? chapters[0]?.id; if (id !== undefined) openChapter(id); }} onOpenScreen={(_id, next) => setScreen(next)} onDelete={() => undefined} onBatchExport={(ids, format) => runBookBatchExport([currentBook], ids, format)} />
          : screen === "manuscript" ? <ManuscriptScreen book={currentBook} chapters={chapters} activeChapter={activeChapter} focusMode={focusMode} onFocusModeChange={setFocusMode} onOpenOutline={() => setScreen("outline")} onOpenSettings={() => setScreen("settings")} onOpenScreen={(next) => setScreen(next)} onOpenBook={() => undefined} onNotesAction={(_action: BooksNotesAction) => undefined} onNewChapter={newChapter} onOpenChapter={openChapter} location={manuscriptLocation} onLocationHandled={() => setManuscriptLocation(undefined)} onOpenPlan={() => setScreen("plan")} onOpenExport={() => setScreen("export")} onOpenContents={() => setContentsOpen(true)} onNavigateSection={(direction) => { const index = chapters.findIndex((chapter) => chapter.id === activeChapterId); const next = chapters[index + direction]; if (next) openChapter(next.id); }} />
          : screen === "plan" ? <PlanScreen book={currentBook} chapters={chapters} activeChapterId={activeChapterId} onNewChapter={newChapter} onOpenChapter={openChapter} />
          : screen === "outline" ? <OutlineScreen book={currentBook} chapters={chapters} onNewChapter={newChapter} onOpenChapter={openChapter} onOpenMatter={() => setScreen("settings")} onOpenContents={() => setContentsOpen(true)} />
          : screen === "settings" ? <SettingsScreen book={currentBook} chapters={chapters} onOpenContents={() => setContentsOpen(true)} />
          : screen === "export" ? <main className="books-main"><ExportScreen book={currentBook} chapters={chapters} onNavigate={setScreen} onOpenChapter={openChapter} /></main>
          : screen === "import" ? <main className="books-main"><ImportFixture book={currentBook} chapters={chapters} /></main>
          : <CoverScreen book={currentBook} chapters={chapters} onOpenChapter={openChapter} onNavigate={setScreen} />}
        <NewManuscriptDialog open={newBookOpen} creating={false} onClose={() => setNewBookOpen(false)} onCreate={() => setNewBookOpen(false)} />
        <BooksContentsModal book={currentBook} chapters={chapters} open={contentsOpen} onClose={() => setContentsOpen(false)} onOpenOutline={() => { setContentsOpen(false); setScreen("outline"); }} onOpenChapter={(id) => { setContentsOpen(false); openChapter(id); }} />
      </div>
      <Toasts />
    </div>
  );
}

async function startPreview() {
  const [stored, storedChapters] = await Promise.all([loadCoverPreviewBook(), loadCoverPreviewChapters()]);
  let chapters = storedChapters.length ? storedChapters : stored ? [] : initialChapters;
  if (new URLSearchParams(location.search).get("paginationFixture") === "1") {
    const source = chapters.find((chapter) => chapter.id === -703) ?? initialChapters.find((chapter) => chapter.id === -703)!;
    if (!source.content.includes("END OF PAGINATION FIXTURE")) {
      const content = Array.from({ length: 90 }, (_, index) => `## Topic ${String(index + 1).padStart(3, "0")}\n\nPassage ${String(index + 1).padStart(3, "0")}. The tide carries a quiet record of the shore. We keep these observations together so every continuation page preserves the manuscript text and its place in the story.`).join("\n\n") + "\n\nEND OF PAGINATION FIXTURE";
      const chapter = { ...source, title: "Pagination study", content, layout_json: "" };
      await saveCoverPreviewChapter(chapter);
      chapters = [...chapters.filter((item) => item.id !== chapter.id), chapter];
    }
  }
  if (!stored) await saveCoverPreviewBook(initialBook);
  if (!storedChapters.length) for (const chapter of chapters) await saveCoverPreviewChapter(chapter);
  const fixtureBook = (id: number) => { if (id !== PREVIEW_BOOK_ID) throw new Error("Only the development fixture can be changed here."); };
  api.listChapters = async (id) => { fixtureBook(id); return loadCoverPreviewChapters(); };
  api.listNotes = async () => fixtureNotes.filter((note) => !note.archived);
  api.listArchived = async () => fixtureNotes.filter((note) => note.archived);
  api.getSetting = async () => null;
  api.setSetting = async () => undefined;
  api.listChapterSnapshots = listPreviewSnapshots;
  api.createChapterSnapshot = createPreviewSnapshot;
  api.deleteChapterSnapshot = deletePreviewSnapshot;
  api.restoreChapterSnapshot = restorePreviewSnapshot;
  api.createChapter = async (id, input) => { fixtureBook(id); return createCoverPreviewChapter(input); };
  api.updateChapter = async (id, title, content, chapterKind = "chapter", tocInclude = true, tocHeadingExclusions = []) => { await patchCoverPreviewChapter(id, { title, content, chapter_kind: chapterKind, toc_include: tocInclude, toc_heading_exclusions: tocHeadingExclusions }); };
  api.updateChapterLayout = async (id, layoutJson) => { await patchCoverPreviewChapter(id, { layout_json: layoutJson }); };
  api.updateChapterWorkflow = async (id, workflow) => patchCoverPreviewChapter(id, { workflow_json: serializeChapterWorkflow(workflow) });
  api.deleteChapter = deleteCoverPreviewChapter;
  api.reorderChapters = async (id, ids) => { fixtureBook(id); await reorderCoverPreviewChapters(ids); };
  let initialBooks = [stored ?? initialBook];
  useBooks.setState({
    books: initialBooks,
    chapters,
    selectedBookId: PREVIEW_BOOK_ID,
    activeChapterId: chapters[0]?.id ?? null,
    loaded: true,
    error: null,
    init: async () => undefined,
    updateBook: async (id, input) => {
      const next: Book = {
        ...initialBooks[0], id, title: input.title, subtitle: input.subtitle, author: input.author,
        description: input.description, genre: input.genre, status: input.status,
        trim_size: input.trimSize, font_family: input.fontFamily, font_size: input.fontSize,
        line_height: input.lineHeight, paragraph_spacing: input.paragraphSpacing, margin: input.margin,
        word_goal: input.wordGoal ?? initialBooks[0].word_goal, cover_color: input.coverColor ?? initialBooks[0].cover_color, dedication: input.dedication ?? initialBooks[0].dedication,
        epigraph: input.epigraph ?? initialBooks[0].epigraph, copyright_text: input.copyrightText ?? initialBooks[0].copyright_text, acknowledgements: input.acknowledgements ?? initialBooks[0].acknowledgements,
        toc_enabled: input.tocEnabled ?? initialBooks[0].toc_enabled, toc_title: input.tocTitle ?? initialBooks[0].toc_title, toc_depth: input.tocDepth ?? initialBooks[0].toc_depth,
        toc_include_front_matter: input.tocIncludeFrontMatter ?? initialBooks[0].toc_include_front_matter, toc_include_back_matter: input.tocIncludeBackMatter ?? initialBooks[0].toc_include_back_matter,
        layout_json: input.layoutJson ?? initialBooks[0].layout_json, updated_at: new Date().toISOString(),
      };
      await saveCoverPreviewBook(next);
      initialBooks = [next];
      useBooks.setState({ books: [next] });
    },
  });

  const root = import.meta.hot?.data.root ?? ReactDOM.createRoot(document.getElementById("root") as HTMLElement);
  useBookTabs.getState().openLibrary();
  useWorkspace.setState({ mode: "books", ready: true });
  if (import.meta.hot) import.meta.hot.data.root = root;
  root.render(<React.StrictMode><Preview /></React.StrictMode>);
}

void startPreview().catch((error) => {
  const element = document.getElementById("root");
  if (element) element.textContent = `Cover preview could not start: ${String(error)}`;
});
