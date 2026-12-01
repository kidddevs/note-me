import { Fragment, useEffect, useState, type ReactNode } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Baseline,
  BookOpen,
  Check,
  BringToFront,
  CaseUpper,
  ChevronRight,
  Code2,
  Columns3,
  Copy,
  FileText,
  Frame,
  ImagePlus,
  LayoutTemplate,
  Link2,
  List,
  ListOrdered,
  Minus,
  Move,
  PaintBucket,
  Palette,
  Plus,
  Quote,
  Rows3,
  SendToBack,
  Layers,
  SlidersHorizontal,
  Sparkles,
  Strikethrough,
  Table2,
  Trash2,
  Type,
  Underline,
  X,
} from "lucide-react";
import { DEFAULT_BOOK_TYPOGRAPHY, DROP_CAP_LINE_OPTIONS, SECTION_PAGE_MASTERS, hasEditorialStyles, mergeEditorialStyles, pageRuleFor, suggestedSectionPageMaster, type BookBulletType, type BookGrepStyle, type BookLayout, type BookNestedStyle, type BookParagraphStyle, type BookRuleStyle, type BookTextAlign, type BookTextCase, type BookTextRole, type BookTextStyle } from "../lib/bookLayout";
import {
  addTableColumn,
  addTableRow,
  calloutBlockText,
  canvasTextSource,
  chartBlockText,
  CHART_PALETTE_NAMES,
  defaultChartData,
  DEFAULT_RICH_PRESENTATION,
  fontCss,
  imageMarkdown,
  imageFrameAspectRatio,
  PAGE_NUMBER_STYLE_OPTIONS,
  objectValue,
  richJsonLine,
  richPresentationFromValue,
  richPresentationLeft,
  splitTableCells,
  tableBlockText,
  tableSeparator,
  updateTableCell,
  removeTableColumn,
  removeTableRow,
  type ChartData,
  type ChartKind,
  type ChartPalette,
  type EditorContext,
  type ImagePresentation,
  type RichAlign,
  type RichPresentation,
  type TableAlign,
} from "../lib/bookPublishing";
import { cloneParagraphStyle, styleColor, styleFromRole, uniqueStyleId } from "../lib/bookStyles";
import { measurementRange, measurementText, measurementToInches, measurementUnitShort, measurementValue } from "../lib/measurements";
import { useTheme } from "../store/theme";
import { CoverImageFocus } from "./CoverImageFocus";
import { SaveStudioImageButton } from "./BookImageLibrary";
import { PagePatternPicker } from "./PagePatternPicker";
import { StudioArrangeControls } from "./StudioArrangeControls";
import { FontPicker } from "./FontPicker";
import type { StudioAlign, StudioArrangeReference, StudioAxis, StudioSpacing } from "../lib/studioGeometry";

function InspectorSection({ icon, title, summary, children, defaultOpen = false }: { icon: ReactNode; title: string; summary?: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`design-section ${open ? "open" : ""}`}>
      <button className="design-section-head" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span className="design-section-icon">{icon}</span>
        <span className="design-section-title"><strong>{title}</strong>{summary && <small>{summary}</small>}</span>
        <ChevronRight size={13} />
      </button>
      {open && <div className="design-section-body">{children}</div>}
    </section>
  );
}

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={`design-field ${wide ? "wide" : ""}`}><span>{label}</span>{children}</label>;
}

function NumberField({ value, onChange, min, max, step = 1, suffix }: { value: number; onChange: (value: number) => void; min: number; max: number; step?: number; suffix?: string }) {
  return <span className="design-number"><input type="number" min={min} max={max} step={step} value={Number.isFinite(value) ? value : 0} onChange={(event) => onChange(Math.min(max, Math.max(min, Number(event.target.value) || 0)))} />{suffix && <small>{suffix}</small>}</span>;
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return <label className="design-toggle"><span>{label}</span><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /></label>;
}

const CHARACTER_STYLE_PRESETS = [
  { id: "emphasis", label: "Emphasis", description: "Italic voice", sample: "Aa", prefix: "*", suffix: "*" },
  { id: "strong", label: "Strong", description: "Bold emphasis", sample: "Aa", prefix: "**", suffix: "**" },
  { id: "underline", label: "Underline", description: "Editorial underline", sample: "Aa", prefix: "++", suffix: "++" },
  { id: "strike", label: "Strike", description: "Visible revision", sample: "Aa", prefix: "~~", suffix: "~~" },
  { id: "code", label: "Inline code", description: "Technical detail", sample: "<> ", prefix: "`", suffix: "`" },
] as const;

function ColorField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const resolved = value === "accent" ? "#a56b3e" : value.startsWith("#") ? value : "#2b2621";
  return (
    <span className="design-color">
      <input type="color" value={resolved} onChange={(event) => onChange(event.target.value)} aria-label="Custom color" />
      <button className={value === "inherit" ? "active" : ""} onClick={() => onChange("inherit")} title="Use the inherited text color">Auto</button>
      <button className={value === "accent" ? "active" : ""} onClick={() => onChange("accent")} title="Use the book accent">Accent</button>
      <input className="design-color-hex" value={value} onChange={(event) => onChange(event.target.value)} aria-label="Color value" />
    </span>
  );
}

function AlignmentButtons({ value, onChange }: { value: BookTextAlign; onChange: (value: BookTextAlign) => void }) {
  const options: { value: BookTextAlign; label: string; icon: ReactNode }[] = [
    { value: "left", label: "Align left", icon: <AlignLeft size={14} /> },
    { value: "center", label: "Align center", icon: <AlignCenter size={14} /> },
    { value: "right", label: "Align right", icon: <AlignRight size={14} /> },
    { value: "justify", label: "Justify", icon: <AlignJustify size={14} /> },
  ];
  return <div className="design-segment" role="group" aria-label="Alignment">{options.map((option) => <button key={option.value} className={value === option.value ? "active" : ""} onClick={() => onChange(option.value)} title={option.label} aria-label={option.label} aria-pressed={value === option.value}>{option.icon}</button>)}</div>;
}

function PlacementButtons({ value, onChange }: { value: RichAlign; onChange: (value: RichAlign) => void }) {
  return <div className="design-segment" role="group" aria-label="Placement">{(["left", "center", "right"] as const).map((align) => <button key={align} className={value === align ? "active" : ""} onClick={() => onChange(align)} aria-label={`Place ${align}`} title={`Place ${align}`}><span className="design-letter">{align[0].toUpperCase()}</span></button>)}</div>;
}

function RuleControls({ title, rule, onChange }: { title: string; rule: BookTextStyle["ruleAbove"]; onChange: (patch: Partial<BookTextStyle["ruleAbove"]>) => void }) {
  return <div className="design-subgroup">
    <div className="design-subgroup-head"><strong>{title}</strong><Toggle checked={rule.enabled} onChange={(enabled) => onChange({ enabled })} label={rule.enabled ? "On" : "Off"} /></div>
    {rule.enabled && <div className="design-grid">
      <Field label="Weight"><NumberField value={rule.width} min={0} max={8} step={0.25} onChange={(width) => onChange({ width })} suffix="px" /></Field>
      <Field label="Style"><select value={rule.style} onChange={(event) => onChange({ style: event.target.value as BookRuleStyle })}><option value="solid">Solid</option><option value="dashed">Dashed</option><option value="dotted">Dotted</option><option value="double">Double</option></select></Field>
      <Field label="Offset"><NumberField value={rule.offset} min={0} max={3} step={0.1} onChange={(offset) => onChange({ offset })} suffix="em" /></Field>
      <Field label="Color"><ColorField value={rule.color} onChange={(color) => onChange({ color })} /></Field>
    </div>}
  </div>;
}

function TextStyleEditor({ style, preset, role, showInlineFormatting, onPatch, onInlineFormat, onConvertRole, onDelete, onDuplicate }: { style: BookTextStyle; preset: BookParagraphStyle | null; role?: BookTextRole; showInlineFormatting?: boolean; onPatch: (patch: Partial<BookTextStyle>) => void; onInlineFormat?: (prefix: string, suffix?: string) => void; onConvertRole?: (level: number) => void; onDelete?: () => void; onDuplicate?: () => void }) {
  const headingLevel = role?.startsWith("heading") ? Number(role.slice(-1)) : role === "paragraph" ? 0 : null;
  return <div className="design-editor">
    <div className={`design-editing-badge ${preset ? "preset" : ""}`}>
      <Palette size={13} />
      <span>{preset ? <>Editing paragraph style <strong>{preset.name}</strong></> : <>Editing base role style</>}</span>
      {preset && <div className="design-editing-actions"><button onClick={onDuplicate} title="Duplicate style"><Copy size={12} /></button><button className="danger" onClick={onDelete} title="Delete style"><Trash2 size={12} /></button></div>}
    </div>
    {(showInlineFormatting || headingLevel !== null) && <div className="design-inline-format" role="toolbar" aria-label="Text formatting" onMouseDown={(event) => event.preventDefault()}>
      {showInlineFormatting && <>
        <button onClick={() => onInlineFormat?.("**", "**")} title="Bold (⌘B)" aria-label="Bold"><strong>B</strong></button>
        <button onClick={() => onInlineFormat?.("*", "*")} title="Italic (⌘I)" aria-label="Italic"><em>I</em></button>
        <button onClick={() => onInlineFormat?.("++", "++")} title="Underline (⌘U)" aria-label="Underline"><Underline size={13} /></button>
        <button onClick={() => onInlineFormat?.("~~", "~~")} title="Strikethrough" aria-label="Strikethrough"><Strikethrough size={13} /></button>
        <span className="design-inline-format-sep" aria-hidden="true" />
        <button onClick={() => onInlineFormat?.("[", "](url)")} title="Link" aria-label="Link"><Link2 size={13} /></button>
        <button onClick={() => onInlineFormat?.("> ")} title="Block quote" aria-label="Block quote"><Quote size={13} /></button>
        <button onClick={() => onInlineFormat?.("- ")} title="Bulleted list" aria-label="Bulleted list"><List size={13} /></button>
        <button onClick={() => onInlineFormat?.("1. ")} title="Numbered list" aria-label="Numbered list"><ListOrdered size={13} /></button>
        <button onClick={() => onInlineFormat?.("`", "`")} title="Inline code" aria-label="Inline code"><Code2 size={13} /></button>
      </>}
      {headingLevel !== null && onConvertRole && <label className="design-inline-role"><span>Role</span><select value={headingLevel} onChange={(event) => onConvertRole(Number(event.target.value))} aria-label="Text role"><option value={0}>Body</option>{[1, 2, 3, 4, 5, 6].map((level) => <option key={level} value={level}>Heading {level}</option>)}</select></label>}
    </div>}
    <InspectorSection icon={<Type size={14} />} title="Character" summary="Font, size, color, case" defaultOpen>
      <div className="design-grid">
        <Field label="Font" wide><FontPicker value={style.fontFamily} onChange={(fontFamily) => onPatch({ fontFamily })} customPlaceholder="e.g. Baskerville, Georgia, serif" /></Field>
        <Field label="Size"><NumberField value={style.fontSize} min={6} max={96} step={0.5} onChange={(fontSize) => onPatch({ fontSize })} suffix="pt" /></Field>
        <Field label="Weight"><select value={style.fontWeight} onChange={(event) => onPatch({ fontWeight: Number(event.target.value) })}><option value={300}>Light</option><option value={400}>Regular</option><option value={500}>Medium</option><option value={600}>Semibold</option><option value={700}>Bold</option><option value={800}>Heavy</option></select></Field>
        <Field label="Leading"><NumberField value={style.lineHeight} min={0.8} max={3} step={0.05} onChange={(lineHeight) => onPatch({ lineHeight })} /></Field>
        <Field label="Tracking"><NumberField value={style.letterSpacing} min={-0.2} max={1} step={0.01} onChange={(letterSpacing) => onPatch({ letterSpacing })} suffix="em" /></Field>
        <Field label="Case"><select value={style.textCase} onChange={(event) => onPatch({ textCase: event.target.value as BookTextCase })}><option value="none">None</option><option value="uppercase">Uppercase</option><option value="lowercase">Lowercase</option><option value="small-caps">Small caps</option></select></Field>
        <Field label="Figures"><select value={style.figureStyle} onChange={(event) => onPatch({ figureStyle: event.target.value as BookTextStyle["figureStyle"] })}><option value="normal">Default</option><option value="lining">Lining</option><option value="oldstyle">Oldstyle</option><option value="tabular">Tabular</option></select></Field>
        <Field label="Ligatures"><select value={style.ligatures} onChange={(event) => onPatch({ ligatures: event.target.value as BookTextStyle["ligatures"] })}><option value="normal">On</option><option value="none">Off</option></select></Field>
        <Field label="Color" wide><ColorField value={style.color} onChange={(color) => onPatch({ color })} /></Field>
      </div>
      <div className="design-inline-row">
        <Toggle checked={style.fontStyle === "italic"} onChange={(checked) => onPatch({ fontStyle: checked ? "italic" : "normal" })} label="Italic" />
        <Toggle checked={style.underline} onChange={(underline) => onPatch({ underline })} label="Underline" />
        <Toggle checked={style.strikethrough} onChange={(strikethrough) => onPatch({ strikethrough })} label="Strike" />
        <Toggle checked={style.hangingPunctuation} onChange={(hangingPunctuation) => onPatch({ hangingPunctuation })} label="Hanging punctuation" />
      </div>
      <div className="design-icon-row">
        <span className="design-mini-label">Alignment</span>
        <AlignmentButtons value={style.textAlign} onChange={(textAlign) => onPatch({ textAlign })} />
        <span className="design-mini-label"><Underline size={12} /> <Strikethrough size={12} /> <CaseUpper size={12} /></span>
      </div>
    </InspectorSection>

    {showInlineFormatting && onInlineFormat && <InspectorSection icon={<Type size={14} />} title="Character styles" summary="Portable inline emphasis">
      <div className="design-character-style-grid" role="toolbar" aria-label="Character styles" onMouseDown={(event) => event.preventDefault()}>
        {CHARACTER_STYLE_PRESETS.map((preset) => <button key={preset.id} type="button" className={`design-character-style ${preset.id}`} onClick={() => onInlineFormat(preset.prefix, preset.suffix)} title={`${preset.label}: ${preset.description}`}>
          <span className="design-character-style-sample">{preset.sample}</span>
          <span><strong>{preset.label}</strong><small>{preset.description}</small></span>
        </button>)}
      </div>
      <p className="design-help">Select text inside the canvas before applying a character style. The result stays portable Markdown and travels into HTML, EPUB, and Word.</p>
    </InspectorSection>}

    <InspectorSection icon={<AlignJustify size={14} />} title="Paragraph" summary="Indents, spacing, hyphenation, tabs">
      <div className="design-grid">
        <Field label="First line"><NumberField value={style.firstLineIndent} min={-2} max={8} step={0.1} onChange={(firstLineIndent) => onPatch({ firstLineIndent })} suffix="em" /></Field>
        <Field label="Left indent"><NumberField value={style.leftIndent} min={0} max={8} step={0.1} onChange={(leftIndent) => onPatch({ leftIndent })} suffix="em" /></Field>
        <Field label="Right indent"><NumberField value={style.rightIndent} min={0} max={8} step={0.1} onChange={(rightIndent) => onPatch({ rightIndent })} suffix="em" /></Field>
        <Field label="Space before"><NumberField value={style.spaceBefore} min={0} max={4} step={0.05} onChange={(spaceBefore) => onPatch({ spaceBefore })} suffix="em" /></Field>
        <Field label="Space after"><NumberField value={style.spaceAfter} min={0} max={4} step={0.05} onChange={(spaceAfter) => onPatch({ spaceAfter })} suffix="em" /></Field>
        <Field label="Tab stops"><input value={style.tabs.map((tab) => tab.position).join(", ")} onChange={(event) => onPatch({ tabs: event.target.value.split(",").map((value) => Number(value.trim())).filter((value) => Number.isFinite(value) && value > 0).slice(0, 12).map((position) => ({ position, align: "left" as const })) })} placeholder="1.5, 3.25" /></Field>
      </div>
      <div className="design-inline-row">
        <Toggle checked={style.hyphenation} onChange={(hyphenation) => onPatch({ hyphenation })} label="Hyphenation" />
        <Toggle checked={style.keepWithNext} onChange={(keepWithNext) => onPatch({ keepWithNext })} label="Keep with next" />
        <Toggle checked={style.keepLines} onChange={(keepLines) => onPatch({ keepLines })} label="Keep lines" />
      </div>
      <div className="design-grid">
        <Field label="Last line"><select value={style.lastLineAlign} onChange={(event) => onPatch({ lastLineAlign: event.target.value as BookTextStyle["lastLineAlign"] })}><option value="auto">Automatic</option><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></Field>
        <Field label="Widows"><NumberField value={style.widows} min={0} max={5} onChange={(widows) => onPatch({ widows })} /></Field>
        <Field label="Orphans"><NumberField value={style.orphans} min={0} max={5} onChange={(orphans) => onPatch({ orphans })} /></Field>
        {role !== "title" && <>
          <Field label="Columns"><NumberField value={style.columns} min={1} max={4} onChange={(columns) => onPatch({ columns })} /></Field>
          <Field label="Column gap"><NumberField value={style.columnGap} min={0} max={4} step={0.1} onChange={(columnGap) => onPatch({ columnGap })} suffix="em" /></Field>
        </>}
      </div>
      <div className="design-inline-row">
        <Toggle checked={style.breakBefore} onChange={(breakBefore) => onPatch({ breakBefore })} label="Break before" />
        <Toggle checked={style.breakAfter} onChange={(breakAfter) => onPatch({ breakAfter })} label="Break after" />
      </div>
      {role !== "title" && <>
        {style.columns > 1 && <p className="design-help">Columns fill the frame height set in Frame &amp; position. Select the frame to see its column guides.</p>}
        <div className="design-subgroup">
          <div className="design-subgroup-head"><strong>Drop cap</strong><Toggle checked={style.dropCap} onChange={(dropCap) => onPatch({ dropCap })} label={style.dropCap ? "On" : "Off"} /></div>
          {style.dropCap && <div className="design-grid">
            <Field label="Lines"><select value={style.dropCapLines} onChange={(event) => onPatch({ dropCapLines: Number(event.target.value) })} aria-label="Drop cap line count">{DROP_CAP_LINE_OPTIONS.map((lines) => <option key={lines} value={lines}>{lines} lines</option>)}</select></Field>
            <Field label="Gap"><NumberField value={style.dropCapGap} min={0} max={1} step={0.05} onChange={(dropCapGap) => onPatch({ dropCapGap })} suffix="em" /></Field>
            <Field label="Font" wide><FontPicker value={style.dropCapFontFamily} onChange={(dropCapFontFamily) => onPatch({ dropCapFontFamily })} customPlaceholder="e.g. Baskerville, Georgia, serif" /></Field>
            <Field label="Color" wide><ColorField value={style.dropCapColor} onChange={(dropCapColor) => onPatch({ dropCapColor })} /></Field>
          </div>}
        </div>
        <div className="design-subgroup">
          <div className="design-subgroup-head"><strong>Nested opening</strong><select className="design-mini-select" value={style.nestedStyle} onChange={(event) => onPatch({ nestedStyle: event.target.value as BookNestedStyle })}><option value="none">None</option><option value="small-caps">Small caps</option><option value="bold">Bold</option><option value="italic">Italic</option><option value="accent">Accent</option></select></div>
          {style.nestedStyle !== "none" && <div className="design-grid">
            <Field label="Words"><NumberField value={style.nestedWords} min={1} max={12} onChange={(nestedWords) => onPatch({ nestedWords })} /></Field>
            <Field label="Font"><FontPicker value={style.nestedFontFamily} onChange={(nestedFontFamily) => onPatch({ nestedFontFamily })} customPlaceholder="e.g. Baskerville, Georgia, serif" /></Field>
            <Field label="Color" wide><ColorField value={style.nestedColor} onChange={(nestedColor) => onPatch({ nestedColor })} /></Field>
          </div>}
        </div>
      </>}
    </InspectorSection>

    <InspectorSection icon={<Frame size={14} />} title="Rules & shading" summary="Paragraph rules, border, background">
      <RuleControls title="Rule above" rule={style.ruleAbove} onChange={(patch) => onPatch({ ruleAbove: { ...style.ruleAbove, ...patch } })} />
      <RuleControls title="Rule below" rule={style.ruleBelow} onChange={(patch) => onPatch({ ruleBelow: { ...style.ruleBelow, ...patch } })} />
      <div className="design-subgroup">
        <div className="design-subgroup-head"><strong>Paragraph border</strong><Toggle checked={style.border.enabled} onChange={(enabled) => onPatch({ border: { ...style.border, enabled } })} label={style.border.enabled ? "On" : "Off"} /></div>
        {style.border.enabled && <div className="design-grid">
          <Field label="Weight"><NumberField value={style.border.width} min={0} max={8} step={0.25} onChange={(width) => onPatch({ border: { ...style.border, width } })} suffix="px" /></Field>
          <Field label="Style"><select value={style.border.style} onChange={(event) => onPatch({ border: { ...style.border, style: event.target.value as BookRuleStyle } })}><option value="solid">Solid</option><option value="dashed">Dashed</option><option value="dotted">Dotted</option><option value="double">Double</option></select></Field>
          <Field label="Padding"><NumberField value={style.border.padding} min={0} max={4} step={0.1} onChange={(padding) => onPatch({ border: { ...style.border, padding } })} suffix="em" /></Field>
          <Field label="Radius"><NumberField value={style.border.radius} min={0} max={40} onChange={(radius) => onPatch({ border: { ...style.border, radius } })} suffix="px" /></Field>
          <Field label="Color" wide><ColorField value={style.border.color} onChange={(color) => onPatch({ border: { ...style.border, color } })} /></Field>
        </div>}
      </div>
      <div className="design-subgroup">
        <div className="design-subgroup-head"><strong>Paragraph shading</strong><Toggle checked={style.shading.enabled} onChange={(enabled) => onPatch({ shading: { ...style.shading, enabled } })} label={style.shading.enabled ? "On" : "Off"} /></div>
        {style.shading.enabled && <ColorField value={style.shading.color} onChange={(color) => onPatch({ shading: { ...style.shading, color } })} />}
      </div>
    </InspectorSection>

    {role !== "title" && <InspectorSection icon={<ListOrdered size={14} />} title="Bullets, numbering & GREP" summary="Markers, patterns, inline emphasis">
      <div className="design-subgroup">
        <div className="design-subgroup-head"><strong>Bullets & numbering</strong><Toggle checked={style.bullets.enabled} onChange={(enabled) => onPatch({ bullets: { ...style.bullets, enabled } })} label={style.bullets.enabled ? "On" : "Off"} /></div>
        {style.bullets.enabled && <div className="design-grid">
          <Field label="Type"><select value={style.bullets.type} onChange={(event) => onPatch({ bullets: { ...style.bullets, type: event.target.value as BookBulletType } })}><option value="bullet">Bullet</option><option value="number">Number</option></select></Field>
          <Field label="Marker"><input value={style.bullets.marker} onChange={(event) => onPatch({ bullets: { ...style.bullets, marker: event.target.value.slice(0, 4) } })} placeholder="•" /></Field>
          <Field label="Indent"><NumberField value={style.bullets.indent} min={0} max={8} step={0.1} onChange={(indent) => onPatch({ bullets: { ...style.bullets, indent } })} suffix="em" /></Field>
        </div>}
      </div>
      <div className="design-subgroup">
        <div className="design-subgroup-head"><strong>GREP style</strong><Toggle checked={style.grep.enabled} onChange={(enabled) => onPatch({ grep: { ...style.grep, enabled } })} label={style.grep.enabled ? "On" : "Off"} /></div>
        {style.grep.enabled && <div className="design-grid">
          <Field label="Pattern" wide><input value={style.grep.pattern} onChange={(event) => onPatch({ grep: { ...style.grep, pattern: event.target.value } })} placeholder="\\b[A-Z]{2,}\\b" /></Field>
          <Field label="Style"><select value={style.grep.style} onChange={(event) => onPatch({ grep: { ...style.grep, style: event.target.value as BookGrepStyle } })}><option value="none">None</option><option value="bold">Bold</option><option value="italic">Italic</option><option value="accent">Accent</option><option value="small-caps">Small caps</option></select></Field>
          <Field label="Color" wide><ColorField value={style.grep.color} onChange={(color) => onPatch({ grep: { ...style.grep, color } })} /></Field>
        </div>}
      </div>
    </InspectorSection>}
  </div>;
}

function StyleLibrary({ layout, context, onLayoutChange, onReplaceRange }: { layout: BookLayout; context: EditorContext; onLayoutChange: (change: (layout: BookLayout) => BookLayout) => void; onReplaceRange: (start: number, end: number, replacement: string, focusEditor?: boolean) => void }) {
  const role = context.role;
  const isText = Boolean(role && context.kind !== "none");
  const [browseOpen, setBrowseOpen] = useState(false);
  const activeId = context.kind === "title" ? layout.titleStyleId : context.presentation?.styleId;
  const activePreset = layout.paragraphStyles.find((style) => style.id === activeId) ?? null;

  const applyStyle = (styleId?: string) => {
    if (context.kind === "title") {
      onLayoutChange((current) => ({ ...current, titleStyleId: styleId ?? "" }));
      return;
    }
    if (!isText || !context.presentation) return;
    onReplaceRange(context.start, context.end, canvasTextSource(context.source, { ...context.presentation, styleId }));
  };
  const createStyle = () => {
    const base = activePreset ?? (role ? { id: "base", name: "Base", style: styleFromRole(layout, role) } : null);
    if (!base) return;
    const id = uniqueStyleId(layout, "custom-style");
    const preset = cloneParagraphStyle(base, id, "Untitled paragraph style");
    onLayoutChange((current) => ({ ...current, titleStyleId: context.kind === "title" ? id : current.titleStyleId, paragraphStyles: [...current.paragraphStyles, preset] }));
    if (context.kind !== "title") applyStyle(id);
  };
  const duplicateStyle = (preset: BookParagraphStyle) => {
    const id = uniqueStyleId(layout, `${preset.id}-copy`);
    const copy = cloneParagraphStyle(preset, id, `${preset.name} copy`);
    onLayoutChange((current) => ({ ...current, titleStyleId: context.kind === "title" ? id : current.titleStyleId, paragraphStyles: [...current.paragraphStyles, copy] }));
    if (context.kind !== "title") applyStyle(id);
  };
  const deleteStyle = (preset: BookParagraphStyle) => {
    if (activeId === preset.id && context.kind !== "title") applyStyle(undefined);
    onLayoutChange((current) => ({ ...current, titleStyleId: current.titleStyleId === preset.id ? "" : current.titleStyleId, paragraphStyles: current.paragraphStyles.filter((style) => style.id !== preset.id) }));
  };
  const renameStyle = (preset: BookParagraphStyle, name: string) => {
    onLayoutChange((current) => ({ ...current, paragraphStyles: current.paragraphStyles.map((style) => style.id === preset.id ? { ...style, name } : style) }));
  };

  return <InspectorSection icon={<Palette size={14} />} title="Paragraph style" summary={activePreset?.name ?? "Role default"} defaultOpen>
    {context.kind === "title" && <p className="design-help">Applies to titles throughout this book. Editing a preset updates every linked text block.</p>}
    <div className="design-style-picker">
      <label className="design-style-select">
        <Palette size={13} />
        <select value={activeId ?? ""} onChange={(event) => applyStyle(event.target.value || undefined)} disabled={!isText} aria-label="Paragraph style">
          <option value="">Role default</option>
          {layout.paragraphStyles.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
        </select>
      </label>
      <button className="design-add-style" onClick={createStyle} disabled={!role} title="Create a style from the current selection"><Plus size={13} /> New</button>
    </div>
    <div className="design-style-library-actions">
      <button className="design-browse-styles" onClick={() => setBrowseOpen((value) => !value)} aria-expanded={browseOpen}><Palette size={12} /> {browseOpen ? "Hide cards" : "Browse cards"}</button>
      {activePreset && <>
        <input key={activePreset.id} className="design-style-name" defaultValue={activePreset.name} onBlur={(event) => { const name = event.target.value.trim(); if (name && name !== activePreset.name) renameStyle(activePreset, name); }} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} aria-label="Style name" />
        <button onClick={() => duplicateStyle(activePreset)} title="Duplicate style"><Copy size={13} /></button>
        <button className="danger" onClick={() => deleteStyle(activePreset)} title="Delete style" disabled={layout.paragraphStyles.length <= 1}><Trash2 size={13} /></button>
      </>}
    </div>
    {browseOpen && <div className="design-style-list">
      <button className={`design-style-card ${!activeId ? "active" : ""}`} onClick={() => applyStyle(undefined)} disabled={!isText}>
        <span className="design-style-aa" style={{ fontFamily: fontCss(layout.typography[role ?? "paragraph"].fontFamily) }}>Aa</span>
        <span><strong>Role default</strong><small>{role ? `${layout.typography[role].fontSize}pt base style` : "No text selected"}</small></span>
      </button>
      {layout.paragraphStyles.map((preset) => {
        const sampleColor = styleColor(preset.style.color);
        return <button key={preset.id} className={`design-style-card ${activeId === preset.id ? "active" : ""}`} onClick={() => applyStyle(preset.id)} disabled={!isText}>
          <span className="design-style-aa" style={{ fontFamily: fontCss(preset.style.fontFamily), fontSize: `${Math.max(13, Math.min(22, preset.style.fontSize))}px`, fontWeight: preset.style.fontWeight, fontStyle: preset.style.fontStyle, color: sampleColor === "inherit" ? undefined : sampleColor }}>Aa</span>
          <span><strong>{preset.name}</strong><small>{preset.style.fontFamily} · {preset.style.fontSize}pt · {preset.style.textAlign}</small></span>
          {activeId === preset.id && <Check size={14} className="design-style-active-icon" aria-hidden="true" />}
        </button>;
      })}
    </div>}
  </InspectorSection>;
}

function FrameControls({ context, freeLayout, freeMargins, onReplaceRange }: { context: EditorContext; freeLayout: boolean; freeMargins: boolean; onReplaceRange: (start: number, end: number, replacement: string, focusEditor?: boolean) => void }) {
  const presentation = context.presentation ?? DEFAULT_RICH_PRESENTATION;
  const isText = context.kind === "paragraph" || context.kind === "heading" || context.kind === "quote";
  if (!isText) return null;
  const update = (patch: Partial<RichPresentation>) => onReplaceRange(context.start, context.end, canvasTextSource(context.source, { ...presentation, ...patch }));
  const left = richPresentationLeft(presentation);
  return <InspectorSection icon={<Move size={14} />} title="Frame & position" summary={`${Math.round(left)}% left · ${presentation.width}% wide`}>
    <div className="design-grid">
      <Field label="X position"><NumberField value={left} min={0} max={Math.max(0, 100 - presentation.width)} step={0.5} onChange={(x) => update({ x })} suffix="%" /></Field>
      <Field label="Y position"><NumberField value={presentation.y ?? 0} min={0} max={400} step={0.5} onChange={(y) => update({ y })} suffix="%" /></Field>
      <Field label="Width"><NumberField value={presentation.width} min={20} max={100} step={0.5} onChange={(width) => update({ width, x: Math.min(left, 100 - width) })} suffix="%" /></Field>
      <Field label="Height"><NumberField value={presentation.height ?? 0} min={0} max={400} step={0.5} onChange={(height) => update({ height: height || undefined })} suffix="%" /></Field>
      <Field label="Placement"><PlacementButtons value={presentation.align} onChange={(align) => update({ align, x: undefined })} /></Field>
    </div>
    <div className="design-inline-row">{freeMargins ? <Toggle checked={Boolean(presentation.bleed)} onChange={(bleed) => update({ bleed })} label="Full bleed" /> : <span className="design-help">Enable Free margins in Page appearance to bleed this frame.</span>}</div>
    <p className="design-help">Set a frame height to balance multi-column text; 0 keeps the frame automatic.</p>
    {!freeLayout && <p className="design-help">Enable Free layout in the canvas bar to place this frame vertically anywhere on the artboard.</p>}
    {freeLayout && <p className="design-help">Position is measured from the top-left of the safe content area. Y uses the page content width as its unit.</p>}
  </InspectorSection>;
}

function ImageInspector({ context, freeLayout, freeMargins, onReplaceRange, onReplaceImage, onReplaceArtwork }: { context: EditorContext; freeLayout: boolean; freeMargins: boolean; onReplaceRange: (start: number, end: number, replacement: string, focusEditor?: boolean) => void; onReplaceImage?: () => void; onReplaceArtwork?: () => void }) {
  const image = context.image;
  if (!image) return null;
  const presentation = image.presentation;
  const update = (patch: Partial<ImagePresentation>) => {
    const next = { ...presentation, ...patch };
    if (patch.bleed) { next.wrap = undefined; next.width = 100; next.x = undefined; next.align = "left"; }
    if (patch.wrap) { next.bleed = false; if (next.width >= 70) next.width = 45; }
    if (patch.align !== undefined && patch.x === undefined) next.x = undefined;
    if (next.x !== undefined) next.x = Math.max(0, Math.min(100 - next.width, next.x));
    onReplaceRange(context.start, context.end, `${image.indent}${imageMarkdown(image.alt, image.source, next)}`);
  };
  const updateAlt = (alt: string) => onReplaceRange(context.start, context.end, `${image.indent}${imageMarkdown(alt, image.source, presentation)}`);
  const left = richPresentationLeft({ width: presentation.width, align: presentation.align, x: presentation.x });
  return <div className="design-editor">
    <InspectorSection icon={<ImagePlus size={14} />} title="Artwork" summary="Crop, fit, wrap, effects" defaultOpen>
      <div className="design-inline-actions"><button onClick={onReplaceImage}><ImagePlus size={13} /> Replace file</button>{onReplaceArtwork && <button onClick={onReplaceArtwork}><Palette size={13} /> Replace artwork</button>}<span className="design-mini-label">{presentation.width}% × {presentation.height ?? "auto"}</span></div>
      <SaveStudioImageButton image={{ name: image.alt || "Manuscript artwork", src: image.source, alt: image.alt, credit: presentation.credit, license: presentation.license }} />
      <div className="design-image-focus"><CoverImageFocus src={image.source} fit={presentation.fit} focusX={presentation.focusX ?? 0.5} focusY={presentation.focusY ?? 0.5} aspectRatio={imageFrameAspectRatio(presentation) ?? 1.6} label="Page image crop focus" onChange={(focusX, focusY) => update({ focusX, focusY })} /></div>
      <div className="design-grid">
        <Field label="Horizontal focus"><NumberField value={Math.round((presentation.focusX ?? 0.5) * 100)} min={0} max={100} onChange={(value) => update({ focusX: value / 100 })} suffix="%" /></Field>
        <Field label="Vertical focus"><NumberField value={Math.round((presentation.focusY ?? 0.5) * 100)} min={0} max={100} onChange={(value) => update({ focusY: value / 100 })} suffix="%" /></Field>
        <Field label="Shape"><select value={presentation.aspect} onChange={(event) => update({ aspect: event.target.value as ImagePresentation["aspect"], ...(event.target.value === "auto" ? {} : { fit: "cover" as const }) })}><option value="auto">Original</option><option value="square">Square</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option><option value="wide">Wide</option></select></Field>
        <Field label="Crop fit"><select value={presentation.fit} onChange={(event) => update({ fit: event.target.value as ImagePresentation["fit"] })}><option value="contain">Fit inside</option><option value="cover">Fill frame</option></select></Field>
        <Field label="Width"><NumberField value={presentation.width} min={20} max={100} step={0.5} onChange={(width) => update({ width, ...(presentation.x !== undefined ? { x: Math.min(left, 100 - width) } : {}) })} suffix="%" /></Field>
        <Field label="Height"><NumberField value={presentation.height ?? 0} min={0} max={240} step={0.5} onChange={(height) => update({ height: height || undefined })} suffix="%" /></Field>
        <Field label="X position"><NumberField value={left} min={0} max={Math.max(0, 100 - presentation.width)} step={0.5} onChange={(x) => update({ x })} suffix="%" /></Field>
        <Field label="Y position"><NumberField value={presentation.y ?? 0} min={0} max={400} step={0.5} onChange={(y) => update({ y })} suffix="%" /></Field>
        <Field label="Corner radius"><NumberField value={presentation.cornerRadius ?? 0} min={0} max={120} step={1} onChange={(cornerRadius) => update({ cornerRadius: cornerRadius || undefined })} suffix="px" /></Field>
        <Field label="Opacity"><NumberField value={Math.round((presentation.opacity ?? 1) * 100)} min={5} max={100} step={1} onChange={(opacity) => update({ opacity: opacity / 100 })} suffix="%" /></Field>
        <Field label="Rotation"><NumberField value={presentation.rotation ?? 0} min={-180} max={180} step={1} onChange={(rotation) => update({ rotation: rotation || undefined })} suffix="°" /></Field>
        <Field label="Shadow"><select value={presentation.shadow ?? "none"} onChange={(event) => update({ shadow: event.target.value as ImagePresentation["shadow"] })}><option value="none">None</option><option value="soft">Soft</option><option value="medium">Medium</option><option value="strong">Strong</option></select></Field>
      </div>
      <div className="design-grid">
        <Field label="Border"><select value={presentation.borderStyle ?? "solid"} onChange={(event) => update({ borderStyle: event.target.value as ImagePresentation["borderStyle"] })}><option value="solid">Solid</option><option value="dashed">Dashed</option><option value="dotted">Dotted</option></select></Field>
        <Field label="Border width"><NumberField value={presentation.borderWidth ?? 0} min={0} max={20} step={0.5} onChange={(borderWidth) => update({ borderWidth: borderWidth || undefined })} suffix="px" /></Field>
        <Field label="Border color" wide><ColorField value={presentation.borderColor ?? "#a56b3e"} onChange={(borderColor) => update({ borderColor })} /></Field>
      </div>
      <div className="design-inline-row"><Toggle checked={Boolean(presentation.caption)} onChange={(checked) => update({ caption: checked ? presentation.caption || "Add a caption" : "" })} label="Visible caption" /><Toggle checked={Boolean(presentation.backgroundColor)} onChange={(checked) => update({ backgroundColor: checked ? presentation.backgroundColor ?? "#ffffff" : undefined })} label="Custom background" /></div>
      {presentation.caption && <Field label="Caption" wide><input value={presentation.caption} onChange={(event) => update({ caption: event.target.value })} /></Field>}
      {presentation.backgroundColor && <Field label="Artwork background" wide><ColorField value={presentation.backgroundColor} onChange={(backgroundColor) => update({ backgroundColor })} /></Field>}
      <Field label="Alt text" wide><input value={image.alt} onChange={(event) => updateAlt(event.target.value)} /></Field>
      <Field label="Photo credit" wide><input value={presentation.credit ?? ""} maxLength={240} onChange={(event) => update({ credit: event.target.value })} placeholder="Printed below the image" /></Field>
      <Field label="License / source notes" wide><input value={presentation.license ?? ""} maxLength={500} onChange={(event) => update({ license: event.target.value })} placeholder="Kept with the editable image" /></Field>
      <div className="design-grid"><Field label="Placement"><PlacementButtons value={presentation.align} onChange={(align) => update({ align, x: undefined })} /></Field><Field label="Frame"><select value={presentation.frame} onChange={(event) => update({ frame: event.target.value as ImagePresentation["frame"] })}><option value="none">No frame</option><option value="hairline">Hairline</option><option value="mat">Gallery mat</option></select></Field></div>
      {!freeLayout && <div className="design-subgroup">
        <div className="design-subgroup-head"><strong>Page flow</strong>{freeMargins ? <Toggle checked={Boolean(presentation.bleed)} onChange={(bleed) => update({ bleed })} label="Full bleed" /> : <span className="design-help">Enable Free margins to bleed</span>}</div>
        <div className="design-grid">
          <Field label="Text wrap"><select value={presentation.wrap ?? "none"} onChange={(event) => update({ wrap: event.target.value === "none" ? undefined : event.target.value as "left" | "right" })}><option value="none">No wrap</option><option value="left">Wrap left</option><option value="right">Wrap right</option></select></Field>
          {presentation.wrap && <Field label="Wrap gap"><NumberField value={presentation.wrapGap ?? 1.4} min={0} max={6} step={0.1} onChange={(wrapGap) => update({ wrapGap })} suffix="em" /></Field>}
        </div>
        <p className="design-help">Runaround flows following text around the artwork. Full bleed extends it across the page margins.</p>
      </div>}
      {!freeLayout && <p className="design-help">Free layout adds vertical artwork placement on the artboard.</p>}
      {freeLayout && freeMargins && <div className="design-inline-row"><Toggle checked={Boolean(presentation.bleed)} onChange={(bleed) => update({ bleed })} label="Full bleed" /></div>}
      <p className="design-help">Height and Y position use the page content width as their unit, so artwork scales with the book.</p>
    </InspectorSection>
  </div>;
}

function TableInspector({ context, freeMargins, onReplaceRange }: { context: EditorContext; freeMargins: boolean; onReplaceRange: (start: number, end: number, replacement: string, focusEditor?: boolean) => void }) {
  const lines = context.tableLines ?? [];
  const options = context.tableOptions ?? { caption: "", align: "left" as TableAlign, striped: false, compact: false, width: 100 };
  const rewrite = (nextLines = lines, nextOptions = options) => onReplaceRange(context.start, context.end, tableBlockText(nextLines, nextOptions));
  const columnCount = Math.max(1, splitTableCells(lines[0] ?? "").length);
  const editableRows = lines.length >= 2 && tableSeparator(lines[1]) ? lines.map((line, rowIndex) => ({ line, rowIndex })).filter((row) => row.rowIndex !== 1) : [];
  return <InspectorSection icon={<Table2 size={14} />} title="Data table" summary="Rows, columns, presentation" defaultOpen>
    <div className="design-grid">
      <Field label="Caption" wide><input value={options.caption} onChange={(event) => rewrite(lines, { ...options, caption: event.target.value })} placeholder="Optional table caption" /></Field>
      <Field label="Placement"><select value={options.align} onChange={(event) => rewrite(lines, { ...options, align: event.target.value as TableAlign, x: undefined })}><option value="left">Left</option><option value="center">Centered</option><option value="right">Right</option></select></Field>
      <Field label="Width"><NumberField value={options.width} min={20} max={100} step={1} onChange={(width) => rewrite(lines, { ...options, width, x: options.x !== undefined ? Math.min(options.x, 100 - width) : undefined })} suffix="%" /></Field>
    </div>
    <div className="design-inline-row"><Toggle checked={options.striped} onChange={(striped) => rewrite(lines, { ...options, striped })} label="Striped rows" /><Toggle checked={options.compact} onChange={(compact) => rewrite(lines, { ...options, compact })} label="Compact" />{freeMargins && <Toggle checked={Boolean(options.bleed)} onChange={(bleed) => rewrite(lines, { ...options, bleed })} label="Full bleed" />}</div>
    {editableRows.length > 0 && <div className="design-table-editor-wrap"><div className="design-subgroup-head"><strong>Data grid</strong><small>{editableRows.length - 1} data {editableRows.length - 1 === 1 ? "row" : "rows"}</small></div><div className="design-table-editor" style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(70px, 1fr))` }}>{editableRows.flatMap(({ line, rowIndex }) => splitTableCells(line).slice(0, columnCount).map((cell, columnIndex) => <input key={`${rowIndex}-${columnIndex}`} className={rowIndex === 0 ? "header" : ""} value={cell} onChange={(event) => rewrite(updateTableCell(lines, rowIndex, columnIndex, event.target.value))} aria-label={`${rowIndex === 0 ? "Header" : `Row ${rowIndex}`} column ${columnIndex + 1}`} />))}</div></div>}
    <div className="design-button-grid"><button onClick={() => rewrite(addTableRow(lines))}><Rows3 size={13} /> Add row</button><button onClick={() => rewrite(addTableColumn(lines))}><Columns3 size={13} /> Add column</button><button onClick={() => rewrite(removeTableRow(lines))} disabled={lines.length <= 2}><Rows3 size={13} /> Remove row</button><button onClick={() => rewrite(removeTableColumn(lines))} disabled={splitTableCells(lines[0] ?? "").length <= 1}><Columns3 size={13} /> Remove column</button></div>
  </InspectorSection>;
}

function ChartInspector({ context, freeMargins, onReplaceRange }: { context: EditorContext; freeMargins: boolean; onReplaceRange: (start: number, end: number, replacement: string, focusEditor?: boolean) => void }) {
  const data = context.chart ?? defaultChartData();
  const update = (patch: Partial<ChartData>) => onReplaceRange(context.start, context.end, chartBlockText({ ...data, ...patch }));
  const updateSeries = (series: ChartData["series"]) => update({ series });
  const addPoint = () => update({ labels: [...data.labels, `Item ${data.labels.length + 1}`], series: data.series.map((series) => ({ ...series, values: [...series.values, 0] })) });
  const removePoint = () => data.labels.length > 1 && update({ labels: data.labels.slice(0, -1), series: data.series.map((series) => ({ ...series, values: series.values.slice(0, -1) })) });
  const addSeries = () => update({ series: [...data.series, { name: `Series ${data.series.length + 1}`, values: data.labels.map(() => 0) }], showLegend: true });
  const removeSeries = () => data.series.length > 1 && updateSeries(data.series.slice(0, -1));
  return <InspectorSection icon={<BarChart3 size={14} />} title="Chart / graph" summary="Data, palette, display" defaultOpen>
    <div className="design-grid">
      <Field label="Type"><select value={data.type} onChange={(event) => update({ type: event.target.value as ChartKind })}><option value="bar">Bar chart</option><option value="line">Line graph</option><option value="area">Area graph</option><option value="donut">Donut chart</option><option value="stat">Single stat</option></select></Field>
      <Field label="Palette"><select value={data.palette} onChange={(event) => update({ palette: event.target.value as ChartPalette })}>{CHART_PALETTE_NAMES.map((palette) => <option key={palette} value={palette}>{palette[0].toUpperCase() + palette.slice(1)}</option>)}</select></Field>
      <Field label="Title" wide><input value={data.title} onChange={(event) => update({ title: event.target.value })} placeholder="Chart title" /></Field>
      <Field label="Subtitle" wide><input value={data.subtitle} onChange={(event) => update({ subtitle: event.target.value })} placeholder="A short explanation" /></Field>
      <Field label="Placement"><select value={data.align} onChange={(event) => update({ align: event.target.value as RichAlign, x: undefined })}><option value="left">Left</option><option value="center">Centered</option><option value="right">Right</option></select></Field>
      <Field label="Width"><NumberField value={data.width} min={20} max={100} step={1} onChange={(width) => update({ width, x: data.x !== undefined ? Math.min(data.x, 100 - width) : undefined })} suffix="%" /></Field>
    </div>
    <div className="design-inline-row"><Toggle checked={data.showLegend} onChange={(showLegend) => update({ showLegend })} label="Legend" /><Toggle checked={data.showGrid} onChange={(showGrid) => update({ showGrid })} label="Grid" />{freeMargins && <Toggle checked={Boolean(data.bleed)} onChange={(bleed) => update({ bleed })} label="Full bleed" />}</div>
    <div className="design-subgroup-head"><strong>Data points</strong><div><button onClick={addPoint}><Plus size={12} /> Point</button><button onClick={removePoint} disabled={data.labels.length <= 1}><Minus size={12} /> Point</button></div></div>
    <div className="design-chart-grid" style={{ gridTemplateColumns: `minmax(70px, 1.1fr) repeat(${data.series.length}, minmax(46px, 1fr))` }}><strong>Label</strong>{data.series.map((series, index) => <input key={`name-${index}`} value={series.name} onChange={(event) => updateSeries(data.series.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} aria-label={`Series ${index + 1} name`} />)}{data.labels.map((label, labelIndex) => <Fragment key={`point-${labelIndex}`}><input value={label} onChange={(event) => update({ labels: data.labels.map((item, index) => index === labelIndex ? event.target.value : item) })} aria-label={`Point ${labelIndex + 1} label`} />{data.series.map((series, seriesIndex) => <input key={`${labelIndex}-${seriesIndex}`} type="number" value={series.values[labelIndex] ?? 0} onChange={(event) => updateSeries(data.series.map((item, index) => index === seriesIndex ? { ...item, values: item.values.map((value, pointIndex) => pointIndex === labelIndex ? Number(event.target.value) || 0 : value) } : item))} aria-label={`${series.name} value for ${label}`} />)}</Fragment>)}</div>
    <div className="design-button-grid"><button onClick={addSeries}><Plus size={13} /> Add series</button><button onClick={removeSeries} disabled={data.series.length <= 1}><Trash2 size={13} /> Remove series</button></div>
  </InspectorSection>;
}

function CalloutInspector({ context, freeMargins, onReplaceRange }: { context: EditorContext; freeMargins: boolean; onReplaceRange: (start: number, end: number, replacement: string, focusEditor?: boolean) => void }) {
  const body = context.blockBody ?? "";
  const parsed = richJsonLine(body);
  const options = objectValue(parsed.value) ? parsed.value : {};
  const title = typeof options.title === "string" ? options.title : "Note";
  const tone = typeof options.tone === "string" ? options.tone : "note";
  const presentation = context.calloutPresentation ?? richPresentationFromValue(options);
  const content = body.split(/\r?\n/).filter((_line, index) => index !== parsed.index).join("\n");
  const update = (nextTitle = title, nextTone = tone, nextContent = content, nextPresentation = presentation) => onReplaceRange(context.start, context.end, calloutBlockText(nextTitle, nextTone, nextContent, nextPresentation));
  return <InspectorSection icon={<Quote size={14} />} title="Callout" summary="Label, tone, copy" defaultOpen>
    <div className="design-grid">
      <Field label="Label"><input value={title} onChange={(event) => update(event.target.value)} /></Field>
      <Field label="Tone"><select value={tone} onChange={(event) => update(title, event.target.value)}><option value="note">Note</option><option value="tip">Tip</option><option value="warning">Warning</option><option value="quote">Quote</option></select></Field>
      <Field label="Placement"><select value={presentation.align} onChange={(event) => update(title, tone, content, { ...presentation, align: event.target.value as RichAlign, x: undefined })}><option value="left">Left</option><option value="center">Centered</option><option value="right">Right</option></select></Field>
      <Field label="Width"><NumberField value={presentation.width} min={20} max={100} step={1} onChange={(width) => update(title, tone, content, { ...presentation, width, x: presentation.x !== undefined ? Math.min(presentation.x, 100 - width) : undefined })} suffix="%" /></Field>
    </div>
    {freeMargins && <div className="design-inline-row"><Toggle checked={Boolean(presentation.bleed)} onChange={(bleed) => update(title, tone, content, { ...presentation, bleed })} label="Full bleed" /></div>}
    <Field label="Callout copy" wide><textarea rows={5} value={content} onChange={(event) => update(title, tone, event.target.value)} /></Field>
  </InspectorSection>;
}

function PageColorField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <span className="design-page-color"><input type="color" value={value} onChange={(event) => onChange(event.target.value)} aria-label="Page color" /><input value={value} onChange={(event) => onChange(event.target.value)} aria-label="Page color hex value" /></span>;
}

function DocumentPanel({ layout, bookLayout, sectionLayoutActive, sectionKind, sectionLabel, sectionKey, onLayoutChange, onSectionLayoutChange, onResetSectionLayout, onApplySectionPageMaster, onApplySectionPageToBook, onApplySectionPageToKind }: {
  layout: BookLayout;
  bookLayout: BookLayout;
  sectionLayoutActive: boolean;
  sectionKind?: string;
  sectionLabel?: string;
  sectionKey: string;
  onLayoutChange: (change: (layout: BookLayout) => BookLayout) => void;
  onSectionLayoutChange: (change: (layout: BookLayout) => BookLayout) => void;
  onResetSectionLayout: () => void;
  onApplySectionPageMaster: (masterId: string) => void;
  onApplySectionPageToBook: () => void;
  onApplySectionPageToKind: () => void;
}) {
  const styles = bookLayout.paragraphStyles;
  const unit = useTheme((state) => state.measurementUnit);
  const marginRange = measurementRange(0.2, 3, unit);
  const [scope, setScope] = useState<"book" | "section">(sectionLayoutActive ? "section" : "book");
  useEffect(() => { if (sectionLayoutActive) setScope("section"); }, [sectionLayoutActive]);
  const pageLayout = scope === "section" ? layout : bookLayout;
  const setPageLayout = scope === "section" ? onSectionLayoutChange : onLayoutChange;
  const sectionRule = pageRuleFor(pageLayout, sectionKey);
  const hasSectionRule = Boolean(pageLayout.pageNumbering.rules[sectionKey]);
  const updateSectionRule = (change: Partial<ReturnType<typeof pageRuleFor>>) => setPageLayout((current) => ({
    ...current,
    pageNumbering: {
      ...current.pageNumbering,
      rules: {
        ...current.pageNumbering.rules,
        [sectionKey]: { ...pageRuleFor(current, sectionKey), ...change },
      },
    },
  }));
  const suggestedMaster = suggestedSectionPageMaster(sectionKind ?? "");
  const suggested = SECTION_PAGE_MASTERS.find((master) => master.id === suggestedMaster) ?? null;
  return <div className="design-editor">
    <div className="design-empty-hero"><Sparkles size={18} /><strong>Select something on the page</strong><span>Choose a text box, image, table, chart, or callout to open its design controls. With nothing selected, tune the page itself.</span></div>
    <div className="design-page-scope">
      <div><span>Editing</span><strong>{scope === "section" ? (sectionLabel || "This section") : "Book page"}</strong></div>
      <div className="design-scope-switch" role="group" aria-label="Page editing scope">
        <button className={scope === "book" ? "active" : ""} onClick={() => setScope("book")} aria-pressed={scope === "book"}>Book</button>
        <button className={scope === "section" ? "active" : ""} onClick={() => setScope("section")} aria-pressed={scope === "section"}>This section</button>
      </div>
    </div>
    {scope === "section" && <InspectorSection icon={<LayoutTemplate size={14} />} title="Page master" summary={sectionLayoutActive ? "Custom page for this section" : "Inherits the book page"} defaultOpen>
      <div className="design-master-grid">
        {SECTION_PAGE_MASTERS.map((master) => <button key={master.id} className={`design-master-card ${suggestedMaster === master.id ? "suggested" : ""} ${master.layout.pageComposition === "opening-spread" ? "opening-spread" : ""}`} onClick={() => onApplySectionPageMaster(master.id)} title={master.description}>
          <span className={`design-master-swatch ${master.layout.pageComposition === "opening-spread" ? "opening-spread" : ""}`} style={{ background: master.layout.pageColor, borderColor: master.layout.accentColor }} aria-hidden="true"><i style={{ borderColor: master.layout.accentColor }} /><i style={{ borderColor: master.layout.accentColor }} /><i style={{ borderColor: master.layout.accentColor }} /></span>
          <span><strong>{master.label}</strong><small>{master.description}</small></span>
        </button>)}
      </div>
      <div className="design-master-actions">
        <button onClick={() => { onResetSectionLayout(); setScope("book"); }} disabled={!sectionLayoutActive}>Use book page</button>
        <button onClick={() => { onApplySectionPageToBook(); setScope("book"); }}>Apply page to book</button>
        <button className="wide" onClick={onApplySectionPageToKind}>Apply to all {sectionKind ? sectionKind.replace(/_/g, " ") : "matching"} sections</button>
      </div>
      {suggested && <p className="design-help">Suggested for this section: <button className="design-inline-link" onClick={() => onApplySectionPageMaster(suggested.id)}>{suggested.label}</button></p>}
      <p className="design-help">Page masters only override page fields. Typography, paragraph styles, and contents stay shared with the book.</p>
    </InspectorSection>}
    <InspectorSection icon={<PaintBucket size={14} />} title="Page appearance" summary={scope === "section" ? "This section's paper and accent" : "Whole-book paper and accent"} defaultOpen>
      <Field label="Page background" wide><PageColorField value={pageLayout.pageColor} onChange={(pageColor) => setPageLayout((current) => ({ ...current, pageColor }))} /></Field>
      <div className="design-color-presets" aria-label="Page background presets">
        {([["White", "#ffffff"], ["Ivory", "#fffaf3"], ["Warm paper", "#f3eadc"], ["Slate", "#22201d"]] as const).map(([label, color]) => <button key={label} style={{ background: color }} onClick={() => setPageLayout((current) => ({ ...current, pageColor: color }))} title={`${label} page background`} aria-label={`${label} page background`} />)}
      </div>
      <Field label="Document accent" wide><PageColorField value={pageLayout.accentColor} onChange={(accentColor) => setPageLayout((current) => ({ ...current, accentColor }))} /></Field>
      <div className="design-color-presets" aria-label="Document accent presets">
        {([["Editorial", "#a56b3e"], ["Ink", "#29231e"], ["Botanical", "#6f7f6d"], ["Berry", "#874e47"], ["Ocean", "#486777"]] as const).map(([label, color]) => <button key={label} style={{ background: color }} onClick={() => setPageLayout((current) => ({ ...current, accentColor: color }))} title={`${label} document accent`} aria-label={`${label} document accent`} />)}
      </div>
      <div className="design-field wide"><span>Paper pattern</span><PagePatternPicker layout={pageLayout} onChange={setPageLayout} /></div>
      <div className="design-inline-row"><Toggle checked={pageLayout.freeMargins} onChange={(freeMargins) => setPageLayout((current) => ({ ...current, freeMargins }))} label="Free margins" /></div>
      <p className="design-help">Free margins unlocks full-bleed placement for text and artwork. Turn it on, then enable Full bleed on an object to reach the paper edge.</p>
      <p className="design-help">Page background and document accent are separate from the cover color. The editor chrome follows the app appearance instead.</p>
    </InspectorSection>
    <InspectorSection icon={<Frame size={14} />} title="Page margins" summary={`${measurementText(pageLayout.pageMargins.top, unit)} / ${measurementText(pageLayout.pageMargins.right, unit)} / ${measurementText(pageLayout.pageMargins.bottom, unit)} / ${measurementText(pageLayout.pageMargins.left, unit)}`}>
      <div className="design-grid">
        {(["top", "right", "bottom", "left"] as const).map((side) => <Field key={side} label={side[0].toUpperCase() + side.slice(1)}><NumberField value={measurementValue(pageLayout.pageMargins[side], unit)} min={marginRange.min} max={marginRange.max} step={marginRange.step} onChange={(value) => setPageLayout((current) => ({ ...current, pageMargins: { ...current.pageMargins, [side]: measurementToInches(value, unit) } }))} suffix={measurementUnitShort(unit)} /></Field>)}
      </div>
      <div className="design-margin-presets" role="group" aria-label="Page margin presets">
        {([["Tight", 0.5], ["Standard", 1], ["Wide", 1.5]] as const).map(([label, value]) => <button key={label} onClick={() => setPageLayout((current) => ({ ...current, pageMargins: { top: value, right: value, bottom: value, left: value } }))}>{label}<small>{measurementText(value, unit)}</small></button>)}
      </div>
    </InspectorSection>
    <InspectorSection icon={<Baseline size={14} />} title="Baseline grid" summary={pageLayout.baselineGrid.enabled ? `${measurementText(pageLayout.baselineGrid.spacing, unit)} rhythm` : "Off"}>
      <div className="design-inline-row"><Toggle checked={pageLayout.baselineGrid.enabled} onChange={(enabled) => setPageLayout((current) => ({ ...current, baselineGrid: { ...current.baselineGrid, enabled } }))} label="Show baseline grid" /></div>
      <div className="design-grid">
        <Field label="Baseline spacing"><NumberField value={measurementValue(pageLayout.baselineGrid.spacing, unit)} min={measurementRange(0.08, 0.6, unit).min} max={measurementRange(0.08, 0.6, unit).max} step={measurementRange(0.08, 0.6, unit).step} onChange={(value) => setPageLayout((current) => ({ ...current, baselineGrid: { ...current.baselineGrid, spacing: measurementToInches(value, unit) } }))} suffix={measurementUnitShort(unit)} /></Field>
        <Field label="Grid color"><ColorField value={pageLayout.baselineGrid.color} onChange={(color) => setPageLayout((current) => ({ ...current, baselineGrid: { ...current.baselineGrid, color } }))} /></Field>
      </div>
      <button className="design-style-set" onClick={() => {
        const spacing = pageLayout.baselineGrid.spacing;
        onLayoutChange((current) => {
          const leading = Math.min(3, Math.max(0.8, Math.round(((spacing * 72) / Math.max(6, current.typography.paragraph.fontSize)) * 1000) / 1000));
          return {
            ...current,
            typography: {
              ...current.typography,
              paragraph: { ...current.typography.paragraph, lineHeight: leading },
              quote: { ...current.typography.quote, lineHeight: leading },
            },
          };
        });
      }}><Baseline size={13} /> Snap body leading to baseline<small>Round the body and quote line height to the grid</small></button>
      <p className="design-help">The baseline grid is a design aid; it never prints. Use it to keep body text, captions, and sidebars on a shared vertical rhythm.</p>
    </InspectorSection>
    {scope === "section" && <InspectorSection icon={<FileText size={14} />} title="Running furniture" summary={sectionRule.enabled ? `Page ${pageLayout.pageNumbering.placement} · ${sectionRule.style}` : "No page number"}>
      {(["header", "footer"] as const).map((kind) => <div className="design-furniture" key={kind}>
        <div className="design-subgroup-head"><strong>{kind === "header" ? "Running header" : "Running footer"}</strong><span>{kind === "header" ? "Top of page" : "Bottom of page"}</span></div>
        <div className="design-furniture-slots">
          {(["left", "center", "right"] as const).map((side) => <input key={side} value={pageLayout[kind][side]} onChange={(event) => setPageLayout((current) => ({ ...current, [kind]: { ...current[kind], [side]: event.target.value } }))} placeholder={side} aria-label={`${kind} ${side}`} />)}
        </div>
      </div>)}
      <div className="design-inline-row"><Toggle checked={sectionRule.enabled} onChange={(enabled) => updateSectionRule({ enabled })} label="Show page number" /></div>
      {sectionRule.enabled && <div className="design-grid">
        <Field label="Placement"><select value={pageLayout.pageNumbering.placement} onChange={(event) => setPageLayout((current) => ({ ...current, pageNumbering: { ...current.pageNumbering, placement: event.target.value as BookLayout["pageNumbering"]["placement"] } }))}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></Field>
        <Field label="Style"><select value={sectionRule.style} onChange={(event) => updateSectionRule({ style: event.target.value as BookLayout["pageNumbering"]["style"] })}>{PAGE_NUMBER_STYLE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></Field>
        <Field label="Starts at"><NumberField value={sectionRule.start} min={1} max={9999} step={1} onChange={(start) => updateSectionRule({ start: Math.max(1, Math.round(start)) })} /></Field>
        {sectionRule.style === "custom" && <Field label="Format"><input value={sectionRule.customFormat} onChange={(event) => updateSectionRule({ customFormat: event.target.value })} placeholder="Page {n}" /></Field>}
      </div>}
      <div className="design-master-actions"><button className="wide" disabled={!sectionLayoutActive} onClick={() => setPageLayout((current) => ({ ...current, header: { ...bookLayout.header }, footer: { ...bookLayout.footer }, pageNumbering: { ...bookLayout.pageNumbering } }))}>Use book headers, footers &amp; numbering</button></div>
      <p className="design-help">Tokens: <code>{"{{title}}"}</code>, <code>{"{{author}}"}</code>, <code>{"{{section}}"}</code>, <code>{"{{page}}"}</code>, and <code>{"{{issueLine}}"}</code>. Leave a slot blank to omit it. {hasSectionRule ? "This section carries its own number range." : "Changing the number creates an override for this section only."}</p>
    </InspectorSection>}
    <InspectorSection icon={<Palette size={14} />} title="Document styles" summary={`${styles.length} paragraph presets`} defaultOpen>
      <div className="design-style-list compact">
        {styles.map((preset) => <div key={preset.id} className="design-style-card static"><span className="design-style-aa" style={{ fontFamily: fontCss(preset.style.fontFamily), fontWeight: preset.style.fontWeight, fontStyle: preset.style.fontStyle }}>Aa</span><span><strong>{preset.name}</strong><small>{preset.style.fontFamily} · {preset.style.fontSize}pt</small></span></div>)}
      </div>
      {!hasEditorialStyles(styles) && <button className="design-style-set" onClick={() => onLayoutChange((current) => ({ ...current, paragraphStyles: mergeEditorialStyles(current.paragraphStyles) }))}><Sparkles size={13} /> Add editorial style kit<small>Kickers, standfirsts, bylines, folios &amp; more</small></button>}
      <p className="design-help">Apply a style to a text box from the floating quick bar or the style library above. Style edits are shared by every text box using that preset.</p>
    </InspectorSection>
    <InspectorSection icon={<BookOpen size={14} />} title="Role typography" summary="Fallback styles for each text role">
      <div className="design-role-list">
        {(["title", "heading1", "heading2", "heading3", "paragraph", "quote"] as BookTextRole[]).map((role) => <div key={role} className="design-role-row"><span style={{ fontFamily: fontCss(bookLayout.typography[role].fontFamily), fontWeight: bookLayout.typography[role].fontWeight }}>{role === "paragraph" ? "Body" : role === "quote" ? "Quote" : role === "title" ? "Title" : `Heading ${role.slice(-1)}`}</span><small>{bookLayout.typography[role].fontSize}pt · {bookLayout.typography[role].textAlign}</small></div>)}
      </div>
      <div className="design-button-grid"><button onClick={() => onLayoutChange((current) => ({ ...current, typography: { ...current.typography, paragraph: { ...DEFAULT_BOOK_TYPOGRAPHY.paragraph } } }))}><Type size={13} /> Reset body role</button></div>
    </InspectorSection>
  </div>;
}

export interface LayerEntry {
  key: string;
  start: number;
  end: number;
  label: string;
  kind: string;
  z: number;
  selected: boolean;
  canReorder: boolean;
}

export function BooksInspector({ context, layout, bookLayout, sectionLayoutActive, sectionKind, sectionLabel, sectionKey, freeLayout, selectionCount, onAlignSelection, onDistributeSelection, onEnableFreeLayout, onClearSelection, layers, onSelectLayer, onLayerFront, onLayerBack, onLayoutChange, onSectionLayoutChange, onResetSectionLayout, onApplySectionPageMaster, onApplySectionPageToBook, onApplySectionPageToKind, onReplaceRange, onMoveRange, onDeleteRange, onDuplicateRange, onBringToFront, onSendToBack, onReplaceImage, onReplaceArtwork, onInlineFormat, onConvertRole, chapterWords, totalWords, wordGoal }: { context: EditorContext; layout: BookLayout; bookLayout: BookLayout; sectionLayoutActive: boolean; sectionKind?: string; sectionLabel?: string; sectionKey: string; freeLayout: boolean; selectionCount?: number; onAlignSelection?: (mode: StudioAlign, reference: StudioArrangeReference) => void; onDistributeSelection?: (axis: StudioAxis, spacing: StudioSpacing) => void; onEnableFreeLayout?: () => void; onClearSelection?: () => void; layers?: LayerEntry[]; onSelectLayer?: (start: number, end: number, additive?: boolean) => void; onLayerFront?: (start: number, end: number) => void; onLayerBack?: (start: number, end: number) => void; onLayoutChange: (change: (layout: BookLayout) => BookLayout) => void; onSectionLayoutChange: (change: (layout: BookLayout) => BookLayout) => void; onResetSectionLayout: () => void; onApplySectionPageMaster: (masterId: string) => void; onApplySectionPageToBook: () => void; onApplySectionPageToKind: () => void; onReplaceRange: (start: number, end: number, replacement: string, focusEditor?: boolean) => void; onMoveRange: (start: number, end: number, direction: -1 | 1) => void; onDeleteRange: (start: number, end: number, restoreFocus?: HTMLElement | null) => void; onDuplicateRange: (start: number, end: number) => void; onBringToFront?: () => void; onSendToBack?: () => void; onReplaceImage?: () => void; onReplaceArtwork?: () => void; onInlineFormat?: (prefix: string, suffix?: string) => void; onConvertRole?: (level: number) => void; chapterWords: number; totalWords: number; wordGoal: number }) {
  const role = context.role;
  const roleStyle = role ? layout.typography[role] : null;
  const presetId = context.kind === "title" ? layout.titleStyleId : context.presentation?.styleId;
  const activePreset = layout.paragraphStyles.find((preset) => preset.id === presetId) ?? null;
  const editingStyle = activePreset?.style ?? roleStyle;
  const goalProgress = Math.min(100, Math.round((totalWords / Math.max(1, wordGoal)) * 100));
  const isText = context.kind === "paragraph" || context.kind === "heading" || context.kind === "quote";
  const multiCount = selectionCount ?? 0;
  const [arrangeReference, setArrangeReference] = useState<StudioArrangeReference>("selection");
  const [arrangeSpacing, setArrangeSpacing] = useState<StudioSpacing>("gaps");

  if (multiCount > 1) {
    return <aside className="books-editor-inspector design-inspector">
      <div className="design-inspector-head">
        <div><span className="design-overline"><SlidersHorizontal size={12} /> Design inspector</span><strong>{multiCount} objects selected</strong></div>
        <span className="design-kind selection">selection</span>
      </div>
      <div className="design-inspector-body">
        <InspectorSection icon={<Move size={14} />} title="Align & arrange" summary="Alignment and even spacing" defaultOpen>
          <StudioArrangeControls count={multiCount} reference={arrangeReference} onReference={setArrangeReference} spacing={arrangeSpacing} onSpacing={setArrangeSpacing} references={[{ value: "selection", label: "Selection" }, { value: "canvas", label: "Page content area" }]} onAlign={(mode) => onAlignSelection?.(mode, arrangeReference)} onDistribute={(axis, spacing) => onDistributeSelection?.(axis, spacing)} disabled={!freeLayout} />
          {!freeLayout && <button className="design-clear-selection" onClick={onEnableFreeLayout}><Move size={13} /> Enable Free layout to arrange</button>}
          <p className="design-help">Shift-click objects to add or remove them from the selection. Drag any selected object to move the whole group.</p>
          <button className="design-clear-selection" onClick={onClearSelection}><X size={13} /> Clear selection</button>
        </InspectorSection>
      </div>
    </aside>;
  }

  const patchStyle = (patch: Partial<BookTextStyle>) => {
    if (!role) return;
    if (activePreset) {
      onLayoutChange((current) => ({
        ...current,
        paragraphStyles: current.paragraphStyles.map((preset) => preset.id === activePreset.id ? { ...preset, style: { ...preset.style, ...patch } } : preset),
      }));
    } else {
      onLayoutChange((current) => ({
        ...current,
        typography: { ...current.typography, [role]: { ...current.typography[role], ...patch } },
      }));
    }
  };

  const deleteStyle = () => {
    if (!activePreset) return;
    if (context.presentation) onReplaceRange(context.start, context.end, canvasTextSource(context.source, { ...context.presentation, styleId: undefined }));
    onLayoutChange((current) => ({ ...current, titleStyleId: current.titleStyleId === activePreset.id ? "" : current.titleStyleId, paragraphStyles: current.paragraphStyles.filter((preset) => preset.id !== activePreset.id) }));
  };
  const duplicateStyle = () => {
    if (!activePreset) return;
    const id = uniqueStyleId(layout, `${activePreset.id}-copy`);
    const copy = cloneParagraphStyle(activePreset, id, `${activePreset.name} copy`);
    onLayoutChange((current) => ({ ...current, titleStyleId: context.kind === "title" ? id : current.titleStyleId, paragraphStyles: [...current.paragraphStyles, copy] }));
    if (context.presentation) onReplaceRange(context.start, context.end, canvasTextSource(context.source, { ...context.presentation, styleId: id }));
  };

  return <aside className="books-editor-inspector design-inspector">
    <div className="design-inspector-head">
      <div><span className="design-overline"><SlidersHorizontal size={12} /> Design inspector</span><strong>{context.kind === "none" ? "Page & styles" : context.label}</strong></div>
      <span className={`design-kind ${context.kind}`}>{context.kind === "none" ? "document" : context.kind}</span>
    </div>
    {context.kind !== "none" && context.kind !== "title" && <div className="design-element-actions">
      <button onClick={() => onMoveRange(context.start, context.end, -1)} aria-label="Move earlier" title="Move earlier"><ArrowUp size={14} /></button>
      <button onClick={() => onMoveRange(context.start, context.end, 1)} aria-label="Move later" title="Move later"><ArrowDown size={14} /></button>
      {freeLayout && <><button onClick={onSendToBack} aria-label="Send to back" title="Send to back"><SendToBack size={14} /></button><button onClick={onBringToFront} aria-label="Bring to front" title="Bring to front"><BringToFront size={14} /></button></>}
      <button onClick={() => onDuplicateRange(context.start, context.end)} aria-label="Duplicate" title="Duplicate"><Copy size={14} /></button>
      <button className="delete" onClick={(event) => onDeleteRange(context.start, context.end, event.currentTarget)} aria-label="Delete" title="Delete"><Trash2 size={14} /></button>
    </div>}
    <div className="design-inspector-body">
      {context.kind === "none" ? <DocumentPanel layout={layout} bookLayout={bookLayout} sectionLayoutActive={sectionLayoutActive} sectionKind={sectionKind} sectionLabel={sectionLabel} sectionKey={sectionKey} onLayoutChange={onLayoutChange} onSectionLayoutChange={onSectionLayoutChange} onResetSectionLayout={onResetSectionLayout} onApplySectionPageMaster={onApplySectionPageMaster} onApplySectionPageToBook={onApplySectionPageToBook} onApplySectionPageToKind={onApplySectionPageToKind} /> : <>
        {(isText || context.kind === "title") && <StyleLibrary layout={layout} context={context} onLayoutChange={onLayoutChange} onReplaceRange={onReplaceRange} />}
        {(isText || context.kind === "title") && editingStyle && <TextStyleEditor style={editingStyle} preset={activePreset} role={role} showInlineFormatting={isText} onPatch={patchStyle} onInlineFormat={onInlineFormat} onConvertRole={onConvertRole} onDelete={deleteStyle} onDuplicate={duplicateStyle} />}
        {isText && <FrameControls context={context} freeLayout={freeLayout} freeMargins={layout.freeMargins} onReplaceRange={onReplaceRange} />}
        {context.kind === "image" && <ImageInspector context={context} freeLayout={freeLayout} freeMargins={layout.freeMargins} onReplaceRange={onReplaceRange} onReplaceImage={onReplaceImage} onReplaceArtwork={onReplaceArtwork} />}
        {context.kind === "table" && <TableInspector context={context} freeMargins={layout.freeMargins} onReplaceRange={onReplaceRange} />}
        {context.kind === "chart" && <ChartInspector context={context} freeMargins={layout.freeMargins} onReplaceRange={onReplaceRange} />}
        {context.kind === "callout" && <CalloutInspector context={context} freeMargins={layout.freeMargins} onReplaceRange={onReplaceRange} />}
        <InspectorSection icon={<BookOpen size={14} />} title="Chapter pulse" summary={`${chapterWords.toLocaleString()} words`} defaultOpen={false}>
          <div className="design-pulse"><strong>{chapterWords.toLocaleString()}</strong><span>words in this section</span><div className="design-goal-track"><span style={{ width: `${goalProgress}%` }} /></div><div className="design-goal-meta"><span>{totalWords.toLocaleString()} total</span><span>{goalProgress}% of goal</span></div></div>
        </InspectorSection>
      </>}
      {layers && layers.length > 0 && <InspectorSection icon={<Layers size={14} />} title="Layers" summary={`${layers.length} objects`} defaultOpen={false}>
        <div className="design-layer-list">
          {layers.map((layer) => <div key={layer.key} className={`design-layer-row ${layer.selected ? "selected" : ""}`}>
            <button className="design-layer-select" onClick={(event) => onSelectLayer?.(layer.start, layer.end, event.shiftKey || event.metaKey)} title={`Select ${layer.label}`}>
              <span className={`design-layer-kind ${layer.kind}`}>{layer.kind === "text" ? <Type size={12} /> : layer.kind === "image" ? <ImagePlus size={12} /> : layer.kind === "table" ? <Table2 size={12} /> : layer.kind === "chart" ? <BarChart3 size={12} /> : <Quote size={12} />}</span>
              <span className="design-layer-copy"><strong>{layer.label}</strong><small>{layer.kind === "text" ? "Text frame" : layer.kind === "image" ? "Artwork" : layer.kind}</small></span>
            </button>
            {layer.canReorder && <div className="design-layer-actions">
              <button onClick={() => onLayerBack?.(layer.start, layer.end)} title="Send to back" aria-label={`Send ${layer.label} to back`}><ArrowDown size={12} /></button>
              <button onClick={() => onLayerFront?.(layer.start, layer.end)} title="Bring to front" aria-label={`Bring ${layer.label} to front`}><ArrowUp size={12} /></button>
            </div>}
          </div>)}
        </div>
      </InspectorSection>}
    </div>
  </aside>;
}
