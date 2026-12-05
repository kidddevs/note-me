import {
  DEFAULT_BOOK_LAYOUT,
  DEFAULT_PARAGRAPH_STYLES,
  serializeBookLayout,
  type BookLayout,
  type BookParagraphStyle,
  type BookTextStyle,
} from "./bookLayout";
import type { BookInput, ChapterKind } from "./types";

export interface MarkdownSourceFile {
  name: string;
  content: string;
}

export interface ImportedBookSection {
  title: string;
  content: string;
  chapterKind: ChapterKind;
  tocInclude: boolean;
}

export type MarkdownImportSourceKind = "file" | "notes" | "series-folder" | "multiple-folder";

export interface ImportedMarkdownBook {
  sourceFolder: string;
  sourceKind: MarkdownImportSourceKind;
  sourcePath?: string;
  input: BookInput;
  sections: ImportedBookSection[];
  wordCount: number;
  transformations: string[];
}

const CHAPTER_METADATA_SUFFIX = /\s+\([^)]*\)\s*·\s*(?:year|years)\s+[^·]*\s*·\s*POV:\s*.+$/i;
const CHAPTER_OPENING_MARKER = "style=chapter-number";

const CHAPTER_QUOTES: Record<string, string[]> = {
  "1": [
    "A seam remembers the shape of every crossing.",
    "The oldest silence is never empty.",
    "Hunger maps every place the grain has vanished.",
    "A fair scale can still weigh a crooked promise.",
    "A torn record leaves its edges speaking.",
    "Order is a hand that asks before it closes.",
    "A song outlives the mouth that first carried it.",
    "Memory returns wearing someone else's voice.",
    "Every cage begins by calling itself shelter.",
    "A friendly knife borrows the warmth of a hand.",
    "Scatter the singers, and the valleys learn to answer.",
    "A golden ledger can hide a costly silence.",
    "Memory lives wherever someone risks its name.",
  ],
  "2": [
    "A hidden kingdom grows where fear learns to sing.",
    "When songs fade, their pauses begin to travel.",
    "Debt remembers every name the record omits.",
    "Chains are strongest when they are called roads.",
    "Buried music turns the earth into a witness.",
    "Darkness above can reveal what light commanded.",
    "A smiling cage still measures every breath.",
    "A choir can be silent and still refuse.",
    "Walls built for shelter learn the shape of gates.",
    "The ground burns first where memory was buried.",
    "A carried memory changes the hands that bear it.",
    "The great hum begins when no one owns the note.",
  ],
  "3": [
    "A broken mirror keeps the truth in fragments.",
    "A perfect grid is a war drawn in straight lines.",
    "The whole verse was hiding in the held breath.",
    "A shard can still show the maker's hand.",
    "A broadcast cage makes each echo sound permitted.",
    "An open throat can outlast a locked gate.",
    "Noise wears a crown when no one names its source.",
    "An enemy can be built from a familiar fear.",
    "Two souls meet where a single story splits.",
    "A pyre cannot burn the witness out of ash.",
    "A paid war always invoices the living.",
    "The first truth is the one no ledger can own.",
  ],
  "4": [
    "A witness begins where certainty decides to listen.",
    "A hunted record proves someone fears its page.",
    "One voice can keep a thousand absences audible.",
    "An eye on the record sees who edits it.",
    "A name given freely cannot be filed away.",
    "The last testimony arrives before the final question.",
    "Far witnesses share a horizon, not a script.",
    "A whole record includes the hand that hides it.",
    "The unheard thing still changes the room.",
    "A witness returns when the file says finished.",
    "A witness speaks when silence becomes evidence.",
    "Kept testimony is a door left unlatched.",
  ],
  "5": [
    "The last silence is a hinge before breath.",
    "A window opens both ways for a question.",
    "The first stone remembers which hand lifted it.",
    "A chain begins with a promise to stay.",
    "Silence grows taller whenever no one asks why.",
    "One clause can give a whole city its shadow.",
    "The last vault opens from the side called within.",
    "Builders leave their measure inside every wall.",
    "A seam speaks when both sides stop pretending.",
    "The final night does not own the morning.",
    "At the last table, every seat carries a name.",
    "First breaths belong to no charter.",
  ],
};

const PROLOGUE_QUOTE = "Between two noises, a boundary learns to breathe.";

function linesOf(markdown: string) {
  return markdown.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
}

function cleanMetadataFromHeading(line: string) {
  return line.replace(CHAPTER_METADATA_SUFFIX, "").trimEnd();
}

function splitFrontMatter(markdown: string) {
  return markdown
    .replace(/\r\n/g, "\n")
    .split(/^\s*---\s*$/m)
    .map((part) => part.trim())
    .filter(Boolean);
}

function headingText(line: string, level: number) {
  const match = new RegExp(`^#{${level}}\\s+(.+?)\\s*#*\\s*$`).exec(line.trim());
  return match?.[1]?.trim() ?? "";
}

function scalarMetadataValue(value: string) {
  const trimmed = value.trim();
  if ((trimmed.startsWith("\"") && trimmed.endsWith("\"")) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1).replace(/\\n/g, "\n");
  }
  return trimmed;
}

function markdownMetadata(markdown: string) {
  const normalized = markdown.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!/^\s*---\s*(?:\n|$)/.test(normalized)) return { metadata: {}, body: normalized, hadFrontMatter: false };
  const lines = normalized.split("\n");
  const closing = lines.findIndex((line, index) => index > 0 && /^(?:---|\.\.\.)\s*$/.test(line.trim()));
  if (closing < 0) return { metadata: {}, body: normalized, hadFrontMatter: false };
  const metadata: Record<string, string> = {};
  for (const line of lines.slice(1, closing)) {
    const match = /^([A-Za-z][\w-]*)\s*:\s*(.*)$/.exec(line);
    if (match) metadata[match[1].toLocaleLowerCase()] = scalarMetadataValue(match[2]);
  }
  return { metadata, body: lines.slice(closing + 1).join("\n").replace(/^\n+/, ""), hadFrontMatter: true };
}

function readableFileTitle(fileName: string) {
  const stem = fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  return stem.replace(/\b\w/g, (value) => value.toLocaleUpperCase()) || "Untitled manuscript";
}

function isFolderMetadataFile(fileName: string) {
  const stem = fileName.replace(/\.[^.]+$/, "").replace(/^\d+[-_ ]*/i, "").trim();
  return /^(?:front(?:[-_ ]?matter)?|title(?:[-_ ]?page)?|metadata|info)$/i.test(stem);
}

const SERIES_NUMBER_WORDS = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

export function numberedBookFolderNumber(folderName: string) {
  const value = Number(/^book-(\d+)(?:[-_ ]|$)/i.exec(folderName)?.[1] ?? 0);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export function isNumberedBookFolderName(folderName: string) {
  return numberedBookFolderNumber(folderName) !== null;
}

function seriesNumberLabel(value: number) {
  return SERIES_NUMBER_WORDS[value - 1] ?? String(value);
}

function seriesBookLabel(bookNumber: number, seriesBookCount?: number) {
  const total = Number.isInteger(seriesBookCount) && (seriesBookCount ?? 0) > 1 ? seriesBookCount : bookNumber <= 5 ? 5 : null;
  return `Book ${seriesNumberLabel(bookNumber)}${total ? ` of ${seriesNumberLabel(total)}` : ""}`;
}

function normalizedTrimSize(value: string | undefined) {
  const normalized = (value ?? "").toLocaleLowerCase().replace(/[×\s]+/g, "x").replace(/in(?:ches?)?$/, "");
  const allowed = new Set(["5x8", "5.25x8", "5.5x8.5", "6x9", "5.83x8.27", "7.5x9.75", "8x10", "8.27x11.69", "8.5x11", "9x12"]);
  return allowed.has(normalized) ? normalized : "6x9";
}

function genericSectionKind(title: string): ChapterKind {
  const normalized = title.toLocaleLowerCase();
  if (/half[- ]title/.test(normalized)) return "half_title";
  if (/title page|cover/.test(normalized)) return "title_page";
  if (/copyright|rights/.test(normalized)) return "copyright";
  if (/dedication/.test(normalized)) return "dedication";
  if (/epigraph|quote/.test(normalized)) return "epigraph";
  if (/foreword/.test(normalized)) return "foreword";
  if (/preface/.test(normalized)) return "preface";
  if (/prologue/.test(normalized)) return "prologue";
  if (/introduction|intro/.test(normalized)) return "introduction";
  if (/^part\b/.test(normalized)) return "part";
  if (/^chapter\b/.test(normalized)) return "chapter";
  if (/interlude/.test(normalized)) return "interlude";
  if (/epilogue/.test(normalized)) return "epilogue";
  if (/acknowledg/.test(normalized)) return "acknowledgements";
  if (/about the author|author bio/.test(normalized)) return "about_author";
  if (/bibliograph/.test(normalized)) return "bibliography";
  if (/glossary/.test(normalized)) return "glossary";
  if (/index/.test(normalized)) return "index";
  if (/appendix/.test(normalized)) return "appendix";
  if (/recipe/.test(normalized)) return "recipe";
  return "chapter";
}

function genericTocInclude(kind: ChapterKind) {
  return !["half_title", "title_page", "cover", "copyright", "epigraph"].includes(kind);
}

function genericMarkdownSections(body: string, title: string) {
  const lines = linesOf(body);
  const firstHeading = lines.findIndex((line) => /^#{1}\s+/.test(line.trim()));
  const bodyWithoutTitle = firstHeading >= 0 && firstHeading < 4
    ? lines.slice(0, firstHeading).concat(lines.slice(firstHeading + 1)).join("\n")
    : body;
  const headings = lines
    .map((line, index) => ({ line, index, match: /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line.trim()) }))
    .filter((item): item is { line: string; index: number; match: RegExpExecArray } => Boolean(item.match));
  const sections: ImportedBookSection[] = [];
  if (headings.length === 0) {
    const content = bodyWithoutTitle.trim();
    if (content) sections.push({ title: "Manuscript", content, chapterKind: "chapter", tocInclude: true });
    return { sections, removedDocumentTitle: firstHeading >= 0 && firstHeading < 4, splitByHeadings: false };
  }
  const prefix = lines.slice(0, headings[0].index).filter((line) => !/^#{1}\s+/.test(line.trim())).join("\n").trim();
  if (prefix) sections.push({ title: "Introduction", content: prefix, chapterKind: "introduction", tocInclude: true });
  headings.forEach((heading, index) => {
    const next = headings[index + 1]?.index ?? lines.length;
    const sectionTitle = heading.match[2].trim();
    const content = lines.slice(heading.index + 1, next).join("\n").trim();
    if (!sectionTitle && !content) return;
    const kind = genericSectionKind(sectionTitle);
    sections.push({ title: sectionTitle || title, content, chapterKind: kind, tocInclude: genericTocInclude(kind) });
  });
  return { sections, removedDocumentTitle: firstHeading >= 0 && firstHeading < 4, splitByHeadings: true };
}

function sectionKindForBackMatter(title: string): ChapterKind {
  const normalized = title.toLocaleLowerCase();
  if (/arithmetic|method|tables/.test(normalized)) return "appendix";
  if (/houses|pronunciation/.test(normalized)) return "glossary";
  if (/acknowledg/.test(normalized)) return "acknowledgements";
  if (/about the author/.test(normalized)) return "about_author";
  return "extras";
}

function splitBackMatter(markdown: string) {
  const lines = linesOf(markdown);
  const start = lines.findIndex((line) => /^##\s+/.test(line));
  if (start < 0) return [];
  const parts: { title: string; content: string }[] = [];
  let title = "";
  let content: string[] = [];
  const flush = () => {
    if (title) parts.push({ title, content: content.join("\n").trim() });
  };
  for (const line of lines.slice(start)) {
    if (/^##\s+/.test(line)) {
      flush();
      title = headingText(line, 2);
      content = [];
    } else if (title) {
      content.push(cleanMetadataFromHeading(line));
    }
  }
  flush();
  return parts;
}

function removeSeriesNumberColumn(markdown: string) {
  let removingNumberColumn = false;
  return linesOf(markdown).map((line) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) {
      removingNumberColumn = false;
      return line;
    }
    const cells = trimmed.slice(1, -1).split("|").map((cell) => cell.trim());
    if (/^(?:the\s+)?number$/i.test(cells[cells.length - 1] ?? "")) removingNumberColumn = true;
    return removingNumberColumn && cells.length > 2 ? `| ${cells.slice(0, -1).join(" | ")} |` : line;
  }).join("\n").trim();
}

function removeBookOneNumerologyReveal(title: string, content: string) {
  if (title === "The Houses and the Orders") {
    return content.replace(/;\s*the number\s+\d+\s+at its most dangerous\./i, ".");
  }
  return content;
}

function wordCount(value: string) {
  return value.trim() ? value.trim().split(/\s+/).length : 0;
}

function sectionWordCount(section: ImportedBookSection) {
  return wordCount(section.title) + wordCount(section.content.replace(/<[^>]*>/g, "").replace(/!\[[^\]]*\]\([^)]+\)/g, ""));
}

function seriesDescription(markdown: string, title: string) {
  const lines = linesOf(markdown);
  const index = lines.findIndex((line) => {
    const match = /^\d+\.\s+\*\*(.+?)\*\*\s+—\s+(.+)$/i.exec(line.trim());
    return match?.[1].trim().toLocaleLowerCase() === title.trim().toLocaleLowerCase();
  });
  if (index < 0) return "";
  const start = /^\d+\.\s+\*\*.+?\*\*\s+—\s+(.+)$/i.exec(lines[index].trim());
  if (!start) return "";
  let description = start[1].trim();
  const tail = lines.slice(index + 1);
  for (const line of tail) {
    if (!line.trim() || /^\d+\.\s/.test(line)) break;
    description += ` ${line.trim()}`;
  }
  return description.replace(/\s+/g, " ");
}

function ensureOpeningDropCap(body: string) {
  const lines = linesOf(body);
  let start = 0;
  while (start < lines.length) {
    if (lines[start].trim()) break;
    start += 1;
  }
  while (start < lines.length) {
    const block: number[] = [];
    let end = start;
    while (end < lines.length && lines[end].trim()) {
      block.push(end);
      end += 1;
    }
    const first = lines[block[0]]?.trim() ?? "";
    const isProse = block.length > 0
      && !/^#{1,6}\s/.test(first)
      && !/^>\s?/.test(first)
      && !/^---+$/.test(first)
      && !/^```/.test(first)
      && !/^!\[[^\]]*\]\(/.test(first)
      && !/^<!--/.test(first);
    if (isProse) {
      const last = block[block.length - 1];
      if (!/note-me:layout\b/.test(lines[last])) {
        lines[last] += " <!-- note-me:layout width=100 align=left style=chapter-opening -->";
      }
      return lines.join("\n").trim();
    }
    start = end + 1;
    while (start < lines.length && !lines[start].trim()) start += 1;
  }
  return body.trim();
}

function takeOpeningQuote(body: string) {
  const lines = linesOf(body);
  let start = 0;
  while (start < lines.length && !lines[start].trim()) start += 1;
  if (!/^>\s?/.test(lines[start] ?? "")) return { quote: "", body: body.trim() };
  const quoteLines: string[] = [];
  let cursor = start;
  while (cursor < lines.length && /^>\s?/.test(lines[cursor])) {
    quoteLines.push(lines[cursor].replace(/^>\s?/, ""));
    cursor += 1;
  }
  while (cursor < lines.length && !lines[cursor].trim()) cursor += 1;
  return { quote: quoteLines.join("\n").trim(), body: lines.slice(cursor).join("\n").trim() };
}

function removeClosingChapterLabel(body: string) {
  const lines = linesOf(body);
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (/^\*End of Chapter \d+\b.*\*$/.test(lines[lines.length - 1]?.trim() ?? "")) lines.pop();
  return lines.join("\n").trim();
}

function styleMarker(id: string, align: "left" | "center" = "center") {
  return `<!-- note-me:layout width=100 align=${align} style=${id} -->`;
}

function chapterBodyWithOpener(title: string, label: string, body: string, quote: string) {
  const quoteBlock = quote.split("\n").map((line, index) => `> ${line}${index === 0 ? ` ${styleMarker("epigraph")}` : ""}`).join("\n");
  const cleanBody = ensureOpeningDropCap(body);
  return [
    `### ${label} ${styleMarker("chapter-number")}`,
    "",
    `# ${title} ${styleMarker("chapter-opener-title")}`,
    "",
    `❧ ${styleMarker("chapter-ornament")}`,
    "",
    quoteBlock,
    "",
    cleanBody,
  ].filter((part) => part !== "").join("\n").trim();
}

function findChapter(markdown: string) {
  const lines = linesOf(markdown);
  const index = lines.findIndex((line) => /^##\s+/.test(line));
  if (index < 0) return null;
  const sourceHeading = cleanMetadataFromHeading(lines[index]);
  const rawTitle = headingText(sourceHeading, 2);
  const isPrologue = /^Prologue\b/i.test(rawTitle);
  const title = isPrologue
    ? rawTitle.replace(/^Prologue\s*[—–:-]\s*/i, "")
    : rawTitle.replace(/^Chapter\s+\d+\s*[—–:-]\s*/i, "");
  let body = lines.slice(index + 1).join("\n").replace(/^\s*---\s*(?:\n|$)/, "").trim();
  body = body.replace(/^\s*#\s+BOOK\s+[^\n]+\n+/i, "").trim();
  body = removeClosingChapterLabel(body);
  return { title, body, isPrologue, rawTitle };
}

function chapterSequenceNumber(title: string) {
  return Number(/^Chapter\s+(\d+)\b/i.exec(title)?.[1] ?? 0);
}

function chapterSection(bookNumber: number, parsed: NonNullable<ReturnType<typeof findChapter>>, orderIndex: number): ImportedBookSection {
  const { quote: existingQuote, body } = takeOpeningQuote(parsed.body);
  const number = chapterSequenceNumber(parsed.rawTitle) || orderIndex;
  const label = parsed.isPrologue ? "PROLOGUE" : `CHAPTER ${number}`;
  const kind: ChapterKind = parsed.isPrologue ? "prologue" : "chapter";
  const quote = existingQuote || CHAPTER_QUOTES[String(bookNumber)]?.[number - 1] || (parsed.isPrologue ? PROLOGUE_QUOTE : "A story remembers the question that opened it.");
  const formatted = chapterBodyWithOpener(parsed.title, label, body, quote);
  return { title: parsed.title, content: formatted, chapterKind: kind, tocInclude: true };
}

function makeStyle(id: string, name: string, style: BookTextStyle): BookParagraphStyle {
  return { id, name, style };
}

export function formattedManuscriptLayout(): BookLayout {
  const color = "#000000";
  const layout = structuredClone(DEFAULT_BOOK_LAYOUT);
  layout.pageColor = "#ffffff";
  layout.accentColor = color;
  layout.pagePattern = "blank";
  layout.pageMargins = { top: 0.7, right: 0.75, bottom: 0.7, left: 0.75 };
  layout.publication.year = "2026";
  layout.typography.paragraph = {
    ...layout.typography.paragraph,
    fontSize: 11.5,
    lineHeight: 1.38,
    textAlign: "justify",
    firstLineIndent: 0.22,
    spaceAfter: 0,
    color,
  };
  layout.typography = Object.fromEntries(Object.entries(layout.typography).map(([role, style]) => [role, {
    ...style,
    color,
    dropCapColor: color,
    nestedColor: color,
    ruleAbove: { ...style.ruleAbove, color },
    ruleBelow: { ...style.ruleBelow, color },
    border: { ...style.border, color },
    shading: { ...style.shading, color },
    grep: { ...style.grep, color },
  }])) as BookLayout["typography"];
  layout.typography.title = {
    ...layout.typography.title,
    fontSize: 27,
    fontWeight: 500,
    textAlign: "center",
    lineHeight: 1.12,
    letterSpacing: 0.04,
    textCase: "small-caps",
    spaceAfter: 1.1,
    color,
    keepWithNext: true,
  };

  const styles = DEFAULT_PARAGRAPH_STYLES.map((preset) => ({
    ...preset,
    style: {
      ...preset.style,
      color,
      dropCapColor: color,
      nestedColor: color,
      ruleAbove: { ...preset.style.ruleAbove, color },
      ruleBelow: { ...preset.style.ruleBelow, color },
      border: { ...preset.style.border, color },
      shading: { ...preset.style.shading, color },
      grep: { ...preset.style.grep, color },
    },
  }));
  const replaceStyle = (id: string, update: (style: BookTextStyle) => BookTextStyle) => {
    const index = styles.findIndex((preset) => preset.id === id);
    if (index >= 0) styles[index] = { ...styles[index], style: update(styles[index].style) };
  };
  replaceStyle("body-classic", (style) => ({ ...style, fontSize: 11.5, lineHeight: 1.44, textAlign: "justify", firstLineIndent: 0.22, spaceAfter: 0, color }));
  replaceStyle("display-title", (style) => ({ ...style, ...layout.typography.title }));
  replaceStyle("epigraph", (style) => ({ ...style, fontSize: 11, fontStyle: "italic", textAlign: "center", firstLineIndent: 0, leftIndent: 0.8, rightIndent: 0.8, spaceBefore: 0.55, spaceAfter: 0.8, color }));
  replaceStyle("scene-break", (style) => ({ ...style, fontFamily: "serif", fontSize: 17, fontWeight: 400, textAlign: "center", firstLineIndent: 0, spaceBefore: 0.75, spaceAfter: 0.75, color }));
  styles.push(
    makeStyle("chapter-number", "Chapter number", {
      ...layout.typography.heading3,
      fontSize: 9,
      fontWeight: 600,
      textAlign: "center",
      lineHeight: 1.2,
      letterSpacing: 0.2,
      firstLineIndent: 0,
      spaceBefore: 0,
      spaceAfter: 0.7,
      textCase: "uppercase",
      color,
      keepWithNext: true,
    }),
    makeStyle("chapter-opener-title", "Chapter title", {
      ...layout.typography.title,
      fontSize: 25,
      textAlign: "center",
      textCase: "small-caps",
      lineHeight: 1.1,
      letterSpacing: 0.02,
      firstLineIndent: 0,
      spaceBefore: 0,
      spaceAfter: 0.55,
      color,
      keepWithNext: true,
    }),
    makeStyle("chapter-ornament", "Chapter ornament", {
      ...layout.typography.paragraph,
      fontFamily: "serif",
      fontSize: 16,
      textAlign: "center",
      firstLineIndent: 0,
      lineHeight: 1.1,
      spaceBefore: 0.15,
      spaceAfter: 0.2,
      color,
      keepWithNext: true,
    }),
    makeStyle("chapter-opening", "Chapter opening with drop cap", {
      ...layout.typography.paragraph,
      fontSize: 11.5,
      textAlign: "justify",
      firstLineIndent: 0,
      lineHeight: 1.44,
      dropCap: true,
      dropCapLines: 3,
      dropCapGap: 0.12,
      nestedStyle: "none",
      nestedWords: 0,
      color,
      dropCapColor: color,
    }),
    makeStyle("title-page-kicker", "Title page series", {
      ...layout.typography.paragraph,
      fontSize: 10,
      fontWeight: 600,
      textAlign: "center",
      textCase: "uppercase",
      letterSpacing: 0.2,
      firstLineIndent: 0,
      spaceBefore: 1.1,
      spaceAfter: 0.5,
      color,
    }),
    makeStyle("title-page-author", "Title page author", {
      ...layout.typography.paragraph,
      fontSize: 10,
      textAlign: "center",
      textCase: "uppercase",
      letterSpacing: 0.14,
      firstLineIndent: 0,
      spaceBefore: 2,
      color,
    }),
  );
  layout.paragraphStyles = styles;
  layout.titleStyleId = "display-title";
  return layout;
}

function frontMatterSections(frontmatter: string[], bookNumber: number, title: string, seriesBookCount?: number): ImportedBookSection[] {
  const [, , seriesBlock = "", copyrightBlock = "", dedicationBlock = "", epigraphBlock = ""] = frontmatter;
  const seriesLine = `THE VEIL ${styleMarker("title-page-kicker")}`;
  const seriesNumber = `${seriesBookLabel(bookNumber, seriesBookCount)} ${styleMarker("title-page-kicker")}`;
  const authorLine = `by Etuge Anselm E. ${styleMarker("title-page-author")}`;
  const titleContent = [seriesLine, "", seriesNumber, "", authorLine].join("\n");
  const seriesLines = removeSeriesNumberColumn(linesOf(seriesBlock)
    .filter((line) => !/^###\s+The Veil\s*$/i.test(line))
    .join("\n"));
  const copyright = copyrightBlock
    .replace(/©\s*\d{4}\s+Etuge Anselm(?:\s+E\.)?\.?/i, "© 2026 Etuge Anselm E.")
    .replace(/The arithmetic in this book is intentional\.\s*Every name and title was calculated before it\s+was written\./i, "")
    .replace(/First edition:\s*\d{4}/i, "First edition: 2026")
    .replace(/(First edition:\s*2026)\s+(Author page:)/i, "$1\n\n$2")
    .replace(/\n{3,}/g, "\n\n");
  const sections: ImportedBookSection[] = [
    { title, content: titleContent, chapterKind: "title_page", tocInclude: false },
    { title: "The Veil", content: seriesLines, chapterKind: "preface", tocInclude: true },
    { title: "Copyright", content: copyright.trim(), chapterKind: "copyright", tocInclude: false },
    { title: "Dedication", content: dedicationBlock.trim(), chapterKind: "dedication", tocInclude: true },
    { title: "Epigraph", content: epigraphBlock.trim(), chapterKind: "epigraph", tocInclude: false },
  ];
  return sections;
}

export function parseMarkdownBookFolder(folderName: string, files: MarkdownSourceFile[], authorImageDataUri: string | null = null, seriesBookCount?: number): ImportedMarkdownBook {
  const bookNumber = numberedBookFolderNumber(folderName);
  if (bookNumber === null) throw new Error(`Unsupported book folder: ${folderName}`);
  const orderedFiles = [...files].sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true }));
  const frontFile = orderedFiles.find((file) => /^00-front-matter\.md$/i.test(file.name));
  const backFile = orderedFiles.find((file) => /^99-back-matter\.md$/i.test(file.name));
  if (!frontFile || !backFile) throw new Error(`${folderName} needs 00-front-matter.md and 99-back-matter.md.`);
  const front = splitFrontMatter(frontFile.content);
  const titleLine = linesOf(frontFile.content).find((line) => /^##\s+/.test(line)) ?? "";
  const titleFromBackmatter = /^#\s+Back Matter\s+[—–-]\s+(.+)$/im.exec(backFile.content)?.[1]?.trim();
  const title = titleFromBackmatter || headingText(titleLine, 2).replace(/\s+/g, " ");
  if (!title) throw new Error(`Could not read the book title in ${frontFile.name}.`);
  const subtitle = `The Veil — ${seriesBookLabel(bookNumber, seriesBookCount)}`;
  const author = "Etuge Anselm E.";
  const sections = frontMatterSections(front, bookNumber, title, seriesBookCount);
  let chapterOrder = 0;
  for (const file of orderedFiles) {
    if (/^(?:00-front-matter|99-back-matter)\.md$/i.test(file.name)) continue;
    const parsed = findChapter(file.content);
    if (!parsed) continue;
    if (parsed.isPrologue) sections.push(chapterSection(bookNumber, parsed, 1));
    else {
      chapterOrder += 1;
      sections.push(chapterSection(bookNumber, parsed, chapterOrder));
    }
  }
  const backMatter = splitBackMatter(backFile.content)
    .filter((section) => !/arithmetic/i.test(section.title));
  for (const section of backMatter) {
    let content = section.content;
    if (bookNumber === 1) content = removeBookOneNumerologyReveal(section.title, content);
    if (section.title.toLocaleLowerCase() === "about the author" && authorImageDataUri) {
      content = `![Etuge Anselm E.](${authorImageDataUri}){width=36 align=center}\n\n${content}`;
    }
    sections.push({
      title: section.title,
      content,
      chapterKind: sectionKindForBackMatter(section.title),
      tocInclude: true,
    });
  }
  if (!sections.some((section) => section.chapterKind === "chapter" || section.chapterKind === "prologue")) {
    throw new Error(`${folderName} has no chapter markdown files.`);
  }
  const allWordCount = sections.reduce((sum, section) => sum + sectionWordCount(section), 0);
  const description = seriesDescription(backFile.content, title);
  const layout = formattedManuscriptLayout();
  const input: BookInput = {
    title,
    subtitle,
    author,
    description,
    genre: "Fantasy",
    status: "draft",
    trimSize: "6x9",
    fontFamily: "serif",
    fontSize: 11.5,
    lineHeight: 1.44,
    paragraphSpacing: 0,
    margin: 0.75,
    wordGoal: Math.max(100, Math.min(1_000_000, allWordCount)),
    coverColor: "#000000",
    dedication: "",
    epigraph: "",
    copyrightText: "",
    acknowledgements: "",
    tocEnabled: true,
    tocTitle: "Contents",
    tocDepth: 3,
    tocIncludeFrontMatter: false,
    tocIncludeBackMatter: true,
    layoutJson: serializeBookLayout(layout),
  };
  return {
    sourceFolder: folderName,
    sourceKind: "series-folder",
    sourcePath: folderName,
    input,
    sections,
    wordCount: allWordCount,
    transformations: [
      `Mapped the numbered book folder structure (${seriesBookLabel(bookNumber, seriesBookCount)}) into editable Books Studio sections.`,
      "Removed chapter metadata suffixes and redundant terminal labels while preserving chapter prose.",
      "Preserved existing opening quotes and added a short quote only where the source had none.",
      "Applied the series 6 × 9 page system and chapter-opening styles to the imported edition.",
    ],
  };
}

export function parseMarkdownBookFile(fileName: string, markdown: string): ImportedMarkdownBook {
  const { metadata, body, hadFrontMatter } = markdownMetadata(markdown);
  const lines = linesOf(body);
  const firstHeadingIndex = lines.findIndex((line) => /^#\s+/.test(line.trim()));
  const headingTitle = firstHeadingIndex >= 0 ? headingText(lines[firstHeadingIndex], 1) : "";
  const title = metadata.title || headingTitle || readableFileTitle(fileName);
  const parsed = genericMarkdownSections(body, title);
  if (parsed.sections.length === 0) throw new Error(`${fileName} does not contain any manuscript prose or sections.`);
  const allWordCount = parsed.sections.reduce((sum, section) => sum + sectionWordCount(section), 0);
  const transformations = [
    ...(hadFrontMatter ? ["Read YAML front matter as book metadata; it will not be inserted into section prose."] : []),
    ...(parsed.removedDocumentTitle ? ["Removed the document-level H1 title from section prose; the same title remains as book metadata."] : []),
    ...(parsed.splitByHeadings
      ? ["Split H2/H3 headings into editable sections; each heading remains the section title."]
      : ["Kept the document body as one editable manuscript section because no H2/H3 headings were found."]),
    "Preserved authored prose, Markdown emphasis, links, images, and layout comments without rewriting them.",
  ];
  const input: BookInput = {
    title,
    subtitle: metadata.subtitle || "",
    author: metadata.author || "",
    description: metadata.description || "",
    genre: metadata.genre || "Manuscript",
    status: "draft",
    trimSize: normalizedTrimSize(metadata.trimsize || metadata["trim-size"] || metadata.size),
    fontFamily: metadata.font || "serif",
    fontSize: Number(metadata["font-size"]) > 0 ? Number(metadata["font-size"]) : 12,
    lineHeight: Number(metadata["line-height"]) > 0 ? Number(metadata["line-height"]) : 1.5,
    paragraphSpacing: Number(metadata["paragraph-spacing"]) >= 0 ? Number(metadata["paragraph-spacing"]) : 0,
    margin: Number(metadata.margin) > 0 ? Number(metadata.margin) : 1,
    wordGoal: Math.max(100, Math.min(1_000_000, allWordCount)),
    coverColor: "#a56b3e",
    dedication: "",
    epigraph: "",
    copyrightText: "",
    acknowledgements: "",
    tocEnabled: true,
    tocTitle: "Contents",
    tocDepth: 3,
    tocIncludeFrontMatter: false,
    tocIncludeBackMatter: false,
    layoutJson: serializeBookLayout(DEFAULT_BOOK_LAYOUT),
  };
  return {
    sourceFolder: fileName,
    sourceKind: "file",
    sourcePath: fileName,
    input,
    sections: parsed.sections,
    wordCount: allWordCount,
    transformations,
  };
}

/**
 * Parse a generic book directory containing one or more Markdown documents.
 *
 * This is the public folder-import path: it accepts ordinary child folders,
 * preserves their authored structure, and does not impose a series-specific
 * front/back-matter contract.
 */
export function parseMarkdownBookCollectionFolder(folderName: string, files: MarkdownSourceFile[], authorImageDataUri: string | null = null): ImportedMarkdownBook {
  const orderedFiles = [...files].sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true }));
  if (orderedFiles.length === 0) throw new Error(`${folderName} does not contain a supported Markdown document.`);
  const parsedFiles = orderedFiles.map((file) => parseMarkdownBookFile(file.name, file.content));
  const first = parsedFiles[0];
  const folderStem = folderName.replace(/^book-\d+[-_ ]*/i, "");
  const folderTitle = folderStem
    ? folderStem.replace(/[-_]+/g, " ").trim()
    : (numberedBookFolderNumber(folderName) ? `Book ${numberedBookFolderNumber(folderName)}` : "Untitled manuscript");
  const firstFileTitle = readableFileTitle(orderedFiles[0].name);
  const title = !isFolderMetadataFile(orderedFiles[0].name) && first.input.title && first.input.title !== firstFileTitle
    ? first.input.title
    : folderTitle !== "Untitled manuscript"
      ? folderTitle
      : first.input.title || folderTitle;
  const sections = parsedFiles.flatMap((parsed, fileIndex) => parsed.sections.map((section) => ({
    ...section,
    title: section.title === "Manuscript" && parsed.sections.length === 1
      ? readableFileTitle(orderedFiles[fileIndex].name)
      : section.title,
  })));
  if (sections.length === 0) throw new Error(`${folderName} does not contain any manuscript prose or sections.`);
  const allWordCount = sections.reduce((sum, section) => sum + sectionWordCount(section), 0);
  const transformations = [
    `Combined ${orderedFiles.length} Markdown ${orderedFiles.length === 1 ? "document" : "documents"} from the book folder into one editable manuscript.`,
    ...Array.from(new Set(parsedFiles.flatMap((parsed) => parsed.transformations))),
    ...(authorImageDataUri ? ["An available author image was detected; image placement remains an explicit editorial choice for this generic folder."] : []),
  ];
  return {
    sourceFolder: folderName,
    sourceKind: "multiple-folder",
    sourcePath: folderName,
    input: { ...first.input, title, wordGoal: Math.max(100, Math.min(1_000_000, allWordCount)) },
    sections,
    wordCount: allWordCount,
    transformations,
  };
}

export function hasStyledChapterOpening(content: string) {
  return new RegExp(`^#{3}\\s+(?:CHAPTER\\s+\\d+|PROLOGUE)\\b[^\\n]*${CHAPTER_OPENING_MARKER}`, "im").test(content);
}

export function hasOpeningSceneBreak(content: string) {
  return /^\s*(?:---+|\*\*\*+|___+)\s*$/m.test(content);
}
