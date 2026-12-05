import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, LayoutList, Settings2 } from "lucide-react";
import type { Book, Chapter } from "../lib/types";
import { buildBookToc } from "../lib/bookToc";
import { layoutForBook } from "../lib/bookLayout";
import { bookPagePlan } from "../lib/bookPagination";
import { contentsPageReference, fitContentsRows } from "../lib/bookContents";
import { readBookPaginationMeasurement } from "../lib/bookPaginationMeasure";
import { fontCss } from "../lib/fontFamilies";

export function BooksGeneratedContents({ book, chapters, onSettings, onNumbering, onOpenChapter, onNavigate, style }: {
  book: Book; chapters: Chapter[]; onSettings: () => void; onNumbering: () => void;
  style?: CSSProperties;
  onOpenChapter: (id: number) => void; onNavigate: (direction: -1 | 1) => void;
}) {
  const layout = layoutForBook(book);
  const entries = useMemo(() => buildBookToc(book, chapters), [book, chapters]);
  const plan = useMemo(() => bookPagePlan(book, chapters), [book, chapters]);
  const measured = readBookPaginationMeasurement(book, chapters);
  const host = useRef<HTMLDivElement>(null), measure = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(780);
  const [pages, setPages] = useState<Array<[number, number]>>([[0, entries.length]]);
  const [trimWidth, trimHeight] = book.trim_size.split("x").map(Number);
  const safeWidth = trimWidth > 0 ? trimWidth : 6, safeHeight = trimHeight > 0 ? trimHeight : 9;
  const scale = width / (safeWidth * 72);
  const padding = { top: layout.pageMargins.top * 72 * scale, bottom: layout.pageMargins.bottom * 72 * scale, left: layout.pageMargins.left * 72 * scale, right: layout.pageMargins.right * 72 * scale };
  const height = width * safeHeight / safeWidth;
  const pageStyle: CSSProperties = { width, minHeight: height, padding: `${padding.top}px ${padding.right}px ${padding.bottom}px ${padding.left}px`, fontFamily: fontCss(layout.typography.paragraph.fontFamily), fontSize: layout.typography.paragraph.fontSize * scale, lineHeight: layout.typography.paragraph.lineHeight, background: layout.pageColor, color: layout.typography.paragraph.color === "inherit" ? "var(--book-ink)" : layout.typography.paragraph.color, "--contents-title-size": `${layout.typography.heading2.fontSize * scale}px` } as CSSProperties;
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const resize = () => setWidth(Math.min(780, Math.max(220, element.clientWidth - 48)));
    const observer = new ResizeObserver(resize); observer.observe(element); resize();
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const element = measure.current;
    if (!element) return;
    const fit = () => {
      const titleHeight = element.querySelector('h2')?.getBoundingClientRect().height ?? 0;
      const rows = Array.from(element.querySelectorAll('li')).map((row) => row.getBoundingClientRect().height);
      const next = fitContentsRows(rows, height - padding.top - padding.bottom - titleHeight - 36 * scale);
      setPages((current) => JSON.stringify(current) === JSON.stringify(next) ? current : next);
    };
    const observer = new ResizeObserver(fit); observer.observe(element); fit();
    void document.fonts.ready.then(fit);
    return () => observer.disconnect();
  }, [book, entries, width]);
  const rows = (start: number, end: number, measuring = false) => entries.slice(start, end).map((entry) => {
    const reference = layout.contents.pageNumbers ? contentsPageReference(entry, plan, measured?.sections) : null;
    return <li key={entry.id} style={{ paddingInlineStart: Math.max(0, entry.level - 1) * 14 * scale }}><button disabled={measuring || entry.chapterId === undefined} onClick={() => entry.chapterId !== undefined && onOpenChapter(entry.chapterId)}><span>{entry.label}</span>{reference && <span className="contents-folio">{reference.label}</span>}</button></li>;
  });
  return <div className="books-generated-contents-screen" style={style}>
    <header><div><span className="books-eyebrow"><LayoutList size={14} /> Generated contents</span><h2>{book.toc_title || "Contents"}</h2><p>This page updates from your sections and headings. Edit the source sections to change their entries.</p></div><div><button className="books-quiet-button" onClick={() => onNavigate(-1)} aria-label="Previous section"><ChevronLeft size={16} /></button><button className="books-quiet-button" onClick={() => onNavigate(1)} aria-label="Next section"><ChevronRight size={16} /></button><button className="books-quiet-button" onClick={onNumbering}><Settings2 size={14} /> Numbering</button><button className="books-primary-action" onClick={onSettings}>Contents settings</button></div></header>
    <div className="books-generated-contents-pages" ref={host}>
      <div className="books-generated-contents-page contents-measure" style={pageStyle} ref={measure} aria-hidden="true"><h2>{book.toc_title || "Contents"}</h2><ol>{rows(0, entries.length, true)}</ol></div>
      {!book.toc_enabled ? <div className="books-generated-contents-off"><p>Generated contents is off for this manuscript.</p><button className="books-primary-action" onClick={onSettings}>Turn on contents</button></div> : pages.map(([start, end], index) => <article className="books-generated-contents-page" style={pageStyle} key={index} aria-label={`Contents page ${index + 1}`}><h2>{book.toc_title || "Contents"}{index > 0 && <small>continued</small>}</h2><ol>{rows(start, end)}</ol>{entries.length === 0 && <p>Include sections or headings in Contents settings to build this page.</p>}</article>)}
    </div>
    <footer>{entries.length} entries · {pages.length} preview {pages.length === 1 ? "page" : "pages"}{layout.contents.pageNumbers && <span> · {measured ? "Browser proof page references" : "Estimated page references — measure the browser proof in Export studio"}</span>}</footer>
  </div>;
}
