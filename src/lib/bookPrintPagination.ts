import type { Book, Chapter } from "./types";
import { bookReaderSections, buildBookToc, type ReaderSection } from "./bookToc";
import { layoutForBook, layoutForChapter, layoutSectionKey, type BookLayout } from "./bookLayout";
import { bookChromeValues, chapterPageBand, chapterTitleHeading, paginationBreakRule, trimCssSize } from "./bookPublishing";
import { buildBookFlatPlan } from "./bookPagination";
import { contentsPageReference } from "./bookContents";
import { paginationSectionRange, type BookPaginationMeasurementInput, type BookPaginationSectionRange } from "./bookPaginationMeasure";

export interface PreparedBookPrint {
  measurement: BookPaginationMeasurementInput;
  mount: () => () => void;
}

interface SectionFlow {
  section: ReaderSection;
  layout: BookLayout;
  host: HTMLDivElement;
  flow: HTMLDivElement;
  element: HTMLElement;
  width: number;
  height: number;
  pages: number;
  startPage: number;
  ink: string;
}

// Apply the app's existing print typography during the offscreen measurement.
function printTypographyRules() {
  const rules: string[] = [];
  const inspect = (items: CSSRuleList, print = false) => {
    for (const rule of Array.from(items)) {
      if (rule instanceof CSSMediaRule) inspect(rule.cssRules, print || rule.conditionText.includes("print"));
      else if (print && rule instanceof CSSStyleRule && rule.selectorText.includes(".book-print-content")) {
        rules.push(`${rule.selectorText.split(",").map((selector) => `.book-folio-flow ${selector.trim()}`).join(",")} {${rule.style.cssText}}`);
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    try { inspect(sheet.cssRules); } catch { /* Cross-origin font sheets do not contain document rules. */ }
  }
  return rules.join("\n");
}

function sectionBand(section: ReaderSection) {
  return section.kind === "chapter" ? chapterPageBand(section.chapter) : section.kind === "contents" ? "contents" : section.kind === "matter" && section.matter.group === "back" ? "closing" : "opening";
}

function sectionLabel(section: ReaderSection, book: Book, chapters: Chapter[]) {
  return section.kind === "chapter" ? chapterTitleHeading(section.chapter, chapters.indexOf(section.chapter), chapters) : section.kind === "contents" ? book.toc_title || "Contents" : section.kind === "matter" ? section.matter.title : "Title page";
}

/** Freeze vector/text page slices from the same measured flow used for folios and TOC references. */
export async function prepareBookPrint(source: HTMLElement, book: Book, chapters: Chapter[]): Promise<PreparedBookPrint> {
  await document.fonts.ready;
  const layout = layoutForBook(book);
  const [trimWidth, trimHeight] = trimCssSize(book.trim_size).split(" ").map(Number.parseFloat);
  const reader = bookReaderSections(book, chapters);
  const hosts: HTMLElement[] = [];
  const sourceStyle = source.closest<HTMLElement>(".book-print-root")?.style ?? source.style;
  const inherited = Array.from(sourceStyle).filter((property) => property.startsWith("--")).map((property) => `${property}:${sourceStyle.getPropertyValue(property)};`).join("");
  const css = `${printTypographyRules()}
    .book-folio-flow .book-print-content { display:block!important;box-sizing:border-box!important;margin:0!important;padding:0!important;column-fill:auto!important;overflow:visible!important;position:relative; color:var(--folio-ink);font-family:var(--book-font);font-size:var(--book-font-size);line-height:var(--book-line-height); }
    .book-folio-flow .book-print-content>[data-pagination-section] {box-sizing:border-box!important;min-width:0!important;max-width:none!important;width:100%!important;min-height:0!important;padding:0!important;margin:0!important;page:auto!important;break-before:auto!important;break-after:auto!important;break-inside:auto!important;page-break-before:auto!important;page-break-after:auto!important;}
    .book-folio-flow .books-page-chrome {display:none!important;}
    .book-folio-flow .book-print-content .print-matter h2 {margin-top:0!important;}
    .book-folio-flow .book-print-content .print-toc {padding:0!important;}
    .book-folio-flow .print-toc [data-toc-entry] {display:flex;align-items:baseline;gap:12pt;}
    .book-folio-flow .print-toc [data-toc-label] {min-width:0;flex:1;}
    .book-folio-flow .print-toc [data-toc-folio] {flex-shrink:0;max-width:40%;min-width:5ch;text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;}
    ${paginationBreakRule(".book-folio-flow .book-break-before", "before", "column", true)}
    ${paginationBreakRule(".book-folio-flow .book-break-after", "after", "column", true)}`;
  const style = document.createElement("style"); style.textContent = css; document.head.append(style);
  const flows: SectionFlow[] = [];
  try {
    for (const section of reader) {
      const original = Array.from(source.children).find((element) => element instanceof HTMLElement && element.dataset.paginationSection === section.id);
      if (!(original instanceof HTMLElement)) throw new Error(`Print section is missing: ${sectionLabel(section, book, chapters)}.`);
      const page = section.kind === "chapter" ? layoutForChapter(book, section.chapter) : layout;
      const width = Math.max(0.5, trimWidth - page.pageMargins.left - page.pageMargins.right) * 96;
      const height = Math.max(0.5, trimHeight - page.pageMargins.top - page.pageMargins.bottom) * 96;
      const host = document.createElement("div"); host.className = "book-folio-flow"; host.style.cssText = inherited;
      Object.assign(host.style, { position: "fixed", left: "-30000px", top: "0", width: `${width}px`, height: `${height}px`, visibility: "hidden", pointerEvents: "none" });
      const ink = page.typography.paragraph.color && page.typography.paragraph.color !== "inherit" ? page.typography.paragraph.color : getComputedStyle(original).getPropertyValue("--book-ink").trim() || "#24211e";
      host.style.setProperty("--folio-ink", ink);
      const flow = document.createElement("div"); flow.className = "book-print-content";
      // Reserve the physical margins between columns so full-bleed frames can
      // reach the trim without exposing text from a neighboring page slice.
      for (const [property, value] of Object.entries({ width: `${width}px`, height: `${height}px`, "column-width": `${width}px`, "column-gap": `${trimWidth * 96 - width}px` })) flow.style.setProperty(property, value, "important");
      const element = original.cloneNode(true) as HTMLElement;
      // Page-master variables belong to the section; physical margins belong to every slice.
      element.style.setProperty("padding", "0", "important");
      if (page.pageComposition === "opening-spread") element.style.setProperty("height", `${height * 2}px`, "important");
      flow.append(element); host.append(flow); document.body.append(host); hosts.push(host);
      flows.push({ section, layout: page, host, flow, element, width, height, pages: 1, startPage: 1, ink });
    }
    await Promise.all(hosts.flatMap((host) => Array.from(host.querySelectorAll("img")).map((image) => image.decode().catch(() => {}))));
    const tocEntries = buildBookToc(book, chapters);
    let ranges: BookPaginationSectionRange[] = [], total = 0, previous = "";
    for (let pass = 0; pass < 5; pass++) {
      ranges = []; let next = 1;
      for (const item of flows) {
        if (item.layout.pageComposition === "opening-spread" && next % 2 === 1) next++;
        const geometry = { pageLeft: item.flow.getBoundingClientRect().left, pageWidth: trimWidth * 96 };
        const range = paginationSectionRange(item.section.id, Array.from(item.element.getClientRects()), geometry);
        item.pages = Math.max(item.layout.pageComposition === "opening-spread" ? 2 : 1, range?.endPage ?? 1);
        item.startPage = next;
        ranges.push({ id: item.section.id, startPage: next, endPage: next + item.pages - 1 });
        for (const element of item.element.querySelectorAll<HTMLElement>('[id^="section-"], [id^="matter-"]')) {
          const heading = paginationSectionRange(`toc:${element.id}`, Array.from(element.getClientRects()), geometry);
          if (heading) ranges.push({ ...heading, startPage: heading.startPage + next - 1, endPage: heading.endPage + next - 1 });
        }
        if (item.element.id) ranges.push({ id: `toc:${item.element.id}`, startPage: next, endPage: next });
        next += item.pages;
      }
      total = next - 1;
      const plan = buildBookFlatPlan(book, chapters, ranges, total);
      const toc = flows.find((item) => item.section.kind === "contents");
      if (toc && layout.contents.pageNumbers) for (const entry of tocEntries) {
        const row = Array.from(toc.element.querySelectorAll<HTMLElement>("[data-toc-entry]")).find((row) => row.dataset.tocEntry === entry.id);
        const number = row?.querySelector<HTMLElement>("[data-toc-folio]");
        if (number) number.textContent = contentsPageReference(entry, plan, ranges)?.label ?? "";
      }
      const signature = JSON.stringify(ranges);
      if (signature === previous || !layout.contents.pageNumbers) break;
      if (pass === 4) throw new Error("Contents page references did not settle. Shorten the custom number format and try again.");
      previous = signature;
    }
    const plan = buildBookFlatPlan(book, chapters, ranges, total);
    const prototypes = flows.map((item) => ({ ...item, prototype: item.flow.cloneNode(true) as HTMLElement }));
    const cover = source.querySelector<HTMLElement>(":scope > .book-print-cover")?.cloneNode(true) as HTMLElement | undefined;
    const measurement: BookPaginationMeasurementInput = { interiorPageCount: total, includesCover: layout.cover.enabled, includesContents: book.toc_enabled, sections: ranges };
    return { measurement, mount: () => {
      const root = document.createElement("div"); root.className = "book-print-root book-paged-print-root"; root.style.cssText = inherited;
      const printStyle = document.createElement("style");
      printStyle.textContent = `${css}
        .book-paged-print-root{display:none;}
        @page book-folio{size:${trimCssSize(book.trim_size)};margin:0;}
        @media print{.book-print-root:not(.book-paged-print-root){display:none!important;}.book-paged-print-root{display:block!important;}.book-folio-page{page:book-folio;break-after:page;page-break-after:always;}.book-folio-page:last-child{break-after:auto;page-break-after:auto;}}
        .book-folio-page{box-sizing:border-box;position:relative;width:${trimWidth}in;height:${trimHeight}in;overflow:hidden;print-color-adjust:exact;-webkit-print-color-adjust:exact;}
        .book-folio-slice{position:absolute;overflow:hidden;}
        .book-folio-chrome{position:absolute;left:0;right:0;display:grid;grid-template-columns:1fr 1fr 1fr;gap:10pt;padding:0 8%;font:8pt/1.4 var(--book-font);color:inherit;}
        .book-folio-chrome span:nth-child(2){text-align:center;}.book-folio-chrome span:last-child{text-align:right;}`;
      root.append(printStyle);
      if (cover && layout.cover.enabled) { const coverWrapper = document.createElement("div"); coverWrapper.className = "book-print-content"; coverWrapper.append(cover); root.append(coverWrapper); }
      let physicalPage = 1;
      const addPage = (page: BookLayout) => { const element = document.createElement("section"); element.className = "book-folio-page"; element.dataset.physicalPage = String(physicalPage++); element.style.backgroundColor = page.pageColor; element.style.color = page.typography.paragraph.color || "#24211e"; root.append(element); return element; };
      for (const item of prototypes) {
        while (physicalPage < item.startPage) addPage(layout).dataset.intentionalBlank = "true";
        const numbered = plan.sections.find((section) => section.id === item.section.id)!;
        const band = sectionBand(item.section);
        const key = item.section.kind === "chapter" ? layoutSectionKey(band, item.section.chapter.id) : band;
        const label = sectionLabel(item.section, book, chapters);
        for (let index = 0; index < item.pages; index++) {
          const page = addPage(item.layout);
          page.style.color = item.ink;
          page.style.setProperty("--folio-ink", item.ink);
          const slice = document.createElement("div"); slice.className = "book-folio-slice book-folio-flow";
          Object.assign(slice.style, { top: `${item.layout.pageMargins.top}in`, left: "0", width: `${trimWidth}in`, height: `${item.height}px` });
          const clone = item.prototype.cloneNode(true) as HTMLElement;
          clone.style.left = `${item.layout.pageMargins.left}in`;
          clone.style.transform = `translateX(${-index * trimWidth * 96}px)`;
          slice.append(clone); page.append(slice);
          const folio = plan.spreads.flatMap((spread) => [spread.left, spread.right]).find((mapped) => mapped?.pageNumber === item.startPage + index)?.folio ?? null;
          page.dataset.folio = folio ?? "";
          const chrome = bookChromeValues(book, item.layout, key, label, band, index, folio);
          for (const kind of ["header", "footer"] as const) if (chrome[kind].some(Boolean)) {
            const row = document.createElement("div"); row.className = `book-folio-chrome ${kind}`;
            row.style[kind === "header" ? "top" : "bottom"] = `${Math.max(0.08, item.layout.pageMargins[kind === "header" ? "top" : "bottom"] * 0.35)}in`;
            for (const text of chrome[kind]) { const slot = document.createElement("span"); slot.textContent = text; row.append(slot); }
            page.append(row);
          }
          if (!numbered) throw new Error("A measured section disappeared from the page plan.");
        }
      }
      document.body.append(root);
      return () => root.remove();
    } };
  } finally { for (const host of hosts) host.remove(); style.remove(); }
}
