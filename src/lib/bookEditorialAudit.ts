import type { Book, Chapter } from "./types";

export type EditorialFindingKind = "hidden-note" | "suspicious-heading" | "reader-visible-marker";

export interface EditorialAuditFinding {
  id: string;
  kind: EditorialFindingKind;
  chapterId?: number;
  sectionTitle: string;
  location: string;
  excerpt: string;
  readerVisible: boolean;
  start: number;
  end: number;
  suggestion: string;
}

const INTERNAL_COMMENT = /<!--[\s\S]*?-->/g;
const IGNORED_COMMENT = /^<!--\s*(?:note-me:(?:layout|free-layout)|free-layout)\b/i;
const VISIBLE_MARKER = /\b(?:internal\s+note|puzzle\s*(?:number|no\.?|key)|decoded\s+number|do\s+not\s+print|remove\s+before\s+(?:export|release)|for\s+editing\s+only)\b/i;
const SUSPICIOUS_HEADING = /(?:[\[(].*(?:puzzle|number|code|internal|draft|decoded|do\s+not\s+print).*[\])]|(?:—|-|:)\s*(?:puzzle|number|code|internal|draft|decoded)\b)/i;

function excerpt(value: string, start: number, end: number) {
  const raw = value.slice(Math.max(0, start), Math.max(start, end)).replace(/\s+/g, " ").trim();
  return raw.length > 180 ? `${raw.slice(0, 177)}…` : raw;
}

function lineNumber(value: string, offset: number) {
  return value.slice(0, offset).split("\n").length;
}

function findingId(prefix: string, chapterId: number | undefined, start: number, kind: EditorialFindingKind) {
  return `${prefix}:${chapterId ?? "matter"}:${kind}:${start}`;
}

function scanContent(value: string, prefix: string, chapterId: number | undefined, sectionTitle: string): EditorialAuditFinding[] {
  const findings: EditorialAuditFinding[] = [];
  for (const match of value.matchAll(INTERNAL_COMMENT)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    if (IGNORED_COMMENT.test(match[0])) continue;
    findings.push({
      id: findingId(prefix, chapterId, start, "hidden-note"), kind: "hidden-note", chapterId, sectionTitle,
      location: `Line ${lineNumber(value, start)}`, excerpt: excerpt(match[0], 0, match[0].length), readerVisible: false, start, end,
      suggestion: "Review this hidden annotation before removing it. A safety checkpoint is created before cleanup.",
    });
  }

  let offset = 0;
  let fenced = false;
  for (const rawLine of value.split("\n")) {
    const line = rawLine.replace(/\r$/, "");
    const trimmed = line.trimStart();
    if (/^(`{3,}|~{3,})/.test(trimmed)) fenced = !fenced;
    const heading = !fenced ? /^( {0,3})(#{1,6})[\t ]+(.+?)\s*$/.exec(line) : null;
    if (heading && SUSPICIOUS_HEADING.test(heading[3])) {
      const start = offset + heading[1].length;
      findings.push({
        id: findingId(prefix, chapterId, start, "suspicious-heading"), kind: "suspicious-heading", chapterId, sectionTitle,
        location: `Line ${lineNumber(value, start)}`, excerpt: heading[3], readerVisible: true, start, end: offset + line.length,
        suggestion: "Confirm whether the heading is reader-facing or should be renamed before export.",
      });
    } else if (!fenced && VISIBLE_MARKER.test(line) && !/^\s*<!--/.test(line)) {
      const start = offset;
      findings.push({
        id: findingId(prefix, chapterId, start, "reader-visible-marker"), kind: "reader-visible-marker", chapterId, sectionTitle,
        location: `Line ${lineNumber(value, start)}`, excerpt: line, readerVisible: true, start, end: offset + line.length,
        suggestion: "Review this reader-visible marker in the manuscript before publishing; no automatic rewrite is applied.",
      });
    }
    offset += rawLine.length + 1;
  }
  return findings;
}

/** Scans authored sections and legacy matter without changing or interpreting prose. */
export function scanEditorialFindings(book: Book, chapters: Chapter[]): EditorialAuditFinding[] {
  const findings: EditorialAuditFinding[] = [];
  for (const chapter of chapters) findings.push(...scanContent(chapter.content, "chapter", chapter.id, chapter.title || "Untitled section"));
  const matter = [
    ["dedication", "Dedication", book.dedication],
    ["epigraph", "Epigraph", book.epigraph],
    ["copyright", "Copyright", book.copyright_text],
    ["acknowledgements", "Acknowledgements", book.acknowledgements],
  ] as const;
  for (const [key, title, content] of matter) if (content.trim()) findings.push(...scanContent(content, key, undefined, title));
  return findings.sort((left, right) => (left.chapterId ?? Number.MAX_SAFE_INTEGER) - (right.chapterId ?? Number.MAX_SAFE_INTEGER) || left.start - right.start);
}

