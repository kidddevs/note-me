import type { SidebarSelection, ViewKind } from "./types";
import type { NotesSidebarPanel } from "../store/workspace";

export function notesPanelForSelection(selection: { kind: ViewKind }): NotesSidebarPanel {
  return selection.kind === "category" ? "categories" : selection.kind === "tag" ? "tags" : selection.kind === "search" ? "all" : selection.kind;
}

/** A group panel shows notes only after its category/tag has been chosen. */
export function notesPanelSelection(panel: NotesSidebarPanel, selection: SidebarSelection): SidebarSelection | null {
  if (panel === "categories") return selection.kind === "category" ? selection : null;
  if (panel === "tags") return selection.kind === "tag" ? selection : null;
  return { kind: panel };
}
