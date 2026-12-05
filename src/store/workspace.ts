import { create } from "zustand";
import { api } from "../lib/api";

export type WorkspaceMode = "notes" | "books";
export type BooksSidebarPanel = "workspace" | "cover" | "shelf" | "sections";
export type NotesSidebarPanel = "all" | "favorites" | "tasks" | "archived" | "categories" | "tags" | "trash";

interface WorkspaceState {
  mode: WorkspaceMode;
  ready: boolean;
  booksSidebarCollapsed: boolean;
  booksSidebarAutoCollapsed: boolean;
  booksPanel: BooksSidebarPanel;
  notesPanel: NotesSidebarPanel;
  setBooksPanel: (panel: BooksSidebarPanel) => void;
  setNotesPanel: (panel: NotesSidebarPanel) => void;
  expandBooksSidebar: () => void;
  init: () => Promise<void>;
  setMode: (mode: WorkspaceMode) => void;
  toggle: () => void;
  toggleBooksSidebar: () => void;
  setBooksSidebarAutoCollapsed: (collapsed: boolean) => void;
}

const WORKSPACE_KEY = "ui.workspace";
const BOOKS_SIDEBAR_KEY = "ui.booksSidebarCollapsed";

export const useWorkspace = create<WorkspaceState>((set, get) => ({
  mode: "notes",
  ready: false,
  booksSidebarCollapsed: false,
  booksSidebarAutoCollapsed: false,
  booksPanel: "workspace",
  notesPanel: "all",
  setBooksPanel: (booksPanel) => set({ booksPanel }),
  setNotesPanel: (notesPanel) => set({ notesPanel }),
  expandBooksSidebar: () => {
    set({ booksSidebarCollapsed: false, booksSidebarAutoCollapsed: false });
    api.setSetting(BOOKS_SIDEBAR_KEY, "0").catch(() => {});
  },
  init: async () => {
    const [savedWorkspace, savedBooksSidebar] = await Promise.all([
      api.getSetting(WORKSPACE_KEY).catch(() => null),
      api.getSetting(BOOKS_SIDEBAR_KEY).catch(() => null),
    ]);
    const mode: WorkspaceMode = savedWorkspace === "books" ? "books" : "notes";
    set({ mode, booksSidebarCollapsed: savedBooksSidebar === "1", ready: true });
  },
  setMode: (mode) => {
    if (mode === get().mode) return;
    set({ mode });
    api.setSetting(WORKSPACE_KEY, mode).catch(() => {});
  },
  toggle: () => {
    get().setMode(get().mode === "notes" ? "books" : "notes");
  },
  toggleBooksSidebar: () => set((state) => {
    const booksSidebarCollapsed = !state.booksSidebarCollapsed;
    api.setSetting(BOOKS_SIDEBAR_KEY, booksSidebarCollapsed ? "1" : "0").catch(() => {});
    return { booksSidebarCollapsed, booksSidebarAutoCollapsed: false };
  }),
  setBooksSidebarAutoCollapsed: (booksSidebarAutoCollapsed) => set({ booksSidebarAutoCollapsed }),
}));
