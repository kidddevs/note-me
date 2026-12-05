import type { Book, Chapter } from "./types";
import { chapterGroup as groupForKind, chapterIsHalfTitlePage, chapterIsTitlePage, chapterKindLabel } from "./chapterKinds";

export type ReaderSection =
  | { id: string; kind: "chapter"; chapter: Chapter }
  | { id: string; kind: "title" }
  | { id: string; kind: "contents" }
  | { id: string; kind: "matter"; matter: BookMatterSection };

/** One reader order for the editor map, page plan and every export format. */
export function bookReaderSections(book: Book, chapters: Chapter[], includeContents = true): ReaderSection[] {
  const ordered = orderBookChapters(chapters);
  const title = ordered.find((chapter) => chapterIsTitlePage(chapter.chapter_kind));
  const halves = ordered.filter((chapter) => chapterIsHalfTitlePage(chapter.chapter_kind));
  const prefix: ReaderSection[] = halves.map((chapter) => ({ id: `chapter:${chapter.id}`, kind: "chapter", chapter }));
  prefix.push(title ? { id: `chapter:${title.id}`, kind: "chapter", chapter: title } : { id: "matter:title-page", kind: "title" });
  const used = new Set([...halves.map((chapter) => chapter.id), title?.id]);
  const front: ReaderSection[] = frontMatterSections(book, chapters).map((matter) => ({ id: `matter:${matter.key}`, kind: "matter", matter }));
  const rest = ordered.filter((chapter) => !used.has(chapter.id));
  const marker = rest.findIndex(isContentsChapter);
  const body: ReaderSection[] = rest.filter((chapter) => !isContentsChapter(chapter)).map((chapter) => ({ id: `chapter:${chapter.id}`, kind: "chapter", chapter }));
  const back: ReaderSection[] = backMatterSections(book, chapters).map((matter) => ({ id: `matter:${matter.key}`, kind: "matter", matter }));
  const sections = [...prefix, ...front, ...body, ...back];
  if (!includeContents || !buildBookToc(book, chapters).length) return sections;
  let placement = "section";
  try { placement = JSON.parse(book.layout_json || "{}").contents?.placement ?? "section"; } catch { /* Old manuscripts use the default placement. */ }
  let index: number;
  if (placement === "after-title") index = prefix.length;
  else if (placement === "section" && marker >= 0) index = prefix.length + front.length + rest.slice(0, marker).filter((chapter) => !isContentsChapter(chapter)).length;
  else {
    const firstMain = sections.findIndex((section) => section.kind === "chapter" && groupForKind(section.chapter.chapter_kind) !== "front" || section.kind === "matter" && section.matter.group === "back");
    index = firstMain < 0 ? sections.length : firstMain;
  }
  sections.splice(index, 0, { id: "contents", kind: "contents" });
  return sections;
}

export type TocEntrySource = "section" | "heading" | "matter";

export interface TocEntry {
  id: string;
  label: string;
  level: number;
  source: TocEntrySource;
  chapterId?: number;
  matterKey?: string;
  headingLevel?: number;
  headingKey?: string;
  included?: boolean;
}

export interface BookMatterSection {
  key: "dedication" | "epigraph" | "copyright" | "acknowledgements";
  title: string;
  content: string;
  group: "front" | "back";
}

function kindLabel(kind: string) {
  return chapterKindLabel(kind);
}

export function orderBookChapters(chapters: Chapter[]) {
  const groupOrder: Record<"front" | "story" | "back", number> = { front: 0, story: 1, back: 2 };
  return chapters
    .map((chapter, index) => ({ chapter, index }))
    .sort((left, right) => groupOrder[groupForKind(left.chapter.chapter_kind)] - groupOrder[groupForKind(right.chapter.chapter_kind)] || left.index - right.index)
    .map(({ chapter }) => chapter);
}

export function frontMatterSections(book: Book, chapters: Chapter[] = []): BookMatterSection[] {
  const persistedKinds = new Set(chapters.map((chapter) => chapter.chapter_kind));
  const sections: BookMatterSection[] = [
    { key: "dedication", title: "Dedication", content: book.dedication, group: "front" },
    { key: "epigraph", title: "Epigraph", content: book.epigraph, group: "front" },
    { key: "copyright", title: "Copyright", content: book.copyright_text, group: "front" },
  ];
  return sections.filter((section) => section.content.trim() && !persistedKinds.has(section.key));
}

export function backMatterSections(book: Book, chapters: Chapter[] = []): BookMatterSection[] {
  const persistedKinds = new Set(chapters.map((chapter) => chapter.chapter_kind));
  const sections: BookMatterSection[] = [
    { key: "acknowledgements", title: "Acknowledgements", content: book.acknowledgements, group: "back" },
  ];
  return sections.filter((section) => section.content.trim() && !persistedKinds.has(section.key));
}

export function sectionAnchorId(chapterId: number) {
  return `section-${chapterId}`;
}

/** A contents chapter is a placement marker for the generated reader map. */
export function isContentsChapter(chapter: Pick<Chapter, "chapter_kind">) {
  return chapter.chapter_kind === "contents_page";
}

export function matterAnchorId(key: string) {
  return `matter-${key}`;
}

export function headingAnchorId(prefix: string, ordinal: number) {
  return `${prefix}-heading-${ordinal}`;
}

export interface MarkdownHeading {
  level: number;
  label: string;
  ordinal: number;
  id: string;
  key: string;
  start: number;
}

function plainHeading(value: string) {
  return value
    .replace(/\s+#+\s*$/, "")
    .replace(/[`*_~]/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .trim();
}

interface MarkdownFence {
  marker: "`" | "~";
  length: number;
}

function fenceRun(line: string) {
  const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
  return match ? { run: match[1], rest: match[2] } : null;
}

function nextFence(line: string, current: MarkdownFence | null) {
  const candidate = fenceRun(line);
  if (!candidate) return current;
  const marker = candidate.run[0] as MarkdownFence["marker"];
  if (!current) return { marker, length: candidate.run.length };
  const isClosing = marker === current.marker
    && candidate.run.length >= current.length
    && candidate.rest.trim() === "";
  return isClosing ? null : current;
}

export function extractMarkdownHeadings(markdown: string, prefix: string): MarkdownHeading[] {
  const headings: MarkdownHeading[] = [];
  let fence: MarkdownFence | null = null;
  let ordinal = 0;
  const occurrences = new Map<string, number>();

  let offset = 0;
  for (const rawLine of markdown.split("\n")) {
    const line = rawLine.replace(/\r$/, "");
    const start = offset;
    offset += rawLine.length + 1;
    const updatedFence = nextFence(line, fence);
    if (updatedFence !== fence) {
      fence = updatedFence;
      continue;
    }
    if (fence) continue;

    const match = /^ {0,3}(#{1,6})[\t ]+(.+)$/.exec(line);
    if (!match) continue;
    ordinal += 1;
    // Keep persisted exclusion identities compatible while hiding canvas metadata.
    const identityLabel = plainHeading(match[2]);
    const label = plainHeading(match[2].replace(/<!--\s*note-me:layout\b.*?-->/gi, ""));
    if (!label) continue;
    const level = match[1].length;
    const occurrenceKey = `${level}:${identityLabel}`;
    const occurrence = (occurrences.get(occurrenceKey) ?? 0) + 1;
    occurrences.set(occurrenceKey, occurrence);
    headings.push({
      start,
      level,
      label,
      ordinal,
      id: headingAnchorId(prefix, ordinal),
      key: JSON.stringify([level, identityLabel, occurrence]),
    });
  }

  return headings;
}

function chapterLabel(chapter: Chapter, chapterNumber: number) {
  const title = chapter.title.trim();
  if (title) return title;
  return chapter.chapter_kind === "chapter"
    ? `Chapter ${chapterNumber}`
    : kindLabel(chapter.chapter_kind) || "Untitled section";
}

function addSectionEntries(
  entries: TocEntry[],
  section: { id: string; title: string; content: string; chapterId?: number; matterKey?: string; headingExclusions?: string[] },
  depth: number,
  source: "section" | "matter",
  includeExcludedHeadings: boolean,
) {
  entries.push({
    id: section.id,
    label: section.title,
    level: 1,
    source,
    chapterId: section.chapterId,
    matterKey: section.matterKey,
  });

  if (depth < 1) return;
  const excludedHeadings = new Set(section.headingExclusions ?? []);
  const headings = extractMarkdownHeadings(section.content, section.id);
  for (const heading of headings) {
    if (heading.level > depth || (!includeExcludedHeadings && excludedHeadings.has(heading.key))) continue;
    entries.push({
      id: heading.id,
      label: heading.label,
      level: heading.level + 1,
      source: "heading",
      chapterId: section.chapterId,
      matterKey: section.matterKey,
      headingLevel: heading.level,
      headingKey: heading.key,
      included: !excludedHeadings.has(heading.key),
    });
  }
}

export function buildBookToc(book: Book, chapters: Chapter[], options: { includeExcludedHeadings?: boolean } = {}): TocEntry[] {
  if (book.toc_enabled === false) return [];

  const entries: TocEntry[] = [];
  const depth = Math.max(0, Math.min(6, book.toc_depth ?? 3));
  const includeExcludedHeadings = options.includeExcludedHeadings ?? false;

  let chapterNumber = 0;
  for (const section of bookReaderSections(book, chapters, false)) {
    if (section.kind === "chapter") {
      const chapter = section.chapter;
      if (chapter.chapter_kind === "chapter") chapterNumber += 1;
      if (chapter.toc_include === false) continue;
      addSectionEntries(entries, {
        id: sectionAnchorId(chapter.id), title: chapterLabel(chapter, chapterNumber),
        content: chapter.content, chapterId: chapter.id,
        headingExclusions: chapter.toc_heading_exclusions,
      }, depth, "section", includeExcludedHeadings);
    } else if (section.kind === "matter") {
      const matter = section.matter;
      if (matter.group === "front" ? book.toc_include_front_matter === false : book.toc_include_back_matter === false) continue;
      addSectionEntries(entries, { ...matter, id: matterAnchorId(matter.key), matterKey: matter.key }, depth, "matter", includeExcludedHeadings);
    }
  }

  return entries;
}

export function addMarkdownHeadingAnchors(markdown: string, prefix: string) {
  let fence: MarkdownFence | null = null;
  let ordinal = 0;
  return markdown.replace(/\r\n/g, "\n").split("\n").map((line) => {
    const updatedFence = nextFence(line, fence);
    if (updatedFence !== fence) {
      fence = updatedFence;
      return line;
    }
    if (fence) return line;
    if (!/^ {0,3}(#{1,6})[\t ]+(.+)$/.test(line)) return line;
    ordinal += 1;
    return `<a id="${headingAnchorId(prefix, ordinal)}"></a>\n${line}`;
  }).join("\n");
}
