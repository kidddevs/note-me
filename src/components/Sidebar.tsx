import { Archive, Folder, FolderPlus, Hash, Inbox, ListChecks, Plus, Star, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useNotes } from "../store/notes";
import { useTabs } from "../store/tabs";
import { useWorkspace, type NotesSidebarPanel } from "../store/workspace";
import { useTheme } from "../store/theme";
import { notesPanelForSelection, notesPanelSelection } from "../lib/workspaceNavigation";
import type { SidebarSelection } from "../lib/types";
import { CategoryModal } from "./Modals";
import { notify } from "../store/toast";
import { WorkspaceRail } from "./WorkspaceRail";
import { ViewTab } from "./ViewTab";

const PANELS = [
  { id: "all", label: "All Notes", Icon: Inbox },
  { id: "favorites", label: "Favorites", Icon: Star },
  { id: "tasks", label: "Tasks", Icon: ListChecks },
  { id: "archived", label: "Archive", Icon: Archive },
  { id: "categories", label: "Categories", Icon: Folder },
  { id: "tags", label: "Tags", Icon: Hash },
  { id: "trash", label: "Trash", Icon: Trash2 },
] as const;

export function Sidebar({ collapsed }: { collapsed: boolean }) {
  const selection = useNotes((s) => s.selection);
  const setSelection = useNotes((s) => s.setSelection);
  const categories = useNotes((s) => s.categories);
  const tags = useNotes((s) => s.tags);
  const addCategory = useNotes((s) => s.addCategory);
  const removeCategory = useNotes((s) => s.removeCategory);
  const addTag = useNotes((s) => s.addTag);
  const removeTag = useNotes((s) => s.removeTag);
  const panel = useWorkspace((s) => s.notesPanel);
  const setPanel = useWorkspace((s) => s.setNotesPanel);
  const tabs = useTabs((s) => s.tabs);
  const activeId = useTabs((s) => s.activeId);
  const activeTab = tabs.find((tab) => tab.id === activeId);
  const [catModal, setCatModal] = useState(false);
  const title = PANELS.find((item) => item.id === panel)!.label;
  const chosen = notesPanelSelection(panel, selection);
  useEffect(() => {
    if (activeTab?.kind !== "view" || !activeTab.view) return;
    const view = activeTab.view;
    setPanel(notesPanelForSelection(view));
    if (view.kind !== "search") {
      if ((view.kind === "category" || view.kind === "tag") && view.id !== undefined) setSelection({ kind: view.kind, id: view.id });
      else if (view.kind !== "category" && view.kind !== "tag") setSelection({ kind: view.kind });
    }
  }, [activeId]);
  const expand = () => { if (useTheme.getState().sidebarCollapsed) useTheme.getState().toggleSidebar(); };
  const selectPanel = (next: NotesSidebarPanel) => {
    setPanel(next); expand();
    if (next !== "categories" && next !== "tags") {
      setSelection({ kind: next });
      useNotes.getState().setSearchQuery("");
      if (activeTab?.kind !== "note") useTabs.getState().openView({ kind: next }, PANELS.find((item) => item.id === next)!.label);
    }
  };
  const selectGroup = (next: SidebarSelection) => { setSelection(next); expand(); };
  const searchView = activeTab?.view?.kind === "search" && panel === "all" ? activeTab.view : null;
  return <aside className={`sidebar workspace-navigation ${collapsed ? "collapsed" : ""}`} aria-label="Notes navigation">
    <WorkspaceRail label="Notes destinations" collapsed={collapsed} onToggle={() => useTheme.getState().toggleSidebar()} items={PANELS.map((item) => ({ ...item, active: panel === item.id, onClick: () => selectPanel(item.id) }))} />
    <section hidden={collapsed} className="workspace-panel notes-navigation-panel" aria-label={`${title} panel`}>
      <header className="workspace-panel-heading"><div><span>Notes workspace</span><h2>{title}</h2></div>
        {panel === "categories" && <button className="icon-btn" title="New category" aria-label="New category" onClick={() => setCatModal(true)}><FolderPlus size={18} /></button>}
        {panel === "tags" && <button className="icon-btn" title="New tag" aria-label="New tag" onClick={() => { const name = window.prompt("Tag name") ?? ""; if (name.trim()) void addTag(name.trim(), "#a56b3e"); }}><Plus size={18} /></button>}
      </header>
      {(panel === "categories" || panel === "tags") && <div className="workspace-group-list">
        {panel === "categories" ? categories.map((category) => <button key={category.id} className={`nav-item ${selection.kind === "category" && selection.id === category.id ? "active" : ""}`} onClick={() => selectGroup({ kind: "category", id: category.id })} onContextMenu={(event) => { event.preventDefault(); if (window.confirm(`Delete category "${category.name}"? Notes inside will not be deleted.`)) void removeCategory(category.id); }}><Folder size={15} style={{ color: category.color }} /><span className="nav-label">{category.name}</span><span className="nav-count">{category.note_count}</span></button>) : tags.map((tag) => <button key={tag.id} className={`nav-item ${selection.kind === "tag" && selection.id === tag.id ? "active" : ""}`} onClick={() => selectGroup({ kind: "tag", id: tag.id })} onContextMenu={(event) => { event.preventDefault(); if (window.confirm(`Delete tag "${tag.name}"?`)) void removeTag(tag.id); }}><Hash size={15} style={{ color: tag.color }} /><span className="nav-label">{tag.name}</span><span className="nav-count">{tag.note_count}</span></button>)}
        {(panel === "categories" ? categories : tags).length === 0 && <p className="workspace-panel-empty">No {panel} yet. Use + to create one.</p>}
      </div>}
      {chosen || searchView ? <ViewTab compact key={searchView ? `search:${searchView.query}` : `${chosen!.kind}:${"id" in chosen! ? chosen.id : ""}`} view={searchView ?? chosen!} title={title} /> : <p className="workspace-panel-empty">Choose {panel === "categories" ? "a category" : "a tag"} to see its notes.</p>}
    </section>
    {catModal && <CategoryModal onClose={() => setCatModal(false)} onCreate={async (name, color, icon) => { await addCategory(name, color, icon); setCatModal(false); notify("success", "Category created", name); }} />}
  </aside>;
}
