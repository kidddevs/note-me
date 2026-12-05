# Books Studio usability report

## Purpose

This report records friction observed while preparing and reviewing a multi-book
fiction series in NoteMe Books Studio. It is a product handoff for future work:
make common manuscript tasks easier to discover, safer to perform, and clearer
to verify for both authors and assisted editing workflows.

The observations came from using the installed desktop app, not from reading the
manuscript source files. Some issues were corrected during the work. Treat those
as regression risks and verify the current native build before implementing a
duplicate feature. Import is now a review-first Import Studio after Export Studio,
with single-file Markdown, plain text, HTML, and DOCX intake plus a folder flow
that accepts any number of child book folders. Folder names and file names are
not tied to the demo series; each child with supported files is reviewed as one
independent manuscript. Import Studio also accepts selected non-empty Notes
workspace entries as separate reviewable manuscripts without changing the
original Notes. Import review does not require a pre-created manuscript: each
source gets an explicit create/update/merge destination, and matching targets
offer an advanced section-level comparison before writing. The follow-up audit adds append-only Insert, atomic batch saves, full before/after review, a one-book-folder source, and fixes editor-to-import navigation. See [Import Studio](STUDIO_IMPORT.md) for verified coverage and conversion limits.

## Highest-value improvements

| Priority | Friction observed | Recommended improvement | Done when |
| --- | --- | --- | --- |
| P0 | Importing manuscripts was not discoverable in the installed app, and the folder flow assumed exactly five books. | Keep **Import Studio** visible after Export Studio and in the macOS View menu. Support single-file Markdown, plain text, HTML, and DOCX, a parent folder containing any number of child book folders with supported files, and selected non-empty Notes workspace entries. Do not require a blank manuscript first: offer explicit create, detected-match update, or merge-into-existing destinations, plus an advanced section-level comparison before writing. | An author can prepare one or many books without copy/paste, including drafts written in Notes, choose where every source goes, understand added/changed/preserved sections, and restore the prior manuscript after import. The native installed build and source docs agree about the available paths. **Implemented in the current slice; retain as a regression surface.** |
| P0 | Large blank areas were hard to diagnose. The paragraph inspector exposed spacing and break controls, but locating the cause took manual inspection; at least one apparent gap was normal pagination. | Add a **Diagnose page gap** action for the selected blank area. Report the specific cause: paragraph spacing, empty paragraph, forced page/column break, keep-with-next/together, frame size, or ordinary page-end flow. Link directly to the responsible paragraph and control. Keep the diagnostic explanatory; do not auto-compress spacing. | A writer can distinguish a true defect from expected page-bottom whitespace and reach the responsible setting without guessing. **Implemented in the current slice; keep the measured-flow diagnostic regression-covered.** |
| P0 | Deleting empty “Begin writing here…” objects produced a warning that deletion could not be restored after saving. Several empty objects had to be reviewed and approved individually. | Make content deletion recoverable after save. Offer a review list of empty objects with section names and previews, allow selecting multiple items, and support undo or a small recovery bin. Keep non-empty content out of the cleanup list. | A user can inspect and remove confirmed empty placeholders in one deliberate operation and restore them after saving. **Implemented in the current slice with manuscript-wide multi-select, safety checkpoints, editor undo, and section History recovery.** |
| P1 | The title on the half-title page did not move vertically like the other text objects, so its layout model was unclear. | Make the distinction between **Flow** text and **Free layout** visible at the selected title. Provide a direct repositioning path: either drag/nudge a title frame in Free layout, or show clear vertical alignment/offset controls for a Flow title. Include keyboard nudging, snap guides, and undo. Avoid implying that a flow title can be dragged if it cannot. | A writer can place a title at the desired height and tell whether it will reflow with text or stay at a fixed page position. |
| P1 | The selected trim looked almost square in the editor. The issue was later corrected, but the mismatch made page design difficult to trust. | Keep the canvas, ruler, print preview, and saved trim settings on one geometry contract. Show the selected trim dimensions beside the zoom control and label trim size separately from margins. Add a visible live margin preview with clear top, bottom, left, and right values in inches. | Changing trim or margins updates the canvas proportionally and consistently; the dimensions remain legible at every zoom. A portrait trim never falls back to a square-looking page. |
| P1 | The user-selected **Blank** paper style showed ruled lines. | Treat Blank as an explicit no-pattern setting and use the same saved paper style in the editor, preview, and output. Add a regression check for no rules or texture when Blank is selected. | Blank pages stay plain white in editing and preview, with no lines from a stale or inherited paper pattern. |
| P1 | Applying the same chapter-opening treatment across many chapters required repeated checking. The desired pattern included a centered chapter label and title, ornament, quote when needed, and a drop cap on the first prose paragraph. | Provide a reusable **Chapter opener** preset with a preview and an **Apply to selected / all chapters** action. Let authors set the drop cap for each chapter's first prose paragraph and view a list of chapters missing a quote. Never replace existing quotes or invent text directly into the manuscript without review. | One action applies consistent layout to the intended chapters while preserving chapter prose, existing quotes, exceptions, and undo history. Missing quote coverage is easy to spot. |
| P1 | Editorial labels and puzzle-number notes appeared in reader-facing chapter content, and a decoded-number column had to be removed from front matter. | Give internal notes and metadata a separate, non-printing field or an explicit reader-visible toggle. Add a whole-book report of hidden/visible annotations and suspicious chapter-heading suffixes, with exact locations and a review-before-change step. Do not infer which prose is secret or delete it automatically. | Authors can inspect every reader-facing section and remove confirmed internal annotations without losing the ability to review or restore them. |
| P2 | Contents inclusion required checking both section settings and the generated contents preview, including front matter and an accidentally excluded chapter. | Add a compact contents audit that lists each section, its reader-facing title, and whether it will appear. Make include/exclude available from the audit and show the result in the same preview. Keep the generated page number/contents display separate from internal planning metadata. | An author can confirm Preface, Dedication, and chapter inclusion in one place before export. |
| P2 | A long review depended on external progress notes to remember the exact section and prevent accidental restarts. | Add an optional **Review** status per section: Not reviewed, Reviewed, Needs attention, plus a short note. Persist the current section and next checkpoint per book; show overall progress and resume exactly where the author left off. Keep this separate from Draft/Revising/Ready writing status. | Closing and reopening Books Studio preserves review findings and opens the exact next section without changing manuscript content. |

## Interaction principles

- Preserve authored prose. Layout actions should target styles and objects; any
  text cleanup should preview exact changes and remain undoable.
- Explain the page model in plain language. Authors should not need to guess
  whether a title, paragraph, or image is in Flow or Free layout.
- Make page geometry visible. Distinguish trim, margins, paper pattern, and zoom.
- Diagnose before correcting. Separate normal pagination from unwanted spacing
  and identify the exact object that creates a gap.
- Keep actions recoverable. Saving should not turn ordinary cleanup into a
  permanent, unexplained deletion.
- Make series-wide formatting repeatable but selective. Preview bulk changes,
  preserve per-chapter exceptions, and offer undo.
- Keep the native app and its documentation in sync. A feature described in the
  repository but absent or hard to find in the installed app still feels missing
  to the author.

## Suggested implementation order

1. Keep Import Studio regression-covered across supported formats, mixed folders,
   arbitrary child-folder names, metadata-first documents, and any book count.
2. Clarify title placement, trim/margin controls, and Blank paper behavior; retain
   regression checks for the square-canvas and ruled-blank defects.
3. Add reusable chapter-opener formatting and missing-quote coverage.
4. Add contents auditing and the optional section review/resume workflow.

## Scope and limitations

This is a usability handoff based on one extended native Books Studio workflow,
not a complete accessibility audit or a claim that every recommendation is a
current source-code defect. Before implementation, inspect the current source,
the installed app version, and existing documentation so completed fixes are
retained and discoverability or build mismatches are addressed directly.
