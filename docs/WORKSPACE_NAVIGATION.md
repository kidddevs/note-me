# Workspace rails and navigation panels

Both workspaces have a permanent 56 px destination rail and a separate navigation
panel. Collapse/expand controls in the rail, titlebar, keyboard shortcuts and
native View menu affect the panel only. Selecting a destination reopens its
panel. The rail and workspace switcher remain available in the collapsed state
and in manuscript focus mode. Navigation chrome is excluded from print output.
Collapsed panels stay mounted but hidden, retaining their search and filter state
while removing their controls from keyboard navigation and accessibility trees.

## Books Studio

- **Workspace** shows Library, Manuscript, Outline, Section plan, Book settings,
  Export studio and Import studio.
- **Cover designer** is a separate rail destination. It opens the selected book's
  cover editor through the normal save-before-leaving path. With no selected
  manuscript, its panel directs the writer to Your shelf.
- **Your shelf** lists manuscripts and opens their existing book tabs. The +
  button uses the normal New manuscript dialog.
- **Sections** shows the selected manuscript's existing section rail, including
  add, search, reorder, kind, contents visibility and context-menu controls.

Switching only between panels retains the active editor. Actions that navigate
away from writing still pass through the manuscript draft-save guard. External
cover destinations, including Cmd/Ctrl+6 and command-palette actions, select the
Cover designer panel. Entering cover design automatically hides the navigation
panel to leave room for the design tools. The writer can reopen it at any time.
This automatic state clears when leaving cover design; explicit collapse keeps
its saved preference. The panel toggle uses the accent fill and border whenever
the panel is hidden, in either workspace, including manuscript focus mode.

## Notes

All Notes, Favorites, Tasks, Archive, Categories, Tags and Trash are icon-only
rail destinations with accessible names, selected states and hover help. Their
collections appear in the adjacent panel. Changing a collection keeps an open
note in the main editor; choosing a note opens its existing note tab. Collection
tabs opened elsewhere also synchronize the rail destination.

Categories and Tags show their groups first, then the selected group's notes.
The existing add/delete controls remain available. Collection panels reuse
`ViewTab`, `NoteList` and `TasksView`, retaining sort/filter, new-note, pin,
favorite, archive, task, restore and confirmed Trash actions. Notes use compact
rows with keyboard-accessible title buttons and an active-note highlight. Each
collection also has a local title/content search; it does not rewrite the note
or change the global search query. Archive and Trash honor the same sorting and
filtering as other collections.

The main workspace keeps its existing Home and collection views as landing and
overview surfaces. Opening notes from the navigation panel edits them in the
main area, with the existing autosave and tab-close behavior unchanged.

## Implementation

- `WorkspaceRail.tsx`: shared destination buttons, compact switcher, panel toggle
  and Preferences action. Uses application palette tokens in both themes.
- `WorkspaceSwitcher.tsx`: anchored portal menu with keyboard navigation,
  Escape/outside-click dismissal and the existing guarded workspace handoff.
- `store/workspace.ts`: independent, session-local `booksPanel` and `notesPanel`
  choices. Existing collapse settings retain their storage keys and meanings.
  `expandBooksSidebar()` clears explicit and automatic collapse and persists the
  expanded state through the typed settings API.
- `workspaceNavigation.ts`: maps Notes collection kinds to rail destinations.
  `notesPanelSelection()` returns no collection until a category/tag is selected.
- `BooksStudio.tsx` and `Sidebar.tsx`: own destination-specific panels and keep
  writes behind the existing stores and save guards.

On windows below 900 px the navigation panel overlays the main content
beside the rail. Only the panel closes; the rail is never hidden. The workspace
switcher menu is clamped to the viewport. No new production dependency or database
migration is required.

## Verification

Run `npm test`, `npm run build`, and `git diff --check`. Use the production Books
shell at `/cover-preview.html?shell=1&theme=dark` (or `light`) and the synthetic
Notes shell at `/notes-preview.html?navigation=1&theme=dark` (or `light`).

The Notes navigation fixture adds synthetic archived/trashed records `-903` and
`-904`, a category, a tag and a task beside the original spacing samples. It
stays in `noteme-notes-preview` IndexedDB and does not initialize the native app
or clipboard polling. Never inspect real Notes for navigation QA.

Check all rail destinations, retained editors, note opening, category/tag
drill-down, task toggles, archive/trash controls, collapse/reopen from both the
rail and titlebar, switcher dismissal/keyboard use, focus mode, save-before-
navigation and narrow/wide windows. Distinguish browser fixture results from
native installation and data-integrity checks.
