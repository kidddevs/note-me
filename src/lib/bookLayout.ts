import type { Book, Chapter } from "./types";
import type { BookCoverDocument } from "./bookCoverDoc";
import { emptyCoverDocument, parseCoverDocument } from "./bookCoverDoc";

export type BookChromePosition = "left" | "center" | "right";
export type BookPageNumberStyle = "arabic" | "roman-lower" | "roman-upper" | "custom";
export type BookPageStartSection = "opening" | "contents" | "story" | "closing";
export type BookPagePattern = "blank" | "ruled" | "dotted" | "grid" | "planner";
export type BookPageComposition = "single" | "opening-spread";
export type BookTextAlign = "left" | "center" | "right" | "justify";
export type BookTextFontStyle = "normal" | "italic";
export type BookNestedStyle = "none" | "small-caps" | "bold" | "italic" | "accent";
export type BookTextRole = "title" | "heading1" | "heading2" | "heading3" | "heading4" | "heading5" | "heading6" | "paragraph" | "quote";
export type BookTextCase = "none" | "uppercase" | "lowercase" | "small-caps";
export type BookRuleStyle = "solid" | "dashed" | "dotted" | "double";
export type BookGrepStyle = "none" | "bold" | "italic" | "accent" | "small-caps";
export type BookBulletType = "bullet" | "number";
export type BookFigureStyle = "normal" | "lining" | "oldstyle" | "tabular";
export type BookLastLineAlign = "auto" | "left" | "center" | "right";
export type BookLigatures = "normal" | "none";

/** Supported drop-cap heights keep the opening glyph aligned to a readable rhythm. */
export const DROP_CAP_LINE_OPTIONS = [2, 3, 4, 5] as const;

export interface BookChrome {
  left: string;
  center: string;
  right: string;
}

export interface BookPageNumberRule {
  enabled: boolean;
  style: BookPageNumberStyle;
  start: number;
  customFormat: string;
}

export interface BookPageNumbering {
  mode: "single" | "multiple";
  startAt: string;
  sequences: Record<"front" | "story" | "back", BookPageNumberRule>;
  enabled: boolean;
  placement: BookChromePosition;
  style: BookPageNumberStyle;
  start: number;
  startSection: BookPageStartSection;
  customFormat: string;
  rules: Record<string, BookPageNumberRule>;
}

export interface BookParagraphRule {
  enabled: boolean;
  width: number;
  color: string;
  style: BookRuleStyle;
  offset: number;
}

export interface BookParagraphBorder {
  enabled: boolean;
  width: number;
  color: string;
  style: BookRuleStyle;
  padding: number;
  radius: number;
}

export interface BookParagraphShading {
  enabled: boolean;
  color: string;
}

export interface BookBulletStyle {
  enabled: boolean;
  type: BookBulletType;
  marker: string;
  indent: number;
}

export interface BookGrepRule {
  enabled: boolean;
  pattern: string;
  style: BookGrepStyle;
  color: string;
}

export interface BookTabStop {
  position: number;
  align: "left" | "center" | "right";
}

export interface BookTextStyle {
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  fontStyle: BookTextFontStyle;
  textAlign: BookTextAlign;
  lineHeight: number;
  letterSpacing: number;
  firstLineIndent: number;
  leftIndent: number;
  rightIndent: number;
  spaceBefore: number;
  spaceAfter: number;
  dropCap: boolean;
  dropCapLines: number;
  dropCapGap: number;
  dropCapFontFamily: string;
  dropCapColor: string;
  nestedStyle: BookNestedStyle;
  nestedWords: number;
  nestedFontFamily: string;
  nestedColor: string;
  color: string;
  underline: boolean;
  strikethrough: boolean;
  textCase: BookTextCase;
  hyphenation: boolean;
  keepWithNext: boolean;
  keepLines: boolean;
  breakBefore: boolean;
  breakAfter: boolean;
  widows: number;
  orphans: number;
  ligatures: BookLigatures;
  figureStyle: BookFigureStyle;
  hangingPunctuation: boolean;
  lastLineAlign: BookLastLineAlign;
  columns: number;
  columnGap: number;
  ruleAbove: BookParagraphRule;
  ruleBelow: BookParagraphRule;
  border: BookParagraphBorder;
  shading: BookParagraphShading;
  bullets: BookBulletStyle;
  grep: BookGrepRule;
  tabs: BookTabStop[];
}

export type BookTypography = Record<BookTextRole, BookTextStyle>;

export interface BookParagraphStyle {
  id: string;
  name: string;
  style: BookTextStyle;
}

export interface BookPageMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface BookBaselineGrid {
  enabled: boolean;
  spacing: number;
  color: string;
}

export interface BookPublication {
  volume: string;
  issue: string;
  season: string;
  year: string;
}

export type BookCoverTemplate = "masthead" | "photo-led" | "type-led" | "minimal";
export type BookCoverAlignment = "left" | "center";

export interface BookCoverLine {
  label: string;
  text: string;
}

export interface BookCoverGradientStop {
  color: string;
  position: number;
}

export interface BookCoverGradient {
  type: "linear" | "radial";
  angle: number;
  stops: BookCoverGradientStop[];
}

export interface BookCoverFill {
  type: "solid" | "gradient" | "none";
  color: string;
  gradient: BookCoverGradient;
}

export interface BookCoverDesign {
  enabled: boolean;
  template: BookCoverTemplate;
  masthead: string;
  kicker: string;
  headline: string;
  standfirst: string;
  issueLine: string;
  showIssueLine: boolean;
  coverLines: BookCoverLine[];
  price: string;
  showBarcode: boolean;
  alignment: BookCoverAlignment;
  textColor: string;
  accentColor: string;
  image: string;
  imageFit: "cover" | "contain";
  vignette: boolean;
  /* Print wrap & layered designer */
  pageCount: number;
  paperStock: string;
  spineWidthOverride: number;
  bleed: number;
  isbn: string;
  barcodeImage: string;
  publisher: string;
  backCopy: string;
  authorBio: string;
  doc: BookCoverDocument;
}

export interface BookLayout {
  contents: { placement: "section" | "after-title" | "before-story"; pageNumbers: boolean };
  header: BookChrome;
  footer: BookChrome;
  pageNumbering: BookPageNumbering;
  pageMargins: BookPageMargins;
  pageColor: string;
  accentColor: string;
  pagePattern: BookPagePattern;
  pagePatternColor: string;
  pagePatternSpacing: number;
  pageComposition: BookPageComposition;
  baselineGrid: BookBaselineGrid;
  publication: BookPublication;
  cover: BookCoverDesign;
  freeMargins: boolean;
  typography: BookTypography;
  paragraphStyles: BookParagraphStyle[];
  titleStyleId: string;
}

export const BOOK_PAGE_PATTERNS: { value: BookPagePattern; label: string; description: string }[] = [
  { value: "blank", label: "Blank", description: "Clean paper with no printed guides" },
  { value: "ruled", label: "Ruled", description: "Horizontal writing lines" },
  { value: "dotted", label: "Dot grid", description: "A quiet dot grid for handwriting and sketching" },
  { value: "grid", label: "Graph", description: "Square grid for diagrams, tables, and notes" },
  { value: "planner", label: "Planner", description: "Seven columns for weekly spreads and trackers" },
];

export interface BookPaperPreset {
  id: string;
  label: string;
  description: string;
  trimSize: string;
  margin: number;
  pagePattern: BookPagePattern;
  pageColor: string;
  accentColor?: string;
  fontFamily?: string;
  fontSize?: number;
  lineHeight?: number;
  paragraphSpacing?: number;
  bodyColumns?: number;
  columnGap?: number;
  editorial?: boolean;
}

export const BOOK_PAPER_PRESETS: BookPaperPreset[] = [
  { id: "manuscript", label: "Manuscript", description: "6 × 9 clean paper with generous margins", trimSize: "6x9", margin: 1, pagePattern: "blank", pageColor: "#ffffff" },
  { id: "journal", label: "Journal", description: "5.25 × 8 dotted paper with warm margins", trimSize: "5.25x8", margin: 0.75, pagePattern: "dotted", pageColor: "#fffaf3" },
  { id: "notebook", label: "Notebook", description: "5 × 8 ruled paper for everyday notes", trimSize: "5x8", margin: 0.6, pagePattern: "ruled", pageColor: "#fffaf3" },
  { id: "planner", label: "Planner", description: "US Letter weekly columns for spreads and trackers", trimSize: "8.5x11", margin: 0.5, pagePattern: "planner", pageColor: "#ffffff" },
  { id: "sketchbook", label: "Sketchbook", description: "A5 graph paper for diagrams and visual notes", trimSize: "5.83x8.27", margin: 0.6, pagePattern: "grid", pageColor: "#ffffff" },
  { id: "magazine", label: "Magazine", description: "Letter-size editorial pages with tight margins and magazine type", trimSize: "8.5x11", margin: 0.55, pagePattern: "blank", pageColor: "#ffffff", accentColor: "#b04a31", fontFamily: "serif", fontSize: 10.5, lineHeight: 1.45, paragraphSpacing: 0.35, editorial: true },
  { id: "newsletter", label: "Newsletter", description: "A4/Letter bulletin with airy sans-serif hierarchy", trimSize: "8.5x11", margin: 0.5, pagePattern: "blank", pageColor: "#fffdf8", accentColor: "#356b5b", fontFamily: "sans", fontSize: 10, lineHeight: 1.55, paragraphSpacing: 0.5, editorial: true },
  { id: "lookbook", label: "Lookbook", description: "9 × 12 portfolio pages with gallery margins", trimSize: "9x12", margin: 0.65, pagePattern: "blank", pageColor: "#ffffff", accentColor: "#29231e", fontFamily: "sans", fontSize: 10, lineHeight: 1.5, paragraphSpacing: 0.6, editorial: true },
  { id: "zine", label: "Zine", description: "5.5 × 8.5 folded pages for independent publishing", trimSize: "5.5x8.5", margin: 0.45, pagePattern: "blank", pageColor: "#fffaf3", accentColor: "#874e47", fontFamily: "serif", fontSize: 10.5, lineHeight: 1.4, paragraphSpacing: 0.4, editorial: true },
  { id: "annual", label: "Annual report", description: "8 × 10 report pages with confident sans-serif type", trimSize: "8x10", margin: 0.6, pagePattern: "blank", pageColor: "#ffffff", accentColor: "#486777", fontFamily: "sans", fontSize: 10, lineHeight: 1.5, paragraphSpacing: 0.6, editorial: true },
  { id: "recipe", label: "Recipe book", description: "8 × 10 recipe pages with generous step spacing", trimSize: "8x10", margin: 0.6, pagePattern: "blank", pageColor: "#fffdf8", accentColor: "#b04a31", fontFamily: "serif", fontSize: 11, lineHeight: 1.5, paragraphSpacing: 0.5, editorial: true },
];

export const DEFAULT_BOOK_PAGE_MARGINS: BookPageMargins = {
  top: 1,
  right: 1,
  bottom: 1,
  left: 1,
};

export const DEFAULT_HALF_TITLE_POSITION_Y = 85;

const DEFAULT_STYLE: BookTextStyle = {
  fontFamily: "serif",
  fontSize: 12,
  fontWeight: 400,
  fontStyle: "normal",
  textAlign: "justify",
  lineHeight: 1.5,
  letterSpacing: 0,
  firstLineIndent: 0,
  leftIndent: 0,
  rightIndent: 0,
  spaceBefore: 0,
  spaceAfter: 0,
  dropCap: false,
  dropCapLines: 3,
  dropCapGap: 0.15,
  dropCapFontFamily: "serif",
  dropCapColor: "#a56b3e",
  nestedStyle: "none",
  nestedWords: 3,
  nestedFontFamily: "serif",
  nestedColor: "#a56b3e",
  color: "inherit",
  underline: false,
  strikethrough: false,
  textCase: "none",
  hyphenation: false,
  keepWithNext: false,
  keepLines: false,
  breakBefore: false,
  breakAfter: false,
  widows: 2,
  orphans: 2,
  ligatures: "normal",
  figureStyle: "normal",
  hangingPunctuation: false,
  lastLineAlign: "auto",
  columns: 1,
  columnGap: 2,
  ruleAbove: { enabled: false, width: 1, color: "accent", style: "solid", offset: 0 },
  ruleBelow: { enabled: false, width: 1, color: "accent", style: "solid", offset: 0 },
  border: { enabled: false, width: 1, color: "accent", style: "solid", padding: 0, radius: 0 },
  shading: { enabled: false, color: "#a56b3e" },
  bullets: { enabled: false, type: "bullet", marker: "•", indent: 1.2 },
  grep: { enabled: false, pattern: "", style: "accent", color: "accent" },
  tabs: [],
};

export const DEFAULT_BOOK_TYPOGRAPHY: BookTypography = {
  title: { ...DEFAULT_STYLE, fontSize: 30, fontWeight: 600, textAlign: "left", lineHeight: 1.08, spaceAfter: 0.7, keepWithNext: true },
  heading1: { ...DEFAULT_STYLE, fontSize: 25, fontWeight: 600, textAlign: "left", lineHeight: 1.12 },
  heading2: { ...DEFAULT_STYLE, fontSize: 21, fontWeight: 600, textAlign: "left", lineHeight: 1.16 },
  heading3: { ...DEFAULT_STYLE, fontSize: 18, fontWeight: 600, textAlign: "left", lineHeight: 1.2 },
  heading4: { ...DEFAULT_STYLE, fontSize: 15, fontWeight: 600, textAlign: "left", lineHeight: 1.25 },
  heading5: { ...DEFAULT_STYLE, fontSize: 13, fontWeight: 600, textAlign: "left", lineHeight: 1.3 },
  heading6: { ...DEFAULT_STYLE, fontSize: 11, fontWeight: 700, textAlign: "left", lineHeight: 1.35, letterSpacing: 0.08 },
  paragraph: { ...DEFAULT_STYLE },
  quote: { ...DEFAULT_STYLE, fontStyle: "italic", textAlign: "left", lineHeight: 1.6 },
};

export const DEFAULT_PARAGRAPH_STYLES: BookParagraphStyle[] = [
  { id: "body-classic", name: "Body — Classic", style: { ...DEFAULT_BOOK_TYPOGRAPHY.paragraph } },
  {
    id: "body-modern",
    name: "Body — Modern",
    style: { ...DEFAULT_BOOK_TYPOGRAPHY.paragraph, fontFamily: "sans", fontSize: 10.5, lineHeight: 1.6, textAlign: "left", spaceAfter: 0.7 },
  },
  {
    id: "lead",
    name: "Lead paragraph",
    style: { ...DEFAULT_BOOK_TYPOGRAPHY.paragraph, fontSize: 15, lineHeight: 1.45, textAlign: "left", firstLineIndent: 0, spaceAfter: 1.1, color: "inherit" },
  },
  { id: "display-title", name: "Display title", style: { ...DEFAULT_BOOK_TYPOGRAPHY.title } },
  { id: "section-heading", name: "Section heading", style: { ...DEFAULT_BOOK_TYPOGRAPHY.heading1 } },
  {
    id: "pull-quote",
    name: "Pull quote",
    style: {
      ...DEFAULT_BOOK_TYPOGRAPHY.quote,
      fontSize: 18,
      textAlign: "center",
      firstLineIndent: 0,
      leftIndent: 1.2,
      rightIndent: 1.2,
      spaceBefore: 1.2,
      spaceAfter: 1.2,
      ruleAbove: { enabled: true, width: 1, color: "accent", style: "solid", offset: 0.6 },
      ruleBelow: { enabled: true, width: 1, color: "accent", style: "solid", offset: 0.6 },
    },
  },
  {
    id: "caption",
    name: "Caption",
    style: { ...DEFAULT_BOOK_TYPOGRAPHY.paragraph, fontFamily: "sans", fontSize: 8.5, fontStyle: "italic", textAlign: "center", firstLineIndent: 0, lineHeight: 1.4, color: "#6f6259" },
  },
  {
    id: "feature-opening",
    name: "Feature opening",
    style: {
      ...DEFAULT_BOOK_TYPOGRAPHY.paragraph,
      fontSize: 13,
      lineHeight: 1.55,
      textAlign: "left",
      firstLineIndent: 0,
      dropCap: true,
      dropCapLines: 3,
      nestedStyle: "small-caps",
      nestedWords: 4,
    },
  },
  {
    id: "epigraph",
    name: "Epigraph",
    style: {
      ...DEFAULT_BOOK_TYPOGRAPHY.quote,
      fontSize: 13,
      lineHeight: 1.45,
      textAlign: "center",
      firstLineIndent: 0,
      leftIndent: 1.4,
      rightIndent: 1.4,
      spaceBefore: 0.9,
      spaceAfter: 0.9,
    },
  },
  {
    id: "scene-break",
    name: "Scene break",
    style: {
      ...DEFAULT_BOOK_TYPOGRAPHY.paragraph,
      fontFamily: "sans",
      fontSize: 8.5,
      fontWeight: 700,
      lineHeight: 1.2,
      textAlign: "center",
      firstLineIndent: 0,
      spaceBefore: 0.9,
      spaceAfter: 0.9,
      letterSpacing: 0.14,
      textCase: "uppercase",
      color: "accent",
    },
  },
  {
    id: "sidebar-note",
    name: "Sidebar note",
    style: {
      ...DEFAULT_BOOK_TYPOGRAPHY.paragraph,
      fontFamily: "sans",
      fontSize: 9,
      lineHeight: 1.5,
      firstLineIndent: 0,
      spaceBefore: 0.4,
      spaceAfter: 0.4,
      border: { enabled: true, width: 1, color: "accent", style: "solid", padding: 0.8, radius: 7 },
      shading: { enabled: true, color: "accent" },
    },
  },
];

function editorialStyle(overrides: Partial<BookTextStyle>): BookTextStyle {
  return {
    ...DEFAULT_BOOK_TYPOGRAPHY.paragraph,
    ...overrides,
    ruleAbove: { ...DEFAULT_BOOK_TYPOGRAPHY.paragraph.ruleAbove, ...overrides.ruleAbove },
    ruleBelow: { ...DEFAULT_BOOK_TYPOGRAPHY.paragraph.ruleBelow, ...overrides.ruleBelow },
    border: { ...DEFAULT_BOOK_TYPOGRAPHY.paragraph.border, ...overrides.border },
    shading: { ...DEFAULT_BOOK_TYPOGRAPHY.paragraph.shading, ...overrides.shading },
    bullets: { ...DEFAULT_BOOK_TYPOGRAPHY.paragraph.bullets, ...overrides.bullets },
    grep: { ...DEFAULT_BOOK_TYPOGRAPHY.paragraph.grep, ...overrides.grep },
    tabs: overrides.tabs ?? [],
  };
}

/**
 * Magazine-ready paragraph styles. They are opt-in so existing manuscripts keep
 * their own edited library, while new magazine templates start with a full
 * editorial kit.
 */
export const EDITORIAL_PARAGRAPH_STYLES: BookParagraphStyle[] = [
  {
    id: "editorial-kicker",
    name: "Kicker / Eyebrow",
    style: editorialStyle({ fontFamily: "sans", fontSize: 8.5, fontWeight: 700, textAlign: "left", lineHeight: 1.2, letterSpacing: 0.14, spaceAfter: 0.45, textCase: "uppercase", color: "accent" }),
  },
  {
    id: "editorial-standfirst",
    name: "Standfirst / Deck",
    style: editorialStyle({ fontFamily: "serif", fontSize: 14, lineHeight: 1.45, textAlign: "left", firstLineIndent: 0, spaceAfter: 1, color: "#5f574e" }),
  },
  {
    id: "editorial-byline",
    name: "Byline",
    style: editorialStyle({ fontFamily: "sans", fontSize: 9, fontWeight: 600, lineHeight: 1.35, textAlign: "left", firstLineIndent: 0, spaceAfter: 0.9, letterSpacing: 0.08, textCase: "uppercase", color: "#6f6259" }),
  },
  {
    id: "editorial-section-label",
    name: "Section label",
    style: editorialStyle({ fontFamily: "sans", fontSize: 9, fontWeight: 700, lineHeight: 1.3, textAlign: "left", firstLineIndent: 0, spaceAfter: 0.6, letterSpacing: 0.16, textCase: "uppercase", color: "accent", ruleBelow: { enabled: true, width: 1, color: "accent", style: "solid", offset: 0.45 } }),
  },
  {
    id: "editorial-cover-line",
    name: "Cover line",
    style: editorialStyle({ fontFamily: "sans", fontSize: 11, fontWeight: 700, lineHeight: 1.25, textAlign: "left", firstLineIndent: 0, spaceAfter: 0.35, textCase: "uppercase", letterSpacing: 0.03 }),
  },
  {
    id: "editorial-folio",
    name: "Folio",
    style: editorialStyle({ fontFamily: "sans", fontSize: 8, fontWeight: 600, lineHeight: 1.2, textAlign: "center", firstLineIndent: 0, spaceAfter: 0, letterSpacing: 0.12, textCase: "uppercase", color: "#6f6259" }),
  },
  {
    id: "editorial-contributor",
    name: "Contributor bio",
    style: editorialStyle({ fontFamily: "sans", fontSize: 8.5, lineHeight: 1.45, textAlign: "left", firstLineIndent: 0, spaceAfter: 0.3, color: "#6f6259" }),
  },
  {
    id: "editorial-contents-entry",
    name: "Contents entry",
    style: editorialStyle({ fontFamily: "serif", fontSize: 11, lineHeight: 1.4, textAlign: "left", firstLineIndent: 0, spaceAfter: 0.2, tabs: [{ position: 4, align: "right" }] }),
  },
];

export function mergeEditorialStyles(styles: BookParagraphStyle[]): BookParagraphStyle[] {
  const existing = new Set(styles.map((style) => style.id));
  const additions = EDITORIAL_PARAGRAPH_STYLES
    .filter((style) => !existing.has(style.id))
    .map((style) => ({ ...style, style: editorialStyle(style.style) }));
  return additions.length ? [...styles, ...additions] : styles;
}

export function hasEditorialStyles(styles: BookParagraphStyle[]) {
  return EDITORIAL_PARAGRAPH_STYLES.every((preset) => styles.some((style) => style.id === preset.id));
}

export function paperPresetLayout(layout: BookLayout, preset: BookPaperPreset): BookLayout {
  const roles = Object.keys(layout.typography) as BookTextRole[];
  const typography = Object.fromEntries(roles.map((role) => {
    const current = layout.typography[role];
    const appliesBodyType = role === "paragraph" || role === "quote";
    return [role, {
      ...current,
      ...(preset.fontFamily ? { fontFamily: preset.fontFamily } : {}),
      ...(appliesBodyType && preset.fontSize ? { fontSize: preset.fontSize } : {}),
      ...(appliesBodyType && preset.lineHeight ? { lineHeight: preset.lineHeight } : {}),
      ...(role === "paragraph" && preset.bodyColumns ? { columns: preset.bodyColumns, columnGap: preset.columnGap ?? current.columnGap } : {}),
    }];
  })) as BookTypography;
  return {
    ...layout,
    pagePattern: preset.pagePattern,
    pageColor: preset.pageColor,
    accentColor: preset.accentColor ?? layout.accentColor,
    pageMargins: { top: preset.margin, right: preset.margin, bottom: preset.margin, left: preset.margin },
    typography,
    paragraphStyles: preset.editorial ? mergeEditorialStyles(layout.paragraphStyles) : layout.paragraphStyles,
  };
}

export const DEFAULT_BOOK_COVER: BookCoverDesign = {
  enabled: false,
  template: "masthead",
  masthead: "",
  kicker: "",
  headline: "",
  standfirst: "",
  issueLine: "",
  showIssueLine: true,
  coverLines: [],
  price: "",
  showBarcode: true,
  alignment: "left",
  textColor: "",
  accentColor: "",
  image: "",
  imageFit: "cover",
  vignette: true,
  pageCount: 320,
  paperStock: "cream-60",
  spineWidthOverride: 0,
  bleed: 0.125,
  isbn: "",
  barcodeImage: "",
  publisher: "",
  backCopy: "",
  authorBio: "",
  doc: emptyCoverDocument(),
};

export const DEFAULT_BOOK_LAYOUT: BookLayout = {
  contents: { placement: "section", pageNumbers: false },
  header: { left: "", center: "", right: "" },
  footer: { left: "", center: "", right: "" },
  pageNumbering: {
    mode: "single",
    startAt: "",
    sequences: {
      front: { enabled: true, style: "roman-lower", start: 1, customFormat: "{n}" },
      story: { enabled: true, style: "arabic", start: 1, customFormat: "{n}" },
      back: { enabled: true, style: "arabic", start: 1, customFormat: "{n}" },
    },
    enabled: false,
    placement: "center",
    style: "arabic",
    start: 1,
    startSection: "story",
    customFormat: "{n}",
    rules: {},
  },
  pageMargins: DEFAULT_BOOK_PAGE_MARGINS,
  pageColor: "#ffffff",
  accentColor: "#a56b3e",
  pagePattern: "blank",
  pagePatternColor: "#c9c0b4",
  pagePatternSpacing: 0.28,
  pageComposition: "single",
  baselineGrid: { enabled: false, spacing: 0.167, color: "#c9c0b4" },
  publication: { volume: "", issue: "", season: "", year: "" },
  cover: DEFAULT_BOOK_COVER,
  freeMargins: false,
  typography: DEFAULT_BOOK_TYPOGRAPHY,
  paragraphStyles: DEFAULT_PARAGRAPH_STYLES,
  titleStyleId: "",
};

const PAGE_STYLES: BookPageNumberStyle[] = ["arabic", "roman-lower", "roman-upper", "custom"];
const PAGE_SECTIONS: BookPageStartSection[] = ["opening", "contents", "story", "closing"];
const POSITIONS: BookChromePosition[] = ["left", "center", "right"];
const PAGE_PATTERNS: BookPagePattern[] = BOOK_PAGE_PATTERNS.map((pattern) => pattern.value);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function number(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(1, Math.round(value)) : fallback;
}

function pageStyle(value: unknown, fallback: BookPageNumberStyle) {
  return PAGE_STYLES.includes(value as BookPageNumberStyle) ? value as BookPageNumberStyle : fallback;
}

function pageSection(value: unknown, fallback: BookPageStartSection) {
  return PAGE_SECTIONS.includes(value as BookPageStartSection) ? value as BookPageStartSection : fallback;
}

function pagePattern(value: unknown, fallback: BookPagePattern) {
  return PAGE_PATTERNS.includes(value as BookPagePattern) ? value as BookPagePattern : fallback;
}

function position(value: unknown, fallback: BookChromePosition) {
  return POSITIONS.includes(value as BookChromePosition) ? value as BookChromePosition : fallback;
}

function align(value: unknown, fallback: BookTextAlign) {
  return ["left", "center", "right", "justify"].includes(value as string) ? value as BookTextAlign : fallback;
}

function fontStyle(value: unknown, fallback: BookTextFontStyle) {
  return value === "italic" || value === "normal" ? value : fallback;
}

function decimal(value: unknown, fallback: number, minimum: number, maximum: number) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(maximum, Math.max(minimum, value)) : fallback;
}

function whole(value: unknown, fallback: number, minimum: number, maximum: number) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(maximum, Math.max(minimum, Math.round(value))) : fallback;
}

function boolean(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function nestedStyle(value: unknown, fallback: BookNestedStyle) {
  return ["none", "small-caps", "bold", "italic", "accent"].includes(value as string) ? value as BookNestedStyle : fallback;
}

function figureStyle(value: unknown, fallback: BookFigureStyle) {
  return ["normal", "lining", "oldstyle", "tabular"].includes(value as string) ? value as BookFigureStyle : fallback;
}

function lastLineAlign(value: unknown, fallback: BookLastLineAlign) {
  return ["auto", "left", "center", "right"].includes(value as string) ? value as BookLastLineAlign : fallback;
}

function ligatures(value: unknown, fallback: BookLigatures) {
  return value === "none" || value === "normal" ? value : fallback;
}

function color(value: unknown, fallback: string) {
  return typeof value === "string" && /^#[0-9a-f]{3,8}$/i.test(value) ? value : fallback;
}

function interfaceColor(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;
  if (value === "inherit" || value === "accent" || /^#[0-9a-f]{3,8}$/i.test(value)) return value;
  return fallback;
}

function textCase(value: unknown, fallback: BookTextCase) {
  return ["none", "uppercase", "lowercase", "small-caps"].includes(value as string) ? value as BookTextCase : fallback;
}

function ruleStyle(value: unknown, fallback: BookRuleStyle) {
  return ["solid", "dashed", "dotted", "double"].includes(value as string) ? value as BookRuleStyle : fallback;
}

function bulletType(value: unknown, fallback: BookBulletType) {
  return value === "number" || value === "bullet" ? value : fallback;
}

function grepStyle(value: unknown, fallback: BookGrepStyle) {
  return ["none", "bold", "italic", "accent", "small-caps"].includes(value as string) ? value as BookGrepStyle : fallback;
}

function paragraphRule(value: unknown, fallback: BookParagraphRule): BookParagraphRule {
  const source = isRecord(value) ? value : {};
  return {
    enabled: boolean(source.enabled, fallback.enabled),
    width: decimal(source.width, fallback.width, 0, 8),
    color: interfaceColor(source.color, fallback.color),
    style: ruleStyle(source.style, fallback.style),
    offset: decimal(source.offset, fallback.offset, 0, 3),
  };
}

function paragraphBorder(value: unknown, fallback: BookParagraphBorder): BookParagraphBorder {
  const source = isRecord(value) ? value : {};
  return {
    enabled: boolean(source.enabled, fallback.enabled),
    width: decimal(source.width, fallback.width, 0, 8),
    color: interfaceColor(source.color, fallback.color),
    style: ruleStyle(source.style, fallback.style),
    padding: decimal(source.padding, fallback.padding, 0, 4),
    radius: decimal(source.radius, fallback.radius, 0, 40),
  };
}

function paragraphShading(value: unknown, fallback: BookParagraphShading): BookParagraphShading {
  const source = isRecord(value) ? value : {};
  return {
    enabled: boolean(source.enabled, fallback.enabled),
    color: interfaceColor(source.color, fallback.color),
  };
}

function bulletStyle(value: unknown, fallback: BookBulletStyle): BookBulletStyle {
  const source = isRecord(value) ? value : {};
  return {
    enabled: boolean(source.enabled, fallback.enabled),
    type: bulletType(source.type, fallback.type),
    marker: text(source.marker) || fallback.marker,
    indent: decimal(source.indent, fallback.indent, 0, 8),
  };
}

function grepRule(value: unknown, fallback: BookGrepRule): BookGrepRule {
  const source = isRecord(value) ? value : {};
  return {
    enabled: boolean(source.enabled, fallback.enabled),
    pattern: text(source.pattern).slice(0, 240),
    style: grepStyle(source.style, fallback.style),
    color: interfaceColor(source.color, fallback.color),
  };
}

function tabStops(value: unknown, fallback: BookTabStop[]): BookTabStop[] {
  if (!Array.isArray(value)) return fallback.map((tab) => ({ ...tab }));
  return value.slice(0, 12).map((item) => {
    const source = isRecord(item) ? item : {};
    return {
      position: decimal(source.position, 0, 0, 20),
      align: ["left", "center", "right"].includes(String(source.align)) ? source.align as BookTabStop["align"] : "left",
    };
  });
}

function chrome(value: unknown, fallback: BookChrome): BookChrome {
  const source = isRecord(value) ? value : {};
  return {
    left: text(source.left) || fallback.left,
    center: text(source.center) || fallback.center,
    right: text(source.right) || fallback.right,
  };
}

function rule(value: unknown, fallback: BookPageNumberRule): BookPageNumberRule {
  const source = isRecord(value) ? value : {};
  return {
    enabled: typeof source.enabled === "boolean" ? source.enabled : fallback.enabled,
    style: pageStyle(source.style, fallback.style),
    start: number(source.start, fallback.start),
    customFormat: text(source.customFormat) || fallback.customFormat,
  };
}

function pageMargins(value: unknown, fallback: BookPageMargins): BookPageMargins {
  const source = isRecord(value) ? value : {};
  return {
    top: decimal(source.top, fallback.top, 0.2, 3),
    right: decimal(source.right, fallback.right, 0.2, 3),
    bottom: decimal(source.bottom, fallback.bottom, 0.2, 3),
    left: decimal(source.left, fallback.left, 0.2, 3),
  };
}

function baselineGrid(value: unknown, fallback: BookBaselineGrid): BookBaselineGrid {
  const source = isRecord(value) ? value : {};
  return {
    enabled: boolean(source.enabled, fallback.enabled),
    spacing: decimal(source.spacing, fallback.spacing, 0.08, 0.6),
    color: color(source.color, fallback.color),
  };
}

function publication(value: unknown, fallback: BookPublication): BookPublication {
  const source = isRecord(value) ? value : {};
  return {
    volume: text(source.volume).slice(0, 40) || fallback.volume,
    issue: text(source.issue).slice(0, 40) || fallback.issue,
    season: text(source.season).slice(0, 60) || fallback.season,
    year: text(source.year).slice(0, 20) || fallback.year,
  };
}

const COVER_TEMPLATES: BookCoverTemplate[] = ["masthead", "photo-led", "type-led", "minimal"];

function optionalColor(value: unknown) {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : "";
}

function coverLines(value: unknown): BookCoverLine[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 12).map((item) => {
    const source = isRecord(item) ? item : {};
    return {
      label: text(source.label).slice(0, 80),
      text: text(source.text).slice(0, 260),
    };
  }).filter((line) => line.label || line.text);
}

function coverDesign(value: unknown, fallback: BookCoverDesign): BookCoverDesign {
  const source = isRecord(value) ? value : {};
  return {
    enabled: boolean(source.enabled, fallback.enabled),
    template: COVER_TEMPLATES.includes(source.template as BookCoverTemplate) ? source.template as BookCoverTemplate : fallback.template,
    masthead: text(source.masthead).slice(0, 300),
    kicker: text(source.kicker).slice(0, 200),
    headline: text(source.headline).slice(0, 300),
    standfirst: text(source.standfirst).slice(0, 600),
    issueLine: text(source.issueLine).slice(0, 200),
    showIssueLine: boolean(source.showIssueLine, fallback.showIssueLine),
    coverLines: Array.isArray(source.coverLines) ? coverLines(source.coverLines) : fallback.coverLines.map((line) => ({ ...line })),
    price: text(source.price).slice(0, 60),
    showBarcode: boolean(source.showBarcode, fallback.showBarcode),
    alignment: source.alignment === "center" ? "center" : "left",
    textColor: optionalColor(source.textColor),
    accentColor: optionalColor(source.accentColor),
    image: text(source.image).slice(0, 12_000_000),
    imageFit: source.imageFit === "contain" ? "contain" : "cover",
    vignette: boolean(source.vignette, fallback.vignette),
    pageCount: whole(source.pageCount, fallback.pageCount, 1, 8000),
    paperStock: text(source.paperStock).slice(0, 40) || fallback.paperStock,
    spineWidthOverride: decimal(source.spineWidthOverride, fallback.spineWidthOverride, 0, 4),
    bleed: decimal(source.bleed, fallback.bleed, 0, 0.5),
    isbn: text(source.isbn).slice(0, 40),
    barcodeImage: text(source.barcodeImage).slice(0, 16_000_000),
    publisher: text(source.publisher).slice(0, 160),
    backCopy: text(source.backCopy).slice(0, 6000),
    authorBio: text(source.authorBio).slice(0, 3000),
    doc: parseCoverDocument(source.doc, fallback.doc),
  };
}

function textStyle(value: unknown, fallback: BookTextStyle): BookTextStyle {
  const source = isRecord(value) ? value : {};
  return {
    fontFamily: text(source.fontFamily) || fallback.fontFamily,
    fontSize: decimal(source.fontSize, fallback.fontSize, 6, 96),
    fontWeight: Math.round(decimal(source.fontWeight, fallback.fontWeight, 300, 900) / 100) * 100,
    fontStyle: fontStyle(source.fontStyle, fallback.fontStyle),
    textAlign: align(source.textAlign, fallback.textAlign),
    lineHeight: decimal(source.lineHeight, fallback.lineHeight, 0.8, 3),
    letterSpacing: decimal(source.letterSpacing, fallback.letterSpacing, -0.2, 1),
    firstLineIndent: decimal(source.firstLineIndent, fallback.firstLineIndent, -2, 8),
    leftIndent: decimal(source.leftIndent, fallback.leftIndent, 0, 8),
    rightIndent: decimal(source.rightIndent, fallback.rightIndent, 0, 8),
    spaceBefore: decimal(source.spaceBefore, fallback.spaceBefore, 0, 4),
    spaceAfter: decimal(source.spaceAfter, fallback.spaceAfter, 0, 4),
    dropCap: boolean(source.dropCap, fallback.dropCap),
    dropCapLines: whole(source.dropCapLines, fallback.dropCapLines, DROP_CAP_LINE_OPTIONS[0], DROP_CAP_LINE_OPTIONS[DROP_CAP_LINE_OPTIONS.length - 1]),
    dropCapGap: decimal(source.dropCapGap, fallback.dropCapGap, 0, 1),
    dropCapFontFamily: text(source.dropCapFontFamily) || fallback.dropCapFontFamily,
    dropCapColor: color(source.dropCapColor, fallback.dropCapColor),
    nestedStyle: nestedStyle(source.nestedStyle, fallback.nestedStyle),
    nestedWords: whole(source.nestedWords, fallback.nestedWords, 1, 12),
    nestedFontFamily: text(source.nestedFontFamily) || fallback.nestedFontFamily,
    nestedColor: color(source.nestedColor, fallback.nestedColor),
    color: interfaceColor(source.color, fallback.color),
    underline: boolean(source.underline, fallback.underline),
    strikethrough: boolean(source.strikethrough, fallback.strikethrough),
    textCase: textCase(source.textCase, fallback.textCase),
    hyphenation: boolean(source.hyphenation, fallback.hyphenation),
    keepWithNext: boolean(source.keepWithNext, fallback.keepWithNext),
    keepLines: boolean(source.keepLines, fallback.keepLines),
    breakBefore: boolean(source.breakBefore, fallback.breakBefore),
    breakAfter: boolean(source.breakAfter, fallback.breakAfter),
    widows: whole(source.widows, fallback.widows, 0, 5),
    orphans: whole(source.orphans, fallback.orphans, 0, 5),
    ligatures: ligatures(source.ligatures, fallback.ligatures),
    figureStyle: figureStyle(source.figureStyle, fallback.figureStyle),
    hangingPunctuation: boolean(source.hangingPunctuation, fallback.hangingPunctuation),
    lastLineAlign: lastLineAlign(source.lastLineAlign, fallback.lastLineAlign),
    columns: whole(source.columns, fallback.columns, 1, 4),
    columnGap: decimal(source.columnGap, fallback.columnGap, 0, 4),
    ruleAbove: paragraphRule(source.ruleAbove, fallback.ruleAbove),
    ruleBelow: paragraphRule(source.ruleBelow, fallback.ruleBelow),
    border: paragraphBorder(source.border, fallback.border),
    shading: paragraphShading(source.shading, fallback.shading),
    bullets: bulletStyle(source.bullets, fallback.bullets),
    grep: grepRule(source.grep, fallback.grep),
    tabs: tabStops(source.tabs, fallback.tabs),
  };
}

function paragraphStyle(value: unknown, fallback: BookParagraphStyle): BookParagraphStyle {
  const source = isRecord(value) ? value : {};
  const id = text(source.id).replace(/[^a-z0-9_-]/gi, "-").replace(/^-+|-+$/g, "").slice(0, 64) || fallback.id;
  return {
    id,
    name: text(source.name).slice(0, 80) || fallback.name,
    style: textStyle(source.style, fallback.style),
  };
}

function paragraphStyles(value: unknown): BookParagraphStyle[] {
  if (!Array.isArray(value) || value.length === 0) return DEFAULT_PARAGRAPH_STYLES.map((preset) => ({ ...preset, style: { ...preset.style } }));
  const used = new Set<string>();
  const styles = value.slice(0, 80).map((item, index) => {
    const fallback = DEFAULT_PARAGRAPH_STYLES[index % DEFAULT_PARAGRAPH_STYLES.length];
    const parsed = paragraphStyle(item, fallback);
    let id = parsed.id;
    if (used.has(id)) id = `${id}-${index + 1}`;
    used.add(id);
    return { ...parsed, id };
  });
  return styles.length ? styles : DEFAULT_PARAGRAPH_STYLES.map((preset) => ({ ...preset, style: { ...preset.style } }));
}

export function parseBookLayout(value?: string, typographyFallback: BookTypography = DEFAULT_BOOK_TYPOGRAPHY, marginsFallback: BookPageMargins = DEFAULT_BOOK_PAGE_MARGINS): BookLayout {
  let parsed: unknown;
  try {
    parsed = value ? JSON.parse(value) : undefined;
  } catch {
    parsed = undefined;
  }
  const source = isRecord(parsed) ? parsed : {};
  const sourceNumbering = isRecord(source.pageNumbering) ? source.pageNumbering : {};
  const sourceContents = isRecord(source.contents) ? source.contents : {};
  const sourceSequences = isRecord(sourceNumbering.sequences) ? sourceNumbering.sequences : {};
  const sourceRules = isRecord(sourceNumbering.rules) ? sourceNumbering.rules : {};
  const sourceTypography = isRecord(source.typography) ? source.typography : {};
  const fallbackRule: BookPageNumberRule = {
    enabled: true,
    style: pageStyle(sourceNumbering.style, DEFAULT_BOOK_LAYOUT.pageNumbering.style),
    start: number(sourceNumbering.start, DEFAULT_BOOK_LAYOUT.pageNumbering.start),
    customFormat: text(sourceNumbering.customFormat) || DEFAULT_BOOK_LAYOUT.pageNumbering.customFormat,
  };
  const rules = Object.fromEntries(Object.entries(sourceRules).map(([key, value]) => [key, rule(value, fallbackRule)]));
  return {
    contents: {
      placement: sourceContents.placement === "after-title" || sourceContents.placement === "before-story" ? sourceContents.placement : "section",
      pageNumbers: sourceContents.pageNumbers === true,
    },
    header: chrome(source.header, DEFAULT_BOOK_LAYOUT.header),
    footer: chrome(source.footer, DEFAULT_BOOK_LAYOUT.footer),
    pageNumbering: {
      mode: sourceNumbering.mode === "multiple" ? "multiple" : "single",
      startAt: text(sourceNumbering.startAt).slice(0, 80),
      sequences: {
        front: rule(sourceSequences.front, DEFAULT_BOOK_LAYOUT.pageNumbering.sequences.front),
        story: rule(sourceSequences.story, DEFAULT_BOOK_LAYOUT.pageNumbering.sequences.story),
        back: rule(sourceSequences.back, DEFAULT_BOOK_LAYOUT.pageNumbering.sequences.back),
      },
      enabled: typeof sourceNumbering.enabled === "boolean" ? sourceNumbering.enabled : DEFAULT_BOOK_LAYOUT.pageNumbering.enabled,
      placement: position(sourceNumbering.placement, DEFAULT_BOOK_LAYOUT.pageNumbering.placement),
      style: pageStyle(sourceNumbering.style, DEFAULT_BOOK_LAYOUT.pageNumbering.style),
      start: number(sourceNumbering.start, DEFAULT_BOOK_LAYOUT.pageNumbering.start),
      startSection: pageSection(sourceNumbering.startSection, DEFAULT_BOOK_LAYOUT.pageNumbering.startSection),
      customFormat: text(sourceNumbering.customFormat) || DEFAULT_BOOK_LAYOUT.pageNumbering.customFormat,
      rules,
    },
    pageMargins: pageMargins(source.pageMargins, marginsFallback),
    pageColor: color(source.pageColor, DEFAULT_BOOK_LAYOUT.pageColor),
    accentColor: color(source.accentColor, DEFAULT_BOOK_LAYOUT.accentColor),
    pagePattern: pagePattern(source.pagePattern, DEFAULT_BOOK_LAYOUT.pagePattern),
    pagePatternColor: color(source.pagePatternColor, DEFAULT_BOOK_LAYOUT.pagePatternColor),
    pagePatternSpacing: decimal(source.pagePatternSpacing, DEFAULT_BOOK_LAYOUT.pagePatternSpacing, 0.15, 0.6),
    pageComposition: source.pageComposition === "opening-spread" ? "opening-spread" : DEFAULT_BOOK_LAYOUT.pageComposition,
    baselineGrid: baselineGrid(source.baselineGrid, DEFAULT_BOOK_LAYOUT.baselineGrid),
    publication: publication(source.publication, DEFAULT_BOOK_LAYOUT.publication),
    cover: coverDesign(source.cover, DEFAULT_BOOK_LAYOUT.cover),
    freeMargins: boolean(source.freeMargins, DEFAULT_BOOK_LAYOUT.freeMargins),
    typography: Object.fromEntries((Object.keys(typographyFallback) as BookTextRole[]).map((role) => [role, textStyle(sourceTypography[role], typographyFallback[role])])) as BookTypography,
    paragraphStyles: paragraphStyles(source.paragraphStyles),
    titleStyleId: typeof source.titleStyleId === "string" ? source.titleStyleId.slice(0, 100) : "",
  };
}

export function serializeBookLayout(layout: BookLayout) {
  return JSON.stringify(layout);
}

/** Resolve shared title typography; prose-only effects do not apply to plain titles. */
export function titleStyleForLayout(layout: BookLayout): BookTextStyle {
  const style = layout.paragraphStyles.find((preset) => preset.id === layout.titleStyleId)?.style ?? layout.typography.title;
  return { ...style, columns: 1, dropCap: false, nestedStyle: "none", bullets: { ...style.bullets, enabled: false }, grep: { ...style.grep, enabled: false } };
}

/** Edit the shared preset when linked, otherwise the book's base title role. */
export function patchTitleStyle(layout: BookLayout, patch: Partial<BookTextStyle>): BookLayout {
  const linked = layout.paragraphStyles.some((preset) => preset.id === layout.titleStyleId);
  return linked
    ? { ...layout, paragraphStyles: layout.paragraphStyles.map((preset) => preset.id === layout.titleStyleId ? { ...preset, style: { ...preset.style, ...patch } } : preset) }
    : { ...layout, typography: { ...layout.typography, title: { ...layout.typography.title, ...patch } } };
}

export function pagePatternBackgroundCss(layout: BookLayout) {
  if (layout.pagePattern === "blank") return "";
  const color = layout.pagePatternColor;
  const step = `${layout.pagePatternSpacing}in`;
  if (layout.pagePattern === "ruled") {
    return `background-image:repeating-linear-gradient(to bottom,transparent 0,transparent calc(${step} - 1px),${color} calc(${step} - 1px),${color} ${step});background-size:100% ${step};`;
  }
  if (layout.pagePattern === "dotted") {
    return `background-image:radial-gradient(circle,${color} 1px,transparent 1.2px);background-size:${step} ${step};background-position:calc(${step} * 0.5) calc(${step} * 0.5);`;
  }
  if (layout.pagePattern === "grid") {
    return `background-image:repeating-linear-gradient(to bottom,transparent 0,transparent calc(${step} - 1px),${color} calc(${step} - 1px),${color} ${step}),repeating-linear-gradient(to right,transparent 0,transparent calc(${step} - 1px),${color} calc(${step} - 1px),${color} ${step});background-size:${step} ${step};`;
  }
  return `background-image:repeating-linear-gradient(to right,transparent 0,transparent calc(14.2857% - 1px),${color} calc(14.2857% - 1px),${color} 14.2857%);background-size:14.2857% 100%;`;
}

export function layoutForBook(book: Book) {
  const typographyFallback = Object.fromEntries((Object.keys(DEFAULT_BOOK_TYPOGRAPHY) as BookTextRole[]).map((role) => [role, {
    ...DEFAULT_BOOK_TYPOGRAPHY[role],
    fontFamily: book.font_family,
    ...(role === "paragraph" || role === "quote" ? { fontSize: book.font_size, lineHeight: book.line_height } : {}),
  }])) as BookTypography;
  const margin = Number.isFinite(book.margin) ? Math.min(3, Math.max(0.2, book.margin)) : 1;
  const marginsFallback: BookPageMargins = { top: margin, right: margin, bottom: margin, left: margin };
  return parseBookLayout(book.layout_json, typographyFallback, marginsFallback);
}

export interface BookSectionPageMaster {
  id: string;
  label: string;
  description: string;
  layout: Pick<BookLayout, "pageColor" | "accentColor" | "pagePattern" | "pageMargins" | "pageComposition" | "freeMargins">
    & Partial<Pick<BookLayout, "baselineGrid" | "pagePatternColor" | "pagePatternSpacing" | "header" | "footer" | "pageNumbering">>;
}

export const SECTION_PAGE_MASTERS: BookSectionPageMaster[] = [
  {
    id: "feature",
    label: "Feature opener",
    description: "Generous outer margins and warm paper for the feature well.",
    layout: { pageColor: "#fffdf8", accentColor: "#b04a31", pagePattern: "blank", pageMargins: { top: 0.7, right: 0.6, bottom: 0.75, left: 0.8 }, pageComposition: "single", freeMargins: false },
  },
  {
    id: "photo-essay",
    label: "Photo essay",
    description: "Visual-first paper with generous bleed room for artwork and captions.",
    layout: { pageColor: "#f7f4ee", accentColor: "#6f7f6d", pagePattern: "blank", pageMargins: { top: 0.45, right: 0.45, bottom: 0.55, left: 0.45 }, pageComposition: "single", freeMargins: true },
  },
  {
    id: "opening-spread",
    label: "Opening spread",
    description: "A facing-page opener reserved as one visual unit in the page map.",
    layout: { pageColor: "#fffdf8", accentColor: "#b04a31", pagePattern: "blank", pageMargins: { top: 0.5, right: 0.45, bottom: 0.6, left: 0.45 }, pageComposition: "opening-spread", freeMargins: true },
  },
  {
    id: "department",
    label: "Department",
    description: "A tinted page with tighter margins for recurring front-of-book sections.",
    layout: { pageColor: "#f3eadc", accentColor: "#356b5b", pagePattern: "blank", pageMargins: { top: 0.55, right: 0.55, bottom: 0.6, left: 0.6 }, pageComposition: "single", freeMargins: false },
  },
  {
    id: "recipe",
    label: "Recipe card",
    description: "Warm, structured paper with a quiet rule for ingredients and method.",
    layout: { pageColor: "#fffaf3", accentColor: "#b04a31", pagePattern: "ruled", pagePatternColor: "#e3d4c5", pagePatternSpacing: 0.34, pageMargins: { top: 0.55, right: 0.65, bottom: 0.7, left: 0.65 }, pageComposition: "single", freeMargins: false },
  },
  {
    id: "cover",
    label: "Cover",
    description: "Full-bleed artboard with a narrow safety margin for the cover.",
    layout: {
      pageColor: "#ffffff",
      accentColor: "#b04a31",
      pagePattern: "blank",
      pageMargins: { top: 0.35, right: 0.35, bottom: 0.35, left: 0.35 },
      pageComposition: "single",
      freeMargins: true,
      header: { left: "", center: "", right: "" },
      footer: { left: "", center: "", right: "" },
      pageNumbering: { ...DEFAULT_BOOK_LAYOUT.pageNumbering, enabled: false },
    },
  },
  {
    id: "contents",
    label: "Contents",
    description: "A crisp white page with room for the issue map and editor's picks.",
    layout: { pageColor: "#ffffff", accentColor: "#a56b3e", pagePattern: "blank", pageMargins: { top: 0.55, right: 0.6, bottom: 0.65, left: 0.6 }, pageComposition: "single", freeMargins: false },
  },
  {
    id: "full-bleed",
    label: "Full bleed",
    description: "Artwork can reach every edge. Use text frames with care.",
    layout: { pageColor: "#22201d", accentColor: "#d5b58a", pagePattern: "blank", pageMargins: { top: 0.2, right: 0.2, bottom: 0.2, left: 0.2 }, pageComposition: "single", freeMargins: true },
  },
  {
    id: "advertisement",
    label: "Advertisement",
    description: "Chrome-free full-bleed page for a single campaign or notice.",
    layout: {
      pageColor: "#22201d",
      accentColor: "#d5b58a",
      pagePattern: "blank",
      pageMargins: { top: 0.25, right: 0.25, bottom: 0.25, left: 0.25 },
      pageComposition: "single",
      freeMargins: true,
      header: { left: "", center: "", right: "" },
      footer: { left: "", center: "", right: "" },
      pageNumbering: { ...DEFAULT_BOOK_LAYOUT.pageNumbering, enabled: false },
    },
  },
  {
    id: "colophon",
    label: "Colophon",
    description: "A quiet closing page with generous margins and warm stock.",
    layout: { pageColor: "#fffaf3", accentColor: "#a56b3e", pagePattern: "blank", pageMargins: { top: 0.9, right: 0.8, bottom: 0.9, left: 0.8 }, pageComposition: "single", freeMargins: false },
  },
];

export function suggestedSectionPageMaster(kind: string) {
  if (kind === "cover") return "cover";
  if (kind === "contents_page") return "contents";
  if (kind === "photo_essay") return "photo-essay";
  if (kind === "recipe") return "recipe";
  if (kind === "advertisement") return "advertisement";
  if (kind === "feature" || kind === "interview" || kind === "profile") return "feature";
  if (kind === "department" || kind === "column" || kind === "review" || kind === "listing" || kind === "editorial") return "department";
  if (kind === "colophon") return "colophon";
  return null;
}

type JsonRecord = Record<string, unknown>;

function isJsonRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mergeLayoutObjects(base: JsonRecord, override: JsonRecord): JsonRecord {
  const merged: JsonRecord = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined) continue;
    const current = merged[key];
    merged[key] = isJsonRecord(current) && isJsonRecord(value) ? mergeLayoutObjects(current, value) : value;
  }
  return merged;
}

function diffLayoutObjects(base: JsonRecord, next: JsonRecord): JsonRecord {
  const diff: JsonRecord = {};
  for (const [key, value] of Object.entries(next)) {
    const current = base[key];
    if (isJsonRecord(current) && isJsonRecord(value)) {
      const nested = diffLayoutObjects(current, value);
      if (Object.keys(nested).length > 0) diff[key] = nested;
    } else if (JSON.stringify(current) !== JSON.stringify(value)) {
      diff[key] = value;
    }
  }
  return diff;
}

function parseLayoutObject(value?: string): JsonRecord {
  try {
    const parsed = value ? JSON.parse(value) : {};
    return isJsonRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/** Read a section title's saved vertical placement without changing page layout. */
export function sectionTitlePositionY(layoutJson?: string): number | undefined {
  const value = parseLayoutObject(layoutJson).titlePositionY;
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.min(160, Math.max(0, value));
}

/** Store the section title placement beside, and independently from, page styles. */
export function setSectionTitlePositionY(layoutJson: string | undefined, position?: number): string {
  const value = parseLayoutObject(layoutJson);
  if (position === undefined || !Number.isFinite(position)) delete value.titlePositionY;
  else value.titlePositionY = Math.min(160, Math.max(0, position));
  return JSON.stringify(value);
}

export interface SectionTitleFrame { x: number; width: number; height?: number }

/** Per-section editing frame; dimensions use percentages of the page content width. */
export function sectionTitleFrame(layoutJson?: string): SectionTitleFrame {
  const value = parseLayoutObject(layoutJson).titleFrame as Partial<SectionTitleFrame> | undefined;
  const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
  const x = finite(value?.x) ? Math.max(0, Math.min(80, value.x)) : 0;
  const width = finite(value?.width) ? Math.max(20, Math.min(100 - x, value.width)) : 100 - x;
  const height = finite(value?.height) ? Math.max(4, Math.min(400, value.height)) : undefined;
  return { x, width, ...(height === undefined ? {} : { height }) };
}

export function setSectionTitleFrame(layoutJson: string | undefined, frame: SectionTitleFrame): string {
  const value = parseLayoutObject(layoutJson);
  value.titleFrame = sectionTitleFrame(JSON.stringify({ titleFrame: frame }));
  return JSON.stringify(value);
}

/** Changing a page master must preserve the section's independent title geometry. */
export function preserveSectionTitleGeometry(layoutJson: string, source?: string): string {
  const value = parseLayoutObject(layoutJson), previous = parseLayoutObject(source);
  if (previous.titlePositionY !== undefined) value.titlePositionY = sectionTitlePositionY(source);
  if (previous.titleFrame !== undefined) value.titleFrame = sectionTitleFrame(source);
  return JSON.stringify(value);
}

export function hasSectionLayoutOverride(layoutJson?: string) {
  return Object.keys(parseLayoutObject(layoutJson)).length > 0;
}

const SECTION_PAGE_LAYOUT_KEYS = new Set([
  "header", "footer", "pageNumbering", "pageColor", "accentColor", "pagePattern",
  "pagePatternColor", "pagePatternSpacing", "pageComposition", "baselineGrid", "freeMargins", "pageMargins",
]);

/** Page-master changes only; title placement and chapter presentation are separate section metadata. */
export function hasSectionPageLayoutOverride(layoutJson?: string) {
  return Object.keys(parseLayoutObject(layoutJson)).some((key) => SECTION_PAGE_LAYOUT_KEYS.has(key));
}

export function layoutForChapter(book: Book, chapter?: Pick<Chapter, "layout_json"> | null) {
  const base = layoutForBook(book);
  const override = parseLayoutObject(chapter?.layout_json);
  if (Object.keys(override).length === 0) return base;
  const merged = mergeLayoutObjects(JSON.parse(serializeBookLayout(base)) as JsonRecord, override);
  return parseBookLayout(JSON.stringify(merged), base.typography, base.pageMargins);
}

/**
 * Stores only the fields that differ from the book layout, so a section keeps
 * inheriting global typography and publication settings until it overrides them.
 */
export function sectionLayoutOverrideJson(bookLayout: BookLayout, sectionLayout: BookLayout) {
  const base = JSON.parse(serializeBookLayout(bookLayout)) as JsonRecord;
  const next = JSON.parse(serializeBookLayout(sectionLayout)) as JsonRecord;
  return JSON.stringify(diffLayoutObjects(base, next));
}

export function sectionPageMasterLayout(bookLayout: BookLayout, masterId: string) {
  const master = SECTION_PAGE_MASTERS.find((item) => item.id === masterId);
  if (!master) return bookLayout;
  const merged = mergeLayoutObjects(
    JSON.parse(serializeBookLayout(bookLayout)) as JsonRecord,
    master.layout as unknown as JsonRecord,
  ) as unknown as BookLayout;
  return parseBookLayout(JSON.stringify(merged), bookLayout.typography, bookLayout.pageMargins);
}

export function pageRuleFor(layout: BookLayout, key: string): BookPageNumberRule {
  const numbering = layout.pageNumbering;
  if (numbering.rules[key]) return numbering.rules[key];
  if (numbering.mode === "multiple") {
    const group = key.startsWith("closing") ? "back" : key.startsWith("story") ? "story" : "front";
    const sequence = numbering.sequences[group];
    return { ...sequence, enabled: numbering.enabled && sequence.enabled };
  }
  return numbering.rules[key] ?? {
    enabled: numbering.enabled,
    style: numbering.style,
    start: numbering.start,
    customFormat: numbering.customFormat,
  };
}

export function pageNumberForSection(layout: BookLayout, key: string, section: BookPageStartSection, ordinal: number) {
  const hasOverride = Boolean(layout.pageNumbering.rules[key]);
  const order: Record<BookPageStartSection, number> = { opening: 0, contents: 1, story: 2, closing: 3 };
  if (layout.pageNumbering.mode !== "multiple" && !hasOverride && order[section] < order[layout.pageNumbering.startSection]) return null;
  const rule = pageRuleFor(layout, key);
  if (!rule.enabled) return null;
  return pageNumberText(rule.start + Math.max(0, ordinal), rule.style, rule.customFormat);
}

export function pageNumberText(value: number, style: BookPageNumberStyle, customFormat: string) {
  const safeValue = Math.max(1, Math.round(value));
  if (style === "arabic") return String(safeValue);
  if (style === "custom") return customFormat.replace(/\{n\}/g, String(safeValue));
  let remainder = safeValue;
  const numerals = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]] as const;
  let roman = "";
  for (const [unit, numeral] of numerals) {
    while (remainder >= unit) {
      roman += numeral;
      remainder -= unit;
    }
  }
  return style === "roman-lower" ? roman.toLocaleLowerCase() : roman;
}

export function layoutSectionKey(kind: "opening" | "contents" | "story" | "closing", id?: number) {
  return id === undefined ? kind : `${kind}:${id}`;
}

export function layoutTokenText(value: string, book: Book, section: string, pageNumber: string, publication: BookPublication = DEFAULT_BOOK_LAYOUT.publication) {
  const issueLine = [publication.volume ? `Volume ${publication.volume}` : "", publication.issue ? `Issue ${publication.issue}` : ""].filter(Boolean).join(" · ");
  return value
    .replace(/\{\{title\}\}/gi, book.title || "Untitled manuscript")
    .replace(/\{\{author\}\}/gi, book.author || "")
    .replace(/\{\{section\}\}/gi, section)
    .replace(/\{\{page\}\}/gi, pageNumber)
    .replace(/\{\{volume\}\}/gi, publication.volume)
    .replace(/\{\{issue\}\}/gi, publication.issue)
    .replace(/\{\{season\}\}/gi, publication.season)
    .replace(/\{\{year\}\}/gi, publication.year)
    .replace(/\{\{issueLine\}\}/gi, issueLine);
}
