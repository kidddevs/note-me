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
    .replace(/&#(\d+);/g, (_, code: string) => safeCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => safeCodePoint(Number.parseInt(code, 16)));
}

function safeCodePoint(value: number) { return value >= 0 && value <= 0x10ffff ? String.fromCodePoint(value) : "�"; }

function wordDocumentMarkdown(archive: Record<string, Uint8Array>, xml: string) {
  const parse = (text: string) => {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("The Word document contains invalid XML.");
    return doc;
  };
  const descendants = (root: Element | Document, name: string) => Array.from(root.getElementsByTagNameNS("*", name));
  const attribute = (element: Element | undefined, name: string) => element ? Array.from(element.attributes).find((attr) => attr.localName === name)?.value ?? "" : "";
  const document = parse(xml);
  const relationships = new Map<string, { target: string; external: boolean }>();
  if (archive["word/_rels/document.xml.rels"]) {
    for (const rel of descendants(parse(strFromU8(archive["word/_rels/document.xml.rels"])), "Relationship")) relationships.set(attribute(rel, "Id"), { target: attribute(rel, "Target"), external: attribute(rel, "TargetMode") === "External" });
  }
  const formats = new Map<string, string>();
  if (archive["word/numbering.xml"]) {
    const numbering = parse(strFromU8(archive["word/numbering.xml"]));
    const abstracts = new Map(descendants(numbering, "abstractNum").map((item) => [attribute(item, "abstractNumId"), attribute(descendants(item, "numFmt")[0], "val")]));
    for (const item of descendants(numbering, "num")) formats.set(attribute(item, "numId"), abstracts.get(attribute(descendants(item, "abstractNumId")[0], "val")) ?? "bullet");
  }
  const escape = (text: string) => text.replace(/[\\`*_[\]<>]/g, "\\$&");
  const inline = (node: Element): string => {
    if (node.localName === "del" || node.localName === "instrText") return "";
    if (node.localName === "t") return escape(node.textContent ?? "");
    if (node.localName === "tab") return "\t";
    if (node.localName === "br" || node.localName === "cr") return "  \n";
    if (node.localName === "blip") {
      const rel = relationships.get(attribute(node, "embed"));
      if (!rel || rel.external) return "";
      const path = rel.target.startsWith("/") ? rel.target.slice(1) : `word/${rel.target}`;
      const bytes = archive[path];
      const extension = path.split(".").pop()?.toLowerCase() ?? "";
      const mime: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };
      if (!bytes || !mime[extension]) return "";
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
      return `![Imported image](data:${mime[extension]};base64,${btoa(binary)})`;
    }
    let text = Array.from(node.children).map(inline).join("");
    if (node.localName === "r" && text.trim()) {
      const properties = Array.from(node.children).find((child) => child.localName === "rPr");
      const enabled = (name: string) => properties && descendants(properties, name).some((item) => !["0", "false", "off", "none"].includes(attribute(item, "val")));
      const wrap = (value: string, marker: string) => value.replace(/^(\s*)([\s\S]*?)(\s*)$/, (_, before, body, after) => `${before}${marker}${body}${marker}${after}`);
      if (enabled("b")) text = wrap(text, "**");
      if (enabled("i")) text = wrap(text, "*");
      if (enabled("strike")) text = wrap(text, "~~");
      if (enabled("u")) text = wrap(text, "++");
    }
    if (node.localName === "hyperlink") {
      const target = relationships.get(attribute(node, "id"))?.target;
      if (target && /^(?:https?:|mailto:)/i.test(target)) text = `[${text}](${target.replace(/\)/g, "%29")})`;
    }
    return text;
  };
  const paragraph = (node: Element) => {
    const text = inline(node).trim();
    if (!text) return "";
    const style = attribute(descendants(node, "pStyle")[0], "val");
    const heading = /^Heading\s*([1-6])$/i.exec(style)?.[1];
    if (heading) return `${"#".repeat(Number(heading))} ${text}`;
    const number = descendants(node, "numId")[0];
    return number ? `${formats.get(attribute(number, "val")) === "decimal" ? "1." : "-"} ${text}` : text.replace(/^([#>])/gm, "\\$1");
  };
  const body = descendants(document, "body")[0];
  if (!body) throw new Error("The Word document does not contain a readable document body.");
  return Array.from(body.children).map((node) => {
    if (node.localName === "p") return paragraph(node);
    if (node.localName !== "tbl") return "";
    const rows = Array.from(node.children).filter((child) => child.localName === "tr").map((row) => Array.from(row.children).filter((child) => child.localName === "tc").map((cell) => descendants(cell, "p").map(paragraph).join("<br>").replace(/\|/g, "\\|")));
    const columns = Math.max(0, ...rows.map((row) => row.length));
    if (!columns) return "";
    const line = (row: string[]) => `| ${Array.from({ length: columns }, (_, index) => row[index] ?? "").join(" | ")} |`;
    return [line(rows[0]), line(Array(columns).fill("---")), ...rows.slice(1).map(line)].join("\n");
  }).filter(Boolean).join("\n\n");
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
  if (typeof DOMParser !== "undefined") {
    const markdown = wordDocumentMarkdown(archive, xml);
    if (!markdown.trim()) throw new Error("The Word document does not contain readable content.");
    return markdown;
  }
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
      ? String(source.content).replace(/^\uFEFF/, "").replace(/[\\`*_[\]#>+!~-]/g, "\\$&").replace(/([^\n])\n(?=[^\n])/g, "$1  \n")
      : format === "html"
        ? plainTextFromHtml(String(source.content))
        : docxToMarkdown(source.content instanceof Uint8Array ? source.content : new TextEncoder().encode(source.content));
  const parsed = parseMarkdownBookFile(source.name, markdown);
  const formatLabel = importDocumentFormatLabel(format);
  return {
    ...parsed,
    transformations: [
      ...(format === "markdown" ? [] : [`Converted ${formatLabel} into editable Markdown blocks before section detection.`]),
      ...(format === "docx" ? ["Preserved headings, emphasis, lists, links, tables, and supported embedded images. Word page layout, floating positions, comments, tracked deletions, footnotes, and unsupported media are not reproduced; review against the source."] : []),
      ...(format === "html" ? ["Converted document content rather than website styling or scripts. Relative image paths need review; embedded data images remain portable."] : []),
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
    input: { ...parsed.input, title, wordGoal: Math.max(100, Math.min(1_000_000, parsed.wordCount)) },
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
    input: { ...first.input, title: hasExplicitTitle ? firstFileTitle : folderTitle !== "Untitled manuscript" ? folderTitle : firstFileTitle || folderTitle, wordGoal: Math.max(100, Math.min(1_000_000, wordCount)) },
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
  if (!source.files.length) throw new Error(`${source.folderName} does not contain a supported manuscript file.`);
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
