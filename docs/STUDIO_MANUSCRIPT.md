# Manuscript editing and recovery

Books navigation now uses a permanent destination rail with one collapsible
panel for Workspace, Cover designer, Your shelf or Sections. See
[Workspace navigation](WORKSPACE_NAVIGATION.md) for routing and QA contracts.

## Manuscript navigator and workspace handoffs

**Navigate** opens a keyboard-accessible section and heading map. It includes
sections and headings hidden from reader contents without changing their inclusion.
Filter by section title/type or heading text, then open the section title or the
matching text frame. Rows show current section words and saved planning status.
Arrow keys move through results, Enter opens a result, and Escape closes the
dialog and returns focus to its trigger. Queries remain available while the
editor stays mounted; section filters and prose searches are independent.

**Find in book**, also Cmd/Ctrl+Shift+F, searches prose across the selected book.
It shares section Find's literal, case and Unicode whole-word matching. The active
section's unsaved title/content replace its saved copy in the navigator. Snippets
stay inside readable prose runs, excluding image bytes, layout attributes, link
targets and fenced code. Results retain exact counts but render at most 200 rows;
refine the query for larger result sets. There is no whole-book replace action.

Opening a prose result opens that section's existing Find bar with its query,
options and exact current match highlighted. Focus lands in Find for keyboard
navigation or the existing section-scoped Replace controls. A changed source is
searched again and falls back to its first current match with an explanation;
stale source offsets never become replacement commands. Results do not persist
or alter the manuscript until the user edits text normally.

## Starter section plans

The **New manuscript** dialog is a two-step flow. The first step chooses the
book system and working title. The second step exposes the template's section
plan as three bands: Opening pages, Main text, and Closing pages. Core sections
are selected and locked; optional sections such as dedication, epigraph,
foreword, preface, prologue, parts, epilogue, acknowledgements, bibliography,
glossary, index, and extras can be added or cleared before creation. The card
counts show core versus optional sections, and the final create action passes
the selected stable section ids to the real `create_chapter` path.

`src/lib/bookTemplates.ts` owns this contract. `bookTemplateSections()` adds
stable ids and semantic bands to the starter records,
`defaultBookTemplateSectionIds()` supplies the focused starting set, and
`selectedBookTemplateSections()` always retains required sections while
honouring optional choices. The create action also replaces the starter title
inside the title-page heading and body with the user's working title.

After creation, the left **Sections** rail remains the source of truth for
ongoing structure. Its Add menu first offers the missing optional sections from
the selected genre plan, with their starter title, copy, and page master, then
falls back to the shared section vocabulary grouped by opening pages, main text,
and closing pages. Writers can add another part, chapter, appendix, glossary,
or any supported editorial section, change a section's kind, reorder within its
band, exclude it from generated contents, and delete it through the existing
confirmation path. These changes are saved through the typed Zustand/native
chapter API; they are not local-only dialog state. The six starter systems
(novel, nonfiction, magazine, newsletter, photo book, and recipe book) each
carry their own supported optional sections, so removing a section during
creation never prevents restoring it later from the rail.

The shelf and sections have separate permanent rail destinations. The section
heading uses compact uppercase text and shows only the section count. Add and
section-action menus dismiss on outside clicks, switching panels or collapsing
navigation; Escape remains a keyboard dismissal path. The section rail does
not spend space on repeated interaction hints because the same shortcuts remain
available in the global shortcut sheet.

## Generated contents

Generated contents is a first-class placement and editing surface. The **Contents**
button in the section rail, Outline, manuscript toolbar, and editor context menu
opens one modal that derives entries from section titles and Markdown headings.
The modal lets writers change the display title, heading depth, front/back matter
inclusion, and individual heading visibility; changes are persisted through the
book/chapter API. The command palette exposes the same action, and macOS View →
**Update Contents** (Cmd+Shift+U) opens it when Books Studio is active.

A `contents_page` chapter is only a placement marker for the generated map. It
is excluded from the map itself and from reader-facing Markdown, HTML, EPUB,
DOCX, plain-text, print, and page-plan chapter lists, preventing duplicate
contents pages. The generated map still flows across as many pages as its
entries require; the page plan uses the entry count as a planning estimate while
the measured print preparation resolves physical ranges and references. Opening
the marker displays the generated pages, with links back to source sections and
controls for Contents settings and Numbering. It never replaces authored section
text with generated content. See [TOC and pagination](STUDIO_PAGINATION.md).

The navigator's **Section plan** and **Export studio** links, plus the editor's
Outline, settings and Previous/Next controls, save the latest writing draft before
leaving. The Books Studio sidebar, book shelf, section rail, command palette,
numeric screen shortcuts, and native macOS destinations use the same handoff when
they leave or replace an active manuscript. Notes-only actions from the native
menu — templates, file import, export-all, and files opened by the OS — also wait
for the manuscript save before switching workspace. The Notes workspace switch
also waits when invoked from Books Studio or the native menu. They wait for
pending checkpoint restoration and save again if a newer draft arrives during a
write. A failure retains the draft and current section;
the navigator shows an inline retryable error. These transitions do not create
manual checkpoints or flush Notes.

Outline's generated contents now opens headings at their text frames instead of
only opening the containing section. Normal section actions retain their existing
behavior. Page placement, section order, contents choices and planning data are
unchanged by navigation.

Implementation contracts:

- `ManuscriptDestination` distinguishes title, heading-key and prose-result targets.
  `ManuscriptLocation` adds book/section identity. The workspace and development
  fixture pass these transient requests through the same editor props; they are
  never saved to SQLite or settings.
- `manuscriptSections(chapters, query?)` orders/filter sections and headings, including
  ones omitted from reader contents. It does not mutate source records.
- `searchBookManuscript(chapters, query, options?, limit = 200)` returns exact
  `total`, bounded `shown` and per-section counts/matches with plain-text excerpts.
- `resolveManuscriptDestination(content, destination)` resolves a current text
  block and search index. Missing headings fall back to the section title.
- `manuscriptMatchExcerpts(content, matches, radius = 56)` parses blocks once and
  returns corresponding `{before, match, after}` objects or `null` for invalid
  ranges. It preserves surrogate pairs at snippet boundaries.
- `extractMarkdownHeadings` now supplies original UTF-16 source `start` offsets,
  including CRLF. Display labels omit canvas layout comments. Its existing key
  format retains those comments when present so saved heading exclusions remain
  compatible; navigating never rewrites them.
- `canvasBlockInsertion(content, selectionStart, selectionEnd, block)` adds a
  structured table, chart, or callout on paragraph-safe source boundaries and
  returns the cursor position before the closing marker. The canvas therefore
  renders inserted assets as visual objects instead of exposing their portable
  directive and JSON source as prose. Older drafts with a closing `:::` attached
  to the next Markdown heading are recognized at the same source offsets and
  rendered through the same visual-block path.
- If a saved rich block is incomplete or contains invalid chart data, the canvas
  keeps the portable source untouched but replaces the code-shaped fallback with
  a theme-aware recovery card. Selecting that block still opens the table/chart/
  callout inspector, while exports retain the source fallback so no authored data
  is silently discarded.

Use fresh `/cover-preview.html?screen=manuscript` fixtures for search, headings,
keyboard focus, draft-save failure/retry, delayed-write edits, Replace/undo,
Outline and planning/export handoffs. Never use user notes or a native database
for these checks. Browser results do not prove native desktop navigation.

## Titles and paragraph presets

Paper objects use one thin, square editing outline. Hover and selection change
its color without adding another border, padding or layout space. Text previews
and contenteditable surfaces use the same semantic markup and paragraph spacing;
editing does not add an inner focus ring. Authored paragraph rules and borders
remain document styling, independent of the editing outline.

Title and body text frames have corner and edge resize handles in Flow and Free
modes. Dragging changes the frame, not the font size: text wraps within its new
width. A requested height is a minimum; the frame grows to contain longer text
instead of clipping it. Flow still controls vertical order, while Free preserves
the opposite vertical edge during a resize. Escape, pointer cancellation and
window blur abandon an uncommitted resize. One completed gesture is one undo step.

Body frames retain portable Markdown presentation attributes. Section-title
frame X/width/minimum-height live in `chapter.layout_json.titleFrame`, independently
of global title typography. `sectionTitleFrame` normalizes them;
`setSectionTitleFrame` stores them, and `preserveSectionTitleGeometry` carries them
through page-master changes/reset. The title frame is editor geometry; existing
Free-layout placement fidelity limits in reader exports still apply. The shared
`resizePageFrame` utility uses content-width percentages and anchors the opposite
edge while clamping/snap rounding. Text-frame heights also export as minimums in
HTML/EPUB/print, preserving prose after a narrow resize.

The manuscript canvas uses the saved book trim dimensions for its paper frame in
both Flow and Free layout modes. A 6 x 9 in book therefore opens as a portrait
6:9 page rather than the editor's previous square-ish fallback; opening spreads
keep the same physical page ratio on both facing pages. The shared trim parser
also keeps the canvas, rulers, print CSS, and publishing previews on the same
fallback dimensions when a legacy or malformed trim value is encountered.

Long Flow-mode sections now render as a vertical stack of physical paper sheets.
The first sheet carries the section title and running furniture; measured block
overflow moves to continuation sheets that reuse the saved trim, paper pattern,
guides, margins and typography. Free-layout sections and opening spreads retain
their existing dedicated canvas behavior. The editor stack is a visual writing
aid; Export Studio and the target print/consumer engine remain authoritative for
final line wrapping and pagination.

The inspector is a sibling of the writing column, so its controls scroll
independently and cannot consume the canvas viewport height. Flow paper sheets
have an explicit height calculated from the saved trim dimensions; they do not
assume a 6:9 ratio. In Free mode the title's vertical offset is measured from
the page's top content margin in units of content width. Switching from Flow
captures both title and body positions against that same origin. Title focus
does not select body objects, and multiline titles resize after mode changes.
The Flow/Free indicator stays in the toolbar; titles do not add an editing badge
to the paper.

Use `/cover-preview.html?shell=1` for Library/editor/cover navigation QA with
the production Books Studio shell and synthetic records. The fixture stubs
settings and initialization as well as chapter writes, keeping native data out
of these checks.

Focus the section title to open its **Paragraph style** picker. Titles can use,
create, rename, duplicate and delete presets from the same library as body text.
The assignment applies to titles throughout the book. Editing a linked preset
also updates body frames that use that preset; choose **New** or **Duplicate**
before making a separate title design. **Role default** returns to the base title
style. Creating or duplicating a title preset saves its assignment and definition
in one layout update.

## Markdown manuscript import

See [Import Studio](STUDIO_IMPORT.md) for the complete source, review, native
transaction, conversion-limit and QA contracts.

**Import Studio** is available in the Books Studio rail immediately after
Export Studio, from the library's **Import manuscript** action, and at Cmd/Ctrl+8.
It is a review-first local workspace rather than a one-off dialog. Single-file
intake supports `.md`/`.markdown`, `.txt`, `.html`/`.htm`, and `.docx`; Markdown
reads optional YAML front matter (`title`, `author`, `subtitle`, `genre`,
`trim-size`, and the basic typography fields), keeps portable Markdown, and
turns H2/H3 headings into editable sections. HTML and Word headings are
converted into editable Markdown blocks, while plain text stays as one
manuscript section. The review surface shows detected metadata, section kinds,
contents inclusion, create/update matching, and every structural transformation
before anything is written.

The multiple-book folder workflow accepts a parent directory containing one or
more child book folders; it does not require numbered names, a fixed count, or
the demo series folders. Children are sorted naturally (so numbered folders
still appear in numeric order), and supported Markdown, text, HTML, and DOCX
files directly inside each child folder are combined into that book's editable
section plan. A front-matter or title-page file supplies section content while
the child folder remains the default book title, preventing filenames such as
`00-front-matter.md` from becoming the manuscript title. The chooser ignores
child directories with no supported manuscript files and does not recurse into
adjacent documentation or notes. Every detected child is reviewed and matched
or created independently before any write begins.

Import Studio also reads non-empty Notes workspace entries without modifying
the originals. The Notes source picker supports search, archived Notes, and
multi-select; each selected Note becomes a separate reviewable manuscript, with
its title retained and H2/H3 headings detected as editable sections. Empty and
trashed Notes stay out of the picker. The imported copy follows the same
create/update matching, transformation review, and safety-checkpoint contract
as file and folder imports.

Import review does not require a blank manuscript to exist first. Every detected
source starts with an explicit destination: create a new manuscript, update a
title-matched manuscript, or insert/merge into another existing manuscript.
When a target exists, **Advanced review** loads a section-level comparison that
separates added, changed, unchanged, and preserved sections before the writer
commits. The default match is only a suggestion; choosing Create keeps the
existing manuscript untouched. Update checkpoints changed matches and preserves
book settings. Insert/Merge appends every section without replacing existing text.
The entire batch, including its safety checkpoints, commits in one transaction.

Each source file keeps its authored prose and inline Markdown. H2/H3 headings
become editable sections, while a document without those headings remains one
section; front/back-matter filenames are not treated as hidden series metadata.
Format conversions are listed explicitly in the review instead of silently
rewriting the source. A matching title already in the library is identified as
an update in the review screen. Existing sections are matched by title and kind
where possible, then updated or appended in the imported order. Before a changed
existing section is written, the current title and Markdown are saved as a
`safety` checkpoint in manuscript history. Existing sections that are not present
in the source remain intact; the importer does not silently delete authored
material.

Titles remain plain text in `chapters.title`, separate from body Markdown. Their
textarea wraps and grows with the title and page width. Paragraph controls cover
indents, spacing, alignment, leading, tabs and pagination; character controls,
rules, borders and shading also apply. Drop caps are opt-in and expose a 2–5 line
selector (default 3), with independent gap, font, and color controls. The
Character styles group applies portable inline emphasis, strong, underline,
strike, and inline-code treatments to a selected text range. Prose-only columns,
drop caps, nested openings, bullets and GREP are omitted from titles, including when inherited
from a body preset. The underlying preset is preserved for its body users.
Cmd/Ctrl+B, I and U toggle the title's shared style. Cmd/Ctrl+S saves the section;
Cmd/Ctrl+Z and Shift+Z use manuscript history for title text and style changes.

`BookLayout.titleStyleId` stores the preset reference in existing layout JSON.
`titleStyleForLayout(layout)` returns the resolved title style with prose-only
effects disabled; missing or deleted references fall back to `typography.title`.
`patchTitleStyle(layout, patch)` immutably edits the linked preset or the base
title role. It leaves body content and unrelated styles unchanged. No database
migration is needed. Unconfigured titles/headings keep their role sizes and
leading instead of inheriting the body size. New title defaults include space
after and keep-with-next; explicit saved values still win.

`BookTextStyle.dropCapLines` is normalized through the shared
`DROP_CAP_LINE_OPTIONS` contract: 2, 3, 4, or 5 lines, with 3 as the default.
The same value drives the canvas, preview, print CSS, HTML, EPUB, and DOCX
drop-cap sizing. Inline character-style actions use the existing portable
Markdown emphasis markers, so they remain editable in the content canvas and
survive the text-based and Word-oriented publishing paths.

The editable canvas keeps the same semantic paragraph wrappers as preview
mode. This means drop caps, nested openings, inline code, paragraph rules,
shading, borders, bullets, columns, and heading/quote roles remain visible
while the writer types. Drop-cap openings use start alignment so a floated
initial cannot introduce stretched word gaps through justification.

Pressing Enter inside a heading inserts a soft line break in that same heading
block, so a title such as `The Veil Speaks` followed by `(before Chapter 1)`
stays together. Enter in ordinary prose still creates a new canvas paragraph;
Shift+Enter remains the soft-break shortcut for prose.

## Page gaps and recoverable empty objects

The manuscript canvas toolbar and page context menu expose **Diagnose page gap**.
It is a read-only report for the current trim and measured Flow pages. It checks
the selected block and nearby page boundaries for empty text frames, paragraph
spacing, forced breaks, keep-with-next/keep-lines rules, fixed frame height, and
ordinary page-end flow. Each finding names the responsible control and can focus
the block in the inspector; ordinary page-end whitespace is described as normal
when no correction is indicated. The action never compresses spacing or rewrites
the manuscript automatically.

The canvas toolbar also exposes **Review empty objects** whenever the manuscript
contains empty text frames. The review is manuscript-wide and lists the section,
object number, and a short preview. It only includes zero-width empty text
frames; non-empty prose and structured objects such as artwork, tables, charts,
and callouts are excluded. Multiple confirmed objects can be removed in one
operation. Before each affected section is written, NoteMe stores a durable
`safety` checkpoint; the editor undo stack remains available for the active
section and the checkpoint can be restored from that section's History. Individual
canvas deletion uses the same checkpoint contract, so the confirmation copy no
longer claims that a saved deletion is permanently unrecoverable.

`estimateBookPagination(book, chapters)` turns the selected trim, page margins,
body leading, columns, generated contents, and section-level overrides into an
interior-page planning estimate for Export Studio. It intentionally does not
claim exact browser or print pagination: font metrics, image flow, widow/orphan
resolution, and the target application's layout engine still require a final
proof. Export preflight calls out combinations such as a forced break paired
with a keep-together rule before a reader copy is saved.

## Prose find and replace

Open Find with the toolbar search button or Cmd/Ctrl+F. Cmd/Ctrl+Alt+F opens the
replacement row. Matches appear on the page, with a stronger highlight for the
current result. Enter and Shift+Enter move forward and backward with wraparound.
The query keeps focus while navigating. Escape closes Find and focuses the current
text frame. With no current match it returns to the selected frame or search
button. Changing sections clears the query and closes the bar.

**Match case** and **Whole words** combine. Word boundaries recognize Unicode
letters, numbers and combining marks, along with underscores and apostrophes.
Queries are literal, not regular expressions. Search covers prose in text frames,
including headings, quotes, list items, styled text and link labels. It excludes
section titles, artwork/captions, link destinations, structured tables/charts/
callouts, fenced code, Markdown markers and portable layout metadata. Phrases must
stay in one contiguous formatting run, so `quiet **shore**` is found by searching
`quiet` or `shore`, not `quiet shore`.

**Replace** changes the current match and advances past the inserted text, even
when the replacement contains the query. **Replace all** affects only matching
prose in this section. Replacement strings are inserted literally without regex
substitution, and the normal manuscript Markdown rendering still applies. Each
action creates one editor undo step and saves through the existing autosave path.
Feedback reports how many matches changed. No matches disables replacement.

`src/lib/bookManuscriptSearch.ts` owns these public utilities.

- `findManuscriptMatches(content, query, {matchCase?, wholeWord?})` returns ordered,
  non-overlapping `{start, end, blockStart}` source ranges. It derives editable runs
  from `canvasBlocks`, keeping offsets in the original UTF-16 source. Unicode regex
  matching avoids offset drift from lowercasing characters with different lengths.
- `replaceManuscriptText(content, query, replacement, options?, index?)` recomputes
  ranges against that revision and returns `{content, count, nextIndex}`. Omit the
  index for all matches. Invalid indices and empty/whitespace queries change
  nothing. The input and all bytes outside the selected ranges stay unchanged.
- `highlightManuscriptMatches(source, matches, blockStart, activeStart, render)`
  accepts that block's current, ordered match subset and a publishing-renderer
  callback. Temporary private-use markers locate the exact source occurrences;
  the returned HTML marks text fragments while retaining nested typography spans.
  This HTML belongs only in the read-only preview. ContentEditable initialization
  always uses the original source, and highlights never enter saved Markdown.

The search controls wrap within narrow windows. The editor's flex container must
retain `min-width: 0` so its fixed-size page and toolbars cannot stretch the search
bar beyond the window.

## Checkpoints

The manuscript's **History** button opens local version history for the active
section. **Save checkpoint** preserves its current title and portable content,
including unsaved writing. **Preview** renders the complete checkpoint beside
the current draft without changing either. Matching checkpoints cannot be
restored. The comparison uses the shared Markdown renderer rather than an exact
page proof or tracked-change diff.

Automatic checkpoints check for title or content changes every two minutes while
the section is open. They compare against the latest checkpoint, independently
of the 700 ms writing autosave. An unchanged section produces no new automatic
copies. Manual checkpoints can intentionally capture the same text again.

**Restore** asks for confirmation. It saves the current draft as **Before restore**
and replaces the section's title and content in one transaction. Any failed write
rolls back both changes. The confirmation keeps errors visible for retry.
Successful restores form a normal editor undo step. The latest 50 checkpoints per
section are retained, including safety copies. These are local recovery versions,
not a substitute for an external backup.

## Native and frontend contracts

- `api.restoreChapterSnapshot(chapterId, snapshotId, { title, content, wordCount })`
  invokes `restore_chapter_snapshot` and returns the confirmed `Chapter`.
- `src-tauri/src/book_snapshots.rs` validates that the checkpoint belongs to the
  requested section and book. It reads the source before pruning, inserts the
  supplied safety draft, updates section text and book/section timestamps, prunes
  history, and commits. It leaves section kind, contents choices, page design and
  editorial planning intact. No schema migration is needed.
- `useBooks.restoreChapterSnapshot` copies the draft before queuing. It merges
  only confirmed text/timestamps and never replaces a newly selected book's
  sections or writing submitted after the restore request.
- `queueChapterWrite(id, write)` in `bookWorkflowWrites.ts` serializes writing,
  editorial planning and restores for that section. An earlier autosave must
  finish before a restore starts. Later writes still run after a failure.
  Separate sections can save concurrently. The legacy workflow queue and close
  functions retain their names and now cover these operations too.
- `ManuscriptScreen` guards history requests with section-session and request
  tokens. Late list/create/delete responses cannot populate another section's
  history. Restores wait for the native result before changing the visible draft.
  Newer writing stays open and resumes autosave after the restore finishes.
  Navigation cleanup must not resubmit the draft currently being restored.
- `ManuscriptHistory.tsx` owns comparison selection, dialog focus containment and
  focus return. History and confirmation keyboard events stay within their dialog.
  Keep feedback icon based and retain the existing light/dark studio styling.

The app-wide close guard tracks queued writes even after leaving the editor. The
editor also registers its pending restore and dirty draft with the close task
registry. A close request waits for these operations and stays open on failure.
See [Section planning](STUDIO_PLANNING.md) for close ownership and plan contracts.

## Safe browser fixture

Run `npm run dev -- --host 127.0.0.1` and open
`http://127.0.0.1:1420/cover-preview.html?screen=manuscript` in a disposable browser
context. Add `&theme=light` for light appearance. The fixture only uses book
`-701`, sections `-702` through `-799`, and `noteme-cover-preview` IndexedDB.
It never opens the native database.

`bookSnapshotPreview.ts` provides `listPreviewSnapshots`, `createPreviewSnapshot`,
`deletePreviewSnapshot` and `restorePreviewSnapshot` with the native API's call
shapes. Restore and its safety copy share one IndexedDB transaction. Records use
`snapshot-<id>` keys in the existing `books` object store. Section deletion removes
its fixture checkpoints. `openCoverPreviewDatabase()` opens this development
database and the caller must close it. Import these helpers directly for QA;
do not re-import the page bootstrap and mount another React root.

## Verification

Run the standard checks.

```bash
npm test
npm run build
cargo fmt --manifest-path src-tauri/Cargo.toml --check
git diff --check
```

The store regressions exercise restore ordering,
copied safety input, metadata ownership, failure/retry, newer writing and book
switching. Rust tests use in-memory SQLite to verify rollback, cross-section
rejection, safety contents and oldest-checkpoint retention.

Browser checks should exercise these interactions in the isolated fixture.

1. Save a checkpoint, change both title and body, then preview both full drafts.
   Preview must leave the current title and content unchanged.
2. Restore, reopen History and verify **Before restore** holds the previous title
   and body. Undo/redo should traverse the restore. Reload and check persistence.
3. Inject a restore failure at the fixture API boundary. The draft and history
   count must stay intact, and the confirmation must offer a working retry.
4. Let writing autosave, advance the browser clock by two minutes, and check that
   an automatic checkpoint appears. Another unchanged interval adds none.
5. Delay history loading and switch sections. Resolve the old response and verify
   the new section's history stays isolated. Delay restore and navigate to a
   different section; its writing must remain independent of the restored text.
6. Check list-load retry, Tab containment, Escape from confirmation, focus return,
   both themes, and the 375 px layout with independently scrollable comparison.

Fixture checks validate React/store/IndexedDB integration. Rust tests validate
SQLite transactions. Neither claims a native desktop interaction check. Rebuild
the Tauri application before testing the new native command on a real manuscript.

Validated November 19, 2026 with 229 Node tests, 12 Rust tests, the production web
build, formatting and diff checks. Isolated browser checks covered draft preview,
safety restore, failure/retry, undo/redo, checkpoints after autosave, delayed history
and restore across section navigation, retention/deletion, focus and mobile themes.
The native application was not reinstalled or exercised in this pass.

## Prose search verification — November 22, 2026

`tests/book-manuscript-search.test.cjs` covers protected source ranges, Unicode
offsets and word boundaries, literal queries, formatted runs, fenced code, regex
replacement characters, replacement navigation and preview HTML with nested
typography. Browser checks use only the isolated fixture described above.

Exercise case/word combinations, Enter/Shift+Enter, single replacement and Replace
all, individual undo/redo, autosave/reload, Escape focus return and section changes.
Enter and leave a highlighted text frame to verify no highlight markup enters
ContentEditable or persisted text. Compare artwork, destinations and layout bytes
before and after replacement. Check dark/light themes and 375/1024/1440 px widths.
These checks exercise the React/store/fixture path and do not establish native
Tauri interaction results.

Validation passed with 238 Node tests, 12 Rust tests, the production web build and
the diff check. The existing Vite chunk-size warning remains. Isolated browser QA
covered the interactions above, including byte-preserving media/layout handling,
one-step undo/redo, autosave/reload and all search controls fitting at narrow widths.
No native app was reinstalled and no user database was changed.
