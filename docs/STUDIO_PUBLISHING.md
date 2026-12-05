# Studio publishing

## Library cards

`filterLibraryBooks` in `src/lib/bookLibrary.ts` matches each search term against
saved book metadata. `libraryStatusCounts` counts the entire shelf, so the stage
counts stay stable as a search narrows. The shelf sorts a copy and leaves the
store order intact. Card actions use the book tab and its existing section memory.

Returning to Library restores the Library screen even when its tab is already
active or was displaying Import Studio. Book-specific screens open in a book
tab and retain their last destination; they cannot overwrite the Library tab.
Tab state drives screen restoration without mirroring stale screen state back
into the newly activated tab.

`LibraryCover` uses the same `CoverArtwork` renderer as the export preview.
A saved layered cover displays the full back, spine, and front at the spread's
aspect ratio. The publication cover toggle only controls the default export
choice. A book with a legacy cover template shows the front, and a book without
cover artwork shows its colour and genre. `libraryCoverColors` resolves an
opaque background from the saved cover color and picks black or white for the
genre and book icon based on sRGB contrast. Layered artwork keeps its own ink.

In Book settings, **Page design** spans the full settings grid. Paper presets
wrap to the number of columns that fit.

## Edition and save

`bookForExport` resolves cover and contents from manuscript defaults plus
the current choices. Export Studio keeps those choices in the mounted screen
for one manuscript. Use **Use manuscript defaults** to reset them. Preview,
preflight, and the file builders read the same resolved edition.

When a manuscript contains a `contents_page` chapter, that record marks where
the generated contents belongs but is not itself emitted as authored reader
content. The shared contents map is inserted once in the resolved reader order
for Markdown, HTML, EPUB, DOCX, plain text, print, and the page plan. Contents settings chooses the marker position, after the title, or before the
main text. See [TOC and pagination](STUDIO_PAGINATION.md) for the complete workflow,
numbering rules, measured print pages and DOCX fields.

`bookPackageSummary` reports section readiness, generated contents, and how the
format handles placed manuscript artwork. It counts artwork blocks and whether
credits are present. It also shows an estimated interior page count derived from
trim, margins, body leading, columns, section overrides, and the estimated
occupancy of reader-facing images, tables, charts, and callouts. Image occupancy
uses the effective frame width, including a full-bleed image's wider page frame.
That number is a planning estimate, not a replacement for the browser or system
print proof.

Full-bleed text, artwork, tables, charts, and callouts carry the page master's
left and right margins into styled HTML, EPUB, the native print portal, and the
hidden browser proof. Their flow frame expands by those margins and offsets back
to the trim edge, while Free-layout objects continue to use the artboard frame.
DOCX remains a reflowable handoff and does not promise fixed trim-edge parity.

Export Studio's **Page map** turns that estimate into a facing-page planning
proof. It shows the gutter, estimated page ranges, section order, visual-block
counts, and each chapter's saved Draft/Revising/Ready state; selecting a chapter
opens it in the manuscript editor. The map uses the shared reader order, including the selected contents placement,
and labels estimated versus measured ranges. Measuring replaces estimates with
physical ranges from the same prepared pages used by the print action. Consumer
applications can still paginate reflowable documents differently.

An opening-spread section now uses a true two-page editing canvas. Flow text
balances across two facing columns, while Free-layout objects use the full
spread coordinate space; the gutter, page surfaces, and per-page guides remain
visible. The browser proof and print portal share an explicit left-page break
and a two-trim-page minimum, so a short opener cannot collapse to one physical
page. An estimate-backed blank alignment page is still inserted when the
section would otherwise begin on the wrong side, and the Page map marks that
page as intentional. Long overflow and final consumer-app pagination remain
authoritative and are still reported separately from the estimate.

For print editions, the Page map also offers **Measure browser proof**. This
prepares each reader section in an off-screen column flow using the installed
browser fonts, the manuscript trim and the effective section margins. It resolves
contents references against these physical pages, then the print action freezes
those text/vector slices with repeated headers, footers and per-page folios. The resulting
first/last page for every title, contents, matter, and chapter section is saved
locally against the exact manuscript edition and appears as a **Browser proof**
range. Re-measure after changing manuscript content, print choices, fonts, or
layout. It describes the current browser engine and print preparation; it
does not replace the saved PDF's authoritative final page count or claim parity
with Word, Pages, or another print engine.

The facing-page map preserves measured blank intervals between those ranges as
explicit blank pages, so a forced alignment gap cannot silently shift later
sections into the wrong spread. The map labels these as measured gaps separately
from the estimate-only blank page reserved before an opening spread, and keeps
measured trailing blank pages visible through the browser proof's reported
interior total.

Measured opening spreads now receive an explicit parity review in the Page map.
The review expects the browser range to begin on a left/verso page and cover at
least two physical pages; a recto start or one-page collapse is called out with
the section name and a direct **Open section** action. Estimate-only openings
remain advisory until a browser proof exists.

Reader-facing title, contents, matter, and chapter sections carry the same
semantic pagination roles through styled HTML, the native print portal, and the
hidden browser proof. Each surface applies the shared role boundaries to its
own page or column flow, while authored paragraph breaks and opening-spread
rules remain separate, inspectable editorial decisions.

The manuscript canvas now surfaces authored `breakBefore` and `breakAfter`
paragraph rules as flat **Page break** separators while drafting. The active
section also shows its estimated page range and links straight to the facing-page
map. These markers are editorial cues, not claims about final browser or print
line wrapping; the saved PDF remains the authoritative count for a finished
proof.

When Export Studio accepts a saved PDF, it stores a versioned proof locally for
that manuscript and the exact resolved print edition. The proof keeps both the
PDF's total page count and its verified interior count; when the optional full
cover is present, that cover page is excluded from interior parity. The Page
map surfaces the verified interior total without pretending that its individual
section ranges have been measured by the print engine.

The print proof card keeps the three pagination signals visible together: the
planning estimate, the optional browser-measured interior total, and the saved
PDF's interior total. If both proofs exist, preflight reports a browser/PDF
disagreement separately from an estimate/PDF mismatch. This makes a large
estimate delta diagnosable without treating the browser engine as the final
authority; native print and the saved PDF still own the finished page count.

The estimate also carries paragraph-style `breakBefore` and `breakAfter` rules
into the section minimum, and reports `keepLines` / `keepWithNext` blocks on the
spread cards. These signals keep the planning proof honest about authored page
boundaries and protected text groups while the browser and print engines remain
authoritative for exact line wrapping.

The same pagination declarations are emitted for role defaults and named
paragraph presets in standalone HTML, EPUB, and the native print portal. This
keeps `break-before`, `break-after`, `break-inside`, widows, and orphans aligned
with the canvas while the browser or system print engine resolves final line
wrapping. Section, title-page, contents, and cover boundaries emit modern
`break-*` rules alongside the legacy `page-break-*` aliases so current and
older print engines follow the same boundary contract.

Authored paragraph breaks also carry shared `book-break-before` and
`book-break-after` hooks through the canvas and rendered markup. The hidden
browser proof translates those hooks from page breaks to column breaks while it
measures fixed trim-sized columns; standalone HTML and native print retain page
breaks. This keeps the same authored rule visible in the editor, measurable in
the browser proof, and printable in the final portal without pretending that
the browser's line wrapping is the native PDF contract.

The section boundary contract is generated from the same pagination helper as
those authored hooks. Title, contents, matter, and section boundaries therefore
use the same modern `break-*` rules plus legacy aliases in standalone HTML and
the native print portal; the hidden proof reuses the same selectors with column
flow. Exported HTML also carries `data-pagination-section` identities for the
title page, contents, matter, and chapters, matching the proof's section map.
Alignment blanks use that same switch explicitly: physical print receives a
page break, while the hidden browser proof reserves one column without relying
on a legacy alias to imply the engine's flow.

Cover Designer's **Use estimate** action consumes this same reader-facing page
plan rather than a separate word-only approximation. The Print setup card shows
the current cover-spine page count beside the page-map estimate, including
contents, matter, and visual blocks, so a deliberately custom page count remains
visible as a mismatch instead of silently changing the spine.

Free-layout sections carry their saved X/Y/height/Z frames into styled HTML,
EPUB, and the system print portal. `wrapFreeLayoutHtml` gives those sections a
trim-aware relative container and `freeLayoutCss` establishes the matching
container query coordinate system used by the editor. DOCX intentionally stays
flow-oriented: Word receives the authored block order and compatible content,
not arbitrary canvas coordinates.

`bookExportChecks` links missing metadata, empty sections and contents gaps to
settings, writing, or Outline. Portable formats warn when the manuscript uses
an installed/custom family. The default keeps only the family name, so the
recipient must have the font installed or accept the target application's
fallback. Native Export Studio can load matching TTF/OTF family faces for EPUB,
standalone HTML, and Word. It matches the requested weight and normal/italic
style for every selected family, including variable faces whose `wght`, `ital`,
or `slnt` ranges cover the request; the shared picker exposes those ranges and
lets authors preview weight and italic treatment before choosing a family.
Export Studio lists each requested weight/style variant with its exact face,
nearest fallback, or missing match. Variable matches include their readable axis
ranges (for example, `wght 100–900 · ital 0–1`), while the package preflight
names the exact variants that still need a fallback. Embedding is opt-in and
requires the explicit confirmation **I have permission to redistribute these
font files with this export**. NoteMe cannot determine a license automatically;
TTC collections remain local-only and are not treated as embeddable. The same
preflight flags styles that combine page breaks with a keep-together rule so
they can be checked in Print / PDF. An empty manuscript still blocks export;
other findings guide review.

| Format | Output |
| --- | --- |
| EPUB 3 | Reflowable chapters, optional front cover, reader navigation, and optional licensed TTF/OTF font faces. If generated contents are omitted or empty, navigation opens the title page via **Start reading**. |
| Styled HTML | One styled document with optional front cover and linked contents. The file builder embeds bundled cover photos, rich-block presentation CSS, and optional licensed font faces as data URIs. |
| DOCX | Editable text and styles, inline emphasis/underline/strike/code runs, compatible embedded images, captions and credits, standalone page-safe chart SVGs, and optional licensed regular/bold/italic font faces through grouped OOXML font parts. Other image sources become text descriptions. |
| Markdown | Source with book metadata, image references, and portable layout attributes. |
| Plain text | Section text and artwork descriptions. |
| Print / PDF | A system print proof with selectable interior text and an optional full cover spread. |

The EPUB builder packages embedded cover photos and manuscript image data in the
archive. Reader navigation points to the generated XHTML sections. See
[EPUB 3.3 navigation](https://www.w3.org/TR/epub-33/#sec-nav-toc).

`manuscriptTitleHtml(title, layout, level = 2)` is the shared plain-title renderer
for export previews, the print portal, HTML and EPUB. It escapes title text and
applies `titleStyleForLayout` character and paragraph declarations inline so
section overrides and preview heading CSS cannot replace the selected design.
Hard line breaks remain visible. Word's `Title` paragraph style uses the same
resolved book typography, color, alignment, indents and spacing; titles retain
literal Markdown characters and use Word line breaks. Word keeps its existing
chapter-number prefix and book-wide layout limitations. Decorative rules,
borders and shading are supported in HTML/EPUB/print; Word's existing style
conversion remains a subset. See [title editing](STUDIO_MANUSCRIPT.md).

`saveBookExport` opens the Tauri save dialog, builds the selected file, and
writes to the chosen path. Cancellation returns `null`. After a successful
write, the receipt provides the filename, byte count, and path for **Show file**.
The browser fixture uses a Blob download and omits the path.

Successful EPUB, DOCX, HTML, Markdown, and plain-text file handoffs also add a
metadata-only entry to the manuscript's local **Recent exports** history. It
keeps the format, filename, byte count, timestamp, and native path when one is
available; it never stores manuscript contents. The history retains the eight
most recent handoffs and can be cleared from Export Studio. Print/PDF remains a
system print flow and is represented by its separate saved-proof check.

The Library's **Batch export** action applies the same preflight and publishing
pipeline to a selected shelf. Native Tauri opens one destination-folder picker
and writes each reader file there; the browser fixture starts one download per
manuscript. Filenames are collision-safe (`title.epub`, `title-2.epub`, and so
on), and the result sheet reports each successful file or the exact manuscript
failure without stopping the remaining batch. Successful files also enter the
same per-manuscript Recent exports history.

## Print and verification

`PrintBook` renders into a print-only portal. The print action rasterizes a
layered cover at up to 300 DPI within a 12-million-pixel budget. The image fits
the sheet at its original aspect ratio. Interior pages keep selectable text and
section breaks. Engines that support named page sizes can use the cover and
manuscript dimensions from CSS. macOS uses the paper size selected in the
system print dialog. Cover Designer's production PDF uses the wrap's dimensions.

Run `npm test`, `npm run build`, and `git diff --check`. Run `npm run dev`
and open `/cover-preview.html?screen=library` or
`/cover-preview.html?screen=export` in an isolated browser profile. Compare the
library's full wrap with the front-only ebook proof. Change the inclusion options,
export each format, and inspect the saved assets and navigation. For print, check
that the cover occupies one page and that interior text remains selectable.

Use an isolated Tauri fixture for the native save, cancel, and print dialogs.
These checks exercise filesystem and printing permissions with sample data.
Test SQLite writes separately through the Rust migration and command tests.

After saving a print proof, Export Studio's **Choose saved PDF** action can read
the selected file locally and count its `/Type /Page` objects through
`inspectPdfProof`. A matching interior count clears the page-map review; a
mismatch adds a warning that links back to the manuscript. The local proof is
invalidated when the manuscript or resolved print choices change. Cover
Designer shows the verified interior count and offers **Use verified** for the
spine calculation, but does not silently change the saved cover design. This is
intentionally a page-count parity signal, not a PDF/X or print-shop preflight:
the native print engine still owns final line wrapping, and NoteMe never
uploads or copies the selected PDF.
When an uncompressed PDF exposes literal `/MediaBox` values, the proof also
compares interior page geometry with the selected trim size and warns when the
system paper size appears to differ. Missing or compressed geometry remains
explicitly unavailable; it is not treated as a pass. Section identities still
come from the separate browser proof because ordinary PDF page objects do not
carry NoteMe's manuscript section ranges.

When literal font dictionaries and descriptors are readable, the saved-proof
record also reports whether each discovered font resource has a `FontFile`,
`FontFile2`, or `FontFile3` program. Export Studio shows embedded, mixed, or
unembedded status with the discovered family names, and Package check warns on
mixed or unembedded resources. Compressed or object-stream font data stays
explicitly **not inspected** and links to the printer's PDF preflight rather
than being treated as embedded or missing.

The same saved-proof pass now reports literal page-dictionary coverage for
`/Contents` and `/Resources`. Complete coverage is shown as a local pass;
partial coverage is a warning, and inherited or compressed entries remain
explicitly **not inspected** rather than being called empty pages. Package
check carries that signal into the print handoff, while a printer's PDF
preflight remains authoritative for the finished file.

Print preflight now carries those parity findings into **Package check** as
actionable warnings: a saved PDF trim mismatch calls out the selected trim and
asks for a matching system paper size, while a measured opening spread that
starts on a recto or collapses to one page names the affected section and links
back to its manuscript. The Page map remains the richer section-range view;
Package check keeps the same risks visible before the writer sends the proof
out.

Native Tauri smoke (2026-11-30) rebuilt the current app as the isolated
`com.dakid.noteme.nativeqa` bundle and used the synthetic `Native Package Check
QA` manuscript. macOS Save as PDF wrote a disposable Letter-sized proof to
`/tmp/noteme-native-qa/`; **Choose saved PDF** loaded it, and Package check
surfaced the saved-PDF count, browser-to-PDF difference, and **Review saved PDF
trim geometry** warning against the selected 6 × 9 trim. The browser proof then
measured five interior pages and kept the opening-spread chapter on pages 4–5,
with its measured alignment gap visible in the Page map. This is native UI and
filesystem validation against synthetic data only; the deliberately mismatched
paper size is a diagnostic failure, not a passing print proof.

The positive saved-proof path was also checked in the same isolated session. The
macOS print dialog had no printer destination, so its custom **Destination Paper
Size** control was unavailable and it could not directly save a 6 × 9 native
print from this machine. Instead, **Choose saved PDF** loaded the disposable
five-page, 432 × 648 pt (`6 × 9 in`) proof
`/tmp/noteme-native-qa/native-opening-spread-match.pdf`. Export Studio then
reported five planning pages, five browser-proof pages, five saved interior
pages, and **Trim geometry matches 6 × 9 in**; the only remaining Package check
item was the fixture's intentionally missing author metadata. This validates the
positive proof-selection and preflight path without claiming that the system
printer generated the matching paper size.

Cover Designer was exercised in that native fixture as well. Print preflight
started with the expected ISBN error; entering the synthetic ISBN
`9780306406157` produced zero errors, two warnings, three notes, and twelve
passed checks. **Download package** then wrote a production ZIP, and `unzip -t`
verified its nine cover, PDF, mockup, specs, proof, preflight, and image-credit
artifacts. The ISBN and package were created only in the isolated native QA
profile; no user book or database was opened.

Browser section measurements are stored separately from PDF proofs in local
browser storage. They are discarded from the visible map whenever the source
key or resolved cover/contents choices no longer match, so stale ranges cannot
silently look authoritative.

The same current browser measurement is available in Cover Designer's Print
setup as **Browser proof**. It is a diagnostic section-boundary count for spine
planning, with an explicit **Use browser proof** action; it never overwrites a
custom page count or replaces the saved-PDF authority automatically.

### Consumer-app handoff smoke

For a release-candidate export check, generate a synthetic manuscript outside the
repository and open the same files in the target reader applications. This keeps
the check independent of a user's books while exercising the real filesystem
handoff:

- Open styled HTML in Safari (or another browser) and confirm the title page,
  contents links, section headings, body typography, and page navigation render
  as a reader-facing document.
- Open DOCX in Microsoft Word and confirm it opens without repair prompts, keeps
  the selected body family, preserves title/heading styles, and includes the
  expected headers, footers, page breaks, and image treatment. Compatibility Mode
  is acceptable for a legacy `.docx` handoff when the document content is intact.
- When Pages is available, import the same DOCX and confirm the title page,
  contents, and at least one manuscript section are visible. Pages may simplify
  Word-only style features, so this is an interoperability check rather than a
  second layout contract.

Record consumer-app results separately from browser-fixture and native Tauri
database validation. Do not save changes back into the synthetic export during
this smoke pass.

Latest isolated handoff smoke (2026-11-30): the synthetic `The Salt Archive`
DOCX opened in Microsoft Word for Mac in Compatibility Mode without a repair
prompt, with the title page, editable text, and selected Georgia/Title styling
visible. The same DOCX imported into Pages with the title page, Contents, and
`North light` section visible. Styled HTML opened in Safari with the title,
linked Contents, feature/chart image, photo essay, and closing notes visible.
No consumer app saved changes back into the synthetic files. This confirms the
filesystem handoff; it does not establish pagination parity, so the saved PDF
remains authoritative.

A second isolated handoff smoke (2026-11-30) used the synthetic `Native QA
Handoff` manuscript. Word opened the DOCX in Compatibility Mode across three
pages without a repair prompt; Pages imported the same DOCX with three
selectable pages; and Safari rendered the HTML title, linked Contents, section
heading, body copy, and quote. No consumer app saved changes back into the
synthetic artifacts.

A long-overflow handoff smoke (2026-11-30) used a disposable 5,212-word
`Native Opening Spread Proof` manuscript. Word opened the DOCX in Compatibility
Mode without a repair prompt, reported `Page 1 of 31` and exposed the `North
light` opener plus the `After the opener` follow-on section. Pages imported the
same DOCX and exposed pages 1–3 with the same opener and follow-on content.
Word and Pages therefore pass the filesystem/content handoff check but do not
share a page count; this is expected for a reflowable DOCX and is why fixed
print parity remains owned by the saved PDF. No consumer app saved changes back
into the disposable artifact.
