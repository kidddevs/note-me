# Generated contents and page numbering

## Writer workflow

Open **Contents** from the manuscript toolbar, Sections, Outline or command
palette. The dialog saves the current manuscript draft before reading headings.
Choose a display title, heading depth, individual entries, placement and optional
page references. **Add contents section** creates a normal section marker;
**Open contents section** opens the existing marker. It remains removable and
reorderable through Sections. No marker is required to export generated contents.

Placement choices are **At contents section**, **After title page** and **Before
main text**. With no marker, the first choice falls back to before main text.
Multiple markers produce one generated map. Title and half-title pages remain
ahead of the map. Disabling generated contents omits it from reader output.
Source text in an older marker remains stored but is not substituted for the
generated map. Edit source sections and headings to change entries.

The manuscript contents surface paginates its rows within the manuscript trim
and margins without shrinking text to fit. It supports both themes and links
entries back to their source sections. Export Studio's Contents preview and a
selected contents marker show the same reader map. Book settings links to the
canonical placement and page-reference dialog.

## Numbering

Book settings → **Page numbering** supports two modes:

- **Single sequence:** choose a starting part or a specific reader section, the
  first number and number style. Earlier pages remain unnumbered. Selecting a
  missing/deleted start section falls back to the saved starting part.
- **Separate sequences:** opening pages, main text and closing pages have their
  own enabled state, first number and style. Generated contents uses the opening
  sequence. Typical settings are lower-case Roman opening pages, Arabic main
  text starting at 1, and an independent closing sequence.

Section overrides can restart a sequence, change its format or hide its printed
folio. Hidden folios still consume physical pages. Alignment blanks consume
pages without printing a folio. Roman, Arabic and custom formats use
the existing formatter; custom text can contain `{n}`. Running headers/footers
use the same resolved `{{page}}` value on every prepared print page.

## Proof and export behavior

The Page map shows physical page positions separately from printed folios.
**Measure browser proof** resolves the current print edition, including trim,
section margins, contents placement, heading references and opening-spread
alignment. Changing source text or layout invalidates the cached proof. Engine
version 2 rejects measurements produced by the older section-only engine.

**Print / Save as PDF** prepares the same pages and repeats chrome on continuation
pages. Text and vector artwork remain selectable rather than becoming page
screenshots. Choose the document's paper size and disable the browser's own
headers/footers in a browser print dialog. Native print may still apply user
printer settings, so review the saved PDF before publishing.

DOCX emits real next-page section boundaries, page-number restart declarations,
headers/footers, bookmarks, `PAGE` fields and optional contents `PAGEREF` fields.
Word is asked to update fields on opening. A consumer app may require selecting
all and updating fields; cached contents numbers are only a preview until that
app resolves them. Word/Pages line wrapping can differ from the browser proof.

EPUB includes the generated contents in its spine at the selected placement and
keeps ebook navigation. Reflowable ebooks have no fixed print folios. Styled
HTML provides linked contents and browser-proof or estimated page references;
opening it in a different engine may change wrapping. Markdown and plain text
retain the shared reader order without promising physical page layout.

## Utility contracts

- `bookReaderSections(book, chapters, includeContents?)` is the shared reader
  sequence for previews, estimates and publishing. It deduplicates generated
  contents markers and includes authored/synthetic title and legacy matter.
- `resolveBookPageNumbers(layout, sections)` consumes physical section ranges
  and returns effective rules, counter starts, visible starts and restart flags.
  It is independent of DOM measurement and preserves legacy layout defaults.
- `contentsPageReference(entry, plan, measuredRanges?)` returns a formatted folio
  with `browser` or `estimate` provenance, or null for an unnumbered destination.
  Measured heading anchors determine a heading's continuation-page offset.
- `fitContentsRows(heights, availableHeight)` partitions measured rows while
  preserving their sizes. An individually oversized row occupies its own page.
- `prepareBookPrint(source, book, chapters)` waits for fonts/images, measures each
  section, settles contents references and returns `{ measurement, mount }`.
  `mount()` installs the prepared print portal and returns its cleanup function.
  Measurement hosts are removed on success or failure. Export Studio cleans up
  the mounted portal after print and rejects a pending job when it unmounts.
- `flushBookStudioDrafts()` drains registered manuscript/settings savers and
  chapter workflow writes, rechecking changes made during saving. A failure
  rejects the structural handoff for retry; Notes drafts are not touched.
- `canvasTextEdit(content, block, value, cursor)` replaces one Markdown frame and
  returns the new content and optional split-frame focus target. Multi-paragraph
  paste transfers focus to the resulting frame before continued typing so that
  the original replacement is not applied twice.

## Validation

Run `npm test`, `npm run build` and `git diff --check`. Regression coverage checks
single/exact starts, separate sequences, hidden/custom rules, physical gaps,
legacy defaults, contents placement, duplicate markers, DOCX fields/bookmarks,
EPUB spine order, draft-save failures and multi-paragraph paste continuation.
Print slices reserve horizontal margin space between columns so full-bleed
frames reach the trim without exposing the adjacent page's text.

Use `/cover-preview.html?shell=1&theme=light&paginationFixture=1` (or `dark`) for
synthetic long-document QA. The optional fixture seeds 90 headings/passages in
one isolated chapter; it never opens a native database. `holdPrint=1` holds the
simulated print handoff until **Finish simulated print** is clicked. Never use
user books or real Notes for automated QA.

The December 5 smoke pass produced a 5-page 6 × 9 proof and a 21-page US Letter
proof with multi-page contents, heading references, repeating folios and all 90
synthetic passages present once. DOCX package XML, section restarts and bookmark
targets were checked separately. These fixture results do not establish native
printer or consumer-app pagination parity.

The exported DOCX also opened in Microsoft Word in Compatibility Mode. Complete
field refresh, pagination and a consumer-app PDF proof remain unverified.
