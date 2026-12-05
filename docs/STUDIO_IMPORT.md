# Import Studio

Import Studio is available after Export Studio in the Books sidebar, from the
Library's **Import manuscript** action, and through Cmd/Ctrl+8. It works with an
empty shelf: preparing an import never requires creating a blank manuscript.

## Sources and conversion

| Source | Behavior |
| --- | --- |
| Markdown | Select one or more `.md`/`.markdown` files. Read supported YAML metadata and split H2/H3 headings into editable sections. |
| Plain text | Select `.txt`/`.text` files. Preserve literal text in a single section, including Markdown-looking punctuation. |
| HTML | Convert body headings, paragraphs, emphasis, lists, images and links to Markdown. Website styling and scripts are not imported. |
| Word | Read `.docx` paragraphs, Heading 1–6 styles, bold/italic/strike, lists, hyperlinks, tables, and embedded PNG/JPEG/GIF/WebP images. H2/H3 become section boundaries. |
| One book folder | Combine supported files directly inside one selected folder, in natural filename order, into one manuscript. |
| Multiple-book folder | Scan direct child folders; each child becomes a manuscript. Names and counts are unrestricted. Empty, hidden and unrelated child folders are skipped; nested directories are not recursively imported. |
| Notes workspace | Select saved active or archived Notes, search their full text, and review one manuscript per Note. Empty/trashed Notes are excluded. Originals remain unchanged. |

File and folder preparation is read-only. Cancelling a chooser or encountering a
conversion error keeps the previous plan available. Source controls are disabled
during preparation and saving. Short sources retain their actual prose count but
receive a word goal of at least 100, matching native book validation.

Word conversion is an editable handoff, not a page-layout clone. Review floating
objects, custom Word styles, comments, tracked changes, notes, complex table
merges and unsupported media against the original. Imported tables use their
first row as the Markdown header. Relative HTML image paths need review;
data-URI images remain portable. PDF, legacy `.doc`, RTF and EPUB intake are not
currently supported. Export availability does not imply equivalent intake.

## Destinations and review

Each source has an explicit destination:

- **Create** adds a new manuscript with the detected settings.
- **Update** matches sections by trimmed, case-insensitive title and kind. It
  consumes repeated titles in existing order, updates changed sections, adds
  unmatched source sections, and keeps unmatched existing sections after them.
  Existing book metadata, trim, typography, cover, section styles, workflow and
  contents-heading exclusions remain intact.
- **Insert / merge** appends every source section after the existing manuscript.
  It does not replace a matching section or change book settings.

A single exact title match suggests Update; duplicate shelf titles default to
Create and ask the writer to choose explicitly. Any existing book can be chosen
as an Update or Insert target. An Update cannot share its target with another
source in the batch; choose distinct destinations or Insert for every source
targeting that manuscript.

**Advanced review** shows added, changed, unchanged and preserved sections.
Expandable rows show existing and imported Markdown as text, including full
content rather than a truncated summary. Insert previews show additions and
preserved originals. Hiding the review works, failed comparisons can be retried,
and stale asynchronous comparisons cannot replace a newer destination's result.
The Notes picker traps keyboard focus, closes with Escape or a backdrop click,
and returns focus to its source button.

## Persistence contract

`api.importManuscripts(requests)` invokes `import_manuscripts` with camelCase
`ImportRequest[]`: destination kind/bookId, parsed `BookInput`, and sections.
`src-tauri/src/book_import.rs` validates the batch and applies it in one SQLite
transaction. Book creation, section changes, ordering and safety checkpoints all
commit together. Any failure rolls them all back. No database migration is needed.

Before replacing a changed section, Update saves its prior title and content as
a `safety` snapshot. Unchanged matches are not rewritten and do not create a
checkpoint. Section ids and their existing layout/workflow metadata are retained.
Insert never updates an existing section. The result contains `bookIds`, counts
for created/updated/inserted manuscripts, and the checkpoint count. Only a
successful native commit clears the plan. A later UI refresh failure is reported
as a saved import, preventing an accidental retry of an already committed batch.

`bookImport.ts` owns format conversion and folder/Notes assembly;
`bookImportPlan.ts` owns destination suggestions, plan validation and comparison;
`BooksStudioImport.tsx` owns review interactions; `BooksStudio.tsx` owns native
choosers and the typed write handoff. Never rebuild the transaction as a frontend
loop of separate create/update calls.

## Audit and verification — December 5, 2026

The audit fixed Insert replacing matching sections, partial-batch writes,
duplicate-title matching discrepancies, resets of existing book settings,
short-Note validation failures, empty child folders aborting a collection,
missing one-book-folder intake, stale diff responses, the non-working Hide
toggle, incomplete Notes search/keyboard dismissal, and the editor's save-before-
navigation handler rejecting Import Studio. DOCX conversion now
retains common document structures and embedded images instead of plain text only.

Run `npm test`, `npm run build`, `cargo fmt --manifest-path src-tauri/Cargo.toml
--check`, and `git diff --check`. Tests cover format conversions, short drafts,
duplicate matches, Insert/Update comparisons, destination conflicts, native
metadata retention, checkpoints and whole-batch rollback after later failures.

For browser QA use `/cover-preview.html?screen=import&theme=light` or `dark`.
Its source cards accept synthetic local files/folders and synthetic saved Notes.
They exercise the production conversion, planning and review component; its
final Import button deliberately does not write native data. SQLite tests cover
the production write path separately. Use a disposable native profile for any
destructive import smoke test, never the user's manuscripts or private Notes.

The isolated native smoke pass used identifier `com.dakid.noteme.importqa`.
It created a manuscript from an empty shelf, repeated an unchanged Update,
checkpointed a locally changed section during Update, appended two matching
sections with Insert, and created two books from generic child folders while
skipping an empty child. SQLite readback confirmed the saved section order,
the original Insert sections, valid short-draft word goals and the safety copy.
Browser checks covered all four file formats, one/multiple-book folder review,
Notes search/selection/dismissal, destination changes and expandable comparisons.
