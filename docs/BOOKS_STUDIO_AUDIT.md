# Books Studio audit & roadmap

_Last reviewed: November 2026_

For firsthand manuscript-workflow friction and prioritized usability recommendations,
see [Books Studio usability report](BOOK_STUDIO_USABILITY_REPORT.md).

Books Studio already has an unusually strong foundation for a local-first writing app: a real manuscript data model, a direct-manipulation page canvas, print-aware typography, multi-format export, version checkpoints, and a considered editorial UI. The work below focuses on the gap between "beautiful manuscript editor" and "industry-grade magazine production surface."

## Manuscript recovery — November 19, 2026

History now compares a full checkpoint with the current draft. Restores save the
current title and body as a safety copy in the same transaction, retain section
metadata, and participate in undo/redo. Autosaved writing is eligible for automatic
checkpoints. Shared save ordering and section-session guards protect recovery
during pending writes and navigation. See [Manuscript recovery](STUDIO_MANUSCRIPT.md).
Comparing two stored checkpoints, comments and tracked changes remain future work.

## Manuscript prose search — November 22, 2026

Find/replace now searches editable prose and protects media, destinations, rich
objects and layout data. It adds case/whole-word controls, live match highlights,
keyboard navigation, replacement counts and single-step undo for each replacement
action. Search stays within each formatting run. Narrow-window controls wrap
without stretching the editor. See [Manuscript editing](STUDIO_MANUSCRIPT.md).

## Spread proof and flat plan — November 30, 2026

Export Studio now includes a facing-page **Page map** alongside the cover,
interior, and contents previews. It expands the existing pagination estimate
into gutter-aware spreads, shows each section's estimated page range and saved
Draft/Revising/Ready state, and opens a chapter directly from its page card or
section row. This is an editorial planning proof, not a replacement for the
browser or system print engine's final line wrapping and pagination.

The estimate now follows the same opening sequence as HTML and print: authored
or synthetic title page, generated contents, standalone front matter, remaining
ordered sections, and closing matter. The Page map labels itself
**Export-aligned** so writers can use its ranges to review section order without
mistaking the estimate for engine-measured final pages.

Print editions can now opt into **Measure browser proof** from the Page map. The
print portal is laid out in fixed trim-sized browser columns and each section's
fragment rectangles are collapsed into a measured first/last page range. The
proof is source-keyed and stored locally, then shown as **Browser proof** with
the original estimate retained for comparison. This closes the section-range
visibility gap without conflating browser layout with the saved PDF, native
system print, Word, or Pages; the PDF remains authoritative for final exported
page totals.

The browser proof now preserves measured trailing blank pages in the facing-page
map, and styled HTML, the native print portal, and the hidden proof share
semantic title/contents/matter/chapter boundary hooks. This keeps section starts
and endings on one explicit pagination contract while retaining the saved PDF as
the final page-count authority. Measured opening spreads also receive a visible
left-page/two-page parity review in the Page map, with a direct handoff back to
the affected section when a browser engine collapses or misaligns the opener.

## Consumer-app handoff — November 30, 2026

The long-overflow DOCX path now has a native consumer-app smoke result. A
disposable 5,212-word opening-spread manuscript opened in Microsoft Word for Mac
in Compatibility Mode without a repair prompt and reached 31 pages; searching
the document exposed the `North light` opener and its `After the opener`
follow-on section. Pages imported the same DOCX and exposed the title, opener,
and follow-on content across its imported pages. Word and Pages produced
different page counts, confirming the handoff is editable and reflowable rather
than a fixed pagination contract. The saved PDF remains the authoritative proof
for fixed page parity, and no consumer app saved changes into the disposable
fixture.

Print preflight now mirrors the important fixed-page risks into Package check:
PDF trim geometry mismatches and measured opening-spread recto starts or
one-page collapses are named as actionable warnings, with the affected section
available as the handoff target.

## Native Package Check smoke — November 30, 2026

The current build was rebuilt as the isolated `com.dakid.noteme.nativeqa`
bundle and exercised with the synthetic `Native Package Check QA` manuscript.
The native macOS print dialog saved a PDF to `/tmp/noteme-native-qa/`, and
Export Studio loaded that file through **Choose saved PDF** without opening the
user's NoteMe database. With the system dialog left on Letter paper while the
manuscript trim was 6 × 9, Package check visibly surfaced the saved-PDF page
count, browser-to-PDF total, and **Review saved PDF trim geometry** warnings.

The same native session measured the browser proof and showed the opening-spread
chapter on pages 4–5, with the measured blank page before it retained in the
facing-page map. This confirms the current Tauri UI wiring for saved-PDF proof,
browser section ranges, trim geometry, and opening-spread planning. The fixture
intentionally keeps the Letter-vs-6 × 9 mismatch as a diagnostic; it is not a
passing print-geometry result, and the native print engine remains authoritative
for final output.

## Matching proof and cover-package smoke — November 30, 2026

The same isolated `com.dakid.noteme.nativeqa` session also covered the positive
saved-proof path. Because no printer destination was configured on the machine,
the native macOS dialog could not expose a custom 6 × 9 paper destination. A
disposable five-page, 432 × 648 pt proof was therefore selected through the
native **Choose saved PDF** file dialog. Export Studio cleared the page-count and
trim warnings: planning, browser, and saved-PDF totals all read five, and the UI
reported **Trim geometry matches 6 × 9 in**. The only remaining Package check
item was the synthetic fixture's missing author metadata.

Cover Designer's native preflight and production handoff were then exercised on
the same fixture. Entering the synthetic ISBN `9780306406157` cleared the one
blocking error, leaving two warnings, three notes, and twelve passed checks.
**Download package** saved a nine-file production ZIP, which passed `unzip -t`.
This is isolated native UI and filesystem evidence; the user database and user
books were not opened or modified.

## Cover tool upgrades — November 7, 2026

The cover editor now has pointer-driven ordered multi-layer dragging, group
selection that moves together on canvas, a contained layer-panel toggle, a shared
HSV/RGB/alpha wheel for solid and gradient colors, and full-wrap image backgrounds.
The picker, eyedropper, document palettes, image library, and background palette
extraction share the same document state. Image tools add a direct focal preview,
separate tone/crop resets, source-ratio fitting, reversible photo/background
transfer, a background-to-eraser action, and transparent selected-layer PNG export.
Undo/redo snapshots and background-only template handling are repaired.

See [Cover designer implementation and QA](COVER_DESIGNER.md) for the contracts,
regressions, development fixture, and validation limits.

## Cover proof handoff — November 30, 2026

The Cover Designer now keeps print geometry visible at the point of work. Its
compact Proof key shows trim, bleed, spine, and safe-area measurements, toggles
the non-exporting trim/safe, bleed, and grid overlays, and stays usable in both
light and dark appearance. Geometry-related preflight rows can use **Show proof**
to enable the overlays and reveal the affected layer in the live wrap. This
reduces the gap between a warning and the exact visual inspection needed before
export without changing the cover artwork or print-package contract.

## Shared photo workflow — November 7, 2026

The manuscript artwork drawer and cover image/background tools now share a searchable
photo shelf, favorites, orientation filters, editable alt text, credits, source notes
and tags. Identical sources reuse their library entry; capacity no longer evicts
older images. Both studios can save existing artwork back to the shelf, and placed
images survive library removal. Page images gain the cover's focal-point preview,
with matching HTML/EPUB/print crops and visible credits. Replacing artwork preserves
frame geometry and clears old source attribution. Cover production packages include
an image-credits report. See [Studio images](STUDIO_IMAGES.md).

## Selection systems — November 8, 2026

Cover selections now have a shared visual transform frame and inspector: resize,
rotate and position the composition, including typography and active physical
effects. Locks block the whole operation, and cancelled gestures restore history.
Rotated selection snapping and full-wrap snap-guide coordinates are connected.
The page and cover inspectors share arrangement controls with reference alignment
and equal-gap/equal-center distribution. Page arrange actions have individual undo
boundaries and retain selection through undo/redo and Flow/Free handoff. See
[Studio selection](STUDIO_SELECTION.md) for contracts and verification boundaries.

## Editorial planning — November 8, 2026

The Section plan workspace adds persistent section stages, word budgets and local
due dates, with search, manuscript-band/status/overdue filters and document/deadline
sorting. Writing-surface plan controls, outline badges and Export Studio readiness
navigation use the same saved metadata. A dedicated native transaction saves plans
without writing manuscript text or layout. Chapter-save rollbacks preserve
independent metadata updates. See [Studio planning](STUDIO_PLANNING.md).

## Library & Export Studio — November 9, 2026

Search and filter the shelf by saved manuscript metadata and sort by recency,
publishing stage, title, or creation date. Cards fit the full spread when a
layered cover is saved and show the stage, trim, and word goal. Card actions open
writing, cover design, Export Studio, or book settings.

Export Studio previews the selected format and lets writers choose cover and
contents for the current export. The package summary shows readiness, contents,
and artwork handling. Preflight links to the manuscript, Outline, and settings.
File exports report the saved file and offer Show file. The system print proof
keeps the spread on its own sheet and the interior text selectable. See
[Studio publishing](STUDIO_PUBLISHING.md).

### Follow-ons for these surfaces

- Saved library views, series grouping and cross-book manuscript search.
- Export history and batch export.

## What is already strong

- **Content model**: books and sections are first-class SQLite records, not serialized notes. Section kinds carry semantic meaning and reorder within front/story/back bands.
- **Page canvas**: flow and free layout, eight-handle resizing, multi-select alignment, layers, margin guides, rulers, zoom, full bleed, free margins, and a contextual design inspector.
- **Typography**: role styles, named paragraph styles, character and paragraph controls, hyphenation, columns, drop caps, nested openings, rules, borders, shading, bullets, tab stops, and GREP styling.
- **Content blocks**: artwork, tables, charts, callouts, captions, runaround, and full-bleed metadata stored in portable Markdown comments.
- **Publishing**: generated contents, page-number ranges and per-section overrides, running headers/footers, EPUB 3, DOCX, styled HTML, Markdown, plain text, and native print/PDF.
- **Editorial workflow**: autosave, undo/redo, version checkpoints, find/replace, writing sprints, focus mode, outline, and export preflight.

## Gaps that matter for magazines

### P0 — magazine production fundamentals

1. **Final output parity.** The facing-page proof, gutter treatment, semantic
   page-break contract, browser section map, and native print hooks now exist.
   Magazine teams still need consumer/PDF verification for long overflow,
   opening spreads, and engine-specific line wrapping.

### P1 — production polish

2. **Image craft.** Shared source reuse, focal crop control, photo credits and library source notes are implemented for pages and covers. The planning estimator and HTML/EPUB/native-print renderers now use the effective wider page frame for full-bleed artwork; captions and credits now use a separate wrapping metadata rail, while richer page-image grading and final cross-engine pagination parity remain.
3. **Print packaging.** Bleed settings and page-count parity are implemented, and saved-PDF proof now reports literal embedded/mixed/unembedded font resources plus page-content coverage when readable. Crop/registration marks, full PDF preflight, and final printer verification remain.
4. **Free-layout export fidelity.** Styled HTML, EPUB and the system print proof now carry saved X/Y/height/Z canvas frames inside a trim-aware page container. DOCX remains a reflowable Word handoff and preserves source order rather than arbitrary canvas coordinates; final full-bleed pagination and consumer-specific proof still remain.
5. **Opening-spread mechanics.** The opening-spread master, two-page editing canvas, and facing-pair planning contract now exist; final printer/consumer pagination parity remains.

### P2 — newsroom and studio workflow

6. **Issue planning.** Section status, due dates, word budgets and a searchable section plan are implemented. Assignees, facing-page flat plans and print pagination remain.
7. **Editorial review.** Comments, tracked changes, and compare-two-checkpoints views.
8. **Asset library.** Shared photo storage, search, favorites, alt text, credits and source notes are implemented. Cross-document usage tracking and larger archival collections remain.

## Landed in this pass

- **Magazine section vocabulary**: cover, masthead, contents page, editor's letter, feature, department, column, profile, interview, review, photo essay, recipe, listing, advertisement, and colophon.
- **Genre-aware starter plans**: novel, nonfiction, magazine issue, newsletter, photo book, and recipe book now expose core and optional section plans in the New manuscript flow. The shared vocabulary supports forewords, prefaces, introductions, prologues, parts, epilogues, appendices, bibliographies, glossaries, indexes, acknowledgements, author bios, and reader extras; the left section rail remains the saved add/remove/reorder/type-management path after creation.
- **Editorial paper systems**: magazine, newsletter, lookbook, zine, annual report, and recipe book presets; new digest, newsstand, catalogue, and portfolio trim sizes.
- **Editorial style kit**: kickers, standfirsts, bylines, section labels, cover lines, folios, contributor bios, and contents entries, with one-click insertion from the canvas toolbar.
- **Typographic depth**: ligatures, oldstyle/lining/tabular figures, hanging punctuation, last-line alignment, widows/orphans, keep-lines, page breaks, and a non-printing baseline grid with leading snap.
- **Export fidelity**: applied paragraph styles now emit scoped CSS for HTML, EPUB, and print, including drop caps, rules, shading, widths, and alignment. Text blocks keep their designed width and placement in exported markup.
- **Issue metadata**: volume, issue, season, and year with `{{volume}}`, `{{issue}}`, `{{season}}`, `{{year}}`, and `{{issueLine}}` running-head tokens.
- **Section page masters**: per-section paper, accent, margins, baseline grid, free margins, ten magazine masters, suggested masters by section kind, apply-to-book and apply-to-kind actions, rail badges, and per-section page rules in HTML/EPUB/print.
- **Section-specific page masters**: photo essay, recipe, advertisement, and opening-spread presets now join the shared master registry. Opening spreads persist as a section composition, open a true two-page editing canvas, reserve a facing pair in the Page map, show any alignment page explicitly, and emit composition metadata plus left-page break rules into HTML/EPUB/print previews; final browser/print pagination remains authoritative.
- **Section running furniture**: each section can carry its own three-slot running header and footer, page-number visibility, placement, style, start number, and custom format. Furniture resolves in the canvas, export preview, HTML, EPUB, and print, with a one-click return to the book chrome.
- **Cover studio**: a full-wrap Photoshop-style designer with front/spine/back artboards, layered text/image/shape/line/ornament/barcode objects, a 23-face type library plus installed-font overrides, with fit-to-frame, curved text, and highlight markers, an image lab with graded presets, tone and hue controls, duotone tint, focal-point crop with direct in-frame panning, shape masks, flips, and a persistent local image library, an eyedropper with a reusable document palette, image palette extraction, and saved brand palettes, sixteen blend modes, grid snapping, layer-level drop shadows, outer glows, gradient fade masks, shape clipping masks, copy/paste layer styles, and a saved style library, eight tiling pattern fills, gradient presets with reverse, a fourteen-shape library with visual quick-pick, blend modes, opacity, lock/visibility, collapsible layer groups with inherited visibility/locking and drag-to-group, live layer thumbnails, search, cross-cover copy/paste, and a right-click layer menu, multi-selection with align/distribute, draggable rulers and persistent custom guides, smart layer snapping, zoom, preview, a `?` shortcuts/tools guide, undo/redo with a labelled clickable history timeline persisted per book across sessions, six complete wrap templates plus a persistent saved-template library with cross-trim reflow and `.bookcover` import/export, page-count-driven spine math with paper stock, movable ISBN/EAN-13 barcode or custom barcode image, 150/300 DPI full-wrap and individual panel downloads with optional proof watermarking, print-ready PDF with crop marks, fold marks, colour bar, slug, and optional PDF/X-4 sRGB output intent, a draggable paperback or hardcover 3D book mockup with square/wide/story/transparent marketing-image exports, one-click production-package ZIPs with print PDF, panels, mockup, specs, and a full preflight report, a print preflight panel for ISBN, barcode, bleed, safe-zone, spine, image sources, and effective image DPI with one-click barcode, safe-zone, spine-type, resolution, and check-digit fixes, full-wrap print, and an optional cover page in HTML and EPUB exports.

## Recommended next slices

1. **Print packaging** — finish crop/registration marks and full PDF preflight
   around the existing bleed, page-count, and saved-proof font diagnostics.
2. **Opening-spread mechanics** — finish browser/print pagination parity for long
   overflow sections and compare the contract in consumer apps.
3. **Editorial review** — comments, tracked changes, and compare-two-checkpoints
   views for collaborator handoff.
4. **Library & export follow-ons** — saved shelf views, export history, and batch
   export.
