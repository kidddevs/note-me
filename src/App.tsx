import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { emit, listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { TitleBar, TabContextMenu } from "./components/TitleBar";
import { Sidebar } from "./components/Sidebar";
import { Editor } from "./components/Editor";
import { ViewTab } from "./components/ViewTab";
import { HomeView } from "./components/HomeView";
import { ClipboardPanel } from "./components/ClipboardPanel";
import { QuickCapture } from "./components/QuickCapture";
import { Palette } from "./components/Palette";
import { Toasts } from "./components/Toasts";
import { BookStudioWriteGuard } from "./components/BookStudioWriteGuard";
import { SettingsModal } from "./components/Modals";
import { ShortcutsModal } from "./components/ShortcutsModal";
import { AboutModal } from "./components/AboutModal";
import { WelcomeSplash } from "./components/WelcomeSplash";
import { ReleaseNotesModal } from "./components/ReleaseNotesModal";
import { useNotes, openNoteInTab } from "./store/notes";
import { useTabs } from "./store/tabs";
import { useBookTabs } from "./store/bookTabs";
import { useBooks } from "./store/books";
import { useTheme } from "./store/theme";
import { useWorkspace } from "./store/workspace";
import { notify } from "./store/toast";
import { createFromTemplate, importFilesAsNotes } from "./lib/actions";
import { api } from "./lib/api";
import { bootSurfaceForSettings, RELEASE_NOTES_SEEN_VERSION_KEY, WELCOME_SEEN_VERSION_KEY, type BootSurface } from "./lib/appBoot";
import { CURRENT_VERSION } from "./lib/releaseNotes";
import { openExternal } from "./lib/openExternal";
import type { BooksNotesAction } from "./lib/workspaceActions";

const BooksStudio = lazy(() => import("./components/BooksStudio").then(({ BooksStudio: Studio }) => ({ default: Studio })));
const DOCUMENTATION_URL = "https://github.com/kidddevs/note-me#readme";
const ISSUE_URL = "https://github.com/kidddevs/note-me/issues/new";

async function exportAllNotes() {
  try {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const { writeTextFile } = await import("@tauri-apps/plugin-fs");
    const dir = await open({ directory: true, title: "Choose export folder" });
    if (typeof dir !== "string" || !dir) return;
    const s = useNotes.getState();
    const all = [...s.notes, ...s.archived];
    let count = 0;
    for (const n of all) {
      const name = (n.title || "Untitled")
        .replace(/[\\/:*?"<>|]/g, "_")
        .slice(0, 120);
      try {
        const md = `# ${n.title || "Untitled"}\n\n${n.content}\n\n---\n_Created ${n.created_at} · Updated ${n.updated_at}_`;
        await writeTextFile(`${dir}/${name}.md`, md);
        count++;
      } catch {
        // skip unreadable files
      }
    }
    notify("success", `Exported ${count} notes`, dir);
  } catch {
    notify("error", "Export failed", "Could not write export folder");
  }
}

export default function App() {
  const loaded = useNotes((s) => s.loaded);
  const themeReady = useTheme((s) => s.ready);
  const workspace = useWorkspace((s) => s.mode);
  const sidebarCollapsed = useTheme((s) => s.sidebarCollapsed);
  const clipboardOpen = useNotes((s) => s.clipboardOpen);
  const toggleClipboardPanel = useNotes((s) => s.toggleClipboardPanel);
  const refresh = useNotes((s) => s.refresh);
  const tabs = useTabs((s) => s.tabs);
  const activeId = useTabs((s) => s.activeId);
  const activeTab = tabs.find((t) => t.id === activeId);
  const bookTabs = useBookTabs((s) => s.tabs);
  const activeBookTabId = useBookTabs((s) => s.activeId);
  const activeBookTab = bookTabs.find((tab) => tab.id === activeBookTabId);
  const booksReady = useBooks((s) => s.loaded);
  const selectedBookId = useBooks((s) => s.selectedBookId);
  const activeChapterId = useBooks((s) => s.activeChapterId);
  const noteCount = useNotes((s) => s.notes.length + s.archived.length);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [updatesRequested, setUpdatesRequested] = useState(0);
  const [releaseNotesOpen, setReleaseNotesOpen] = useState(false);
  const [newBookRequest, setNewBookRequest] = useState(0);
  const [bootSurface, setBootSurface] = useState<BootSurface | "checking">("checking");
  const [releasePending, setReleasePending] = useState(false);
  const clipboardWatch = useRef<number | null>(null);
  const lastClip = useRef("");
  const pendingFileOpens = useRef<string[]>([]);

  const performNotesAction = useCallback((action: BooksNotesAction) => {
    useWorkspace.getState().setMode("notes");
    if (action.type === "template") {
      void createFromTemplate(action.template);
    } else if (action.type === "import-files") {
      void importFilesAsNotes(action.paths);
    } else {
      void exportAllNotes();
    }
  }, []);

  const requestBooksNotesAction = useCallback((action: BooksNotesAction) => {
    if (useWorkspace.getState().mode === "books") {
      window.dispatchEvent(new CustomEvent("request-books-notes-action", { detail: action }));
      return;
    }
    performNotesAction(action);
  }, [performNotesAction]);

  useEffect(() => {
    useWorkspace.getState().init();
    useTheme.getState().init().then(() => {
      useNotes.getState().init();
    });
  }, []);

  useEffect(() => {
    void emit("menu-state", {
      workspace,
      notes_ready: loaded,
      books_ready: true,
      books_loaded: booksReady,
      note_count: noteCount,
      active_note: workspace === "notes" && activeTab?.kind === "note",
      can_find: workspace === "notes"
        ? activeTab?.kind === "note"
        : activeBookTab?.kind === "book"
          && activeBookTab.screen === "manuscript"
          && selectedBookId !== null
          && activeChapterId !== null,
      book_selected: workspace === "books"
        && activeBookTab?.kind === "book"
        && selectedBookId !== null,
      note_tab_count: tabs.length,
      book_tab_count: bookTabs.length,
    }).catch(() => {});
  }, [
    activeBookTab?.kind,
    activeBookTab?.screen,
    activeChapterId,
    activeTab?.kind,
    bookTabs.length,
    booksReady,
    loaded,
    noteCount,
    selectedBookId,
    tabs.length,
    workspace,
  ]);

  useEffect(() => {
    const unlisteners: (() => void)[] = [];
    listen("notes-changed", () => refresh()).then((u) => unlisteners.push(u));
    listen("clipboard-changed", () => refresh()).then((u) => unlisteners.push(u));
    listen("global-shortcut", (e) => {
      if (e.payload === "toggle-clipboard") toggleClipboardPanel();
    }).then((u) => unlisteners.push(u));
    listen<string[]>("open-files", (e) => {
      const paths = e.payload;
      if (!Array.isArray(paths) || paths.length === 0) return;
      if (!useNotes.getState().loaded) {
        pendingFileOpens.current.push(...paths);
        return;
      }
      requestBooksNotesAction({ type: "import-files", paths });
    }).then((u) => unlisteners.push(u));
    listen<string>("menu", (e) => {
      switch (e.payload) {
        case "quit":
          // The shared close owner drains Notes and Studio drafts before destroy.
          void getCurrentWindow().close().catch((error) => notify("error", "Could not close the window", String(error)));
          break;
        case "new-note":
          if (useWorkspace.getState().mode === "books") {
            useWorkspace.getState().setMode("books");
            setNewBookRequest((request) => request + 1);
          } else {
            useWorkspace.getState().setMode("notes");
            useNotes.getState().createNote().then((n) => n && openNoteInTab(n));
          }
          break;
        case "new-book":
          useWorkspace.getState().setMode("books");
          setNewBookRequest((request) => request + 1);
          break;
        case "new-tab":
          if (useWorkspace.getState().mode === "books") {
            useBookTabs.getState().openLibrary();
          } else {
            useWorkspace.getState().setMode("notes");
            useTabs.getState().openHome();
          }
          break;
        case "workspace-notes":
          if (useWorkspace.getState().mode === "books") {
            window.dispatchEvent(new CustomEvent("request-books-workspace", { detail: "notes" }));
          } else {
            useWorkspace.getState().setMode("notes");
          }
          break;
        case "workspace-books":
          useWorkspace.getState().setMode("books");
          break;
        case "close-tab":
          if (useWorkspace.getState().mode === "books") {
            useBookTabs.getState().closeTab(useBookTabs.getState().activeId ?? "");
          } else {
            useTabs.getState().closeTab(useTabs.getState().activeId ?? "");
          }
          break;
        case "palette":
          window.dispatchEvent(new CustomEvent(
            useWorkspace.getState().mode === "books" ? "open-books-palette" : "open-palette",
          ));
          break;
        case "open-cover":
          if (useWorkspace.getState().mode === "books") {
            window.dispatchEvent(new CustomEvent("open-books-screen", { detail: "cover" }));
          }
          break;
        case "open-export":
          if (useWorkspace.getState().mode === "books") {
            window.dispatchEvent(new CustomEvent("open-books-screen", { detail: "export" }));
          }
          break;
        case "open-import":
          if (useWorkspace.getState().mode === "books") {
            window.dispatchEvent(new CustomEvent("open-books-screen", { detail: "import" }));
          }
          break;
        case "open-outline":
          if (useWorkspace.getState().mode === "books") {
            window.dispatchEvent(new CustomEvent("open-books-screen", { detail: "outline" }));
          }
          break;
        case "open-plan":
          if (useWorkspace.getState().mode === "books") {
            window.dispatchEvent(new CustomEvent("open-books-screen", { detail: "plan" }));
          }
          break;
        case "open-book-settings":
          if (useWorkspace.getState().mode === "books") {
            window.dispatchEvent(new CustomEvent("open-books-screen", { detail: "settings" }));
          }
          break;
        case "update-toc":
          if (useWorkspace.getState().mode === "books") {
            window.dispatchEvent(new CustomEvent("open-books-toc"));
          }
          break;
        case "settings":
          setSettingsOpen(true);
          break;
        case "shortcuts":
          setShortcutsOpen(true);
          break;
        case "about":
          setAboutOpen(true);
          break;
        case "check-updates":
          setAboutOpen(true);
          setUpdatesRequested((count) => count + 1);
          break;
        case "release-notes":
          setBootSurface("ready");
          setReleaseNotesOpen(true);
          break;
        case "find":
          window.dispatchEvent(new CustomEvent("open-find"));
          break;
        case "toggle-theme":
          useTheme.getState().cycleTheme();
          break;
        case "toggle-sidebar":
          useTheme.getState().toggleSidebar();
          break;
        case "next-tab":
          if (useWorkspace.getState().mode === "books") useBookTabs.getState().activateRelative(1);
          else useTabs.getState().activateRelative(1);
          break;
        case "prev-tab":
          if (useWorkspace.getState().mode === "books") useBookTabs.getState().activateRelative(-1);
          else useTabs.getState().activateRelative(-1);
          break;
        case "export-all":
          requestBooksNotesAction({ type: "export-all" });
          break;
        case "print-note":
          window.print();
          break;
        case "import-files":
          requestBooksNotesAction({ type: "import-files" });
          break;
        case "help-docs":
          void openExternal(DOCUMENTATION_URL);
          break;
        case "help-report":
          void openExternal(ISSUE_URL);
          break;
        case "new-daily":
          requestBooksNotesAction({ type: "template", template: "daily" });
          break;
        case "new-meeting":
          requestBooksNotesAction({ type: "template", template: "meeting" });
          break;
        case "new-journal":
          requestBooksNotesAction({ type: "template", template: "journal" });
          break;
      }
    }).then((u) => unlisteners.push(u));
    return () => unlisteners.forEach((u) => u());
  }, [requestBooksNotesAction]);

  useEffect(() => {
    if (!loaded || pendingFileOpens.current.length === 0) return;
    const paths = pendingFileOpens.current.splice(0);
    requestBooksNotesAction({ type: "import-files", paths });
  }, [loaded, requestBooksNotesAction]);

  useEffect(() => {
    if (!themeReady || !loaded) return;
    let active = true;
    void Promise.all([
      api.getSetting(WELCOME_SEEN_VERSION_KEY),
      api.getSetting(RELEASE_NOTES_SEEN_VERSION_KEY),
    ]).then(([welcomeSeenVersion, releaseNotesSeenVersion]) => {
      if (!active) return;
      const decision = bootSurfaceForSettings(welcomeSeenVersion, releaseNotesSeenVersion, CURRENT_VERSION);
      setReleasePending(decision.releasePending);
      setBootSurface(decision.surface);
    }).catch(() => {
      if (active) setBootSurface("ready");
    });
    return () => {
      active = false;
    };
  }, [loaded, themeReady]);

  const closeWelcome = () => {
    void api.setSetting(WELCOME_SEEN_VERSION_KEY, CURRENT_VERSION).catch(() => {});
    setBootSurface(releasePending ? "release-notes" : "ready");
  };

  const closeReleaseNotes = () => {
    void api.setSetting(RELEASE_NOTES_SEEN_VERSION_KEY, CURRENT_VERSION).catch(() => {});
    setReleasePending(false);
    setReleaseNotesOpen(false);
    setBootSurface("ready");
  };

  // poll clipboard for changes (cross-platform history capture)
  useEffect(() => {
    clipboardWatch.current = window.setInterval(async () => {
      try {
        const { readText } = await import(
          "@tauri-apps/plugin-clipboard-manager"
        );
        const text = await readText();
        if (text && text.trim() && text !== lastClip.current) {
          lastClip.current = text;
          await useNotes.getState().captureClipboard();
        }
      } catch {
        // clipboard unavailable
      }
    }, 1500);
    return () => {
      if (clipboardWatch.current) window.clearInterval(clipboardWatch.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ",") {
        e.preventDefault();
        setSettingsOpen(true);
      } else if ((e.metaKey || e.ctrlKey) && e.key === "/") {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      }
    };
    const onOpenSettings = () => setSettingsOpen(true);
    const onOpenShortcuts = () => setShortcutsOpen(true);
    const onOpenAbout = () => setAboutOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-settings", onOpenSettings);
    window.addEventListener("open-shortcuts", onOpenShortcuts);
    window.addEventListener("open-about", onOpenAbout);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-settings", onOpenSettings);
      window.removeEventListener("open-shortcuts", onOpenShortcuts);
      window.removeEventListener("open-about", onOpenAbout);
    };
  }, []);

  // drag & drop import of .md/.txt files anywhere in the app
  useEffect(() => {
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      const files = [...(e.dataTransfer?.files ?? [])];
      const textFiles = files.filter((f) => /\.(md|markdown|txt)$/i.test(f.name));
      if (textFiles.length === 0) return;
      e.preventDefault();
      const paths = textFiles
        .map((f) => (f as File & { path?: string }).path)
        .filter((p): p is string => !!p);
      if (paths.length === 0) {
        notify("info", "Drop images onto the editor to attach them");
        return;
      }
      requestBooksNotesAction({ type: "import-files", paths });
    };
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
  }, [requestBooksNotesAction]);

  return (
    <div className="app">
      <BookStudioWriteGuard />
      <TitleBar />
      <div className="app-body">
        {workspace === "books" ? (
          <>
            <Suspense fallback={<div className="books-loading"><div className="spinner" /><span>Opening Books Studio...</span></div>}>
              <BooksStudio openNewBookRequest={newBookRequest} onNewBookRequestHandled={() => setNewBookRequest(0)} onNotesAction={performNotesAction} />
            </Suspense>
            {clipboardOpen && <ClipboardPanel />}
          </>
        ) : (
          <>
            <Sidebar collapsed={sidebarCollapsed} />
            <div
              style={{
                flex: 1,
                minWidth: 0,
                display: "flex",
                flexDirection: "column",
                background: "var(--bg)",
              }}
            >
              {!loaded ? (
                <div className="empty-state" style={{ flex: 1 }}>
                  <div className="spinner" />
                </div>
              ) : activeTab ? (
                activeTab.kind === "note" ? (
                  <Editor noteId={activeTab.noteId!} tabId={activeTab.id} />
                ) : activeTab.view?.kind === "all" ? (
                  <HomeView />
                ) : (
                  <ViewTab view={activeTab.view!} title={activeTab.title} />
                )
              ) : (
                <HomeView />
              )}
            </div>
            {clipboardOpen && <ClipboardPanel />}
          </>
        )}
      </div>
      {workspace === "notes" && <QuickCapture />}
      {workspace === "notes" && <Palette />}
      <Toasts />
      <TabContextMenu />
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
      {shortcutsOpen && <ShortcutsModal onClose={() => setShortcutsOpen(false)} />}
      {aboutOpen && (
        <AboutModal
          onClose={() => setAboutOpen(false)}
          autoCheckKey={updatesRequested}
        />
      )}
      {bootSurface === "welcome" && <WelcomeSplash onClose={closeWelcome} />}
      {bootSurface === "release-notes" && <ReleaseNotesModal onClose={closeReleaseNotes} />}
      {releaseNotesOpen && <ReleaseNotesModal onClose={closeReleaseNotes} />}
    </div>
  );
}
