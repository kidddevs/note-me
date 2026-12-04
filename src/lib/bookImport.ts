import { strFromU8, unzipSync } from "fflate";
import { htmlToMarkdown } from "./richtext";
import {
  parseMarkdownBookCollectionFolder,
  parseMarkdownBookFile,
  type ImportedMarkdownBook,
  type MarkdownSourceFile,
} from "./bookMarkdownImport";

export type ImportDocumentFormat = "markdown" | "text" | "html" | "docx";

export interface ImportDocumentSource {
  name: string;
  content: string | Uint8Array;
}

export interface NotesWorkspaceImportSource {
  id: number;
  title: string;
  content: string;
}

export interface MarkdownBookFolderSource {
  folderName: string;
  files: MarkdownSourceFile[];
  authorImageDataUri?: string | null;
}

export interface ImportBookFolderSource {
  folderName: string;
  folderPath?: string;
  files: ImportDocumentSource[];
  authorImageDataUri?: string | null;
}

const EXTENSION_FORMATS: Record<string, ImportDocumentFormat> = {
  md: "markdown",
  markdown: "markdown",
  txt: "text",
  text: "text",
  html: "html",
  htm: "html",
  docx: "docx",
};

export const IMPORT_FILE_EXTENSIONS = Object.keys(EXTENSION_FORMATS);

export function importDocumentFormat(fileName: string): ImportDocumentFormat | null {
  const extension = fileName.split(".").pop()?.toLocaleLowerCase() ?? "";
  return EXTENSION_FORMATS[extension] ?? null;
}

export function importDocumentFormatLabel(format: ImportDocumentFormat): string {
  if (format === "markdown") return "Markdown";
  if (format === "text") return "Plain text";
  if (format === "html") return "HTML";
  return "Word document";
}

function decodeXmlEntities(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 16)));
}

function plainTextFromHtml(html: string) {
  if (typeof DOMParser !== "undefined") return htmlToMarkdown(html);
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|h[1-6]|li|blockquote|tr)>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function docxToMarkdown(bytes: Uint8Array) {
  const archive = unzipSync(bytes);
  const documentXml = archive["word/document.xml"];
  if (!documentXml) throw new Error("The Word document does not contain a readable document body.");
  const xml = strFromU8(documentXml);
  const paragraphs = Array.from(xml.matchAll(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g)).map((match) => match[0]);
  const markdown = paragraphs.map((paragraph) => {
    const style = /<w:pStyle\b[^>]*w:val=['"]([^'"]+)['"]/.exec(paragraph)?.[1] ?? "";
    const text = decodeXmlEntities(paragraph
      .replace(/<w:tab\s*\/?>/g, "\t")
      .replace(/<w:br\s*\/?>/g, "\n")
      .replace(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g, "$1")
      .replace(/<[^>]+>/g, ""))
      .replace(/[ \t]+\n/g, "\n")
      .trim();
    if (!text) return "";
    if (/^Heading1$/i.test(style)) return `# ${text}`;
    if (/^Heading2$/i.test(style)) return `## ${text}`;
    if (/^Heading3$/i.test(style)) return `### ${text}`;
    return text;
  }).filter(Boolean).join("\n\n");
  if (!markdown.trim()) throw new Error("The Word document does not contain readable paragraph text.");
  return markdown;
}

export function parseImportDocument(source: ImportDocumentSource): ImportedMarkdownBook {
  const format = importDocumentFormat(source.name);
  if (!format) throw new Error(`Unsupported import format for ${source.name}.`);
  const markdown = format === "markdown"
    ? String(source.content)
    : format === "text"
      ? String(source.content)
      : format === "html"
        ? plainTextFromHtml(String(source.content))
        : docxToMarkdown(source.content instanceof Uint8Array ? source.content : new TextEncoder().encode(source.content));
  const parsed = parseMarkdownBookFile(source.name, markdown);
  const formatLabel = importDocumentFormatLabel(format);
  return {
    ...parsed,
    transformations: [
      ...(format === "markdown" ? [] : [`Converted ${formatLabel} into editable Markdown blocks before section detection.`]),
      ...parsed.transformations,
    ],
  };
}

export function parseNotesWorkspaceDocument(source: NotesWorkspaceImportSource): ImportedMarkdownBook {
  const title = source.title.trim() || "Untitled note";
  const parsed = parseImportDocument({ name: `${title}.md`, content: source.content });
  const sections = parsed.sections.map((section) => ({
    ...section,
    title: section.title === "Manuscript" && parsed.sections.length === 1 ? title : section.title,
  }));
  return {
    ...parsed,
    sourceFolder: title,
    sourceKind: "notes",
    sourcePath: `note:${source.id}`,
    input: { ...parsed.input, title, wordGoal: parsed.wordCount },
    sections,
    transformations: [
      "Imported from the Notes workspace; the original Note remains unchanged.",
      ...parsed.transformations,
    ],
  };
}

export function parseNotesWorkspaceDocuments(sources: NotesWorkspaceImportSource[]): ImportedMarkdownBook[] {
  if (sources.length === 0) throw new Error("Choose one or more non-empty Notes from the Notes workspace.");
  return sources.map(parseNotesWorkspaceDocument);
}

export function parseMarkdownBookFolderSource(source: MarkdownBookFolderSource): ImportedMarkdownBook {
  return parseMarkdownBookCollectionFolder(source.folderName, source.files, source.authorImageDataUri ?? null);
}

function readableFolderTitle(folderName: string) {
  const bookNumber = /^book-(\d+)$/i.exec(folderName)?.[1];
  const stem = folderName.replace(/^book-\d+[-_ ]*/i, "").replace(/[-_]+/g, " ").trim();
  return stem || (bookNumber ? `Book ${bookNumber}` : "Untitled manuscript");
}

function readableSourceTitle(fileName: string) {
  const stem = fileName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
  return stem.replace(/\b\w/g, (value) => value.toLocaleUpperCase()) || "Untitled manuscript";
}

function isFolderMetadataFile(fileName: string) {
  const stem = fileName.replace(/\.[^.]+$/, "").replace(/^\d+[-_ ]*/i, "").trim();
  return /^(?:front(?:[-_ ]?matter)?|title(?:[-_ ]?page)?|metadata|info)$/i.test(stem);
}

function mergeImportedDocuments(folderName: string, parsedFiles: ImportedMarkdownBook[], sourceCount: number, sourceLabel: string, authorImageDataUri?: string | null): ImportedMarkdownBook {
  const first = parsedFiles[0];
  const folderTitle = readableFolderTitle(folderName);
  const firstFileTitle = first.input.title || "";
  const firstSourceTitle = readableSourceTitle(first.sourceFolder);
  const hasExplicitTitle = !isFolderMetadataFile(first.sourceFolder) && firstFileTitle && firstFileTitle !== firstSourceTitle && firstFileTitle !== "Manuscript";
  const sections = parsedFiles.flatMap((parsed) => {
    const sourceTitle = readableSourceTitle(parsed.sourceFolder);
    return parsed.sections.map((section) => ({
      ...section,
      title: section.title === "Manuscript" && parsed.sections.length === 1 ? sourceTitle : section.title,
    }));
  });
  const wordCount = sections.reduce((sum, section) => sum + section.title.trim().split(/\s+/).filter(Boolean).length + section.content.replace(/<[^>]*>/g, "").split(/\s+/).filter(Boolean).length, 0);
  return {
    sourceFolder: folderName,
    sourceKind: "multiple-folder",
    sourcePath: folderName,
    input: { ...first.input, title: hasExplicitTitle ? firstFileTitle : folderTitle !== "Untitled manuscript" ? folderTitle : firstFileTitle || folderTitle, wordGoal: wordCount },
    sections,
    wordCount,
    transformations: [
      `Combined ${sourceCount} ${sourceLabel} ${sourceCount === 1 ? "document" : "documents"} from the book folder into one editable manuscript.`,
      ...Array.from(new Set(parsedFiles.flatMap((parsed) => parsed.transformations))),
      ...(authorImageDataUri ? ["An available author image was detected; image placement remains an explicit editorial choice for this generic folder."] : []),
    ],
  };
}

export function parseImportBookFolder(source: ImportBookFolderSource): ImportedMarkdownBook {
  const orderedFiles = [...source.files].sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true }));
  const parsed = orderedFiles.map(parseImportDocument);
  const formats = new Set(orderedFiles.map((file) => importDocumentFormat(file.name)).filter(Boolean));
  const sourceLabel = formats.size === 1 ? `${importDocumentFormatLabel(Array.from(formats)[0] as ImportDocumentFormat)}` : "supported";
  const imported = mergeImportedDocuments(source.folderName, parsed, orderedFiles.length, sourceLabel, source.authorImageDataUri);
  return source.folderPath ? { ...imported, sourcePath: source.folderPath } : imported;
}

export function parseImportBookFolders(sources: ImportBookFolderSource[]): ImportedMarkdownBook[] {
  if (sources.length === 0) throw new Error("Choose a parent folder containing one or more book folders with supported manuscript files.");
  const ordered = [...sources].sort((left, right) => left.folderName.localeCompare(right.folderName, undefined, { numeric: true }));
  return ordered.map((source) => parseImportBookFolder(source));
}
