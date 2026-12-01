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

export interface ImportedMarkdownBook {
  sourceFolder: string;
  input: BookInput;
  sections: ImportedBookSection[];
  wordCount: number;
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

function frontMatterSections(frontmatter: string[], bookNumber: number, title: string): ImportedBookSection[] {
  const [, , seriesBlock = "", copyrightBlock = "", dedicationBlock = "", epigraphBlock = ""] = frontmatter;
  const bookWord = ["One", "Two", "Three", "Four", "Five"][bookNumber - 1] ?? String(bookNumber);
  const seriesLine = `THE VEIL ${styleMarker("title-page-kicker")}`;
  const seriesNumber = `Book ${bookWord} of Five ${styleMarker("title-page-kicker")}`;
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

export function parseMarkdownBookFolder(folderName: string, files: MarkdownSourceFile[], authorImageDataUri: string | null = null): ImportedMarkdownBook {
  const bookNumber = Number(/^book-(\d)-/i.exec(folderName)?.[1] ?? 0);
  if (bookNumber < 1 || bookNumber > 5) throw new Error(`Unsupported book folder: ${folderName}`);
  const orderedFiles = [...files].sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true }));
  const frontFile = orderedFiles.find((file) => /^00-front-matter\.md$/i.test(file.name));
  const backFile = orderedFiles.find((file) => /^99-back-matter\.md$/i.test(file.name));
  if (!frontFile || !backFile) throw new Error(`${folderName} needs 00-front-matter.md and 99-back-matter.md.`);
  const front = splitFrontMatter(frontFile.content);
  const titleLine = linesOf(frontFile.content).find((line) => /^##\s+/.test(line)) ?? "";
  const titleFromBackmatter = /^#\s+Back Matter\s+[—–-]\s+(.+)$/im.exec(backFile.content)?.[1]?.trim();
  const title = titleFromBackmatter || headingText(titleLine, 2).replace(/\s+/g, " ");
  if (!title) throw new Error(`Could not read the book title in ${frontFile.name}.`);
  const subtitle = `The Veil — Book ${["One", "Two", "Three", "Four", "Five"][bookNumber - 1]} of Five`;
  const author = "Etuge Anselm E.";
  const sections = frontMatterSections(front, bookNumber, title);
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
    wordGoal: allWordCount,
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
  return { sourceFolder: folderName, input, sections, wordCount: allWordCount };
}

export function hasStyledChapterOpening(content: string) {
  return new RegExp(`^#{3}\\s+(?:CHAPTER\\s+\\d+|PROLOGUE)\\b[^\\n]*${CHAPTER_OPENING_MARKER}`, "im").test(content);
}

export function hasOpeningSceneBreak(content: string) {
  return /^\s*(?:---+|\*\*\*+|___+)\s*$/m.test(content);
}
