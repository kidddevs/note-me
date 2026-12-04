import React, { useMemo, useState } from "react";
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
import { LibraryScreen, NewManuscriptDialog, runBookBatchExport, type StudioScreen } from "./components/BooksStudio";
import { BooksContentsModal } from "./components/BooksContentsModal";
import { api } from "./lib/api";
import { orderBookChapters } from "./lib/bookToc";
import { serializeChapterWorkflow } from "./lib/bookWorkflow";
import { layoutForBook, serializeBookLayout } from "./lib/bookLayout";
import { parseMarkdownBookFile } from "./lib/bookMarkdownImport";
import { createCoverDocument } from "./lib/bookCoverDoc";
import { createPreviewSnapshot, deletePreviewSnapshot, listPreviewSnapshots, restorePreviewSnapshot } from "./lib/bookSnapshotPreview";
import { loadCoverPreviewBook, saveCoverPreviewBook, loadCoverPreviewChapters, saveCoverPreviewChapter, patchCoverPreviewChapter, createCoverPreviewChapter, deleteCoverPreviewChapter, reorderCoverPreviewChapters } from "./lib/bookCoverPreview";
import { useBooks } from "./store/books";
import { notify } from "./store/toast";
import type { ManuscriptDestination, ManuscriptLocation } from "./lib/bookManuscriptNavigation";
import type { ImportDestination } from "./lib/bookImportPlan";
import type { Book, Chapter } from "./lib/types";
import type { BooksNotesAction } from "./lib/workspaceActions";

// Development fixture only. It never opens a native database or uses real book ids.
if (!import.meta.env.DEV) throw new Error("The cover preview is available only in development.");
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
function Preview() {
  const currentBook = useBooks((state) => state.books[0]);
  const storedChapters = useBooks((state) => state.chapters);
  const chapters = useMemo(() => orderBookChapters(storedChapters), [storedChapters]);
  const activeChapterId = useBooks((state) => state.activeChapterId);
  const activeChapter = chapters.find((chapter) => chapter.id === activeChapterId) ?? chapters[0];
  const requested = new URLSearchParams(window.location.search).get("screen");
  const [screen, setScreen] = useState<StudioScreen>(requested && PREVIEW_SCREENS.includes(requested) ? requested as StudioScreen : "cover");
  const [newBookOpen, setNewBookOpen] = useState(false);
  const [contentsOpen, setContentsOpen] = useState(false);
  const [importDestinations, setImportDestinations] = useState<ImportDestination[]>([{ kind: "update", bookId: PREVIEW_BOOK_ID }]);
  const [manuscriptLocation, setManuscriptLocation] = useState<ManuscriptLocation>();
  const openChapter = (id: number, destination?: ManuscriptDestination) => { setManuscriptLocation(destination ? { bookId: PREVIEW_BOOK_ID, chapterId: id, destination } : undefined); useBooks.setState({ activeChapterId: id }); setScreen("manuscript"); };
  const newChapter = () => void useBooks.getState().createChapter(PREVIEW_BOOK_ID, "New section")
    .then((chapter) => openChapter(chapter.id))
    .catch((error) => notify("error", "Section could not be created", String(error)));
  const [focusMode, setFocusMode] = useState(false);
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
          : screen === "settings" ? <SettingsScreen book={currentBook} chapters={chapters} />
          : screen === "export" ? <main className="books-main"><ExportScreen book={currentBook} chapters={chapters} onNavigate={setScreen} onOpenChapter={openChapter} /></main>
          : screen === "import" ? <main className="books-main"><ImportScreen books={[currentBook]} notes={[]} preview={[initialImportPreview]} destinations={importDestinations} busy={false} onChooseFile={() => notify("info", "Development preview", "Native file selection is disabled in the isolated fixture.")} onChooseFolder={() => notify("info", "Development preview", "Native folder selection is disabled in the isolated fixture.")} onChooseNotes={() => notify("info", "Development preview", "Notes workspace selection is disabled in the isolated fixture.")} onDestinationChange={(index, destination) => setImportDestinations((current) => current.map((item, itemIndex) => itemIndex === index ? destination : item))} onLoadComparison={async () => ({ added: [], changed: [], unchanged: [], preserved: [] })} onClear={() => undefined} onImport={() => notify("info", "Development preview", "The isolated fixture never writes imported manuscripts.")} /></main>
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
  const chapters = storedChapters.length ? storedChapters : stored ? [] : initialChapters;
  if (!stored) await saveCoverPreviewBook(initialBook);
  if (!storedChapters.length) for (const chapter of chapters) await saveCoverPreviewChapter(chapter);
  const fixtureBook = (id: number) => { if (id !== PREVIEW_BOOK_ID) throw new Error("Only the development fixture can be changed here."); };
  api.listChapters = async (id) => { fixtureBook(id); return loadCoverPreviewChapters(); };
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
  if (import.meta.hot) import.meta.hot.data.root = root;
  root.render(<React.StrictMode><Preview /></React.StrictMode>);
}

void startPreview().catch((error) => {
  const element = document.getElementById("root");
  if (element) element.textContent = `Cover preview could not start: ${String(error)}`;
});
