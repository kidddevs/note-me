# NoteMe Architecture

The permanent destination rails and collapsible workspace panels are documented
in [Workspace navigation](WORKSPACE_NAVIGATION.md). Shared Settings, About,
keyboard shortcuts and dialog behavior are documented in [App settings](APP_SETTINGS.md).
Generated contents placement, physical folios, DOCX fields and print preparation
are documented in [TOC and pagination](STUDIO_PAGINATION.md).

For cover designer document contracts, shared color tools, layer ordering,
background images, history, and browser QA, see [Cover designer](COVER_DESIGNER.md).
For the shared photo library, page-image focal crops, source details and export
contracts, see [Studio images](STUDIO_IMAGES.md).
Shared selection geometry, cover transforms and page arrangement are documented
in [Studio selection](STUDIO_SELECTION.md).
Section planning, its native SQLite contract and independent chapter saves are
documented in [Studio planning](STUDIO_PLANNING.md).
Manuscript navigation, whole-book prose search and draft-safe editor handoffs are
documented in [Manuscript editing](STUDIO_MANUSCRIPT.md).
Library cards, export choices, and file and print output are documented in
[Studio publishing](STUDIO_PUBLISHING.md).
Source conversion, destination review and atomic native imports are documented
in [Import Studio](STUDIO_IMPORT.md).

## Overview

NoteMe is a Tauri 2 desktop application. A Rust process owns the window, native integration (menus, global shortcuts, clipboard), and a local SQLite database. The UI is a React 18 + Vite webview that talks to Rust exclusively through typed `invoke` calls and `emit`/`listen` events.

```
┌────────────────────────── Webview (React) ──────────────────────────┐
│  TitleBar  Notes workspace / Books Studio  Palette ...              │
│  stores: tabs · bookTabs · notes · books · workspace · theme · toast  │
└──────┬──────────────────────────────┬───────────────────────────────┘
       │ invoke (typed commands)      │ events (emit/listen)
┌──────▼──────────────────────────────▼───────────────────────────────┐
│                           Rust (Tauri 2)                            │
│  commands.rs: notes + books      lib.rs: window, macOS menu,        │
│  db.rs: SQLite (WAL, bundled)     global shortcuts, plugins          │
└──────────────────────────────────────────────────────────────────────┘
```

## Data flow

- **Reads**: frontend calls `api.listNotes()` → `invoke("list_notes")` → SQL. The `useNotes` zustand store caches everything (`notes`, `archived`, `trashed`, `categories`, `tags`, `clipboard`, `stats`) and is the single source of truth for the UI.
- **Notes writes**: optimistic UI and a copied per-note draft → serialized/debounced `update_note` (600ms) → Rust emits `notes-changed` → revision-guarded store refresh merges any newer pending draft. Tab unmount flushes its note and the app close guard drains all pending writes.
- **Books writes**: `useBooks` keeps books and chapters separate from notes → typed `create/update_*` commands → SQLite. Chapter text is autosaved after 700ms and book settings after 900ms; dirty editor/settings state intercepts native window close long enough to finish the latest local write.
- **Events**: `notes-changed`, `clipboard-changed` (Rust → frontend), `global-shortcut` (`quick-capture` / `toggle-clipboard`), `menu` (native menu item ids), and `open-files` for associated Markdown/text files.

## Windows

The main window is created in Rust (`lib.rs` → `setup`) so it can be platform-specific:

- **macOS**: `decorations: true` + `TitleBarStyle::Overlay` + `hidden_title` + traffic lights at `(16, 24)` → native buttons/corners/shadows; the webview draws a 44px titlebar and begins its controls at 80px so the native controls and web controls share a 22px centerline.
- **Windows/Linux**: `decorations: false` → fully custom titlebar with min/max/close rendered in React, drag via `data-tauri-drag-region`, double-click to maximize.

Default size 420×520 (note-taker feel, with a persistent destination rail and an overlay navigation panel below 900px); `tauri-plugin-window-state` persists size/position afterwards. `tauri-plugin-single-instance` focuses the existing window on relaunch.

## macOS native menu

Built in `setup_macos_menu` with `tauri::menu`:

- App menu: About / Check for Updates… / Release Notes / Preferences / Services / Hide / Quit.
- File: New Note or New Manuscript (⌘N follows the active workspace), New Manuscript… (⌘⌥N), New Tab (⌘T), note templates, import/export, Close Tab (⌘W), Close Window, and Print Note… (⌘P).
- Edit: undo/redo/cut/copy/paste/select-all (predefined — these keep clipboard shortcuts working in the webview).
- View: the workspace-aware Command Palette (⌘⇧P), Quick Capture, Clipboard History, Toggle Sidebar (⌘⌃S), Toggle Appearance (⌘⇧T), Notes, Books Studio, Outline (⌘3), Book Settings (⌘4), Export Studio (⌘5), Cover Designer (⌘6), Section Plan (⌘7), Import Studio (⌘8), and Fullscreen. Books Studio destinations are enabled only when a manuscript tab is active, except Import Studio, which can prepare a new book before one is selected.
- Window: workspace-aware Next/Previous Tab, Minimize, Zoom, and Bring All to Front.

Custom items emit `"menu"` events (or `"global-shortcut"` for capture/clipboard) handled in `App.tsx`. The webview emits a small `"menu-state"` snapshot whenever the workspace, active tab, manuscript section, or note readiness changes; Rust uses it to disable unavailable commands, keep Notes / Books Studio switching honest, and rename the ⌘N item to match the active workspace. Global shortcuts (`⌘⇧N`, `⌘⇧V`) are registered with `tauri-plugin-global-shortcut` and work system-wide.

## Editing pipeline

Notes spacing and draft persistence are documented in [Notes editor](NOTES_EDITOR.md). Notes use a shared spacing-aware renderer for rich text and preview, with explicit authored breaks and blank rows. Their independent in-memory save queue survives tab unmount, protects pending drafts during refresh, and joins the single app-wide native close guard. The macOS application-menu Quit action uses that same guarded window-close path. Browser validation uses synthetic negative-id notes in a separate IndexedDB fixture and never initializes the native application or clipboard polling.

- **Markdown modes** (`edit`/`split`/`preview`): a plain `<textarea>` + `react-markdown` + `remark-gfm` preview. Toolbar helpers mutate the textarea via selection-aware insert/wrap.
- **Rich text mode**: a `contenteditable` div (`RichTextEditor.tsx`). Notes render through `noteMarkdownToHtml()` and serialize changed DOM with `noteHtmlToMarkdown()`, preserving authored spacing. Untouched blur/mode changes do not rewrite Markdown. The shared `richtext.tsx` converters retain their original manuscript behavior.
- Keyboard shortcuts run only in the active mode; `execCommand` (legacy but universally supported in WKWebView/WebView2/WebKitGTK) powers rich text formatting.

## Database schema

```sql
settings(key TEXT PRIMARY KEY, value TEXT)
categories(id, name, color, icon, sort_order, created_at)
notes(id, title, content, category_id →categories, pinned, favorite,
      archived, trashed, trashed_at, created_at, updated_at)
tags(id, name UNIQUE, color)
note_tags(note_id →notes, tag_id →tags, PK(note_id, tag_id))
clipboard_items(id, kind, content, created_at)
books(id, title, subtitle, author, description, genre, status, trim_size,
      font_family, font_size, line_height, paragraph_spacing, margin,
       word_goal, cover_color, dedication, epigraph, copyright_text,
       acknowledgements, toc_enabled, toc_title, toc_depth,
       toc_include_front_matter, toc_include_back_matter, layout_json,
       created_at, updated_at)
book_chapters(id, book_id →books, chapter_kind, title, content, position,
              toc_include, toc_heading_exclusions, layout_json,
              created_at, updated_at)
```

WAL mode, `foreign_keys = ON`. Trash is a soft delete (`trashed = 1`); `empty_trash` / `delete_note_forever` are the only hard deletes. On startup `purge_old_trash` hard-deletes notes trashed more than 30 days ago. Snippets are computed in Rust (`fill_tags` strips whitespace).

## Tasks aggregation

`list_tasks` scans every non-trashed, non-archived note's content line-by-line for GFM task markers (`- [ ] ` / `- [x] `, `*` bullets too) and returns flat `TaskItem`s (`note_id`, `line_index`, `text`, `done`). The Tasks view groups them by note; toggling a checkbox splices the exact line in the source note's markdown and saves through the normal pipeline.

## Attachments

Pasting/dropping an image calls `save_attachment(data, ext)` which writes `app_data/attachments/img-<nanos>.<ext>` and returns the absolute path. The frontend wraps it with `convertFileSrc()` and inserts standard `![image](...)` markdown, so notes stay portable plain-text. Rendering uses Tauri's asset protocol, enabled with the `protocol-asset` feature and scoped to `$APPDATA/attachments/**` in `tauri.conf.json`.

## Clipboard capture

The frontend polls `readText()` every 1.5s; on change it calls `save_clipboard_item`, which dedupes (latest copy wins) and caps history in UI (last 100). The panel is a right-side overlay (`ClipboardPanel`), toggleable from anywhere via the global shortcut.

## Workspace architecture

NoteMe is a two-workspace application in one native window. `useWorkspace` persists the selected top-level mode through the existing `settings` table, defaulting to `notes` when no preference exists. The titlebar switcher and macOS View menu both change this mode.

The Notes workspace owns note tabs, the notes sidebar, Quick Capture, Clipboard History, and the notes command palette. The Books Studio workspace owns its library tab, book tabs, shelf, section rail, outline, settings, and export screens. Both workspaces expose the same five titlebar utilities (appearance, search, preferences, clipboard history, sidebar), and their tab strips support opening, closing, middle-click close, drag reorder, and relative navigation. Note tabs and book tabs live in separate stores and stay in memory while the other workspace is active, so the Books UI never routes manuscript actions through the note store. Workspace mode, the Books sidebar state, selected manuscript, and active section are persisted through the settings table; stale saved ids are discarded during initialization. Active sections use per-book setting keys, with the former global key retained as a migration fallback, so switching manuscripts returns each book to its own last writing position.

Books use first-class `books` and `book_chapters` tables instead of serialized settings or note categories. This keeps manuscript metadata, chapter order, and publishing controls independent from note organization. Chapter kinds preserve semantic structure for title pages, magazine covers and mastheads, editorial features and departments, front matter, story sections, appendices, advertisements, and back matter. The shared vocabulary lives in `src/lib/chapterKinds.ts` and mirrors the Rust validation whitelist. Starter templates and paper systems live in `src/lib/bookTemplates.ts` and `src/lib/bookLayout.ts`; they seed a book with the right trim size, margins, typography, editorial styles, and section sequence without hard-coding any UI state. Rust validates publishing ranges, enum-like fields, layout JSON, section kinds, and heading-exclusion payloads before writes; update/delete commands reject missing records instead of silently succeeding. The current export layer produces EPUB 3, DOCX, styled HTML, Markdown, and plain text; the system print proof uses the manuscript typography and print page rules. Named paragraph styles are emitted as scoped CSS for HTML, EPUB, and print, so kickers, standfirsts, drop caps, rules, shading, and custom widths survive outside the canvas. Running-header tokens resolve issue metadata (`{{volume}}`, `{{issue}}`, `{{season}}`, `{{year}}`, `{{issueLine}}`) from the layout, while `{{title}}`, `{{author}}`, `{{section}}`, and `{{page}}` remain book-derived. Section page masters can also override the running header, footer, and page-number rule so magazine departments and features carry their own furniture through preview, HTML, EPUB, and print.

The manuscript template contract now derives stable core/optional section plans
from `src/lib/bookTemplates.ts`. The New manuscript flow lets writers choose
those sections before creation, while the Sections rail uses the shared
vocabulary for later add/remove/reorder/type changes. Each genre plan can restore
its missing optional sections with the original title, starter copy, and page
master. The vocabulary includes forewords, prefaces, introductions, prologues,
parts, epilogues, appendices, bibliographies, glossaries, indexes, and reader
extras in addition to the existing editorial and traditional book matter.

Generated contents is derived from the same persisted section and heading model.
The Contents modal is shared by the rail, Outline, manuscript toolbar, context
menu, command palette, and the native View → Update Contents menu action. It
stores title, depth, matter inclusion, and per-heading visibility settings. A
`contents_page` is a placement marker rather than a second authored chapter, so
the generated map is not duplicated in reader exports or page planning; long
maps flow across pages and remain subject to the browser/system print proof.

Books Studio keeps its custom interaction surfaces keyboard-operable: tab groups implement roving focus and arrow navigation, command search exposes an active listbox option, popup menus support arrow/Home/End/Escape behavior, and destructive actions use focus-trapped `alertdialog` confirmations that restore focus to their trigger.

The Books Studio React surface is split by responsibility across `BooksStudioEditor`, `BooksStudioInspector`, `BooksStudioOutline`, `BooksStudioSettings`, and `BooksStudioExport`. The file builders and shared Markdown renderer live in `src/lib/bookPublishing.ts`. Library filtering reads book metadata only. Export Studio resolves a temporary edition and reads the same saved section plan as the canvas and Outline. See [Studio publishing](STUDIO_PUBLISHING.md) for the utility contracts.

Binary EPUB/DOCX export requires `fs:allow-write-file`; text formats use `fs:allow-write-text-file`. The save dialog grants the chosen path to the runtime filesystem scope, while the static capability remains limited to `$HOME/**` for non-dialog writes.
On macOS, Tauri forwards `window.print()` through `core:webview:allow-print` to
the system print dialog.

## Books Studio editor

`bookManuscriptSearch.ts` derives safe prose ranges from canvas text blocks. Find uses case and Unicode word options, and marks exact source matches only in preview HTML. Replacement excludes media, structured objects, destinations and metadata, commits one undo step per action, and uses the normal chapter autosave. See [Manuscript editing](STUDIO_MANUSCRIPT.md) for scope and utility contracts.

Manuscript version history renders a full checkpoint beside the current draft. `restore_chapter_snapshot` saves the supplied safety draft and replaces section text in one SQLite transaction while preserving page design and planning metadata. Writing, planning and restores share a per-section queue, which the app-wide close guard drains. Section-session guards discard stale history responses after navigation. See [Manuscript recovery](STUDIO_MANUSCRIPT.md) for contracts and fixture QA.

The manuscript editor stores section content as portable Markdown but no longer exposes Markdown or Preview modes in the writing surface. The left section rail owns creation, selection, ordering, type changes, per-section contents visibility, and the trackpad context menu. The main surface is an InDesign-inspired design canvas with a slim tool/insertion bar, a contextual right inspector, trim-size rulers, independently adjustable margins, margin guides, zoom, and fit-to-width. Selected objects deliberately have no floating control rail: typography, inline formatting, geometry, styles, and object actions live in the right inspector so the page itself stays clean. Text frames switch into a contentEditable surface that renders inline Markdown as rich text; edits serialize back through Turndown into portable Markdown, so headings, quotes, lists, links, bold, italic, underline, and strike stay hidden while writing. Flow layout keeps blocks in document order; Free layout converts the safe content area into an artboard where every text box and visual object receives X/Y coordinates, width, and layer order. The toolbar can insert a new text frame at a default position, and double-clicking empty page space in Free layout creates one at the pointer. Shift-click toggles blocks into a multi-selection; dragging any selected block moves the whole group, while the selection inspector aligns edges and centers and the Layers card lists objects in stacking order with select, bring-forward, and send-back actions. Blocks use pointer-driven direct manipulation rather than native drag events: dragging a block or its grip moves it horizontally in Flow and in both axes in Free; an eight-handle transform box resizes width and frame height from the grabbed side; thin margin lines mark the live safe content area and align with the trim-size rulers; alignment guides snap to the safe page edges, page center, and sibling object edges/centers; a zero-height insertion line previews Flow ordering without shifting the page. Alt disables snapping, and paragraph breaks create real empty paragraphs that receive focus immediately. Artwork exposes crop shape, fit, numeric width and height, corner radius, border, shadow, opacity, rotation, caption, alt text, alignment, text runaround, full bleed, and replacement. Runaround switches the Flow canvas into a block formatting context so following text wraps around floated artwork; full-bleed artwork breaks out of the page padding to the trim edges. Multi-column paragraph styles fill a fixed frame height, selected frames reveal column guides, and drop caps float into the opening lines. Built-in book graphics are recolorable SVG data URIs; local images are read through the Tauri file picker or pasted/dropped into the webview and embedded as data URIs. Rich content uses GFM tables plus `:::table`, `:::chart`, `:::callout`, and chart fences; the canvas parses those ranges into editable objects. Text and image layout metadata is stored in hidden Markdown comments or portable attributes and stripped by renderers and plain-text exporters. `BooksInspector` is a new design panel derived from the selected object: paragraph style library, character and paragraph controls, indentation and tab stops, hyphenation, columns, drop caps, nested openings, paragraph rules, border, shading, bullets and numbering, GREP styling, frame geometry, layer order, image effects, table and chart data, and callout copy all write back to the same document model. Paragraph style presets are stored in `books.layout_json` and applied through per-block style IDs, so editing a preset updates every text box using it. The editor keeps a bounded in-memory undo history for section title and Markdown changes, grouping typing into checkpoints and exposing redo after navigation. A separate `book_snapshots` table stores up to 50 local checkpoints per section, captured automatically while content is changing, on manual save, and as a safety copy before restore; the editor can browse, restore, or delete those checkpoints without leaving the manuscript. Contents entries are derived from persisted sections and Markdown headings, ignoring fenced code blocks; the outline can independently hide eligible headings per section. The resulting map is shared by the outline, export preview, print output, Markdown, HTML, EPUB, DOCX, and plain-text exporters. Book settings feed the writing canvas, print CSS, HTML export, EPUB chapter CSS, and DOCX page margins. Export preview intentionally offers both cover and interior views so layout changes can be inspected before writing a file. `bookExportChecks()` provides the tested, format-independent preflight used by Export Studio to surface missing metadata, empty story sections, contents gaps, repeated titles, and optional finishing suggestions with navigation back to the relevant editor.

`books.layout_json` stores publishing chrome, page margins, paper color, document accent, baseline-grid settings, role typography, the paragraph-style library, issue metadata, and the structured cover design independently from manuscript text. `book_chapters.layout_json` stores a section's page-master differences and independent title-frame geometry; `layoutForChapter()` deep-merges them over the book layout so global typography and publication settings keep flowing into every section. A section can override its own running header, footer, page-number style, start, and format through the keyed page-number rule map, and those values resolve in the canvas, export preview, HTML, EPUB, and print. Custom wrap templates live in browser local storage as normalized documents plus their source trim/spine metrics; applying one reflows panel and wrap geometry to the active book. Templates can also be exported as versioned `.bookcover` JSON files and imported as new library entries, which gives large photo-heavy designs a round-trip path that does not depend on local-storage capacity. Cover studio stores a normalized layered cover document in the book layout. Each layer carries a panel (front, back, spine, or wrap), inch-based geometry, rotation, opacity, blend mode, visibility, locking, an optional group id, drop-shadow, outer-glow, gradient fade-mask, and shape-clipping settings, and type-specific settings. Clipping masks reference a shape layer; an affine transform maps the shape silhouette into the clipped layer local space for CSS path(), Path2D canvas drawing, and every raster/PDF export path. Reusable style presets store only appearance values in local storage; applying one always carries shared effects, opacity, blend mode, and masks, and adds type-specific settings only when the target layer type matches. Groups add collapsible organisation, inherited visibility and locking, drag-to-group, and active-group insertion for new layers. The layer panel renders live thumbnails, filters by name/type/panel, and exposes a session-wide deep-cloned layer clipboard for copy/paste across books, stacking, grouping, visibility, locking, and deletion through a right-click context menu; text layers use manuscript tokens plus an optional sanitized installed-font family override, a fit-to-frame measuring pass, curved-text SVG/canvas rendering, and optional highlight boxes with colour, opacity, padding, and radius, the document stores a deduplicated sampled palette used by the eyedropper and palette inspector, named brand palettes persist in local storage for reuse across books, and the image lab can quantize a downscaled copy of any photo into eight distinct palette colours, pattern fills generate a scalable SVG tile that is shared by CSS and canvas patterns, six curated gradient presets and a stop-reversal helper feed the shared gradient renderer, uploaded images are also copied into an IndexedDB-backed local library capped at 24 assets for reuse across panels and books, image layers embed local data URIs with source pixel dimensions for DPI checks, CSS/canvas filter grading, duotone tint, focal-point object positioning with direct drag panning inside the filled frame, shape-mask clipping, and flips, shape layers support fourteen built-in silhouettes, solid/linear/radial/pattern fills, and strokes, and barcode layers generate a scannable EAN-13 pattern from the ISBN or use an uploaded barcode image. The studio supports Shift-click multi-selection with selection-bounds alignment and equal-gap distribution, stores custom guides per panel with ruler drag creation, snaps moving layers to panel edges, other layers, and guides, computes the spine from page count and paper-stock thickness, reflows spine layers and spine guides when pagination changes, scales full-wrap layers when bleed changes, and exports full-wrap or individual panel PNG/JPEG files through an offscreen canvas renderer. Production PDFs render an extra 0.25-inch slug with crop marks, spine fold marks, a colour bar, and a slug line, then embed the JPEG with DCTDecode into a one-page PDF whose MediaBox matches the physical wrap size. PDF/X-4 mode upgrades the file to PDF 1.6, adds trim/bleed/art boxes, catalog metadata and XMP, version and trapped keys, and an sRGB output intent; the flattened JPEG has no live transparency. Undo history stores labelled cover snapshots; the side panel presents the current state plus a newest-first timeline, and clicking a snapshot rebuilds both the undo and redo stacks. The last 24 undo and redo snapshots are mirrored to IndexedDB per book, loaded after mount without clobbering fresh edits, and written on a debounce. A presentation mockup composes the front, back, and spine panels into a CSS 3D book with drag rotation, front/spine/back views, and paperback/hardcover binding. Marketing exports render the front and spine at print resolution, compose a studio backdrop, shadow, page edge, lighting, caption, and hardcover board edges into square/wide/story canvases, and also support transparent compositing PNGs. The chosen binding also flows into the production-package mockup. The production-package builder bundles the print PDF, front/back/spine PNGs, a square mockup, a generated spec sheet, and a severity-sorted preflight report into a single ZIP with fflate. Preflight evaluates the live document against ISBN, barcode placement and retail size, bleed, panel/safe-zone overflow, spine type, image sources and effective placed DPI, and front-cover identity layers; each finding can jump directly to the offending layer or run a scoped automatic fix that returns a normal undoable cover patch. Enabled covers lead the print wrap, HTML, and EPUB output. A keyboard guide modal documents every tool and shortcut. The editor exposes a Book/This section scope switch, and section changes are written through `update_chapter_layout` instead of rewriting the whole book. Its normalized shape contains three-slot running `header` and `footer` values, `pageNumbering` defaults with a keyed `rules` map for per-section number styles and starting ranges, four-sided `pageMargins` in inches, a page-inch scale derived from the trim width so ruler marks and margin guides agree, `typography` styles for the title, six heading levels, paragraph, and quote roles, a `pageColor` paper value (defaulting to white), an `accentColor` for document styling, and a `paragraphStyles` array of named presets with character, paragraph, rule, border, shading, drop-cap, nested, bullet, GREP, and column settings. Invalid or missing JSON falls back to the default layout, keeping older local databases readable after migration. The editor chrome is scoped to the application accent and never consumes the cover background color; page content uses `pageColor` for paper and `accentColor` for document-level accents. Header/footer tokens resolve at render time; page-number fields are emitted for DOCX and resolved section labels are emitted for HTML, EPUB, preview, and native print. HTML, EPUB, print, and DOCX consume the resolved role styles; Markdown and plain text preserve the source representation.

Publishing utility regressions run through Node's built-in test runner after a small CommonJS test compilation (`tsconfig.tests.json`). Rust unit tests cover legacy SQLite book-table migration and the write-validation boundary. `npm test` runs both layers after the main TypeScript check.

### System font selection

Books Studio resolves installed font families through the typed `list_system_fonts` Tauri command. `src-tauri/src/fonts.rs` scans the standard per-user and machine font directories on macOS, Windows, and Linux, reads family names from TTF/OTF/TTC `name` tables, and returns a de-duplicated list without changing the database or copying font files. The shared `FontPicker` feeds book settings, base typography, drop caps, nested openings, and cover text; a datalist-backed input remains available for a fallback stack or a family a platform does not expose cleanly. Saved family strings are sanitized before they reach CSS, while Rust accepts the same safe custom-family contract instead of restricting books to the four legacy presets. Browser fixtures gracefully fall back to the text input when the native command is unavailable.

For portable EPUB, HTML, and DOCX exports, the native host can also expose TTF/OTF/TTC metadata, including the normalized weight, italic style, and OpenType variable-axis ranges of each face, and read a selected file through the constrained `list_system_font_assets` / `read_system_font_asset` commands. The shared picker presents a searchable, theme-aware preview row for every preset and installed family so users can judge the actual typeface before applying it; installed rows expose family face counts and compact axis ranges such as `wght 100–900`, while a small weight/italic preview control lets users inspect a family before choosing it. Export Studio keeps embedding off by default and only enables it after the user confirms that they have permission to redistribute the files. The builders match every custom family request to an exact readable weight/style face or a variable face whose `wght`, `ital`, or `slnt` axis covers the request: HTML receives one CSS `@font-face` data URI per face, EPUB receives manifest items and relative CSS faces, and DOCX receives grouped OOXML `fontTable.xml` entries plus reversible obfuscated `.odttf` parts for regular, bold, italic, and bold-italic roles. Export Studio lists each requested variant with its match or the missing face that blocks embedding. TTC collections remain selectable for local design but are reported as non-embeddable, and NoteMe does not infer or certify a font license.

### Boot orientation and release notes

After the theme and notes stores are ready, `App.tsx` reads two version markers from the existing `settings` table: `app.welcomeSeenVersion` and `app.releaseNotesSeenVersion`. A fresh profile opens `WelcomeSplash`, which explains the Notes, Books Studio, and publishing flow and provides the first-run keyboard shortcuts. Completing or skipping it records the current app version, then opens `ReleaseNotesModal` when the current release has not been acknowledged. Later launches go straight to the workspace once both markers match the bundled version. The release summary is bundled for offline-first startup; the About dialog remains the place for an optional live GitHub update check. Both boot surfaces use the same `data-theme` tokens as the rest of the app, with a system-color-scheme fallback before the theme store has applied its saved setting.

### Native macOS menus

`src-tauri/src/lib.rs` owns the native macOS menu bar. Custom menu items emit a
small `menu` event into the main webview; `App.tsx` maps those IDs to existing
workspace actions, modal surfaces, template creation, external help links, and
the Books Studio new-manuscript request. The app menu keeps About, update
checking, Release Notes, and Preferences together; File covers note and
manuscript creation, templates, import/export, tab/window close, and printing;
Edit adds contextual Find alongside native clipboard actions; View and Window
retain workspace, appearance, tab, window, and fullscreen controls; Help exposes
the shortcut sheet, documentation, and issue tracker. Native predefined items
such as Undo, Cut, Minimize, and Zoom remain owned by macOS so they follow the
active responder and window state.

## Conventions

- Flat design only — no gradients. Surfaces: `--bg / --surface / --surface-2 / --surface-3`, 1px borders, subtle shadows, 6–14px radii.
- Lucide icons only; 15px default in controls, 12–13px in dense rows.
- System font stack (`-apple-system, …`) with `-webkit-font-smoothing: antialiased`.
- Theme tokens are CSS custom properties switched via `data-theme` on `<html>`; system default. See [UI readability](UI_READABILITY.md) for contrast and text-size contracts.
- `prefers-reduced-motion` globally disables animations.
