import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  AlignCenter,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignLeft,
  AlignRight,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Barcode,
  BookOpen,
  BookmarkPlus,
  BringToFront,
  CaseUpper,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Feather,
  FileDown,
  FileImage,
  FileJson,
  Files,
  FileText,
  FileUp,
  FlipHorizontal2,
  FlipVertical2,
  Folder,
  FolderMinus,
  FolderPlus,
  Frame,
  Grid3X3,
  GripVertical,
  Hand,
  ImagePlus,
  Images,
  Info,
  Italic,
  Keyboard,
  LayoutTemplate,
  Link2,
  Lock,
  LoaderCircle,
  Maximize2,
  Minus,
  Move,
  Package,
  Paintbrush,
  PanelLeftClose,
  PanelLeftOpen,
  Palette,
  Pencil,
  Pipette,
  Plus,
  Printer,
  Redo2,
  Rotate3D,
  RotateCcw,
  RotateCw,
  Ruler,
  ScanLine,
  Search,
  SendToBack,
  ShieldCheck,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  Trash2,
  Type,
  Undo2,
  Unlink2,
  Unlock,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { Book, Chapter } from "../lib/types";
import { BOOK_GRAPHIC_CATEGORIES, BOOK_GRAPHICS, graphicDataUri, type BookGraphic } from "../lib/bookAssets";
import { coverCss, coverMarkup } from "../lib/bookCover";
import {
  COVER_GRADIENT_PRESETS,
  COVER_IMAGE_PRESETS,
  COVER_PAPER_STOCKS,
  COVER_STOCK_PHOTOS,
  COVER_SYMBOLS,
  COVER_TEMPLATE_PRESETS,
  artworkLayer,
  barcodeLayer,
  barcodeSvgMarkup,
  coverArtworkDataUrl,
  cloneCoverLayers,
  coverDocMarkup,
  coverFill,
  coverExportFilename,
  coverFillCss,
  coverBackgroundImageMarkup,
  coverFontCss,
  coverGradientCss,
  coverLayerClipCss,
  coverLayerEffectsCss,
  coverLayerFadeCss,
  coverLayerInnerHtml,
  coverLayerLocked,
  coverLayerMinimumHeight,
  coverShapePath,
  coverImageOverflow,
  coverImageFilterCss,
  saveCoverBlob,
  coverGroupLocked,
  coverLayerVisible,
  coverMetrics,
  coverPattern,
  panCoverImageFocus,
  coverPanelRect,
  createCoverDocument,
  createInitialCoverDocument,
  downloadCoverFile,
  emptyCoverDocument,
  hasCoverDocument,
  imageLayer,
  isbnDigits,
  isbnIsValid,
  lineLayer,
  newCoverLayerId,
  normalizeIsbn13,
  reflowSpineLayers,
  reorderCoverGroup,
  renderCoverCanvas,
  coverDocPanelLabel,
  reverseCoverGradient,
  resolveCoverTokenText,
  shapeLayer,
  spineWidthMillimetres,
  symbolLayer,
  textLayer,
  type BookCoverDocument,
  type CoverBarcodeLayer,
  type CoverBlendMode,
  type CoverFill,
  type CoverGuideline,
  type CoverImageLayer,
  type CoverLayerGroup,
  type CoverImageMask,
  type CoverLayer,
  type CoverLayerType,
  type CoverLineLayer,
  type CoverPanel,
  type CoverPatternId,
  type CoverShapeKind,
  type CoverShapeLayer,
  type CoverTextAlign,
  type CoverTextEffect,
  type CoverVerticalAlign,
} from "../lib/bookCoverDoc";
import { estimatedCoverPageCount } from "../lib/bookPagination";
import { readBookPaginationMeasurement, type BookPaginationMeasurement } from "../lib/bookPaginationMeasure";
import { readBookPaginationProof, type BookPaginationProof } from "../lib/bookPaginationProof";
import {
  alignCoverLayers,
  coverGuidePanelPosition,
  coverGuideSpreadPosition,
  coverGuideVisible,
  coverPanelSize,
  coverPanelRectFor,
  coverSelectionBounds,
  coverSpreadRect,
  distributeCoverLayers,
  snapCoverRect,
  transformCoverSelection,
  type CoverSelectionTransform,
  type CoverRect,
  type CoverAlignMode,
  type CoverDistributeAxis,
} from "../lib/bookCoverGeometry";
import type { StudioArrangeReference, StudioSpacing } from "../lib/studioGeometry";
import { CoverStyleControls } from "./CoverStyleControls";
import { CoverSelectionInspector } from "./CoverSelectionInspector";
import {
  layoutForBook,
  serializeBookLayout,
  type BookCoverDesign,
  type BookLayout,
} from "../lib/bookLayout";
import { bookInputFromBook, TRIM_SIZES } from "../lib/bookPublishing";
import { downloadCoverMockup, type CoverMockupFormat } from "../lib/bookCoverMockup";
import { downloadCoverPackage } from "../lib/bookCoverPackage";
import { coverPreflight, coverPreflightFix, coverPreflightSummary, type CoverPreflightCheck, type CoverPreflightOptions } from "../lib/bookCoverPreflight";
import { downloadCoverPdf } from "../lib/bookCoverPdf";
import { coverGradientFromPalette, extractPaletteFromPixels, mergeCoverPalette } from "../lib/bookCoverPalette";
import { IMAGE_LIBRARY_CHANGED, listCoverImageAssets, saveCoverImageAsset, type CoverImageAsset } from "../lib/bookImageLibrary";
import { getCoverLayerClipboard, setCoverLayerClipboard } from "../lib/bookCoverClipboard";
import { deleteBrandPalette, readBrandPalettes, saveBrandPalette, type CoverBrandPalette } from "../lib/bookCoverBrandPalettes";
import { loadCoverHistory, saveCoverHistory } from "../lib/bookCoverHistory";
import {
  styleCoverSelection,
  deleteLayerStylePreset,
  readLayerStylePresets,
  saveLayerStylePreset,
  styleValuesFromLayer,
  type CoverLayerStylePreset,
  type CoverLayerStyleValues,
  type CoverStyleScope,
} from "../lib/bookCoverStyles";
import {
  addSavedCoverTemplate,
  coverTemplateFilename,
  createSavedCoverTemplate,
  deleteSavedCoverTemplate,
  parseCoverTemplateFile,
  readSavedCoverTemplates,
  renameCoverTemplate,
  saveCoverTemplate,
  saveCoverTemplateFile,
  savedTemplateDocument,
  serializeCoverTemplateFile,
  type SavedCoverTemplate,
} from "../lib/bookCoverLibrary";
import { useBooks } from "../store/books";
import { CoverImageFocus } from "./CoverImageFocus";
import { BookImageLibrary, SaveStudioImageButton } from "./BookImageLibrary";
import { liftCoverBackground, matchCoverImageRatio, renderCoverSelectionCanvas, resetCoverImageCrop, resetCoverImageTone } from "../lib/bookCoverImages";
import { CoverColorField, CoverColorSwatch, CoverColorProvider, useCoverColors } from "./CoverColorPicker";
import { CoverFontPicker, InstalledFontInput } from "./FontPicker";
import { matchingCoverLayerIds, moveCoverLayers, stepCoverLayers, type CoverLayerPlacement } from "../lib/bookCoverLayers";
import { notify } from "../store/toast";

const COVER_CSS = coverCss();
const FALLBACK_ACCENT = "#a56b3e";

type SaveState = "saved" | "dirty" | "saving";

interface CommitOptions {
  history?: boolean;
  key?: string;
}

interface CoverHistoryEntry {
  cover: BookCoverDesign;
  label: string;
  at: number;
}

interface LayerMenuState {
  x: number;
  y: number;
  layerId: string;
}

const DEFAULT_ERASER: CoverEraserSettings = {
  mode: "erase",
  shape: "round",
  size: 0.35,
  hardness: 0.72,
  roundness: 1,
  angle: 0,
  opacity: 1,
};

interface CoverEraserSettings {
  mode: "erase" | "restore";
  shape: "round" | "square";
  size: number;
  hardness: number;
  roundness: number;
  angle: number;
  opacity: number;
}

interface CoverStageProps {
  book: Book;
  cover: BookCoverDesign;
  panel: CoverPanel;
  selectedId: string | null;
  selectedIds: string[];
  showGuides: boolean;
  showGrid: boolean;
  showBleed: boolean;
  previewing: boolean;
  eyedropper: boolean;
  eraser: CoverEraserSettings | null;
  handTool: boolean;
  zoomTool: boolean;
  imagePanMode: boolean;
  zoom: number;
  autoFit: boolean;
  onSelect: (id: string | null, additive?: boolean) => void;
  onZoom: (value: number) => void;
  onFit: () => void;
  onLayersChange: (updates: Array<{ id: string; patch: Partial<CoverLayer> }>, options?: CommitOptions) => void;
  onInteractionStart: (key: string) => void;
  onInteractionEnd: () => void;
  onInteractionCancel: () => void;
  onEditText: (id: string) => void;
  onDropImage: (dataUrl: string, x: number, y: number, sourceWidth: number, sourceHeight: number) => void;
  onAddText: () => void;
  onAddImage: () => void;
  onOpenTemplates: () => void;
  onSample: (x: number, y: number, paletteOnly: boolean) => void;
  onContextMenu: (event: React.MouseEvent<HTMLElement>, layerId: string) => void;
  onGuideAdd: (axis: "x" | "y", spreadPosition: number) => void;
  onGuideChange: (id: string, spreadPosition: number) => void;
  onGuideDelete: (id: string) => void;
  onViewChange: (patch: Partial<Pick<BookCoverDocument, "showGuides" | "showGrid" | "showBleed">>, options?: CommitOptions) => void;
  onAlignSelection: (mode: CoverAlignMode) => void;
  onDistributeSelection: (axis: CoverDistributeAxis) => void;
  onGroupSelection: () => void;
  onDuplicateSelection: () => void;
  onDeleteSelection: () => void;
}

interface InspectorProps {
  book: Book;
  cover: BookCoverDesign;
  metrics: ReturnType<typeof coverMetrics>;
  selected: CoverLayer | null;
  selectedCount: number;
  selectionInspector?: ReactNode;
  pageEstimate: number;
  browserPageCount: number;
  browserPagination: BookPaginationMeasurement | null;
  verifiedPageCount: number;
  verifiedPagination: BookPaginationProof | null;
  onSelect: (id: string | null) => void;
  onRevealLayer: (id: string) => void;
  onUpdateLayer: (id: string, patch: Partial<CoverLayer>, options?: CommitOptions) => void;
  onUpdateCover: (patch: Partial<BookCoverDesign>, options?: CommitOptions) => void;
  onUpdateDoc: (doc: BookCoverDocument, options?: CommitOptions) => void;
  onApplyTemplate: () => void;
  onEstimatePages: () => void;
  onUseBrowserPages: () => void;
  onUseVerifiedPages: () => void;
  onPageCount: (value: number) => void;
  onPaperStock: (value: string) => void;
  onSpineOverride: (value: number) => void;
  onBleed: (value: number) => void;
  onTrimSize: (value: string) => void;
  onOpenSettings: () => void;
  onReplaceImage: () => void;
  onCopyImageToBackground: () => void;
  busyImageAction: boolean;
  onPickBackgroundImage: () => void;
  onUseBackgroundImage: (image: ReadCoverImage) => void;
  onLiftBackground: (tool?: "select" | "eraser") => void;
  onUploadBarcode: () => void;
  onClearBarcode: () => void;
  imagePanMode: boolean;
  onImagePanMode: (value: boolean) => void;
  stylePanel: ReactNode;
  onExtractPalette: (source: string, id: string) => void;
  onExtractViewPalette: () => void;
  extractingViewPalette: boolean;
  onOpenImageLibrary: (target: "add" | "replace" | "background") => void;
  imageLibrary: CoverImageAsset[];
  onUseLibraryImage: (asset: CoverImageAsset) => void;
  tool: string;
  eraser: CoverEraserSettings;
  onEraser: (settings: CoverEraserSettings) => void;
  onClearEraseMask: (id?: string) => void;
  onStartErasing: () => void;
  brandPalettes: CoverBrandPalette[];
  onSaveBrandPalette: () => void;
  onApplyBrandPalette: (palette: CoverBrandPalette) => void;
  onDeleteBrandPalette: (id: string) => void;
  focusContent: number;
}

interface LayerReveal {
  layerId: string | null;
}

interface LayerPanelProps {
  doc: BookCoverDocument;
  panel: CoverPanel;
  reveal: LayerReveal | null;
  onDismissReveal: () => void;
  drawer?: boolean;
  cover: BookCoverDesign;
  selectedId: string | null;
  selectedIds: string[];
  activeGroupId: string | null;
  tab: "layers" | "history";
  history: CoverHistoryEntry[];
  future: CoverHistoryEntry[];
  onTab: (tab: "layers" | "history") => void;
  onJumpHistory: (index: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSelect: (id: string | null, additive?: boolean) => void;
  onAdd: () => void;
  onAddGroup: () => void;
  onSelectGroup: (id: string) => void;
  onToggleVisible: (id: string) => void;
  onToggleLocked: (id: string) => void;
  onToggleGroupVisible: (id: string) => void;
  onToggleGroupLocked: (id: string) => void;
  onToggleGroupCollapsed: (id: string) => void;
  onRenameGroup: (id: string, name: string) => void;
  onUngroup: (id: string) => void;
  onAssignGroup: (layerId: string, groupId: string | null) => void;
  onCopySelection: () => void;
  onPasteSelection: () => void;
  onGroupSelection: () => void;
  onContextMenu: (event: React.MouseEvent<HTMLElement>, layerId: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onRenameLayer: (id: string, name: string) => void;
  onReorder: (id: string, direction: "up" | "down") => void;
  onReorderGroup: (id: string, direction: "up" | "down") => void;
  onReorderDrag: (id: string, targetId: string, placement: CoverLayerPlacement) => void;
  onCollapse: () => void;
}

interface TemplateModalProps {
  book: Book;
  cover: BookCoverDesign;
  savedTemplates: SavedCoverTemplate[];
  onApply: (templateId: string) => void;
  onApplySaved: (template: SavedCoverTemplate) => void;
  onDeleteSaved: (id: string) => void;
  onRenameSaved: (id: string, name: string) => void;
  onSaveCurrent: () => void;
  onImportTemplate: (template: SavedCoverTemplate) => void;
  onExportTemplate: (template: SavedCoverTemplate) => void;
  onClose: () => void;
}

interface ReadCoverImage {
  src: string;
  width: number;
  height: number;
  alt?: string;
  credit?: string;
  license?: string;
}

function readImageFile(file: File | null, maxMb = 16): Promise<ReadCoverImage> {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error("No file selected."));
    if (!file.type.startsWith("image/")) return reject(new Error("Choose a PNG, JPEG, WebP, GIF, or SVG image."));
    if (file.size > maxMb * 1024 * 1024) return reject(new Error(`Choose an image smaller than ${maxMb} MB.`));
    const reader = new FileReader();
    reader.onload = () => {
      const src = typeof reader.result === "string" ? reader.result : "";
      if (!src) {
        reject(new Error("The image could not be read."));
        return;
      }
      const image = new Image();
      image.onload = () => resolve({ src, width: image.naturalWidth || 0, height: image.naturalHeight || 0 });
      image.onerror = () => reject(new Error("The image could not be decoded. Choose another image."));
      image.src = src;
    };
    reader.onerror = () => reject(new Error(String(reader.error ?? "The image could not be read.")));
    reader.readAsDataURL(file);
  });
}

function layerLabel(type: CoverLayerType) {
  if (type === "text") return "Text";
  if (type === "image") return "Image";
  if (type === "shape") return "Shape";
  if (type === "line") return "Line";
  if (type === "symbol") return "Ornament";
  if (type === "artwork") return "Artwork";
  return "Barcode";
}

function LayerThumb({ layer, cover }: { layer: CoverLayer; cover: BookCoverDesign }) {
  if (layer.type === "image" && layer.src) {
    return <span className="cover-layer-thumb"><img src={layer.src} alt="" draggable={false} style={{ objectFit: layer.fit === "contain" ? "contain" : "cover" }} /></span>;
  }
  if (layer.type === "artwork") {
    return <span className="cover-layer-thumb"><img src={coverArtworkDataUrl(layer)} alt="" draggable={false} /></span>;
  }
  if (layer.type === "barcode") {
    return <span className="cover-layer-thumb thumb-barcode" dangerouslySetInnerHTML={{ __html: barcodeSvgMarkup(cover.isbn, layer.barColor) }} />;
  }
  if (layer.type === "shape") {
    const shapeColor = layer.fill.type === "solid" ? layer.fill.color : layer.fill.gradient.stops[0]?.color ?? "#a56b3e";
    if (layer.shape === "rectangle" || layer.shape === "ellipse") {
      return <span className="cover-layer-thumb"><span className="thumb-fill" style={{ background: shapeColor, borderRadius: layer.shape === "ellipse" ? "50%" : `${Math.min(6, layer.radius * 60)}px` }} /></span>;
    }
    return <span className="cover-layer-thumb"><svg viewBox="0 0 100 100"><path d={coverShapePath(layer.shape)} fill={shapeColor} /></svg></span>;
  }
  if (layer.type === "line") {
    return <span className="cover-layer-thumb"><span className="thumb-line" style={{ borderColor: layer.color, borderTopStyle: layer.dash === "dashed" ? "dashed" : layer.dash === "dotted" ? "dotted" : "solid" }} /></span>;
  }
  if (layer.type === "symbol") {
    return <span className="cover-layer-thumb"><span className="thumb-symbol" style={{ color: layer.color }}>{layer.glyph}</span></span>;
  }
  if (layer.type === "image") {
    return <span className="cover-layer-thumb"><FileImage size={13} /></span>;
  }
  return <span className="cover-layer-thumb"><span className="thumb-text" style={{ color: layer.color, fontFamily: coverFontCss(layer.fontFamily, layer.customFont), fontWeight: layer.fontWeight, fontStyle: layer.italic ? "italic" : "normal" }}>{layer.uppercase ? "AA" : "Aa"}</span></span>;
}

function selectedLayerName(layer: CoverLayer | null) {
  if (!layer) return "Document";
  return layer.name || layerLabel(layer.type);
}

function normalizeWheelDelta(event: WheelEvent) {
  return event.deltaMode === 1 ? event.deltaY * 18 : event.deltaMode === 2 ? event.deltaY * 300 : event.deltaY;
}

interface CoverMaskEditor {
  layerId: string;
  layerWidth: number;
  layerHeight: number;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  sourceMask: string;
  ready: boolean;
  pending: Array<{ x: number; y: number }>;
  lastX: number | null;
  lastY: number | null;
  changed: boolean;
  lastEmit: number;
}

function eraserRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.arcTo(x + width, y, x + width, y + r, r);
  ctx.lineTo(x + width, y + height - r);
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
  ctx.lineTo(x + r, y + height);
  ctx.arcTo(x, y + height, x, y + height - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function stampEraserMask(editor: CoverMaskEditor, settings: CoverEraserSettings, x: number, y: number) {
  const ctx = editor.ctx;
  const pxPerInch = editor.width / Math.max(0.02, editor.layerWidth);
  const radius = Math.max(0.75, (settings.size * pxPerInch) / 2);
  const opacity = Math.max(0.01, Math.min(1, settings.opacity));
  const hardness = Math.max(0, Math.min(1, settings.hardness));
  const roundness = Math.max(0.05, Math.min(1, settings.roundness));
  const paint = `rgba(255,255,255,${opacity})`;
  const clear = "rgba(255,255,255,0)";
  ctx.save();
  ctx.globalCompositeOperation = settings.mode === "erase" ? "destination-out" : "source-over";
  ctx.translate(x, y);
  ctx.rotate((settings.angle * Math.PI) / 180);
  ctx.scale(1, roundness);
  if (settings.shape === "round") {
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    gradient.addColorStop(0, paint);
    gradient.addColorStop(Math.max(0.001, hardness), paint);
    gradient.addColorStop(1, clear);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const gradientRadius = radius * 1.45;
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, gradientRadius);
    gradient.addColorStop(0, paint);
    gradient.addColorStop(Math.max(0.001, Math.min(0.995, hardness)), paint);
    gradient.addColorStop(1, clear);
    ctx.fillStyle = hardness >= 0.999 ? paint : gradient;
    eraserRoundRect(ctx, -radius, -radius, radius * 2, radius * 2, Math.min(radius * 0.16, 3));
    ctx.fill();
  }
  ctx.restore();
}

function strokeEraserMask(editor: CoverMaskEditor, settings: CoverEraserSettings, x: number, y: number) {
  if (!editor.ready) {
    editor.pending.push({ x, y });
    editor.changed = true;
    return;
  }
  if (editor.lastX === null || editor.lastY === null) {
    stampEraserMask(editor, settings, x, y);
  } else {
    const distance = Math.hypot(x - editor.lastX, y - editor.lastY);
    const pxPerInch = editor.width / Math.max(0.02, editor.layerWidth);
    const spacing = Math.max(1, ((settings.size * pxPerInch) / 2) * 0.35);
    const steps = Math.max(1, Math.ceil(distance / spacing));
    for (let step = 1; step <= steps; step += 1) {
      stampEraserMask(editor, settings, editor.lastX + ((x - editor.lastX) * step) / steps, editor.lastY + ((y - editor.lastY) * step) / steps);
    }
  }
  editor.lastX = x;
  editor.lastY = y;
  editor.changed = true;
}

function parseNumeric(value: string, fallback: number) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function formatDimension(value: number) {
  return `${Math.round(value * 100) / 100}`;
}

function pageCountFor(book: Book, chapters: Chapter[]) {
  return estimatedCoverPageCount(book, chapters);
}

function historyLabel(key?: string) {
  if (!key) return "Edited cover";
  const value = key.toLocaleLowerCase();
  if (value.startsWith("template:saved:")) return "Applied saved template";
  if (value.startsWith("preflight-fix:")) return "Applied preflight fix";
  const template = COVER_TEMPLATE_PRESETS.find((preset) => value === `template:${preset.id}`);
  if (template) return `Applied ${template.label}`;
  if (value.startsWith("group:create")) return "Grouped layers";
  if (value.startsWith("group:add")) return "Created group";
  if (value.startsWith("group:ungroup")) return "Ungrouped layers";
  if (value.startsWith("group:assign")) return "Moved layer into group";
  if (value.startsWith("group:update")) {
    if (value.endsWith(":collapsed")) return "Collapsed group";
    if (value.endsWith(":visible")) return "Changed group visibility";
    if (value.endsWith(":locked")) return "Changed group lock";
    if (value.endsWith(":name")) return "Renamed group";
    return "Updated group";
  }
  if (value.startsWith("erase:clear")) return "Cleared erase mask";
  if (value.startsWith("erase:restore")) return "Restored image pixels";
  if (value.startsWith("erase:")) return "Erased image pixels";
  if (value.startsWith("pan:")) return "Repositioned image";
  if (value.startsWith("clip:")) return "Changed clipping mask";
  if (value.startsWith("highlight-")) return "Changed text highlight";
  if (value.startsWith("palette:image:")) return "Extracted image palette";
  if (value.startsWith("palette:view:")) return "Extracted artboard palette";
  if (value.startsWith("gradient:palette")) return "Set gradient from palette";
  if (value.startsWith("palette:brand:")) return "Applied brand palette";
  if (value === "style:paste") return "Pasted layer style";
  if (value.startsWith("style:preset:")) return "Applied layer style";
  if (value.startsWith("move:")) return "Moved layer";
  if (value.startsWith("resize:")) return "Resized layer";
  if (value.startsWith("rotate:")) return "Rotated layer";
  if (value.startsWith("selection-resize:")) return "Resized selection";
  if (value.startsWith("selection-rotate:")) return "Rotated selection";
  if (value.startsWith("transform:")) return "Transformed selection";
  if (value.startsWith("add:")) return `Added ${value.slice(4)} layer`;
  if (value.startsWith("duplicate:")) return "Duplicated layers";
  if (value.startsWith("delete:")) return "Deleted layers";
  if (value.startsWith("reorder")) return "Reordered layers";
  if (value.startsWith("nudge")) return "Nudged layers";
  if (value.startsWith("align")) return "Aligned layers";
  if (value.startsWith("distribute")) return "Distributed layers";
  if (value.startsWith("guide:add")) return "Added guide";
  if (value.startsWith("guide-delete")) return "Removed guide";
  if (value.startsWith("guide:")) return "Moved guide";
  if (value.startsWith("shadow")) return "Changed layer shadow";
  if (value.startsWith("glow")) return "Changed layer glow";
  if (value === "eyedropper") return "Sampled colour";
  if (value.startsWith("palette")) return "Updated palette";
  if (value === "isbn") return "Updated ISBN";
  if (value.startsWith("barcode")) return "Updated barcode";
  if (value.startsWith("background")) return "Changed background";
  if (value.startsWith("setup:")) return "Updated print setup";
  if (value.startsWith("proof:")) return "Updated print proof overlays";
  if (value.startsWith("image-preset")) return "Applied image look";
  if (value.startsWith("image-reset")) return "Reset image grading";
  if (value.startsWith("mask")) return "Changed image mask";
  if (value.startsWith("tint")) return "Changed duotone tint";
  if (value.startsWith("focus")) return "Adjusted crop focus";
  if (value.startsWith("flip")) return "Flipped image";
  if (value.startsWith("gray") || value.startsWith("sepia")) return "Changed image tone";
  if (/^(brightness|contrast|saturation|hue|blur)/.test(value)) return "Adjusted image tone";
  if (value.startsWith("visible:")) return "Toggled layer visibility";
  if (value.startsWith("lock:")) return "Toggled layer lock";
  if (value.startsWith("name:")) return "Renamed layer";
  if (value.startsWith("opacity") || value.startsWith("blend")) return "Changed layer blending";
  if (value.startsWith("text:")) return "Edited text";
  if (value.startsWith("font:") || value.startsWith("size:") || value.startsWith("weight:") || value.startsWith("italic:") || value.startsWith("case:") || value.startsWith("leading:") || value.startsWith("tracking:")) return "Changed typography";
  if (value.startsWith("effect")) return "Changed text effect";
  if (value.startsWith("color")) return "Changed colour";
  if (value.startsWith("fill")) return "Changed fill";
  if (value.startsWith("shape") || value.startsWith("stroke") || value.startsWith("dash")) return "Changed shape";
  if (value.startsWith("line-color")) return "Changed rule colour";
  if (value.startsWith("symbol-color") || value.startsWith("glyph")) return "Changed ornament";
  if (value.startsWith("graphic")) return "Changed artwork";
  if (/^(x|y|w|h|rot|panel):/.test(value) || value.startsWith("fill-panel")) return "Transformed layer";
  if (value === "guides" || value === "grid" || value === "rulers" || value === "bleed-overlay") return "Changed canvas view";
  return "Edited cover";
}

function graphicAspect(graphic: BookGraphic) {
  const match = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(graphic.svg);
  if (!match) return 1;
  const width = Number.parseFloat(match[1]);
  const height = Number.parseFloat(match[2]);
  return width > 0 && height > 0 ? height / width : 1;
}

/* ========================================================================== */

export function CoverArtwork({
  book,
  layout,
  className = "",
  panel = "wrap",
  fit = true,
}: {
  book: Book;
  layout: BookLayout;
  className?: string;
  panel?: CoverPanel;
  fit?: boolean;
}) {
  const [availableWidth, setAvailableWidth] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const usesDocument = hasCoverDocument(layout.cover);
  const artwork = useMemo(() => usesDocument
    ? coverDocMarkup(book, layout.cover, panel)
    : coverMarkup(book, layout), [book, layout, panel, usesDocument]);
  useEffect(() => {
    if (!usesDocument || !fit) return;
    const element = containerRef.current;
    if (!element) return;
    const update = () => setAvailableWidth(element.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [usesDocument, fit]);
  if (usesDocument) {
    const metrics = coverMetrics(book.trim_size, layout.cover);
    const rect = coverPanelRect(metrics, panel);
    const scale = fit ? (availableWidth > 0 ? availableWidth / (rect.width * 96) : 0) : 1;
    return (
      <div ref={containerRef} className={`books-cover-art-frame books-wrap-art-frame ${className}`} style={fit && scale > 0 ? { height: rect.height * 96 * scale } : undefined}>
        <style>{COVER_CSS}</style>
        {fit && scale === 0 ? null : (
          <div
            style={fit ? { width: rect.width * 96, height: rect.height * 96, transform: `scale(${scale})`, transformOrigin: "0 0" } : undefined}
            dangerouslySetInnerHTML={{ __html: artwork }}
          />
        )}
      </div>
    );
  }
  return <div className={`books-cover-art-frame ${className}`}><style>{COVER_CSS}</style><div dangerouslySetInnerHTML={{ __html: artwork }} /></div>;
}

/* ========================================================================== */

export function CoverScreen({
  book,
  chapters,
  onOpenChapter,
  onNavigate,
}: {
  book: Book;
  chapters: Chapter[];
  onOpenChapter: (id: number) => void;
  onNavigate?: (screen: "library" | "manuscript" | "outline" | "settings" | "export" | "cover") => void;
}) {
  const updateBook = useBooks((state) => state.updateBook);
  const [layout, setLayout] = useState<BookLayout>(() => layoutForBook(book));
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [extraSelectedIds, setExtraSelectedIds] = useState<string[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [panel, setPanel] = useState<CoverPanel>("wrap");
  const [tool, setTool] = useState<string>("select");
  const [showLayers, setShowLayers] = useState(true);
  const [layerDrawerOpen, setLayerDrawerOpen] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [imagePanMode, setImagePanMode] = useState(false);
  const [eraser, setEraser] = useState<CoverEraserSettings>(DEFAULT_ERASER);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  const [savedTemplates, setSavedTemplates] = useState<SavedCoverTemplate[]>(() => readSavedCoverTemplates());
  const [stylePresets, setStylePresets] = useState<CoverLayerStylePreset[]>(() => readLayerStylePresets());
  const [styleClipboard, setStyleClipboard] = useState<CoverLayerStyleValues | null>(null);
  const [styleScope, setStyleScope] = useState<CoverStyleScope>("all");
  const [imageLibrary, setImageLibrary] = useState<CoverImageAsset[]>([]);
  const [imageLibraryTarget, setImageLibraryTarget] = useState<"add" | "replace" | "background" | null>(null);
  const [arrangeReference, setArrangeReference] = useState<StudioArrangeReference>("selection");
  const [arrangeSpacing, setArrangeSpacing] = useState<StudioSpacing>("gaps");
  const [brandPalettes, setBrandPalettes] = useState<CoverBrandPalette[]>(() => readBrandPalettes());
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [symbolOpen, setSymbolOpen] = useState(false);
  const [artworkOpen, setArtworkOpen] = useState(false);
  const [mockupOpen, setMockupOpen] = useState(false);
  const [mockupFormat, setMockupFormat] = useState<CoverMockupFormat>("paperback");
  const [layerMenu, setLayerMenu] = useState<LayerMenuState | null>(null);
  const [preflightOpen, setPreflightOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [autoFit, setAutoFit] = useState(true);
  const [dpi, setDpi] = useState(300);
  const [pdfx, setPdfx] = useState(false);
  const [proofWatermark, setProofWatermark] = useState(false);
  const [busyImageAction, setBusyImageAction] = useState(false);
  const [busyDownload, setBusyDownload] = useState<string | null>(null);
  const [extractingViewPalette, setExtractingViewPalette] = useState(false);
  const [history, setHistory] = useState<CoverHistoryEntry[]>([]);
  const [future, setFuture] = useState<CoverHistoryEntry[]>([]);
  const [historyReady, setHistoryReady] = useState(false);
  const [sideTab, setSideTab] = useState<"layers" | "history">("layers");
  const [layerReveal, setLayerReveal] = useState<LayerReveal | null>(null);
  const [focusContent, setFocusContent] = useState(0);
  const layoutRef = useRef(layout);
  const bookRef = useRef(book);
  const dirtyRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const colorSampleRef = useRef<{ cover: BookCoverDesign; layerId: string | null; apply: (color: string) => void } | null>(null);
  const sampleRequest = useRef(0);
  const mounted = useRef(false);
  const colorRef = useRef(book.cover_color || FALLBACK_ACCENT);
  const barcodeInputRef = useRef<HTMLInputElement | null>(null);
  const replaceImageInputRef = useRef<HTMLInputElement | null>(null);
  const backgroundImageInputRef = useRef<HTMLInputElement | null>(null);
  const lastHistoryKeyRef = useRef("");
  const lastHistoryTimeRef = useRef(0);
  const historyRef = useRef(history);
  const futureRef = useRef(future);
  const historyTouchedRef = useRef(false);
  const interactionCheckpointRef = useRef<{ cover: BookCoverDesign; history: CoverHistoryEntry[]; future: CoverHistoryEntry[] } | null>(null);
  historyRef.current = history;
  futureRef.current = future;
  bookRef.current = book;

  const cover = layout.cover;
  const doc = cover.doc;
  const metrics = useMemo(() => coverMetrics(book.trim_size, cover), [book.trim_size, cover.pageCount, cover.paperStock, cover.spineWidthOverride, cover.bleed]);
  const preflightOutput = useMemo(() => ({ dpi, pdfx, marks: true }), [dpi, pdfx]);
  const selected = doc.layers.find((layer) => layer.id === selectedLayerId) ?? null;
  useEffect(() => {
    if (imagePanMode && selected?.type !== "image") setImagePanMode(false);
  }, [imagePanMode, selected?.type]);

  useEffect(() => {
    if (tool === "eraser" || tool === "hand" || tool === "zoom") setImagePanMode(false);
    if (tool !== "eyedropper") {
      colorSampleRef.current = null;
      sampleRequest.current += 1;
    }
  }, [tool]);
  const selectedIds = useMemo(
    () => selectedLayerId ? [selectedLayerId, ...extraSelectedIds.filter((id) => id !== selectedLayerId)] : [],
    [selectedLayerId, extraSelectedIds],
  );
  const selectedLayers = useMemo(() => doc.layers.filter((layer) => selectedIds.includes(layer.id)), [doc.layers, selectedIds]);
  const sampleView = useRef({ panel, selectedIds });
  sampleView.current = { panel, selectedIds };
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const pageEstimate = useMemo(() => pageCountFor(book, chapters), [book, chapters]);
  const browserPagination = useMemo(() => readBookPaginationMeasurement(book, chapters, {
    includesCover: cover.enabled,
    includesContents: book.toc_enabled,
  }), [book, chapters, cover.enabled, book.toc_enabled]);
  const browserPageCount = browserPagination?.interiorPageCount ?? 0;
  const paginationProof = useMemo(() => readBookPaginationProof(book, chapters, {
    includesCover: cover.enabled,
    includesContents: book.toc_enabled,
  }), [book, chapters, cover.enabled, book.toc_enabled]);
  const verifiedPageCount = paginationProof?.interiorPageCount ?? 0;
  const coverChapter = chapters.find((chapter) => chapter.chapter_kind === "cover") ?? null;
  const designPanel: Exclude<CoverPanel, "wrap"> = panel === "wrap" ? "front" : panel;
  const panelWidth = designPanel === "back" ? metrics.panelWidths.back : designPanel === "spine" ? metrics.panelWidths.spine : metrics.panelWidths.front;
  const shelfColor = doc.background.type === "solid" ? doc.background.color : doc.background.gradient.stops[0]?.color || book.cover_color || FALLBACK_ACCENT;
  colorRef.current = /^#[0-9a-f]{6}$/i.test(shelfColor) ? shelfColor : colorRef.current;

  const saveNow = (nextLayout: BookLayout = layoutRef.current) => {
    const currentBook = bookRef.current;
    return updateBook(currentBook.id, bookInputFromBook({ ...currentBook, cover_color: colorRef.current }, serializeBookLayout(nextLayout)));
  };

  const scheduleSave = (nextLayout: BookLayout) => {
    layoutRef.current = nextLayout;
    dirtyRef.current = true;
    setSaveState("dirty");
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setSaveState("saving");
      void saveNow(nextLayout).then(() => {
        if (layoutRef.current === nextLayout) {
          dirtyRef.current = false;
          setSaveState("saved");
        }
      }).catch((error) => {
        setSaveState("dirty");
        notify("error", "Cover design could not be saved", String(error));
      });
    }, 720);
  };

  const pushHistory = useCallback((snapshot: BookCoverDesign, key?: string) => {
    historyTouchedRef.current = true;
    const now = Date.now();
    if (key && key === lastHistoryKeyRef.current && now - lastHistoryTimeRef.current < 650) {
      lastHistoryTimeRef.current = now;
      return;
    }
    lastHistoryKeyRef.current = key ?? "";
    lastHistoryTimeRef.current = now;
    setHistory((items) => [...items.slice(-49), { cover: snapshot, label: historyLabel(key), at: now }]);
    setFuture([]);
  }, []);

  const applyLayout = (next: BookLayout, options: CommitOptions = {}, previousCover = layoutRef.current.cover) => {
    if (options.history !== false) pushHistory(previousCover, options.key);
    layoutRef.current = next;
    setLayout(next);
    scheduleSave(next);
  };

  const updateCover = (patch: Partial<BookCoverDesign>, options: CommitOptions = {}) => {
    const current = layoutRef.current;
    applyLayout({ ...current, cover: { ...current.cover, ...patch } }, options, current.cover);
  };

  const updateDoc = (nextDoc: BookCoverDocument, options: CommitOptions = {}) => {
    updateCover({ doc: nextDoc }, options);
  };

  const updateLayer = useCallback((id: string, patch: Partial<CoverLayer>, options: CommitOptions = {}) => {
    const current = layoutRef.current.cover;
    const layer = current.doc.layers.find((item) => item.id === id);
    if (!layer) return;
    const layers = current.doc.layers.map((item) => item.id === id ? ({ ...item, ...patch } as CoverLayer) : item);
    const nextCover = { ...current, doc: { ...current.doc, layers } };
    applyLayout({ ...layoutRef.current, cover: nextCover }, options, current);
  }, []);

  const updateLayers = useCallback((updates: Array<{ id: string; patch: Partial<CoverLayer> }>, options: CommitOptions = {}) => {
    if (updates.length === 0) return;
    const current = layoutRef.current.cover;
    const patches = new Map(updates.map((update) => [update.id, update.patch]));
    const layers = current.doc.layers.map((layer) => patches.has(layer.id) ? ({ ...layer, ...patches.get(layer.id) } as CoverLayer) : layer);
    const nextCover = { ...current, doc: { ...current.doc, layers } };
    applyLayout({ ...layoutRef.current, cover: nextCover }, options, current);
  }, []);

  const restoreCover = (snapshot: BookCoverDesign) => {
    lastHistoryKeyRef.current = "";
    lastHistoryTimeRef.current = 0;
    const next = { ...layoutRef.current, cover: snapshot };
    layoutRef.current = next;
    setLayout(next);
    scheduleSave(next);
  };

  const undo = useCallback(() => {
    historyTouchedRef.current = true;
    const items = historyRef.current;
    if (items.length === 0) return;
    const previous = items[items.length - 1];
    const currentCover = layoutRef.current.cover;
    setHistory(items.slice(0, -1));
    setFuture((next) => [{ cover: currentCover, label: previous.label, at: Date.now() }, ...next].slice(0, 50));
    restoreCover(previous.cover);
  }, []);

  const redo = useCallback(() => {
    historyTouchedRef.current = true;
    const items = futureRef.current;
    if (items.length === 0) return;
    const next = items[0];
    const currentCover = layoutRef.current.cover;
    setFuture(items.slice(1));
    setHistory((previous) => [...previous.slice(-49), { cover: currentCover, label: next.label, at: Date.now() }]);
    restoreCover(next.cover);
  }, []);

  const jumpToHistory = useCallback((index: number) => {
    historyTouchedRef.current = true;
    const items = historyRef.current;
    if (index < 0 || index >= items.length) return;
    const target = items[index];
    const currentCover = layoutRef.current.cover;
    const futureEntries: CoverHistoryEntry[] = [
      ...items.slice(index, items.length - 1).map((entry, offset) => ({
        cover: items[index + offset + 1].cover,
        label: entry.label,
        at: entry.at,
      })),
      { cover: currentCover, label: items[items.length - 1].label, at: Date.now() },
      ...futureRef.current,
    ];
    setHistory(items.slice(0, index));
    setFuture(futureEntries.slice(0, 50));
    restoreCover(target.cover);
  }, []);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 1180px)");
    const update = (event: MediaQueryListEvent) => { if (!event.matches) setLayerDrawerOpen(false); };
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = () => void listCoverImageAssets().then((assets) => { if (active) setImageLibrary(assets); });
    refresh();
    window.addEventListener(IMAGE_LIBRARY_CHANGED, refresh);
    return () => { active = false; window.removeEventListener(IMAGE_LIBRARY_CHANGED, refresh); };
  }, []);

  useEffect(() => {
    const next = layoutForBook(book);
    let initial = next;
    const needsSeed = !next.cover.doc.templateId && next.cover.doc.layers.length === 0 && !next.cover.doc.backgroundImage?.src;
    if (needsSeed) {
      const estimatedPages = estimatedCoverPageCount(book, chapters);
      const seededCover = { ...next.cover, pageCount: estimatedPages > 0 ? estimatedPages : next.cover.pageCount };
      const seededDoc = createInitialCoverDocument(book, seededCover);
      initial = { ...next, cover: { ...seededCover, enabled: true, doc: seededDoc } };
    }
    layoutRef.current = initial;
    setLayout(initial);
    setSelectedLayerId(null);
    setExtraSelectedIds([]);
    setPanel("wrap");
    setLayerReveal(null);
    setStyleScope("all");
    setActiveGroupId(null);
    setImageLibraryTarget(null);
    setTool("select");
    colorSampleRef.current = null;
    setHistory([]);
    setFuture([]);
    historyTouchedRef.current = false;
    setHistoryReady(false);
    dirtyRef.current = false;
    setSaveState("saved");
    if (needsSeed) scheduleSave(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id]);

  useEffect(() => {
    let active = true;
    historyTouchedRef.current = false;
    setHistoryReady(false);
    void loadCoverHistory(book.id).then((stored) => {
      if (!active) return;
      if (!historyTouchedRef.current && stored) {
        setHistory(stored.history);
        setFuture(stored.future);
      }
      setHistoryReady(true);
    }).catch(() => {
      if (active) setHistoryReady(true);
    });
    return () => { active = false; };
  }, [book.id]);

  useEffect(() => {
    if (!historyReady) return;
    const timer = window.setTimeout(() => {
      void saveCoverHistory(book.id, history, future);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [book.id, history, future, historyReady]);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    if (dirtyRef.current && bookRef.current.id === book.id) {
      void saveNow(layoutRef.current).catch((error) => notify("error", "Cover design could not be saved", String(error)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id]);

  useEffect(() => {
    const layerIds = new Set(doc.layers.map((layer) => layer.id));
    setExtraSelectedIds((ids) => ids.filter((id) => layerIds.has(id)));
    if (selectedLayerId && !layerIds.has(selectedLayerId)) setSelectedLayerId(null);
  }, [doc.layers, selectedLayerId]);

  const selectLayer = (id: string | null, additive = false) => {
    setLayerReveal(null);
    if (!id) {
      setSelectedLayerId(null);
      setExtraSelectedIds([]);
      setActiveGroupId(null);
      return;
    }
    if (additive) {
      if (selectedLayerId === id) {
        const [next, ...rest] = extraSelectedIds;
        setSelectedLayerId(next ?? null);
        setExtraSelectedIds(rest);
        return;
      }
      if (extraSelectedIds.includes(id)) {
        setExtraSelectedIds(extraSelectedIds.filter((item) => item !== id));
        return;
      }
      if (!selectedLayerId) setSelectedLayerId(id);
      else setExtraSelectedIds([...extraSelectedIds, id]);
      return;
    }
    setSelectedLayerId(id);
    setExtraSelectedIds([]);
    const layer = layoutRef.current.cover.doc.layers.find((item) => item.id === id);
    setActiveGroupId(layer?.groupId ?? null);
    if (layer && layer.panel !== "wrap" && panel !== "wrap" && layer.panel !== panel) {
      setPanel(layer.panel);
      setAutoFit(true);
    }
  };

  const revealLayer = (id: string | null) => {
    if (id && !layoutRef.current.cover.doc.layers.some((layer) => layer.id === id)) return;
    selectLayer(id);
    if (!id) {
      setPanel("wrap");
      setAutoFit(true);
    }
    setTool("select");
    setSideTab("layers");
    setShowLayers(true);
    if (window.matchMedia("(max-width: 1180px)").matches) setLayerDrawerOpen(true);
    setLayerReveal({ layerId: id });
  };

  const openLayerMenu = (event: React.MouseEvent<HTMLElement>, layerId: string) => {
    event.preventDefault();
    event.stopPropagation();
    if (!selectedIds.includes(layerId)) selectLayer(layerId);
    setLayerMenu({ x: event.clientX, y: event.clientY, layerId });
  };

  const addLayer = (layer: CoverLayer, targetPanel: CoverPanel = layer.panel) => {
    const current = layoutRef.current.cover;
    const groupedLayer = activeGroupId && !layer.groupId ? { ...layer, groupId: activeGroupId } : layer;
    updateDoc({ ...current.doc, templateId: current.doc.templateId || "custom", layers: [...current.doc.layers, groupedLayer] }, { key: `add:${layer.type}` });
    setSelectedLayerId(groupedLayer.id);
    setExtraSelectedIds([]);
    if (targetPanel !== "wrap" && panel !== "wrap" && panel !== targetPanel) setPanel(targetPanel);
  };

  const makeTextLayer = () => {
    const target = designPanel;
    const width = target === "spine" ? Math.max(0.6, metrics.trimHeight * 0.72) : Math.max(0.8, panelWidth - 1);
    const height = target === "spine" ? Math.max(0.2, metrics.spineWidth * 0.6) : 1.1;
    const layer = textLayer({
      id: newCoverLayerId("text"),
      name: "Text",
      panel: target,
      x: target === "spine" ? metrics.spineWidth / 2 - width / 2 : 0.5,
      y: target === "spine" ? metrics.trimHeight * 0.4 : 0.6,
      width,
      height,
      text: "Your text",
      fontFamily: target === "spine" ? "sans" : "display",
      fontSize: target === "spine" ? 9 : 24,
      fontWeight: 500,
      lineHeight: 1.1,
      letterSpacing: 0,
      rotation: target === "spine" ? -90 : 0,
      color: "#211b16",
    });
    addLayer(layer, target);
  };

  const makeShapeLayer = (shape: CoverShapeKind) => {
    const width = Math.min(panelWidth * 0.42, 2.2);
    addLayer(shapeLayer({
      id: newCoverLayerId(shape),
      name: shape === "rectangle" ? "Rectangle" : shape.charAt(0).toUpperCase() + shape.slice(1),
      panel: designPanel,
      x: Math.max(0.2, panelWidth * 0.5 - width / 2),
      y: Math.max(0.2, metrics.trimHeight * 0.35),
      width,
      height: shape === "ellipse" ? width : width * 0.72,
      shape,
      fill: coverFill(cover.accentColor || FALLBACK_ACCENT),
      strokeWidth: 0,
    }), designPanel);
  };

  const makeLineLayer = () => addLayer(lineLayer({
    id: newCoverLayerId("line"),
    name: "Rule",
    panel: designPanel,
    x: Math.max(0.2, panelWidth * 0.12),
    y: metrics.trimHeight * 0.3,
    width: Math.max(0.5, panelWidth * 0.76),
    height: 0.012,
    color: cover.accentColor || FALLBACK_ACCENT,
  }), designPanel);

  const makeSymbolLayer = (glyph: string) => {
    const size = Math.min(panelWidth * 0.22, 0.9);
    addLayer(symbolLayer({
      id: newCoverLayerId("symbol"),
      name: "Ornament",
      panel: designPanel,
      x: Math.max(0.1, panelWidth * 0.5 - size / 2),
      y: Math.max(0.1, metrics.trimHeight * 0.18),
      width: size,
      height: size,
      glyph,
      color: cover.accentColor || FALLBACK_ACCENT,
    }), designPanel);
    setSymbolOpen(false);
  };

  const makeArtworkLayer = (graphic: BookGraphic) => {
    const aspect = graphicAspect(graphic);
    let width = Math.min(panelWidth * 0.64, Math.max(0.7, panelWidth * (graphic.width / 100)));
    let height = width * aspect;
    if (height > metrics.trimHeight * 0.72) {
      height = metrics.trimHeight * 0.72;
      width = height / aspect;
    }
    addLayer(artworkLayer({
      id: newCoverLayerId("artwork"),
      name: graphic.label,
      panel: designPanel,
      x: Math.max(0.1, panelWidth * 0.5 - width / 2),
      y: Math.max(0.1, metrics.trimHeight * 0.18),
      width,
      height,
      graphicId: graphic.id,
      color: cover.accentColor || FALLBACK_ACCENT,
    }), designPanel);
    setArtworkOpen(false);
  };

  const makeBarcodeLayer = () => {
    const width = Math.min(2.05, metrics.panelWidths.back * 0.42);
    const height = width * 0.59;
    addLayer(barcodeLayer({
      id: newCoverLayerId("barcode"),
      name: "ISBN barcode",
      panel: "back",
      x: Math.max(0.2, metrics.panelWidths.back - width - 0.5),
      y: Math.max(0.2, metrics.trimHeight - height - 0.5),
      width,
      height,
      showText: true,
    }), "back");
    setPanel("back");
  };

  const refreshImageLibrary = async () => {
    setImageLibrary(await listCoverImageAssets());
  };

  const rememberCoverImage = async (name: string, image: ReadCoverImage) => {
    if (!image.src) return;
    const asset = await saveCoverImageAsset({ name, src: image.src, width: image.width, height: image.height });
    if (asset) await refreshImageLibrary();
    else notify("info", "Image placed without a library copy", "The library may be full or local storage unavailable. Your placed image is still embedded in this book.");
  };

  const replaceImage = async (file: File | null) => {
    if (!selected || selected.type !== "image") return;
    const sourceBookId = bookRef.current.id;
    try {
      const image = await readImageFile(file);
      if (bookRef.current.id !== sourceBookId || layoutRef.current.cover.doc.layers.find((layer) => layer.id === selected.id) !== selected) {
        notify("info", "The image changed", "Select the current image before replacing it.");
        return;
      }
      const name = file?.name.replace(/\.[^.]+$/, "").slice(0, 50) || selected.name;
      updateLayer(selected.id, { src: image.src, sourceWidth: image.width, sourceHeight: image.height, name, alt: "", credit: "", license: "", eraseMask: "" }, { key: `replace-image:${selected.id}` });
      void rememberCoverImage(name, image);
    } catch (error) {
      notify("error", "Image could not be replaced", String(error));
    }
  };

  const useBackgroundImage = (image: ReadCoverImage) => {
    const current = layoutRef.current.cover;
    const existing = current.doc.backgroundImage;
    updateDoc({ ...current.doc, backgroundImage: {
      src: image.src, sourceWidth: image.width, sourceHeight: image.height,
      alt: image.alt ?? "", credit: image.credit ?? "", license: image.license ?? "",
      fit: existing?.fit ?? "cover", focusX: existing?.focusX ?? 0.5, focusY: existing?.focusY ?? 0.5,
      opacity: existing?.opacity ?? 1, blur: existing?.blur ?? 0,
      tint: existing?.tint ?? "#ffffff", tintStrength: existing?.tintStrength ?? 0,
    } }, { key: "background-image" });
  };

  const liftBackground = (nextTool: "select" | "eraser" = "select") => {
    const current = layoutRef.current.cover;
    const lifted = liftCoverBackground(current.doc, coverMetrics(bookRef.current.trim_size, current), newCoverLayerId("image"));
    if (!lifted) return;
    updateDoc(lifted.doc, { key: "background:lift" });
    setSelectedLayerId(lifted.layer.id);
    setExtraSelectedIds([]);
    setActiveGroupId(null);
    setPanel("wrap");
    setTool(nextTool);
    setAutoFit(true);
  };

  const copyImageToBackground = async () => {
    const current = layoutRef.current.cover;
    const source = current.doc.layers.find((layer) => layer.id === selectedLayerId);
    if (!source || source.type !== "image" || !source.src || coverLayerLocked(current.doc, source)) return;
    const sourceBook = bookRef.current;
    setBusyImageAction(true);
    try {
      const canvas = await renderCoverSelectionCanvas(sourceBook, current, [source.id], 300);
      if (bookRef.current.id !== sourceBook.id) return;
      const latest = layoutRef.current.cover.doc;
      if (latest.layers.find((layer) => layer.id === source.id) !== source) {
        notify("info", "The image changed", "Finish editing the image, then copy it to the background again.");
        return;
      }
      const src = canvas.toDataURL("image/webp", 0.98);
      if (src.length > 24_000_000) throw new Error("The rendered image is too large. Reduce the frame size before copying it to the background.");
      updateDoc({ ...latest, layers: latest.layers.map((layer) => layer.id === source.id ? { ...layer, visible: false } : layer), backgroundImage: {
        src, sourceWidth: canvas.width, sourceHeight: canvas.height,
        alt: source.alt, credit: source.credit, license: source.license,
        fit: "cover", focusX: 0.5, focusY: 0.5, opacity: 1, blur: 0, tint: "#ffffff", tintStrength: 0,
      } }, { key: "background:copy-image" });
      selectLayer(null);
      notify("success", "Image copied to background", "The original editable layer is kept hidden in Layers.");
    } catch (error) { notify("error", "Image could not be copied to background", String(error)); }
    finally { setBusyImageAction(false); }
  };

  const uploadBackgroundImage = async (file: File | null) => {
    if (!file) return;
    try {
      const image = await readImageFile(file);
      useBackgroundImage(image);
      void rememberCoverImage(file.name, image);
      notify("success", "Background image updated", file.name);
    } catch (error) {
      notify("error", "Background image could not be added", String(error));
    }
  };

  const uploadBarcode = async (file: File | null) => {
    try {
      const image = await readImageFile(file, 8);
      updateCover({ barcodeImage: image.src }, { key: "barcode-image" });
      notify("success", "Barcode image added");
    } catch (error) {
      notify("error", "Barcode image could not be added", String(error));
    }
  };

  const useManuscriptEstimate = () => {
    if (pageEstimate <= 0) {
      notify("info", "Add manuscript text first", "Page estimates need words in the manuscript.");
      return;
    }
    updatePageCount(pageEstimate);
  };

  const useVerifiedPageCount = () => {
    if (verifiedPageCount <= 0) {
      notify("info", "Verify a saved PDF first", "Export Studio can measure the final interior page count from a saved print proof.");
      return;
    }
    updatePageCount(verifiedPageCount);
  };

  const useBrowserPageCount = () => {
    if (browserPageCount <= 0) {
      notify("info", "Measure a browser proof first", "Open Export Studio → Print / PDF → Page map, then measure the browser proof.");
      return;
    }
    updatePageCount(browserPageCount);
  };

  const updatePageCount = (value: number) => {
    const currentCover = layoutRef.current.cover;
    const pages = Math.min(8000, Math.max(1, Math.round(value)));
    const previousMetrics = coverMetrics(book.trim_size, currentCover);
    const nextCover = { ...currentCover, pageCount: pages, spineWidthOverride: 0 };
    const nextMetrics = coverMetrics(book.trim_size, nextCover);
    const nextDoc = reflowSpineLayers(currentCover.doc, previousMetrics.spineWidth, nextMetrics.spineWidth);
    updateCover({ pageCount: pages, spineWidthOverride: 0, doc: nextDoc }, { key: "setup:page-count" });
  };

  const updatePaperStock = (paperStock: string) => {
    const currentCover = layoutRef.current.cover;
    const previousMetrics = coverMetrics(book.trim_size, currentCover);
    const nextCover = { ...currentCover, paperStock, spineWidthOverride: 0 };
    const nextMetrics = coverMetrics(book.trim_size, nextCover);
    const nextDoc = reflowSpineLayers(currentCover.doc, previousMetrics.spineWidth, nextMetrics.spineWidth);
    updateCover({ paperStock, spineWidthOverride: 0, doc: nextDoc }, { key: "setup:paper" });
  };

  const updateSpineOverride = (value: number) => {
    const currentCover = layoutRef.current.cover;
    const previousMetrics = coverMetrics(book.trim_size, currentCover);
    const nextCover = { ...currentCover, spineWidthOverride: Math.max(0, value) };
    const nextMetrics = coverMetrics(book.trim_size, nextCover);
    const nextDoc = reflowSpineLayers(currentCover.doc, previousMetrics.spineWidth, nextMetrics.spineWidth);
    updateCover({ spineWidthOverride: Math.max(0, value), doc: nextDoc }, { key: "setup:spine" });
  };

  const updateBleed = (value: number) => {
    const currentCover = layoutRef.current.cover;
    const previousMetrics = coverMetrics(book.trim_size, currentCover);
    const nextCover = { ...currentCover, bleed: value };
    const nextMetrics = coverMetrics(book.trim_size, nextCover);
    const scaleX = nextMetrics.fullWidth / previousMetrics.fullWidth;
    const scaleY = nextMetrics.fullHeight / previousMetrics.fullHeight;
    const layers = currentCover.doc.layers.map((layer) => layer.panel === "wrap" ? ({
      ...layer,
      x: layer.x * scaleX,
      y: layer.y * scaleY,
      width: layer.width * scaleX,
      height: layer.height * scaleY,
    }) : layer);
    updateCover({ bleed: value, doc: { ...currentCover.doc, layers } }, { key: "setup:bleed" });
  };

  const changeTrimSize = (value: string) => {
    const currentBook = bookRef.current;
    void updateBook(currentBook.id, bookInputFromBook({ ...currentBook, trim_size: value }, serializeBookLayout(layoutRef.current)))
      .catch((error) => notify("error", "Trim size could not be saved", String(error)));
  };

  const applyTemplate = (templateId: string) => {
    const current = layoutRef.current.cover;
    const imageLayerSource = current.doc.layers.find((layer): layer is CoverImageLayer => layer.type === "image" && Boolean(layer.src));
    const templateCover = { ...current, image: current.image || imageLayerSource?.src || "" };
    const preset = COVER_TEMPLATE_PRESETS.find((template) => template.id === templateId);
    const nextDoc = templateId === "blank"
      ? { ...emptyCoverDocument(), templateId: "blank", background: coverFill(shelfColor), palette: [shelfColor] }
      : { ...createCoverDocument(templateId, book, templateCover), palette: preset ? [...preset.palette] : [] };
    updateCover({ doc: nextDoc, enabled: true }, { key: `template:${templateId}`, history: true });
    setTemplateOpen(false);
    setSelectedLayerId(null);
    setExtraSelectedIds([]);
    setPanel("wrap");
    setAutoFit(true);
    notify("success", templateId === "blank" ? "Blank cover created" : "Cover template applied", "Your previous design is available in undo.");
  };

  const saveAsTemplate = (name: string) => {
    const currentCover = layoutRef.current.cover;
    const result = saveCoverTemplate(name, currentCover.doc, coverMetrics(bookRef.current.trim_size, currentCover), savedTemplates);
    if (!result.ok) {
      notify("error", "Template not saved", result.message);
      return false;
    }
    setSavedTemplates(result.templates);
    setSaveTemplateOpen(false);
    notify("success", "Template saved", `“${name.trim()}” is ready in My templates.`);
    return true;
  };

  const applySavedTemplate = (template: SavedCoverTemplate) => {
    const currentCover = layoutRef.current.cover;
    const nextDoc = savedTemplateDocument(template, coverMetrics(bookRef.current.trim_size, currentCover));
    updateCover({ doc: { ...nextDoc, templateId: `saved:${template.id}` }, enabled: true }, { key: `template:saved:${template.id}`, history: true });
    setTemplateOpen(false);
    setSelectedLayerId(null);
    setExtraSelectedIds([]);
    setPanel("wrap");
    setAutoFit(true);
    notify("success", "Saved template applied", `“${template.name}” is ready to edit. Your previous design is available in undo.`);
  };

  const removeSavedTemplate = (id: string) => {
    const result = deleteSavedCoverTemplate(id, savedTemplates);
    if (!result.ok) {
      notify("error", "Template not removed", result.message);
      return;
    }
    setSavedTemplates(result.templates);
    notify("success", "Template removed");
  };

  const renameSavedTemplate = (id: string, name: string) => {
    const result = renameCoverTemplate(id, name, savedTemplates);
    if (!result.ok) {
      notify("error", "Template not renamed", result.message);
      return;
    }
    setSavedTemplates(result.templates);
  };

  const importSavedTemplate = (template: SavedCoverTemplate) => {
    const result = addSavedCoverTemplate(template, savedTemplates);
    if (!result.ok) {
      notify("error", "Template not imported", result.message);
      return;
    }
    setSavedTemplates(result.templates);
    notify("success", "Template imported", `“${result.templates[0]?.name ?? template.name}” is ready in My templates.`);
  };

  const exportSavedTemplate = async (template: SavedCoverTemplate) => {
    try {
      const filename = coverTemplateFilename(template.name);
      const saved = await saveCoverTemplateFile(filename, serializeCoverTemplateFile(template));
      if (saved) notify("success", "Template exported", filename);
      return Boolean(saved);
    } catch (error) {
      notify("error", "Template could not be exported", String(error));
      return false;
    }
  };

  const exportCurrentTemplate = async (name: string) => {
    const currentCover = layoutRef.current.cover;
    const template = createSavedCoverTemplate(name, currentCover.doc, coverMetrics(bookRef.current.trim_size, currentCover));
    return exportSavedTemplate(template);
  };

  const toggleVisible = (id: string) => {
    const layer = layoutRef.current.cover.doc.layers.find((item) => item.id === id);
    if (!layer) return;
    updateLayer(id, { visible: !layer.visible }, { key: `visible:${id}` });
  };

  const toggleLocked = (id: string) => {
    const layer = layoutRef.current.cover.doc.layers.find((item) => item.id === id);
    if (!layer) return;
    updateLayer(id, { locked: !layer.locked }, { key: `lock:${id}` });
  };

  const duplicateLayers = (ids: string[]) => {
    const current = layoutRef.current.cover;
    const sources = current.doc.layers.filter((layer) => ids.includes(layer.id));
    if (sources.length === 0) return;
    const clones = cloneCoverLayers(sources, { offsetX: 0.12, offsetY: 0.12, stagger: 0.04 });
    updateDoc({ ...current.doc, layers: [...current.doc.layers, ...clones] }, { key: `duplicate:${ids.join(",")}` });
    setSelectedLayerId(clones[clones.length - 1]?.id ?? null);
    setExtraSelectedIds(clones.slice(0, -1).map((layer) => layer.id));
  };

  const duplicateSelection = () => duplicateLayers(selectedIds);

  const copySelection = () => {
    const current = layoutRef.current.cover;
    const layers = current.doc.layers.filter((layer) => selectedIds.includes(layer.id));
    if (layers.length === 0) return;
    setCoverLayerClipboard(cloneCoverLayers(layers, { offsetX: 0, offsetY: 0, stagger: 0, suffix: "" }));
    notify("info", layers.length === 1 ? "Layer copied" : `${layers.length} layers copied`, "Paste with ⌘V in this or any other cover.");
  };

  const pasteSelection = () => {
    const clipboard = getCoverLayerClipboard();
    if (clipboard.length === 0) {
      notify("info", "Nothing to paste", "Copy a layer first.");
      return;
    }
    const current = layoutRef.current.cover;
    const groupIds = new Set(current.doc.groups.map((group) => group.id));
    const available = new Set([...current.doc.layers.map((layer) => layer.id), ...clipboard.map((layer) => layer.id)]);
    const clones = cloneCoverLayers(clipboard, { offsetX: 0.16, offsetY: 0.16, stagger: 0.03 }).map((layer) => ({
      ...layer,
      groupId: activeGroupId ?? (layer.groupId && groupIds.has(layer.groupId) ? layer.groupId : null),
      clipTo: layer.clipTo && available.has(layer.clipTo) ? layer.clipTo : null,
    }));
    updateDoc({ ...current.doc, templateId: current.doc.templateId || "custom", layers: [...current.doc.layers, ...clones] }, { key: "paste" });
    setSelectedLayerId(clones[clones.length - 1]?.id ?? null);
    setExtraSelectedIds(clones.slice(0, -1).map((layer) => layer.id));
  };

  const copySelectedStyle = () => {
    const current = layoutRef.current.cover;
    const layer = current.doc.layers.find((item) => item.id === selectedLayerId) ?? current.doc.layers.find((item) => selectedIds.includes(item.id));
    if (!layer) return;
    setStyleClipboard(styleValuesFromLayer(layer));
    notify("info", "Layer style copied", `${layer.name} · paste with ⌥⌘V or the Style panel.`);
  };

  const applySelectedStyle = (values: CoverLayerStyleValues, key: string) => {
    const current = layoutRef.current.cover.doc;
    if (current.layers.some((layer) => selectedIds.includes(layer.id) && coverLayerLocked(current, layer))) {
      notify("info", "Selection is locked", "Unlock every selected layer and group to apply a style.");
      return 0;
    }
    const updates = styleCoverSelection(current, selectedIds, values, styleScope);
    if (updates.length === 0) {
      notify("info", "Style has no changes", "The selected layers already match or have no compatible properties.");
      return 0;
    }
    // Each paste/preset application is one undo step, even when repeated quickly.
    lastHistoryKeyRef.current = "";
    updateLayers(updates, { key });
    lastHistoryKeyRef.current = "";
    return updates.length;
  };

  const pasteSelectedStyle = () => {
    if (!styleClipboard) {
      notify("info", "Nothing to paste", "Copy a layer style first with ⌥⌘C.");
      return;
    }
    const count = applySelectedStyle(styleClipboard, "style:paste");
    if (count) notify("success", count === 1 ? "Style pasted" : `Style pasted to ${count} layers`);
  };

  const saveCurrentStyle = (name: string): string | null => {
    const layer = layoutRef.current.cover.doc.layers.find((item) => item.id === selectedLayerId);
    if (!layer) return "Select a source layer to save its style.";
    const result = saveLayerStylePreset(name, layer, stylePresets);
    if (!result.ok) return result.message ?? "The style could not be saved.";
    setStylePresets(result.presets);
    notify("success", "Layer style saved", name);
    return null;
  };

  const applyStylePreset = (preset: CoverLayerStylePreset) => {
    const count = applySelectedStyle(preset.values, `style:preset:${preset.id}`);
    if (count) notify("success", "Style applied", count === 1 ? preset.name : `${preset.name} · ${count} layers`);
  };

  const removeStylePreset = (id: string) => {
    const result = deleteLayerStylePreset(id, stylePresets);
    if (!result.ok) {
      notify("error", "Style not removed", result.message);
      return;
    }
    setStylePresets(result.presets);
  };

  const saveCurrentBrandPalette = () => {
    const current = layoutRef.current.cover;
    if (current.doc.palette.length === 0) {
      notify("info", "No colours to save", "Sample or extract colours first, then save the palette.");
      return;
    }
    const name = window.prompt("Name this brand palette", bookRef.current.title ? `${bookRef.current.title} palette` : "Brand palette");
    if (!name?.trim()) return;
    const result = saveBrandPalette(name, current.doc.palette, brandPalettes);
    if (!result.ok) {
      notify("error", "Palette not saved", result.message);
      return;
    }
    setBrandPalettes(result.palettes);
    notify("success", "Brand palette saved", `“${name.trim()}” is ready for any cover.`);
  };

  const applyBrandPalette = (palette: CoverBrandPalette) => {
    const current = layoutRef.current.cover;
    updateDoc({ ...current.doc, palette: [...palette.colors] }, { key: `palette:brand:${palette.id}` });
    notify("success", "Brand palette loaded", `${palette.name} · ${palette.colors.length} colours`);
  };

  const removeBrandPalette = (id: string) => {
    const result = deleteBrandPalette(id, brandPalettes);
    if (!result.ok) {
      notify("error", "Palette not removed", result.message);
      return;
    }
    setBrandPalettes(result.palettes);
  };

  const bringSelectionToFront = () => {
    const current = layoutRef.current.cover;
    const ids = new Set(selectedIds);
    const selected = current.doc.layers.filter((layer) => ids.has(layer.id));
    const rest = current.doc.layers.filter((layer) => !ids.has(layer.id));
    if (selected.length === 0) return;
    updateDoc({ ...current.doc, layers: [...rest, ...selected] }, { key: `front:${selectedIds.join(",")}` });
  };

  const sendSelectionToBack = () => {
    const current = layoutRef.current.cover;
    const ids = new Set(selectedIds);
    const selected = current.doc.layers.filter((layer) => ids.has(layer.id));
    const rest = current.doc.layers.filter((layer) => !ids.has(layer.id));
    if (selected.length === 0) return;
    updateDoc({ ...current.doc, layers: [...selected, ...rest] }, { key: `back:${selectedIds.join(",")}` });
  };

  const deleteLayers = (ids: string[]) => {
    if (ids.length === 0) return;
    const current = layoutRef.current.cover;
    const layers = current.doc.layers
      .filter((layer) => !ids.includes(layer.id))
      .map((layer) => layer.clipTo && ids.includes(layer.clipTo) ? { ...layer, clipTo: null } : layer);
    updateDoc({ ...current.doc, layers }, { key: `delete:${ids.join(",")}` });
    setSelectedLayerId(null);
    setExtraSelectedIds([]);
  };

  const deleteSelection = () => deleteLayers(selectedIds);

  const selectAllLayers = () => {
    const ids = doc.layers.filter((layer) => coverLayerVisible(doc, layer) && !coverLayerLocked(doc, layer)).map((layer) => layer.id);
    if (ids.length === 0) return;
    setSelectedLayerId(ids[ids.length - 1]);
    setExtraSelectedIds(ids.slice(0, -1));
  };

  const addGroup = () => {
    const current = layoutRef.current.cover;
    const group: CoverLayerGroup = {
      id: newCoverLayerId("group"),
      name: `Group ${current.doc.groups.length + 1}`,
      visible: true,
      locked: false,
      collapsed: false,
    };
    updateDoc({ ...current.doc, groups: [...current.doc.groups, group] }, { key: "group:add" });
    setActiveGroupId(group.id);
    setSelectedLayerId(null);
    setExtraSelectedIds([]);
  };

  const groupSelection = () => {
    if (selectedIds.length === 0) {
      notify("info", "Select layers first", "Shift-click layers, then group them.");
      return;
    }
    const current = layoutRef.current.cover;
    const ids = new Set(selectedIds);
    if (current.doc.layers.some((layer) => ids.has(layer.id) && coverLayerLocked(current.doc, layer))) {
      notify("info", "Locked layers can't be grouped", "Unlock the selected layers or their group first.");
      return;
    }
    const indexes = current.doc.layers.map((layer, index) => ids.has(layer.id) ? index : -1).filter((index) => index >= 0);
    const topIndex = Math.max(...indexes);
    const selectedInOrder = current.doc.layers.filter((layer) => ids.has(layer.id));
    const rest = current.doc.layers.filter((layer) => !ids.has(layer.id));
    const insertAt = current.doc.layers.slice(0, topIndex + 1).filter((layer) => !ids.has(layer.id)).length;
    const group: CoverLayerGroup = {
      id: newCoverLayerId("group"),
      name: `Group ${current.doc.groups.length + 1}`,
      visible: true,
      locked: false,
      collapsed: false,
    };
    const ordered = [...rest.slice(0, insertAt), ...selectedInOrder, ...rest.slice(insertAt)].map((layer) => ids.has(layer.id) ? { ...layer, groupId: group.id } : layer);
    updateDoc({ ...current.doc, groups: [...current.doc.groups, group], layers: ordered }, { key: `group:create:${selectedIds.join(",")}` });
    setActiveGroupId(group.id);
  };

  const selectGroup = (id: string) => {
    const current = layoutRef.current.cover.doc;
    const members = coverGroupLocked(current, id) ? [] : current.layers.filter((layer) => layer.groupId === id);
    setActiveGroupId(id);
    setSelectedLayerId(members[members.length - 1]?.id ?? null);
    setExtraSelectedIds(members.slice(0, -1).map((layer) => layer.id));
  };

  const toggleGroup = (id: string, patch: Partial<CoverLayerGroup>) => {
    const current = layoutRef.current.cover;
    updateDoc({
      ...current.doc,
      groups: current.doc.groups.map((group) => group.id === id ? { ...group, ...patch } : group),
    }, { key: `group:update:${id}:${Object.keys(patch).join(",")}` });
  };

  const renameGroup = (id: string, name: string) => {
    const trimmed = name.trim().slice(0, 80) || "Group";
    toggleGroup(id, { name: trimmed });
  };

  const toggleGroupVisible = (id: string) => {
    const group = layoutRef.current.cover.doc.groups.find((item) => item.id === id);
    if (group) toggleGroup(id, { visible: !group.visible });
  };

  const toggleGroupLocked = (id: string) => {
    const group = layoutRef.current.cover.doc.groups.find((item) => item.id === id);
    if (group) toggleGroup(id, { locked: !group.locked });
  };

  const toggleGroupCollapsed = (id: string) => {
    const group = layoutRef.current.cover.doc.groups.find((item) => item.id === id);
    if (group) toggleGroup(id, { collapsed: !group.collapsed });
  };

  const ungroup = (id: string) => {
    const current = layoutRef.current.cover;
    updateDoc({
      ...current.doc,
      groups: current.doc.groups.filter((group) => group.id !== id),
      layers: current.doc.layers.map((layer) => layer.groupId === id ? { ...layer, groupId: null } : layer),
    }, { key: `group:ungroup:${id}` });
    if (activeGroupId === id) setActiveGroupId(null);
  };

  const assignGroup = (layerId: string, groupId: string | null) => {
    const current = layoutRef.current.cover;
    const ids = selectedIds.includes(layerId) ? selectedIds : [layerId];
    const next = moveCoverLayers(current.doc, ids, { groupId });
    if (!next) return;
    updateDoc(next, { key: `group:assign:${ids.join(",")}` });
    setActiveGroupId(groupId);
  };

  const alignSelection = (mode: CoverAlignMode) => {
    if (selectedLayers.length === 0) return;
    if (selectedLayers.some((layer) => coverLayerLocked(doc, layer))) return;
    let bounds = arrangeReference === "selection" && selectedLayers.length > 1 ? coverSelectionBounds(metrics, selectedLayers) : coverPanelRectFor(metrics, arrangeReference === "selection" ? selectedLayers[0].panel : panel);
    if (bounds && arrangeReference === "safe") {
      const insetX = Math.min((panel === "wrap" ? metrics.bleed : 0) + 0.25, bounds.width / 4);
      const insetY = Math.min((panel === "wrap" ? metrics.bleed : 0) + 0.25, bounds.height / 4);
      bounds = { x: bounds.x + insetX, y: bounds.y + insetY, width: bounds.width - insetX * 2, height: bounds.height - insetY * 2 };
    }
    const patches = alignCoverLayers(metrics, selectedLayers, mode, bounds);
    updateLayers(patches.map((patch) => ({ id: patch.id, patch: { x: patch.x, y: patch.y } })), { key: `align:${mode}:${selectedIds.join(",")}` });
  };

  const distributeSelection = (axis: CoverDistributeAxis, spacing: StudioSpacing = arrangeSpacing) => {
    if (selectedLayers.some((layer) => coverLayerLocked(doc, layer))) return;
    const patches = distributeCoverLayers(metrics, selectedLayers, axis, spacing);
    if (patches.length === 0) return;
    updateLayers(patches.map((patch) => ({ id: patch.id, patch: { x: patch.x, y: patch.y } })), { key: `distribute:${axis}:${selectedIds.join(",")}` });
  };

  const transformSelection = (change: CoverSelectionTransform, key: string) => {
    const updates = transformCoverSelection(metrics, layoutRef.current.cover.doc, selectedIds, change);
    if (!updates.length) { notify("info", "Selection could not be transformed", "Keep dimensions within range and unlock every selected layer and group."); return; }
    updateLayers(updates, { key: `transform:${key}:${selectedIds.join(",")}` });
  };

  const nudgeSelection = (dx: number, dy: number) => {
    const current = layoutRef.current.cover;
    const updates = transformCoverSelection(metrics, current.doc, selectedIds, { dx, dy });
    if (updates.length) updateLayers(updates, { key: `nudge:${selectedIds.join(",")}` });
  };

  const addGuide = (axis: "x" | "y", spreadPosition: number) => {
    const current = layoutRef.current.cover;
    const targetPanel = panel;
    const origin = targetPanel === "wrap" ? 0 : axis === "x" ? metrics.panelOrigins[targetPanel].x : metrics.panelOrigins[targetPanel].y;
    const size = coverPanelSize(metrics, targetPanel);
    const limit = axis === "x" ? size.width : size.height;
    const position = Math.max(0, Math.min(limit, spreadPosition - origin));
    updateDoc({ ...current.doc, guides: [...current.doc.guides, { id: newCoverLayerId("guide"), axis, panel: targetPanel, position }] }, { key: "guide:add" });
  };

  const changeGuide = (id: string, spreadPosition: number) => {
    const current = layoutRef.current.cover;
    const guide = current.doc.guides.find((item) => item.id === id);
    if (!guide) return;
    const size = coverPanelSize(metrics, guide.panel);
    const limit = guide.axis === "x" ? size.width : size.height;
    const position = Math.max(0, Math.min(limit, coverGuidePanelPosition(metrics, guide, spreadPosition)));
    updateDoc({ ...current.doc, guides: current.doc.guides.map((item) => item.id === id ? { ...item, position } : item) }, { key: `guide:${id}` });
  };

  const deleteGuide = (id: string) => {
    const current = layoutRef.current.cover;
    updateDoc({ ...current.doc, guides: current.doc.guides.filter((guide) => guide.id !== id) }, { key: `guide-delete:${id}` });
  };

  const renameLayer = (id: string, name: string) => {
    updateLayer(id, { name }, { key: `rename:${id}` });
  };

  const clearEraseMask = (id?: string) => {
    const target = id ?? (selected?.type === "image" ? selected.id : null);
    if (!target) {
      notify("info", "Select an image layer", "The eraser works on image layers.");
      return;
    }
    const layer = layoutRef.current.cover.doc.layers.find((item) => item.id === target);
    if (!layer || layer.type !== "image") return;
    if (!layer.eraseMask) {
      notify("info", "Nothing to clear", `${layer.name} has no erase mask.`);
      return;
    }
    updateLayer(target, { eraseMask: "" }, { key: `erase:clear:${target}` });
    notify("success", "Erase mask cleared", layer.name);
  };

  const reorderLayer = (id: string, direction: "up" | "down") => {
    const current = layoutRef.current.cover;
    const ids = selectedIds.includes(id) ? selectedIds : [id];
    const next = stepCoverLayers(current.doc, ids, direction);
    if (next) updateDoc(next, { key: `reorder:${ids.join(",")}` });
  };

  const reorderGroup = (id: string, direction: "up" | "down") => {
    const current = layoutRef.current.cover;
    if (coverGroupLocked(current.doc, id)) {
      notify("info", "Group is locked", "Unlock the group and its layers before moving it.");
      return;
    }
    const next = reorderCoverGroup(current.doc, id, direction);
    if (!next) return;
    updateDoc(next, { key: `group:reorder:${id}` });
  };

  const reorderDrag = (id: string, targetId: string, placement: CoverLayerPlacement) => {
    const current = layoutRef.current.cover;
    const ids = selectedIds.includes(id) ? selectedIds : [id];
    const next = moveCoverLayers(current.doc, ids, { layerId: targetId, placement });
    if (!next) return;
    updateDoc(next, { key: `reorder-drag:${ids.join(",")}` });
    setActiveGroupId(next.layers.find((layer) => layer.id === id)?.groupId ?? null);
  };

  const onInteractionStart = useCallback((key: string) => {
    interactionCheckpointRef.current = { cover: layoutRef.current.cover, history: historyRef.current, future: futureRef.current };
    lastHistoryKeyRef.current = "";
    pushHistory(layoutRef.current.cover, key);
  }, [pushHistory]);

  const onInteractionEnd = useCallback(() => { interactionCheckpointRef.current = null; lastHistoryKeyRef.current = ""; }, []);
  const onInteractionCancel = useCallback(() => {
    const checkpoint = interactionCheckpointRef.current;
    if (!checkpoint) return;
    applyLayout({ ...layoutRef.current, cover: checkpoint.cover }, { history: false });
    setHistory(checkpoint.history); setFuture(checkpoint.future);
    interactionCheckpointRef.current = null; lastHistoryKeyRef.current = "";
  }, []);

  const requestEditText = (id: string) => {
    setSelectedLayerId(id);
    setExtraSelectedIds([]);
    setFocusContent((value) => value + 1);
  };

  const handleDownload = async (target: CoverPanel, format: "png" | "jpeg" = "png") => {
    setBusyDownload(`${target}-${format}`);
    try {
      const filename = await downloadCoverFile(book, layoutRef.current.cover, target, { dpi, format, bleed: target === "wrap", watermark: proofWatermark });
      if (filename) notify("success", "Cover downloaded", filename);
      setDownloadOpen(false);
    } catch (error) {
      notify("error", "Cover could not be downloaded", String(error));
    } finally {
      setBusyDownload(null);
    }
  };

  const downloadSelection = async () => {
    setBusyDownload("selection");
    setDownloadOpen(false);
    try {
      const canvas = await renderCoverSelectionCanvas(bookRef.current, layoutRef.current.cover, selectedIds, dpi);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("The selected layers could not be rendered.");
      const filename = await saveCoverBlob(blob, coverExportFilename(bookRef.current, "wrap", "png").replace(/-full-wrap\.png$/, "-selection.png"));
      if (filename) notify("success", "Selection exported", filename);
    } catch (error) { notify("error", "Selection could not be exported", String(error)); }
    finally { setBusyDownload(null); }
  };

  const printCover = () => {
    const start = () => {
      document.body.classList.add("print-cover-only");
      window.print();
      window.setTimeout(() => document.body.classList.remove("print-cover-only"), 1400);
    };
    void saveNow(layoutRef.current).then(() => window.setTimeout(start, 120)).catch(() => start());
  };

  const addPaletteColors = (colors: string[], options: CommitOptions) => {
    const current = layoutRef.current.cover.doc;
    const palette = mergeCoverPalette(colors, current.palette);
    if (palette.length === current.palette.length && palette.every((color, index) => color === current.palette[index])) return;
    updateDoc({ ...current, palette }, options);
  };

  const sampleCoverColour = async (x: number, y: number, paletteOnly: boolean) => {
    const current = layoutRef.current.cover;
    const currentBook = bookRef.current;
    const field = colorSampleRef.current;
    const request = ++sampleRequest.current;
    const view = coverEditorViewRect(coverMetrics(currentBook.trim_size, current), panel);
    const stillSampling = () => mounted.current
      && sampleRequest.current === request
      && colorSampleRef.current === field
      && bookRef.current.id === currentBook.id
      && bookRef.current.trim_size === currentBook.trim_size
      && sampleView.current.panel === panel
      && sampleView.current.selectedIds === selectedIds
      && layoutRef.current.cover === current;
    try {
      const canvas = await renderCoverCanvas(currentBook, current, "wrap", { dpi: 120, region: view });
      if (!stillSampling()) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is unavailable.");
      const px = Math.min(canvas.width - 1, Math.max(0, Math.round(((x - view.x) / view.width) * canvas.width)));
      const py = Math.min(canvas.height - 1, Math.max(0, Math.round(((y - view.y) / view.height) * canvas.height)));
      const data = ctx.getImageData(px, py, 1, 1).data;
      const hex = `#${[data[0], data[1], data[2]].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
      if (field) {
        colorSampleRef.current = null;
        setTool("select");
        if (field.cover !== current || field.layerId !== selectedLayerId) {
          notify("info", "Colour field changed", "Open the picker again to sample into this field.");
          return;
        }
        field.apply(hex);
        addPaletteColors([hex], { history: false });
        return;
      }
      const layer = current.doc.layers.find((item) => item.id === selectedLayerId);
      if (paletteOnly || selectedIds.length > 1 || (layer && coverLayerLocked(current.doc, layer))) {
        addPaletteColors([hex], { key: "palette:sample" });
        notify("success", "Colour saved to palette", hex);
        return;
      }
      let nextLayer: CoverLayer | undefined;
      if (layer?.type === "text" || layer?.type === "line" || layer?.type === "symbol" || layer?.type === "artwork") {
        nextLayer = { ...layer, color: hex };
      } else if (layer?.type === "shape") {
        nextLayer = { ...layer, fill: { ...layer.fill, type: "solid", color: hex } };
      } else if (layer?.type === "image") {
        nextLayer = { ...layer, tint: hex, tintStrength: Math.max(0.25, layer.tintStrength) };
      } else if (layer?.type === "barcode") {
        nextLayer = { ...layer, barColor: hex };
      }
      const nextDoc: BookCoverDocument = {
        ...current.doc,
        palette: mergeCoverPalette([hex], current.doc.palette),
        background: layer ? current.doc.background : { ...current.doc.background, type: "solid", color: hex },
        layers: nextLayer ? current.doc.layers.map((item) => item.id === nextLayer.id ? nextLayer : item) : current.doc.layers,
      };
      updateDoc(nextDoc, { key: "eyedropper" });
      notify("success", "Colour sampled", `${hex}${nextLayer ? ` · applied to ${nextLayer.name}` : " · set as background"}`);
    } catch (error) {
      if (stillSampling()) notify("error", "Colour could not be sampled", String(error));
    }
  };

  const extractViewPalette = async () => {
    if (extractingViewPalette) return;
    const sourceBook = bookRef.current;
    const source = layoutRef.current.cover;
    setExtractingViewPalette(true);
    try {
      const view = coverEditorViewRect(coverMetrics(sourceBook.trim_size, source), panel);
      const canvas = await renderCoverCanvas(sourceBook, source, "wrap", { dpi: 72, region: view });
      if (!mounted.current || bookRef.current.id !== sourceBook.id) return;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable.");
      const colors = extractPaletteFromPixels(context.getImageData(0, 0, canvas.width, canvas.height).data);
      addPaletteColors(colors, { key: `palette:view:${panel}` });
      notify("success", "Artboard palette extracted", coverDocPanelLabel(panel));
    } catch (error) {
      if (mounted.current && bookRef.current.id === sourceBook.id) notify("error", "Artboard palette could not be extracted", String(error));
    } finally {
      if (mounted.current) setExtractingViewPalette(false);
    }
  };

  const extractImagePalette = async (source: string, id: string) => {
    if (!source) return;
    const sourceBookId = bookRef.current.id;
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("The image could not be read."));
        image.src = source;
      });
      if (!mounted.current || bookRef.current.id !== sourceBookId) return;
      const maxSide = 180;
      const scale = Math.min(1, maxSide / Math.max(image.naturalWidth || 1, image.naturalHeight || 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round((image.naturalWidth || 1) * scale));
      canvas.height = Math.max(1, Math.round((image.naturalHeight || 1) * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is unavailable.");
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const colors = extractPaletteFromPixels(ctx.getImageData(0, 0, canvas.width, canvas.height).data, 8);
      if (colors.length === 0) {
        notify("info", "No palette found", "This image doesn't contain enough visible colour.");
        return;
      }
      addPaletteColors(colors, { key: `palette:image:${id}` });
      notify("success", "Image palette extracted", `${colors.length} colours added to the document palette.`);
    } catch (error) {
      notify("error", "Palette could not be extracted", String(error));
    }
  };

  const useLibraryImage = (asset: CoverImageAsset, replaceSelected = true) => {
    const current = layoutRef.current.cover;
    const layer = current.doc.layers.find((item) => item.id === selectedLayerId);
    if (replaceSelected && layer && layer.type === "image") {
      if (coverLayerLocked(current.doc, layer)) { notify("info", "Image is locked", "Unlock the image before replacing its source."); return; }
      updateLayer(layer.id, { src: asset.src, sourceWidth: asset.width, sourceHeight: asset.height, name: asset.name, alt: asset.alt, credit: asset.credit, license: asset.license, eraseMask: "" }, { key: `library-image:${layer.id}` });
      notify("success", "Image applied", asset.name);
      return;
    }
    const target = designPanel;
    addLayer(imageLayer({
      id: newCoverLayerId("image"),
      name: asset.name,
      alt: asset.alt, credit: asset.credit, license: asset.license,
      panel: target,
      x: Math.max(0.2, (target === "spine" ? metrics.spineWidth : metrics.panelWidths[target]) * 0.5 - Math.min(3.4, metrics.trimHeight * 0.4) / 2),
      y: Math.max(0.2, metrics.trimHeight * 0.2),
      width: Math.min(3.4, target === "spine" ? metrics.spineWidth : metrics.panelWidths[target] * 0.7),
      height: Math.min(metrics.trimHeight * 0.5, 4.5),
      src: asset.src,
      sourceWidth: asset.width,
      sourceHeight: asset.height,
      fit: "cover",
    }), target);
    notify("success", "Image added from library", asset.name);
  };

  const handleDownloadPdf = async (marks: boolean) => {
    setBusyDownload(marks ? "pdf-marks" : "pdf");
    try {
      const filename = await downloadCoverPdf(book, layoutRef.current.cover, { dpi, marks, pdfx, watermark: proofWatermark });
      if (filename) notify("success", "Print PDF ready", filename);
      setDownloadOpen(false);
    } catch (error) {
      notify("error", "Print PDF could not be generated", String(error));
    } finally {
      setBusyDownload(null);
    }
  };

  const fixPreflightCheck = (check: CoverPreflightCheck) => {
    const result = coverPreflightFix(bookRef.current, layoutRef.current.cover, check);
    if (!result) {
      notify("info", "Fix needs a manual edit", "This issue can't be corrected automatically.");
      return;
    }
    updateCover(result.patch, { key: `preflight-fix:${check.id}`, history: true });
    notify("success", "Preflight fix applied", result.message);
  };

  const handleDownloadPackage = async () => {
    setBusyDownload("package");
    try {
      const filename = await downloadCoverPackage(book, layoutRef.current.cover, { dpi, pdfx, mockupFormat });
      if (filename) notify("success", "Production package ready", filename);
      setDownloadOpen(false);
    } catch (error) {
      notify("error", "Production package could not be generated", String(error));
    } finally {
      setBusyDownload(null);
    }
  };

  const addTextTool = () => {
    makeTextLayer();
    setTool("select");
  };

  const keyboardHandler = useCallback((event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    const editing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
    if (event.key === "Escape") {
      colorSampleRef.current = null;
      sampleRequest.current += 1;
      if (previewing) setPreviewing(false);
      else if (imagePanMode) setImagePanMode(false);
      else if (symbolOpen) setSymbolOpen(false);
      else if (artworkOpen) setArtworkOpen(false);
      else if (downloadOpen) setDownloadOpen(false);
      else if (templateOpen) setTemplateOpen(false);
      else if (mockupOpen) setMockupOpen(false);
      else if (layerMenu) setLayerMenu(null);
      else if (preflightOpen) setPreflightOpen(false);
      else if (shortcutsOpen) setShortcutsOpen(false);
      else if (layerDrawerOpen) setLayerDrawerOpen(false);
      else if (tool === "eraser" || tool === "hand" || tool === "zoom" || tool === "eyedropper") setTool("select");
      else if (selectedIds.length > 1) { setSelectedLayerId(selectedLayerId); setExtraSelectedIds([]); }
      else selectLayer(null);
      return;
    }
    if (editing) return;
    if (event.key === "?") {
      event.preventDefault();
      setShortcutsOpen(true);
      return;
    }
    const meta = event.metaKey || event.ctrlKey;
    if (meta && event.key.toLocaleLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
      return;
    }
    if (meta && event.key.toLocaleLowerCase() === "y") {
      event.preventDefault();
      redo();
      return;
    }
    if (meta && event.key.toLocaleLowerCase() === "a") {
      event.preventDefault();
      selectAllLayers();
      return;
    }
    if (meta && event.altKey && event.key.toLocaleLowerCase() === "c") {
      event.preventDefault();
      copySelectedStyle();
      return;
    }
    if (meta && event.altKey && event.key.toLocaleLowerCase() === "v") {
      event.preventDefault();
      pasteSelectedStyle();
      return;
    }
    if (meta && event.key.toLocaleLowerCase() === "c" && selectedIds.length > 0) {
      event.preventDefault();
      copySelection();
      return;
    }
    if (meta && event.key.toLocaleLowerCase() === "v") {
      event.preventDefault();
      pasteSelection();
      return;
    }
    if (meta && event.key.toLocaleLowerCase() === "g") {
      event.preventDefault();
      if (event.shiftKey) {
        const current = layoutRef.current.cover;
        const ids = new Set(selectedIds);
        const groupIds = new Set(current.doc.layers.filter((layer) => ids.has(layer.id) && layer.groupId).map((layer) => layer.groupId as string));
        groupIds.forEach(ungroup);
      } else {
        groupSelection();
      }
      return;
    }
    if (meta && event.key.toLocaleLowerCase() === "d" && selectedIds.length > 0) {
      event.preventDefault();
      duplicateSelection();
      return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && selectedIds.length > 0) {
      event.preventDefault();
      deleteSelection();
      return;
    }
    if (selectedIds.length > 0 && event.key.startsWith("Arrow")) {
      event.preventDefault();
      const step = event.shiftKey ? 0.1 : 0.02;
      const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
      const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
      nudgeSelection(dx, dy);
      return;
    }
    if (meta || event.altKey) return;
    const key = event.key.toLocaleLowerCase();
    if (key === "v") setTool("select");
    if (key === "x") setTool("eraser");
    if (key === "h") setTool("hand");
    if (key === "z") setTool("zoom");
    if (key === "e") setTool("eyedropper");
    if (key === "t") { setTool("text"); makeTextLayer(); setTool("select"); }
    if (key === "i") { setImageLibraryTarget("add"); }
    if (key === "r") makeShapeLayer("rectangle");
    if (key === "o") makeShapeLayer("ellipse");
    if (key === "l") makeLineLayer();
    if (key === "b") makeBarcodeLayer();
    if (key === "s") { setSymbolOpen(true); setArtworkOpen(false); }
    if (key === "a") { setArtworkOpen(true); setSymbolOpen(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewing, imagePanMode, symbolOpen, artworkOpen, downloadOpen, templateOpen, mockupOpen, layerMenu, preflightOpen, shortcutsOpen, layerDrawerOpen, selectedLayerId, selectedIds, selected?.type, tool, styleClipboard, styleScope, undo, redo]);

  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyboardHandler(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [keyboardHandler]);

  useEffect(() => {
    if (!downloadOpen) return;
    const close = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(".cover-download-wrap")) return;
      setDownloadOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [downloadOpen]);

  useEffect(() => {
    if (!layerMenu) return;
    const close = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(".cover-context-menu")) return;
      setLayerMenu(null);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [layerMenu]);

  const addSymbolAt = (glyph: string) => {
    makeSymbolLayer(glyph);
  };

  const menuLayers = layerMenu ? doc.layers.filter((layer) => selectedIds.includes(layer.id)) : [];
  const menuLayer = layerMenu ? doc.layers.find((layer) => layer.id === layerMenu.layerId) ?? null : null;
  const menuGroup = menuLayer?.groupId ? doc.groups.find((group) => group.id === menuLayer.groupId) ?? null : null;
  const menuClipShape = menuLayer ? doc.layers.slice(0, doc.layers.findIndex((layer) => layer.id === menuLayer.id)).reverse().find((layer): layer is CoverShapeLayer => layer.type === "shape") ?? null : null;
  const menuAllVisible = menuLayers.length > 0 && menuLayers.every((layer) => coverLayerVisible(doc, layer));
  const menuAllLocked = menuLayers.length > 0 && menuLayers.every((layer) => coverLayerLocked(doc, layer));

  return (
    <CoverColorProvider palette={doc.palette} onSaveColor={(color) => {
      addPaletteColors([color], { key: "palette:save-colour" });
    }} onPickColor={(apply) => {
      const current = layoutRef.current.cover;
      const layer = current.doc.layers.find((item) => item.id === selectedLayerId);
      if (layer && coverLayerLocked(current.doc, layer)) {
        notify("info", "Layer is locked", "Unlock the layer or its group to sample into this field.");
        return;
      }
      colorSampleRef.current = { cover: current, layerId: selectedLayerId, apply };
      setTool("eyedropper");
    }}>
    <div className={`books-screen books-cover-screen ${previewing ? "is-previewing" : ""}`}>
      <div className="cover-designer">
        <header className="cover-designer-bar">
          <div className="cover-bar-left">
            <button type="button" className="cover-icon-button" onClick={() => onNavigate?.("library")} title="Back to library" aria-label="Back to library"><ChevronLeft size={16} /></button>
            <span className="cover-brand-mark"><CoverDesignerMark /></span>
            <div className="cover-bar-title">
              <span>Cover designer</span>
              <strong>{book.title || "Untitled manuscript"}</strong>
            </div>
            <span className={`books-save-state cover-save-state ${saveState}`} aria-live="polite">{saveState === "saving" ? "Saving…" : saveState === "dirty" ? "Unsaved" : "Saved"}</span>
          </div>
          <div className="cover-bar-center">
            <div className="cover-view-tabs" role="tablist" aria-label="Cover view">
              {(["wrap", "front", "spine", "back"] as CoverPanel[]).map((item) => (
                <button key={item} type="button" role="tab" aria-selected={panel === item} className={panel === item ? "active" : ""} onClick={() => { setPanel(item); setAutoFit(true); }}>
                  {item === "wrap" ? "Spread" : item === "front" ? "Front" : item === "spine" ? "Spine" : "Back"}
                </button>
              ))}
            </div>
            <span className="cover-bar-divider" />
            <button type="button" className={`cover-icon-button ${doc.showGuides ? "active" : ""}`} title="Toggle guides" aria-label="Toggle guides" onClick={() => updateDoc({ ...doc, showGuides: !doc.showGuides }, { key: "guides" })}><Frame size={15} /></button>
            <button type="button" className={`cover-icon-button ${doc.showRulers ? "active" : ""}`} title="Toggle rulers" aria-label="Toggle rulers" onClick={() => updateDoc({ ...doc, showRulers: !doc.showRulers }, { key: "rulers" })}><Ruler size={15} /></button>
            <button type="button" className={`cover-icon-button ${doc.showGrid ? "active" : ""}`} title="Toggle grid" aria-label="Toggle grid" onClick={() => updateDoc({ ...doc, showGrid: !doc.showGrid }, { key: "grid" })}><Grid3X3 size={15} /></button>
            <button type="button" className={`cover-icon-button cover-layer-drawer-toggle ${layerDrawerOpen ? "active" : ""}`} title="Layers and history" aria-label="Layers and history" aria-controls="cover-layer-panel" aria-expanded={layerDrawerOpen} onClick={() => setLayerDrawerOpen((value) => !value)}><LayersIcon /></button>
            <button type="button" className={`cover-icon-button ${previewing ? "active" : ""}`} title={previewing ? "Exit preview" : "Preview cover"} aria-label={previewing ? "Exit preview" : "Preview cover"} onClick={() => { setPreviewing((value) => !value); setDownloadOpen(false); setSymbolOpen(false); setArtworkOpen(false); }}><ScanLine size={15} /></button>
            <button type="button" className="cover-icon-button" title="3D book mockup" aria-label="3D book mockup" onClick={() => { setMockupOpen(true); setDownloadOpen(false); setSymbolOpen(false); setArtworkOpen(false); }}><Rotate3D size={16} /></button>
            <button type="button" className="cover-icon-button" title="Print preflight" aria-label="Print preflight" onClick={() => { setPreflightOpen(true); setDownloadOpen(false); setSymbolOpen(false); setArtworkOpen(false); }}><ShieldCheck size={16} /></button>
            <button type="button" className="cover-icon-button" title="Shortcuts & guide" aria-label="Shortcuts & guide" onClick={() => { setShortcutsOpen(true); setDownloadOpen(false); setSymbolOpen(false); setArtworkOpen(false); }}><Keyboard size={16} /></button>
          </div>
          <div className="cover-bar-right">
            <span className="cover-dimension-chip">{formatDimension(metrics.fullWidth)} × {formatDimension(metrics.fullHeight)} in</span>
            <div className="cover-bar-history">
              <button type="button" className="cover-icon-button" title="Undo" aria-label="Undo" disabled={history.length === 0} onClick={undo}><Undo2 size={15} /></button>
              <button type="button" className="cover-icon-button" title="Redo" aria-label="Redo" disabled={future.length === 0} onClick={redo}><Redo2 size={15} /></button>
            </div>
            <span className="cover-bar-divider cover-bar-action-divider" />
            <div className="cover-header-actions" role="group" aria-label="Cover actions">
              <button type="button" className="cover-outline-button" onClick={() => { setTemplateOpen(true); setDownloadOpen(false); setSymbolOpen(false); setArtworkOpen(false); }}><LayoutTemplate size={14} /><span>Templates</span></button>
              <button type="button" className="cover-icon-button cover-save-template-button" title="Save current design as a template" aria-label="Save current design as a template" onClick={() => { setSaveTemplateOpen(true); setTemplateOpen(false); setDownloadOpen(false); setSymbolOpen(false); setArtworkOpen(false); }}><BookmarkPlus size={15} /></button>
              <button type="button" className="cover-icon-button cover-print-button" title="Print cover" aria-label="Print cover" onClick={printCover}><Printer size={15} /></button>
            </div>
            <div className="cover-download-wrap">
              <button type="button" className="cover-primary-button" onClick={() => { setDownloadOpen((value) => !value); setSymbolOpen(false); setArtworkOpen(false); }} disabled={Boolean(busyDownload)}>
                {busyDownload ? <LoaderCircle size={14} className="cover-tool-busy" /> : <Download size={14} />}<span>{busyDownload ? "Rendering…" : "Download"}</span><ChevronDown size={13} />
              </button>
              {downloadOpen && (
                <div className="cover-download-menu" role="menu">
                  <div className="cover-download-head">
                    <div><strong>Export cover</strong><small>Print-ready files with real spine width</small></div>
                    <span>{dpi} DPI</span>
                  </div>
                  <div className="cover-dpi-row" role="group" aria-label="Export resolution">
                    {[150, 300].map((value) => <button key={value} type="button" className={dpi === value ? "active" : ""} onClick={() => setDpi(value)}>{value} DPI</button>)}
                  </div>
                  <button type="button" role="menuitem" onClick={() => void handleDownload("wrap")}><FileImage size={14} /><span><strong>Full wrap</strong><small>Back + spine + front, with bleed</small></span></button>
                  <div className="cover-download-grid">
                    <button type="button" role="menuitem" onClick={() => void handleDownload("front")}><span><strong>Front</strong><small>Trim size</small></span></button>
                    <button type="button" role="menuitem" onClick={() => void handleDownload("back")}><span><strong>Back</strong><small>Trim size</small></span></button>
                    <button type="button" role="menuitem" onClick={() => void handleDownload("spine")}><span><strong>Spine</strong><small>{formatDimension(metrics.spineWidth)} in</small></span></button>
                  </div>
                  <button type="button" role="menuitem" disabled={selectedIds.length === 0 || Boolean(busyDownload)} onClick={() => void downloadSelection()}><LayersGlyph /><span><strong>Selected layers PNG</strong><small>Transparent background · cropped to selection</small></span></button>
                  <button type="button" role="menuitem" onClick={() => void handleDownload("wrap", "jpeg")}><FileDown size={14} /><span><strong>Full wrap JPEG</strong><small>Smaller file for proofs & sharing</small></span></button>
                  <div className="cover-download-sep" />
                  <div className="cover-download-subhead">Print-ready PDF <small>Vector page · embedded image</small></div>
                  <label className="cover-download-toggle">
                    <span><strong>PDF/X-4 output intent</strong><small>sRGB · flattened · trim/bleed boxes</small></span>
                    <input type="checkbox" checked={pdfx} onChange={(event) => setPdfx(event.target.checked)} />
                  </label>
                  <label className="cover-download-toggle">
                    <span><strong>Proof watermark</strong><small>Image and PDF review exports · production package stays clean</small></span>
                    <input type="checkbox" checked={proofWatermark} onChange={(event) => setProofWatermark(event.target.checked)} />
                  </label>
                  <button type="button" role="menuitem" disabled={Boolean(busyDownload)} onClick={() => void handleDownloadPdf(true)}><FileText size={14} /><span><strong>{pdfx ? "Full wrap PDF/X-4 with marks" : "Full wrap PDF with marks"}</strong><small>Crop marks, fold marks, colour bar & slug</small></span></button>
                  <button type="button" role="menuitem" disabled={Boolean(busyDownload)} onClick={() => void handleDownloadPdf(false)}><FileText size={14} /><span><strong>{pdfx ? "Full wrap PDF/X-4" : "Full wrap PDF"}</strong><small>Trim + bleed without printer marks</small></span></button>
                  <div className="cover-download-sep" />
                  <div className="cover-download-subhead">Studio handoff <small>Everything in one ZIP</small></div>
                  <button type="button" role="menuitem" disabled={Boolean(busyDownload)} onClick={() => void handleDownloadPackage()}><Package size={14} /><span><strong>Production package (.zip)</strong><small>PDF{ pdfx ? "/X-4" : "" } + panels + {mockupFormat} mockup + specs + preflight</small></span></button>
                  <div className="cover-download-sep" />
                  <button type="button" role="menuitem" onClick={() => { setDownloadOpen(false); printCover(); }}><Printer size={14} /><span><strong>Print / Save via browser</strong><small>Uses the full print wrap</small></span></button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="cover-designer-body">
          {!previewing && (
            <ToolRail
              tool={tool}
              symbolOpen={symbolOpen}
              artworkOpen={artworkOpen}
              onSelectTool={(value) => {
                setTool(value);
                if (value !== "symbol") setSymbolOpen(false);
                if (value !== "artwork") setArtworkOpen(false);
                if (value === "text") addTextTool();
                else if (value === "image") setImageLibraryTarget("add");
                else if (value === "rect") makeShapeLayer("rectangle");
                else if (value === "ellipse") makeShapeLayer("ellipse");
                else if (value === "line") makeLineLayer();
                else if (value === "symbol") { setSymbolOpen((open) => !open); setArtworkOpen(false); }
                else if (value === "artwork") { setArtworkOpen((open) => !open); setSymbolOpen(false); }
                else if (value === "barcode") makeBarcodeLayer();
              }}
              onAddImage={() => setImageLibraryTarget("add")}
              onAddText={addTextTool}
            />
          )}
          {symbolOpen && !previewing && (
            <div className="cover-symbol-popover">
              <div className="cover-popover-head"><span>Ornaments &amp; icons</span><button type="button" onClick={() => setSymbolOpen(false)} aria-label="Close"><X size={13} /></button></div>
              <div className="cover-symbol-grid">{COVER_SYMBOLS.map((glyph) => <button key={glyph} type="button" onClick={() => addSymbolAt(glyph)} title={`Add ${glyph}`}>{glyph}</button>)}</div>
            </div>
          )}
          {artworkOpen && !previewing && (
            <ArtworkPicker onAdd={makeArtworkLayer} onClose={() => setArtworkOpen(false)} />
          )}
          {layerDrawerOpen && <button type="button" className="cover-layer-drawer-backdrop" aria-label="Close layers and history" onClick={() => setLayerDrawerOpen(false)} />}
          {!previewing && (showLayers || layerDrawerOpen) && (
            <LayerPanel
              drawer={layerDrawerOpen}
              doc={doc}
              panel={panel}
              reveal={layerReveal}
              onDismissReveal={() => setLayerReveal(null)}
              cover={cover}
              selectedId={selectedLayerId}
              selectedIds={selectedIds}
              activeGroupId={activeGroupId}
              tab={sideTab}
              history={history}
              future={future}
              onTab={setSideTab}
              onJumpHistory={jumpToHistory}
              onUndo={undo}
              onRedo={redo}
              onSelect={selectLayer}
              onAdd={() => setImageLibraryTarget("add")}
              onAddGroup={addGroup}
              onSelectGroup={selectGroup}
              onToggleVisible={toggleVisible}
              onToggleLocked={toggleLocked}
              onToggleGroupVisible={toggleGroupVisible}
              onToggleGroupLocked={toggleGroupLocked}
              onToggleGroupCollapsed={toggleGroupCollapsed}
              onRenameGroup={renameGroup}
              onUngroup={ungroup}
              onAssignGroup={assignGroup}
              onCopySelection={copySelection}
              onPasteSelection={pasteSelection}
              onGroupSelection={groupSelection}
              onContextMenu={openLayerMenu}
              onDuplicate={duplicateSelection}
              onDelete={deleteSelection}
              onRenameLayer={renameLayer}
              onReorder={reorderLayer}
              onReorderGroup={reorderGroup}
              onReorderDrag={reorderDrag}
              onCollapse={() => { setShowLayers(false); setLayerDrawerOpen(false); }}
            />
          )}
          {!previewing && !showLayers && (
            <div className="cover-layers-collapsed">
              <button type="button" onClick={() => setShowLayers(true)} title="Show layers panel" aria-label="Show layers panel"><PanelLeftOpen size={14} /><span>{doc.layers.length}</span></button>
            </div>
          )}
          <CoverStage
            book={book}
            cover={cover}
            panel={panel}
            selectedId={selectedLayerId}
            selectedIds={selectedIds}
            showGuides={doc.showGuides && !previewing}
            showGrid={doc.showGrid && !previewing}
            showBleed={doc.showBleed}
            previewing={previewing}
            eyedropper={tool === "eyedropper"}
            eraser={tool === "eraser" ? eraser : null}
            handTool={tool === "hand"}
            zoomTool={tool === "zoom"}
            imagePanMode={imagePanMode}
            zoom={zoom}
            autoFit={autoFit}
            onSelect={selectLayer}
            onZoom={(value) => { setAutoFit(false); setZoom(value); }}
            onFit={() => setAutoFit(true)}
            onLayersChange={updateLayers}
            onInteractionStart={onInteractionStart}
            onInteractionEnd={onInteractionEnd}
            onInteractionCancel={onInteractionCancel}
            onEditText={requestEditText}
            onSample={sampleCoverColour}
            onContextMenu={openLayerMenu}
            onGuideAdd={addGuide}
            onGuideChange={changeGuide}
            onGuideDelete={deleteGuide}
            onViewChange={(patch, options) => updateDoc({ ...layoutRef.current.cover.doc, ...patch }, options)}
            onAlignSelection={alignSelection}
            onDistributeSelection={distributeSelection}
            onGroupSelection={groupSelection}
            onDuplicateSelection={duplicateSelection}
            onDeleteSelection={deleteSelection}
            onAddText={() => makeTextLayer()}
            onAddImage={() => setImageLibraryTarget("add")}
            onOpenTemplates={() => setTemplateOpen(true)}
            onDropImage={(dataUrl, x, y, sourceWidth, sourceHeight) => {
              void rememberCoverImage("Dropped image", { src: dataUrl, width: sourceWidth, height: sourceHeight });
              const target = designPanel;
              addLayer(imageLayer({
                id: newCoverLayerId("image"),
                name: "Dropped image",
                panel: target,
                x: Math.max(0, x),
                y: Math.max(0, y),
                width: Math.min(panelWidth * 0.6, 3.4),
                height: Math.min(metrics.trimHeight * 0.5, 4.5),
                src: dataUrl,
                sourceWidth,
                sourceHeight,
                fit: "cover",
              }), target);
            }}
          />
          {!previewing && (
            <Inspector
              book={book}
              cover={cover}
              metrics={metrics}
              selected={selected}
              selectedCount={selectedIds.length}
              selectionInspector={selectedIds.length > 1 ? <CoverSelectionInspector doc={doc} ids={selectedIds} metrics={metrics} reference={arrangeReference} onReference={setArrangeReference} spacing={arrangeSpacing} onSpacing={setArrangeSpacing} onAlign={alignSelection} onDistribute={distributeSelection} onTransform={transformSelection} onGroup={groupSelection} onDuplicate={duplicateSelection} /> : undefined}
              pageEstimate={pageEstimate}
              browserPageCount={browserPageCount}
              browserPagination={browserPagination}
              verifiedPageCount={verifiedPageCount}
              verifiedPagination={paginationProof}
              onSelect={selectLayer}
              onRevealLayer={revealLayer}
              onUpdateLayer={updateLayer}
              onUpdateCover={updateCover}
              onUpdateDoc={updateDoc}
              onApplyTemplate={() => setTemplateOpen(true)}
              onEstimatePages={useManuscriptEstimate}
              onUseBrowserPages={useBrowserPageCount}
              onUseVerifiedPages={useVerifiedPageCount}
              onPageCount={updatePageCount}
              onPaperStock={updatePaperStock}
              onSpineOverride={updateSpineOverride}
              onBleed={updateBleed}
              onTrimSize={changeTrimSize}
              onOpenSettings={() => onNavigate?.("settings")}
              onReplaceImage={() => { if (selected?.type === "image") replaceImageInputRef.current?.click(); }}
              onCopyImageToBackground={() => void copyImageToBackground()}
              busyImageAction={busyImageAction}
              onPickBackgroundImage={() => backgroundImageInputRef.current?.click()}
              onUseBackgroundImage={useBackgroundImage}
              onLiftBackground={liftBackground}
              onUploadBarcode={() => barcodeInputRef.current?.click()}
              onClearBarcode={() => updateCover({ barcodeImage: "" }, { key: "barcode-image" })}
              tool={tool}
              eraser={eraser}
              onEraser={setEraser}
              onClearEraseMask={clearEraseMask}
              onStartErasing={() => setTool("eraser")}
              imagePanMode={imagePanMode}
              onImagePanMode={setImagePanMode}
              stylePanel={selected && <Section title="Style" hint="Copy & presets" defaultOpen={false}>
                <CoverStyleControls
                  key={selected.id}
                  sourceName={selected.name || layerLabel(selected.type)}
                  selectionCount={selectedIds.length}
                  scope={styleScope}
                  onScope={setStyleScope}
                  locked={selectedLayers.some((layer) => coverLayerLocked(doc, layer))}
                  canPaste={Boolean(styleClipboard && styleCoverSelection(doc, selectedIds, styleClipboard, styleScope).length)}
                  canApply={(values) => styleCoverSelection(doc, selectedIds, values, styleScope).length > 0}
                  presets={stylePresets}
                  onCopy={copySelectedStyle}
                  onPaste={pasteSelectedStyle}
                  onApply={applyStylePreset}
                  onSave={saveCurrentStyle}
                  onDelete={removeStylePreset}
                />
              </Section>}
              onExtractPalette={extractImagePalette}
              onExtractViewPalette={extractViewPalette}
              extractingViewPalette={extractingViewPalette}
              onOpenImageLibrary={setImageLibraryTarget}
              imageLibrary={imageLibrary}
              onUseLibraryImage={useLibraryImage}
              brandPalettes={brandPalettes}
              onSaveBrandPalette={saveCurrentBrandPalette}
              onApplyBrandPalette={applyBrandPalette}
              onDeleteBrandPalette={removeBrandPalette}
              focusContent={focusContent}
            />
          )}
          {previewing && (
            <div className="cover-preview-exit">
              <button type="button" className="cover-outline-button" onClick={() => setPreviewing(false)}><EyeOff size={14} /> Exit preview</button>
            </div>
          )}
        </div>

        <input
          ref={(element) => { replaceImageInputRef.current = element; }}
          type="file"
          accept="image/*"
          className="cover-hidden-input"
          onChange={(event) => {
            void replaceImage(event.target.files?.[0] ?? null);
            event.target.value = "";
          }}
        />
        <input
          ref={(element) => { backgroundImageInputRef.current = element; }}
          type="file"
          accept="image/*"
          className="cover-hidden-input"
          onChange={(event) => { void uploadBackgroundImage(event.target.files?.[0] ?? null); event.target.value = ""; }}
        />
        <input
          ref={(element) => { barcodeInputRef.current = element; }}
          type="file"
          accept="image/*"
          className="cover-hidden-input"
          onChange={(event) => { void uploadBarcode(event.target.files?.[0] ?? null); event.target.value = ""; }}
        />

        {coverChapter && !previewing && (
          <button type="button" className="cover-source-strip" onClick={() => onOpenChapter(coverChapter.id)}>
            <span><BookOpen size={13} /> Cover section copy</span>
            <small>Edit “{coverChapter.title || "Cover"}” for reader-facing issue text</small>
            <ChevronRight size={13} />
          </button>
        )}
      </div>

      {imageLibraryTarget && <BookImageLibrary onClose={() => setImageLibraryTarget(null)} actionLabel={imageLibraryTarget === "background" ? "Use as background" : imageLibraryTarget === "replace" ? "Replace selected image" : "Place image layer"} onUse={(asset) => { if (imageLibraryTarget === "background") useBackgroundImage(asset); else useLibraryImage(asset, imageLibraryTarget === "replace"); }} onUseBackground={imageLibraryTarget === "background" ? undefined : useBackgroundImage} />}
      {templateOpen && (
        <TemplateModal
          book={book}
          cover={cover}
          savedTemplates={savedTemplates}
          onApply={applyTemplate}
          onApplySaved={applySavedTemplate}
          onDeleteSaved={removeSavedTemplate}
          onRenameSaved={renameSavedTemplate}
          onSaveCurrent={() => { setTemplateOpen(false); setSaveTemplateOpen(true); }}
          onImportTemplate={importSavedTemplate}
          onExportTemplate={(template) => void exportSavedTemplate(template)}
          onClose={() => setTemplateOpen(false)}
        />
      )}
      {saveTemplateOpen && (
        <SaveTemplateModal
          book={book}
          cover={cover}
          onSave={saveAsTemplate}
          onExportFile={exportCurrentTemplate}
          onClose={() => setSaveTemplateOpen(false)}
        />
      )}
      {mockupOpen && <BookMockup book={book} cover={cover} format={mockupFormat} onFormat={setMockupFormat} onClose={() => setMockupOpen(false)} />}
      {shortcutsOpen && <ShortcutsModal onClose={() => setShortcutsOpen(false)} />}
      {preflightOpen && (
        <PreflightModal
          book={book}
          cover={cover}
          output={preflightOutput}
          onReveal={(id) => { revealLayer(id); setPreflightOpen(false); }}
          onShowProof={(check) => {
            const current = layoutRef.current.cover;
            if (!current.doc.showGuides || !current.doc.showBleed) {
              updateDoc({ ...current.doc, showGuides: true, showBleed: true }, { key: "proof:overlays" });
            }
            if (check.layerId) revealLayer(check.layerId);
            setPreflightOpen(false);
          }}
          onFix={fixPreflightCheck}
          onClose={() => setPreflightOpen(false)}
          onPackage={() => { setPreflightOpen(false); void handleDownloadPackage(); }}
        />
      )}
      {layerMenu && menuLayer && (
        <LayerContextMenu
          x={layerMenu.x}
          y={layerMenu.y}
          layers={menuLayers}
          layer={menuLayer}
          group={menuGroup}
          allVisible={menuAllVisible}
          allLocked={menuAllLocked}
          onReveal={() => revealLayer(menuLayer.id)}
          onCopy={copySelection}
          onPaste={pasteSelection}
          onCopyStyle={copySelectedStyle}
          onPasteStyle={pasteSelectedStyle}
          canPasteStyle={Boolean(styleClipboard && styleCoverSelection(doc, selectedIds, styleClipboard, styleScope).length)}
          clipShape={menuClipShape}
          onClipToShape={() => { if (menuLayer && menuClipShape) updateLayer(menuLayer.id, { clipTo: menuClipShape.id }, { key: `clip:${menuLayer.id}` }); }}
          onReleaseClip={() => { if (menuLayer) updateLayer(menuLayer.id, { clipTo: null }, { key: `clip:${menuLayer.id}` }); }}
          onDuplicate={duplicateSelection}
          onBringFront={bringSelectionToFront}
          onSendBack={sendSelectionToBack}
          onGroup={groupSelection}
          onUngroup={() => { if (menuGroup) ungroup(menuGroup.id); }}
          onToggleVisible={() => updateLayers(menuLayers.map((layer) => ({ id: layer.id, patch: { visible: !menuAllVisible } })), { key: `visible:${selectedIds.join(",")}` })}
          onToggleLocked={() => updateLayers(menuLayers.map((layer) => ({ id: layer.id, patch: { locked: !menuAllLocked } })), { key: `lock:${selectedIds.join(",")}` })}
          onDelete={deleteSelection}
          onClose={() => setLayerMenu(null)}
        />
      )}
    </div>
    </CoverColorProvider>
  );
}

/* ========================================================================== */

function BookMockup({ book, cover, format, onFormat, onClose }: { book: Book; cover: BookCoverDesign; format: CoverMockupFormat; onFormat: (format: CoverMockupFormat) => void; onClose: () => void }) {
  const metrics = useMemo(() => coverMetrics(book.trim_size, cover), [book.trim_size, cover.pageCount, cover.paperStock, cover.spineWidthOverride, cover.bleed]);
  const [viewportHeight, setViewportHeight] = useState(() => typeof window === "undefined" ? 900 : window.innerHeight);
  useEffect(() => {
    const update = () => setViewportHeight(window.innerHeight);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const scale = Math.max(34, Math.min(560, viewportHeight - 260)) / metrics.trimHeight;
  const [rotation, setRotation] = useState({ x: -7, y: -30 });
  const [dragging, setDragging] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [busyMockup, setBusyMockup] = useState<string | null>(null);
  const dragRef = useRef<{ x: number; y: number; rotationX: number; rotationY: number } | null>(null);
  const frontMarkup = useMemo(() => coverDocMarkup(book, cover, "front", { instanceId: "mockup-front" }), [book, cover]);
  const backMarkup = useMemo(() => coverDocMarkup(book, cover, "back", { instanceId: "mockup-back" }), [book, cover]);
  const spineMarkup = useMemo(() => coverDocMarkup(book, cover, "spine", { instanceId: "mockup-spine" }), [book, cover]);
  const trimWidth = metrics.trimWidth * scale;
  const trimHeight = metrics.trimHeight * scale;
  const spineWidth = Math.max(3, metrics.spineWidth * scale);

  const beginDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, rotationX: rotation.x, rotationY: rotation.y };
    setDragging(true);
  };
  const moveDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    setRotation({
      x: Math.max(-38, Math.min(38, drag.rotationX - (event.clientY - drag.y) * 0.28)),
      y: drag.rotationY + (event.clientX - drag.x) * 0.42,
    });
  };
  const endDrag = () => {
    dragRef.current = null;
    setDragging(false);
  };
  const setView = (x: number, y: number) => setRotation({ x, y });

  useEffect(() => {
    if (!exportOpen) return;
    const close = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(".cover-mockup-export")) return;
      setExportOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [exportOpen]);

  const exportMockup = async (width: number, height: number, background: "studio" | "transparent") => {
    setBusyMockup(`${width}x${height}-${background}`);
    try {
      const filename = await downloadCoverMockup(book, cover, { width, height, background, format });
      if (filename) notify("success", "Mockup downloaded", filename);
      setExportOpen(false);
    } catch (error) {
      notify("error", "Mockup could not be generated", String(error));
    } finally {
      setBusyMockup(null);
    }
  };

  return (
    <div className="cover-mockup-overlay" role="dialog" aria-modal="true" aria-label="3D book mockup">
      <style>{COVER_CSS}</style>
      <header className="cover-mockup-header">
        <div className="cover-mockup-title">
          <span>3D book mockup</span>
          <strong>{book.title || "Untitled manuscript"}</strong>
          <small>{book.author || "Author"} · {cover.pageCount.toLocaleString()} pages · {formatDimension(metrics.spineWidth)} in spine · {format === "hardcover" ? "Hardcover" : "Paperback"}</small>
        </div>
        <div className="cover-mockup-header-actions">
          <span className="cover-mockup-live"><i /> Live preview</span>
          <button type="button" onClick={onClose} aria-label="Close mockup"><X size={18} /></button>
        </div>
      </header>
      <div
        className="cover-mockup-stage"
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => setView(-7, -30)}
      >
        <div className="cover-mockup-floor" style={{ width: Math.max(320, trimWidth * 1.7) }} />
        <div
          className={`cover-mockup-scene ${dragging ? "is-dragging" : ""}`}
          style={{
            width: trimWidth,
            height: trimHeight,
            transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
            ["--mockup-spine" as string]: `${spineWidth}px`,
          }}
        >
          <div className={`cover-mockup-book ${format === "hardcover" ? "is-hardcover" : ""}`}>
            <div
              className="cover-mockup-face cover-mockup-face-back"
              style={{ width: trimWidth, height: trimHeight, transform: `translateZ(${-spineWidth / 2}px) rotateY(180deg)` }}
            >
              <div className="cover-mockup-page" style={{ width: metrics.trimWidth * 96, height: metrics.trimHeight * 96, transform: `scale(${scale / 96})` }} dangerouslySetInnerHTML={{ __html: backMarkup }} />
            </div>
            <div
              className="cover-mockup-face cover-mockup-face-spine"
              style={{ width: spineWidth, height: trimHeight, transform: `translateZ(${-spineWidth / 2}px) rotateY(-90deg)` }}
            >
              <div className="cover-mockup-page" style={{ width: metrics.spineWidth * 96, height: metrics.trimHeight * 96, transform: `scale(${scale / 96})` }} dangerouslySetInnerHTML={{ __html: spineMarkup }} />
            </div>
            <div
              className="cover-mockup-face cover-mockup-face-pages"
              style={{ width: spineWidth, height: trimHeight, left: trimWidth, transform: `translateZ(${-spineWidth / 2}px) rotateY(-90deg)` }}
            >
              <span />
            </div>
            <div
              className="cover-mockup-face cover-mockup-face-top"
              style={{ width: trimWidth, height: spineWidth, transform: `translateZ(${-spineWidth / 2}px) rotateX(90deg)` }}
            />
            <div
              className="cover-mockup-face cover-mockup-face-front"
              style={{ width: trimWidth, height: trimHeight, transform: `translateZ(${spineWidth / 2}px)` }}
            >
              <div className="cover-mockup-page" style={{ width: metrics.trimWidth * 96, height: metrics.trimHeight * 96, transform: `scale(${scale / 96})` }} dangerouslySetInnerHTML={{ __html: frontMarkup }} />
              <span className="cover-mockup-glare" />
            </div>
          </div>
        </div>
        <div className="cover-mockup-hint"><Move size={13} /> Drag to rotate · Double-click to reset</div>
      </div>
      <footer className="cover-mockup-footer">
        <div className="cover-mockup-views" role="group" aria-label="Mockup views">
          <button type="button" onClick={() => setView(-4, 0)}>Front</button>
          <button type="button" className={rotation.y === -30 ? "active" : ""} onClick={() => setView(-7, -30)}>Three-quarter</button>
          <button type="button" onClick={() => setView(-4, 90)}>Spine</button>
          <button type="button" onClick={() => setView(-4, 180)}>Back</button>
        </div>
        <div className="cover-mockup-formats" role="group" aria-label="Binding format">
          <button type="button" className={format === "paperback" ? "active" : ""} onClick={() => onFormat("paperback")}>Paperback</button>
          <button type="button" className={format === "hardcover" ? "active" : ""} onClick={() => onFormat("hardcover")}>Hardcover</button>
        </div>
        <span className="cover-mockup-foot-note">Full wrap preview · spine calculated from {cover.pageCount.toLocaleString()} pages</span>
        <div className="cover-mockup-export">
          <button type="button" className="cover-mockup-export-button" onClick={() => setExportOpen((value) => !value)} disabled={Boolean(busyMockup)}>
            {busyMockup ? <span className="cover-spinner" /> : <Download size={13} />}
            <span>{busyMockup ? "Rendering…" : "Download mockup"}</span>
            <ChevronDown size={12} />
          </button>
          {exportOpen && (
            <div className="cover-mockup-export-menu" role="menu">
              <div className="cover-mockup-export-head">Marketing image <small>PNG · 2× retina</small></div>
              <button type="button" role="menuitem" onClick={() => void exportMockup(1600, 1600, "studio")}><strong>Square</strong><small>1600 × 1600 · studio backdrop</small></button>
              <button type="button" role="menuitem" onClick={() => void exportMockup(1920, 1080, "studio")}><strong>Wide</strong><small>1920 × 1080 · slides &amp; web</small></button>
              <button type="button" role="menuitem" onClick={() => void exportMockup(1080, 1920, "studio")}><strong>Story</strong><small>1080 × 1920 · vertical social</small></button>
              <button type="button" role="menuitem" onClick={() => void exportMockup(1600, 1600, "transparent")}><strong>Transparent</strong><small>1600 × 1600 · compositing PNG</small></button>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}

/* ========================================================================== */

function CoverDesignerMark() {
  return <span className="cover-designer-mark"><i /></span>;
}

function LayersIcon() {
  return <LayersGlyph />;
}

function LayersGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 12 9 5 9-5" />
      <path d="m3 16 9 5 9-5" />
    </svg>
  );
}

function ToolRail({
  tool,
  symbolOpen,
  artworkOpen,
  onSelectTool,
  onAddImage,
  onAddText,
}: {
  tool: string;
  symbolOpen: boolean;
  artworkOpen: boolean;
  onSelectTool: (tool: string) => void;
  onAddImage: () => void;
  onAddText: () => void;
}) {
  const tools: { id: string; label: string; shortcut: string; icon: ReactNode; action?: () => void }[] = [
    { id: "select", label: "Select & move", shortcut: "V", icon: <Move size={18} /> },
    { id: "hand", label: "Hand · pan the canvas", shortcut: "H", icon: <Hand size={18} /> },
    { id: "zoom", label: "Zoom · click to magnify", shortcut: "Z", icon: <ZoomIn size={18} /> },
    { id: "eraser", label: "Eraser · paint a mask", shortcut: "X", icon: <Eraser size={18} /> },
    { id: "eyedropper", label: "Eyedropper", shortcut: "E", icon: <Pipette size={18} /> },
    { id: "text", label: "Add text", shortcut: "T", icon: <Type size={18} />, action: onAddText },
    { id: "image", label: "Add image", shortcut: "I", icon: <ImagePlus size={18} />, action: onAddImage },
    { id: "rect", label: "Rectangle", shortcut: "R", icon: <Square size={18} /> },
    { id: "ellipse", label: "Ellipse", shortcut: "O", icon: <Circle size={18} /> },
    { id: "line", label: "Rule line", shortcut: "L", icon: <Minus size={18} /> },
    { id: "symbol", label: "Ornaments", shortcut: "S", icon: <Star size={18} /> },
    { id: "artwork", label: "Artwork library", shortcut: "A", icon: <Feather size={18} /> },
    { id: "barcode", label: "ISBN barcode", shortcut: "B", icon: <Barcode size={18} /> },
  ];
  return (
    <aside className="cover-tool-rail" aria-label="Cover tools">
      {tools.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`${tool === item.id || (item.id === "symbol" && symbolOpen) || (item.id === "artwork" && artworkOpen) ? "active" : ""} ${item.id === "barcode" ? "accent" : ""}`}
          onClick={() => onSelectTool(item.id)}
          data-tooltip={`${item.label} · ${item.shortcut}`}
          aria-label={item.label}
        >
          {item.icon}
          <span>{item.shortcut}</span>
        </button>
      ))}
    </aside>
  );
}

function ArtworkPicker({ onAdd, onClose }: { onAdd: (graphic: BookGraphic) => void; onClose: () => void }) {
  const [category, setCategory] = useState<string>(BOOK_GRAPHIC_CATEGORIES[0] ?? "Ornaments");
  const graphics = BOOK_GRAPHICS.filter((graphic) => graphic.category === category);
  return (
    <div className="cover-artwork-popover">
      <div className="cover-popover-head"><span>Artwork library</span><button type="button" onClick={onClose} aria-label="Close"><X size={13} /></button></div>
      <div className="cover-artwork-categories">
        {BOOK_GRAPHIC_CATEGORIES.map((item) => <button key={item} type="button" className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}
      </div>
      <div className="cover-artwork-grid">
        {graphics.map((graphic) => (
          <button key={graphic.id} type="button" onClick={() => onAdd(graphic)} title={graphic.label}>
            <span><img src={graphicDataUri(graphic.svg, "#6f5845")} alt="" loading="lazy" /></span>
            <small>{graphic.label}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ========================================================================== */

function LayerPanel({
  doc,
  panel,
  reveal,
  onDismissReveal,
  drawer = false,
  cover,
  selectedId,
  selectedIds,
  activeGroupId,
  tab,
  history,
  future,
  onTab,
  onJumpHistory,
  onUndo,
  onRedo,
  onSelect,
  onAdd,
  onAddGroup,
  onSelectGroup,
  onToggleVisible,
  onToggleLocked,
  onToggleGroupVisible,
  onToggleGroupLocked,
  onToggleGroupCollapsed,
  onRenameGroup,
  onUngroup,
  onAssignGroup,
  onCopySelection,
  onPasteSelection,
  onGroupSelection,
  onContextMenu,
  onDuplicate,
  onDelete,
  onRenameLayer,
  onReorder,
  onReorderGroup,
  onReorderDrag,
  onCollapse,
}: LayerPanelProps) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ layerId?: string; groupId?: string | null; placement?: CoverLayerPlacement } | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null);
  const [layerRenameValue, setLayerRenameValue] = useState("");
  const [query, setQuery] = useState("");
  const [currentArtboardOnly, setCurrentArtboardOnly] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const revealedRowRef = useRef<HTMLDivElement>(null);
  const backgroundRowRef = useRef<HTMLButtonElement>(null);
  const suppressClickRef = useRef(false);
  const dragRef = useRef<{ id: string; x: number; y: number; startX: number; startY: number; pointerId: number; active: boolean } | null>(null);
  const dragActionsRef = useRef({ onReorderDrag, onAssignGroup });
  dragActionsRef.current = { onReorderDrag, onAssignGroup };

  useEffect(() => {
    if (tab !== "layers" || !reveal) return;
    const row = reveal.layerId === null ? backgroundRowRef.current : revealedRowRef.current;
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [reveal, tab]);

  useEffect(() => {
    let frame = 0;
    let target: typeof dropTarget = null;
    const hitTest = () => {
      const drag = dragRef.current;
      if (!drag?.active) return;
      const list = listRef.current;
      if (!list) return;
      const rect = list.getBoundingClientRect();
      const inside = drag.x >= rect.left && drag.x <= rect.right && drag.y >= rect.top && drag.y <= rect.bottom;
      let next: typeof dropTarget = null;
      if (inside) {
        const element = document.elementFromPoint(drag.x, drag.y);
        const row = element?.closest<HTMLElement>("[data-cover-layer-id]");
        const group = element?.closest<HTMLElement>("[data-cover-group-id]");
        if (row && row.dataset.coverLayerId !== drag.id) {
          const bounds = row.getBoundingClientRect();
          next = { layerId: row.dataset.coverLayerId, placement: drag.y < bounds.top + bounds.height / 2 ? "before" : "after" };
        } else if (group) next = { groupId: group.dataset.coverGroupId };
        else if (element?.closest(".cover-background-row") || element === list) next = { groupId: null };
        if (drag.y < rect.top + 32) list.scrollTop -= 8;
        else if (drag.y > rect.bottom - 32) list.scrollTop += 8;
      }
      if (JSON.stringify(next) !== JSON.stringify(target)) { target = next; setDropTarget(next); }
      frame = window.requestAnimationFrame(hitTest);
    };
    const move = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      drag.x = event.clientX;
      drag.y = event.clientY;
      if (!drag.active && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) >= 5) {
        drag.active = true;
        suppressClickRef.current = true;
        setDragId(drag.id);
        hitTest();
      }
    };
    const finish = (event: PointerEvent | KeyboardEvent | Event) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (event instanceof KeyboardEvent && event.key !== "Escape") return;
      if (event instanceof PointerEvent && event.pointerId !== drag.pointerId) return;
      if (drag.active && event.type === "pointerup") { window.cancelAnimationFrame(frame); hitTest(); }
      if (drag.active && event.type === "pointerup" && target) {
        if (target.layerId) dragActionsRef.current.onReorderDrag(drag.id, target.layerId, target.placement ?? "before");
        else dragActionsRef.current.onAssignGroup(drag.id, target.groupId ?? null);
      }
      window.cancelAnimationFrame(frame);
      dragRef.current = null;
      target = null;
      setDragId(null);
      setDropTarget(null);
      window.setTimeout(() => { suppressClickRef.current = false; }, 0);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    window.addEventListener("keydown", finish);
    window.addEventListener("blur", finish);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      window.removeEventListener("keydown", finish);
      window.removeEventListener("blur", finish);
    };
  }, []);

  const beginPointerDrag = (event: ReactPointerEvent<HTMLElement>, layer: CoverLayer) => {
    if (event.button !== 0 || coverLayerLocked(doc, layer)) return;
    if (selectedIds.includes(layer.id) && doc.layers.some((item) => selectedIds.includes(item.id) && coverLayerLocked(doc, item))) return;
    const target = event.target as HTMLElement;
    if (target.closest("input, button") && !target.closest(".cover-layer-grip")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { id: layer.id, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, pointerId: event.pointerId, active: false };
  };
  const search = query.trim().toLocaleLowerCase();
  const artboard = currentArtboardOnly ? panel : "wrap";
  const revealedId = reveal?.layerId === selectedId ? reveal.layerId ?? undefined : undefined;
  const matchingIds = matchingCoverLayerIds(doc, search, artboard, revealedId);
  const layers = [...doc.layers].reverse();
  const groupsById = new Map(doc.groups.map((group) => [group.id, group]));
  const activeGroup = activeGroupId ? groupsById.get(activeGroupId) ?? null : null;
  const activeGroupLocked = activeGroupId ? coverGroupLocked(doc, activeGroupId) : false;
  const groupMembers = doc.layers.filter((layer) => layer.groupId === activeGroupId);
  const wholeGroupSelected = Boolean(activeGroup) && (selectedIds.length === 0 || groupMembers.length === selectedIds.length && groupMembers.every((layer) => selectedIds.includes(layer.id)));

  const commitRename = (groupId: string) => {
    onRenameGroup(groupId, renameValue);
    setRenamingId(null);
  };

  const commitLayerRename = (layer: CoverLayer) => {
    const name = layerRenameValue.trim();
    if (name && name !== layer.name) onRenameLayer(layer.id, name);
    setRenamingLayerId(null);
  };

  const beginLayerRename = (layer: CoverLayer) => {
    setRenamingLayerId(layer.id);
    setLayerRenameValue(layer.name);
  };

  const renderLayerRow = (layer: CoverLayer, inGroup: boolean) => {
    const visible = coverLayerVisible(doc, layer);
    const locked = coverLayerLocked(doc, layer);
    return (
      <div
        key={layer.id}
        ref={layer.id === revealedId ? revealedRowRef : undefined}
        data-cover-layer-id={layer.id}
        className={`cover-layer-row ${inGroup ? "in-group" : ""} ${selectedIds.includes(layer.id) ? "active" : ""} ${selectedId === layer.id ? "primary" : ""} ${dropTarget?.layerId === layer.id ? `drop-${dropTarget.placement}` : ""} ${dragId && (selectedIds.includes(dragId) ? selectedIds.includes(layer.id) : dragId === layer.id) ? "dragging" : ""} ${visible ? "" : "is-hidden"}`}
        tabIndex={0}
        aria-label={`${layer.name}, ${layer.panel}${locked ? ", locked" : ""}${selectedIds.includes(layer.id) ? ", selected" : ""}`}
        onPointerDown={(event) => beginPointerDrag(event, layer)}
        onClickCapture={(event) => { if (suppressClickRef.current) { event.preventDefault(); event.stopPropagation(); } }}
        onContextMenu={(event) => onContextMenu(event, layer.id)}
        onClick={(event) => onSelect(layer.id, event.shiftKey || event.metaKey || event.ctrlKey)}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === " " || event.key === "Enter") { event.preventDefault(); event.stopPropagation(); onSelect(layer.id, event.shiftKey || event.metaKey || event.ctrlKey); }
          if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) { event.preventDefault(); event.stopPropagation(); onReorder(layer.id, event.key === "ArrowUp" ? "up" : "down"); }
        }}
      >
        <button type="button" className="cover-layer-grip" title="Drag to reorder · Alt + ↑/↓ to move" aria-label={`Drag ${layer.name} to reorder`} disabled={locked} onClick={(event) => { event.stopPropagation(); onSelect(layer.id, event.shiftKey || event.metaKey || event.ctrlKey); }} onKeyDown={(event) => { if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) { event.preventDefault(); event.stopPropagation(); onReorder(layer.id, event.key === "ArrowUp" ? "up" : "down"); } }}><GripVertical size={11} /></button>
        <button type="button" className={`cover-layer-eye ${visible ? "" : "off"}`} onClick={(event) => { event.stopPropagation(); onToggleVisible(layer.id); }} title={layer.visible ? (visible ? "Hide layer" : "Hidden by group") : "Show layer"} aria-label={layer.visible ? "Hide layer" : "Show layer"}>{visible ? <Eye size={13} /> : <EyeOff size={13} />}</button>
        <LayerThumb layer={layer} cover={cover} />
        <span className="cover-layer-name" title={renamingLayerId === layer.id ? "Press Enter to save" : "Double-click to rename"} onDoubleClick={(event) => { event.stopPropagation(); beginLayerRename(layer); }}>
          {renamingLayerId === layer.id ? (
            <input
              className="cover-layer-name-input"
              autoFocus
              value={layerRenameValue}
              onChange={(event) => setLayerRenameValue(event.target.value)}
              onClick={(event) => event.stopPropagation()}
              onBlur={() => commitLayerRename(layer)}
              onKeyDown={(event) => {
                if (event.key === "Enter") { event.preventDefault(); commitLayerRename(layer); }
                if (event.key === "Escape") setRenamingLayerId(null);
              }}
            />
          ) : (
            <>{layer.name || layerLabel(layer.type)}<small>{layer.panel === "wrap" ? "whole wrap" : layer.panel}{layer.clipTo ? " · clipped" : ""}</small></>
          )}
        </span>
        <button type="button" className={`cover-layer-lock ${locked ? "locked" : ""}`} onClick={(event) => { event.stopPropagation(); onToggleLocked(layer.id); }} title={layer.locked ? "Unlock layer" : locked ? "Locked by group" : "Lock layer"} aria-label={layer.locked ? "Unlock layer" : "Lock layer"}>{locked ? <Lock size={12} /> : <Unlock size={12} />}</button>
      </div>
    );
  };

  const renderGroupRow = (group: CoverLayerGroup, count: number, revealed = false) => {
    const lockedChild = doc.layers.some((layer) => layer.groupId === group.id && layer.locked);
    const expanded = !group.collapsed || revealed || Boolean(search);
    return (
    <div
      key={`group-${group.id}`}
      data-cover-group-id={group.id}
      className={`cover-group-row ${activeGroupId === group.id ? "active" : ""} ${group.visible ? "" : "is-hidden"} ${lockedChild ? "has-locked-child" : ""} ${dropTarget?.groupId === group.id ? "drop-target" : ""}`}
      title={lockedChild ? "Contains locked layers — unlock them to move the group" : undefined}
      onClick={() => onSelectGroup(group.id)}
      tabIndex={0}
      aria-label={`Select ${group.name} group`}
      onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); event.stopPropagation(); onSelectGroup(group.id); } }}

    >
      <button type="button" className="cover-group-chevron" disabled={Boolean(search)} onClick={(event) => {
        event.stopPropagation();
        if (group.collapsed && revealed) onDismissReveal();
        else onToggleGroupCollapsed(group.id);
      }} aria-expanded={expanded} aria-label={expanded ? "Collapse group" : "Expand group"}>{expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}</button>
      <span className="cover-group-icon"><Folder size={13} /></span>
      <span
        className="cover-group-name"
        onDoubleClick={(event) => { event.stopPropagation(); setRenamingId(group.id); setRenameValue(group.name); }}
        title="Double-click to rename"
      >
        {renamingId === group.id ? (
          <input
            autoFocus
            value={renameValue}
            onChange={(event) => setRenameValue(event.target.value)}
            onBlur={() => commitRename(group.id)}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === "Enter") commitRename(group.id);
              if (event.key === "Escape") { setRenamingId(null); setRenameValue(""); }
            }}
          />
        ) : <>{group.name}<small>{count} {count === 1 ? "layer" : "layers"}{lockedChild ? " · locked" : ""}</small></>}
      </span>
      <button type="button" className={`cover-layer-eye ${group.visible ? "" : "off"}`} onClick={(event) => { event.stopPropagation(); onToggleGroupVisible(group.id); }} title={group.visible ? "Hide group" : "Show group"} aria-label={group.visible ? "Hide group" : "Show group"}>{group.visible ? <Eye size={13} /> : <EyeOff size={13} />}</button>
      <button type="button" className={`cover-layer-lock ${group.locked ? "locked" : ""}`} onClick={(event) => { event.stopPropagation(); onToggleGroupLocked(group.id); }} title={group.locked ? "Unlock group" : "Lock group"} aria-label={group.locked ? "Unlock group" : "Lock group"}>{group.locked ? <Lock size={12} /> : <Unlock size={12} />}</button>
      <button type="button" className="cover-group-ungroup" onClick={(event) => { event.stopPropagation(); onUngroup(group.id); }} title="Ungroup" aria-label="Ungroup"><FolderMinus size={12} /></button>
    </div>
  );
  };

  const rows: ReactNode[] = [];
  const renderedGroups = new Set<string>();
  for (const layer of layers) {
    const group = layer.groupId ? groupsById.get(layer.groupId) : null;
    if (group) {
      if (renderedGroups.has(group.id)) continue;
      renderedGroups.add(group.id);
      const children = layers.filter((item) => item.groupId === group.id);
      const matchedChildren = children.filter((child) => matchingIds.has(child.id));
      if (matchedChildren.length === 0) continue;
      const revealed = matchedChildren.some((child) => child.id === revealedId);
      rows.push(renderGroupRow(group, children.length, revealed));
      const shown = group.collapsed && !search ? matchedChildren.filter((child) => child.id === revealedId) : matchedChildren;
      rows.push(...shown.map((child) => renderLayerRow(child, true)));
    } else if (matchingIds.has(layer.id)) {
      rows.push(renderLayerRow(layer, false));
    }
  }
  for (const group of doc.groups) {
    if (artboard === "wrap" && !renderedGroups.has(group.id) && (!search || group.name.toLocaleLowerCase().includes(search))) rows.push(renderGroupRow(group, 0));
  }

  return (
    <aside className={`cover-layer-panel ${drawer ? "is-drawer" : ""}`} id="cover-layer-panel" aria-label={tab === "layers" ? "Layers" : "History"}>
      <div className="cover-panel-heading">
        <div className="cover-panel-tabs" role="tablist" aria-label="Design panel">
          <button type="button" role="tab" aria-selected={tab === "layers"} className={tab === "layers" ? "active" : ""} onClick={() => onTab("layers")}>Layers <small>{doc.layers.length}</small></button>
          <button type="button" role="tab" aria-selected={tab === "history"} className={tab === "history" ? "active" : ""} onClick={() => onTab("history")}>History <small>{history.length}</small></button>
        </div>
        <div className="cover-panel-heading-actions">
          {tab === "history" && <>
            <button type="button" onClick={onUndo} disabled={history.length === 0} title="Undo" aria-label="Undo"><Undo2 size={14} /></button>
            <button type="button" onClick={onRedo} disabled={future.length === 0} title="Redo" aria-label="Redo"><Redo2 size={14} /></button>
          </>}

          <button type="button" className="cover-layer-collapse-toggle" onClick={onCollapse} title="Collapse layers panel" aria-label="Collapse layers panel"><PanelLeftClose size={15} /></button>
        </div>
      </div>
      {tab === "layers" ? (
        <>
          <div className="cover-layer-search">
            <Search size={12} />
            <input value={query} onChange={(event) => { onDismissReveal(); setQuery(event.target.value); }} placeholder="Search layers" aria-label="Search layers" />
            {query && <button type="button" onClick={() => { onDismissReveal(); setQuery(""); }} aria-label="Clear layer search"><X size={11} /></button>}
            <button type="button" onClick={onAddGroup} title="New group" aria-label="New group"><FolderPlus size={14} /></button>
            <button type="button" onClick={onAdd} title="Add image layer" aria-label="Add image layer"><Plus size={14} /></button>
          </div>
          <div className="cover-layer-scope">
            <label><Frame size={12} /><select aria-label="Layer artboard filter" value={currentArtboardOnly ? "current" : "all"} onChange={(event) => {
              onDismissReveal();
              setCurrentArtboardOnly(event.target.value === "current");
            }}><option value="all">All artboards</option><option value="current">Current artboard</option></select></label>
            {(search || artboard !== "wrap") && <small role="status">{matchingIds.size} of {layers.length}</small>}
          </div>
          <div className={`cover-layer-list ${dragId ? "is-dragging" : ""}`} ref={listRef}>
            {rows.length === 0 && (search || artboard !== "wrap") && <div className="cover-layer-empty"><Search size={15} /><span>{search ? `No layers match “${query}”` : "No layers on this artboard"}</span></div>}
            {rows}
            <button type="button" ref={backgroundRowRef} className={`cover-background-row ${dropTarget && !dropTarget.layerId && dropTarget.groupId === null ? "drop-target" : ""}`} onClick={() => onSelect(null)} title="Edit the background fill or image">
              <span className="cover-layer-type-icon">{doc.backgroundImage?.src ? <ImagePlus size={13} /> : <Palette size={13} />}</span>
              <span className="cover-layer-name">Background<small>{doc.backgroundImage?.src ? "image · paper fill behind" : "paper, colour or gradient"}</small></span>
              <span
                className="cover-background-swatch"
                style={doc.backgroundImage?.src
                  ? { backgroundImage: `url("${doc.backgroundImage.src}")`, backgroundSize: "cover", backgroundPosition: "center" }
                  : { background: coverFillCss(doc.background) }}
              />
            </button>
          </div>
          {activeGroup && wholeGroupSelected ? (
            <div className="cover-layer-actions cover-group-actions">
              <span className="cover-group-action-label" title={activeGroup.name}>{activeGroup.name}</span>
              <button type="button" onClick={() => onReorderGroup(activeGroup.id, "up")} disabled={activeGroupLocked} title={activeGroupLocked ? "Group contains locked layers" : "Move group up"} aria-label="Move group up"><ArrowUp size={13} /></button>
              <button type="button" onClick={() => onReorderGroup(activeGroup.id, "down")} disabled={activeGroupLocked} title={activeGroupLocked ? "Group contains locked layers" : "Move group down"} aria-label="Move group down"><ArrowDown size={13} /></button>
              <button type="button" onClick={() => onToggleGroupLocked(activeGroup.id)} title={activeGroup.locked ? "Unlock group" : "Lock group"} aria-label={activeGroup.locked ? "Unlock group" : "Lock group"}>{activeGroup.locked ? <Lock size={12} /> : <Unlock size={12} />}</button>
              <button type="button" onClick={() => onUngroup(activeGroup.id)} title="Ungroup" aria-label="Ungroup"><FolderMinus size={13} /></button>
            </div>
          ) : selectedIds.length > 0 && (
            <div className="cover-layer-actions">
              <button type="button" onClick={() => onReorder(selectedId ?? selectedIds[0], "up")} title="Move layer up" aria-label="Move layer up"><ArrowUp size={13} /></button>
              <button type="button" onClick={() => onReorder(selectedId ?? selectedIds[0], "down")} title="Move layer down" aria-label="Move layer down"><ArrowDown size={13} /></button>
              <button type="button" onClick={onGroupSelection} disabled={selectedIds.length < 2} title="Group selected layers" aria-label="Group selected layers"><FolderPlus size={13} /></button>
              <button type="button" onClick={onCopySelection} title="Copy selected layers" aria-label="Copy selected layers"><Copy size={13} /></button>
              <button type="button" onClick={onPasteSelection} title="Paste layers" aria-label="Paste layers"><ClipboardPaste size={13} /></button>
              <button type="button" onClick={onDuplicate} title={selectedIds.length > 1 ? "Duplicate selected layers" : "Duplicate layer"} aria-label={selectedIds.length > 1 ? "Duplicate selected layers" : "Duplicate layer"}><Files size={13} /></button>
              <button type="button" className="danger" onClick={onDelete} title={selectedIds.length > 1 ? "Delete selected layers" : "Delete layer"} aria-label={selectedIds.length > 1 ? "Delete selected layers" : "Delete layer"}><Trash2 size={13} /></button>
            </div>
          )}
          <div className="cover-layer-hint"><Move size={11} /> {selectedIds.length > 1 ? `${selectedIds.length} layers selected · ⌘/Ctrl+G to group` : activeGroupId ? "New layers join the selected group" : "Drag to reorder · Right-click for layer actions"}</div>
        </>
      ) : (
        <HistoryPanel history={history} future={future} onJump={onJumpHistory} />
      )}
    </aside>
  );
}

function HistoryPanel({ history, future, onJump }: { history: CoverHistoryEntry[]; future: CoverHistoryEntry[]; onJump: (index: number) => void }) {
  return (
    <div className="cover-history-panel">
      <div className="cover-history-list">
        <div className="cover-history-row current">
          <span className="cover-history-dot" />
          <span className="cover-history-copy"><strong>Current state</strong><small>Latest edit</small></span>
        </div>
        {history.length === 0 && (
          <div className="cover-history-empty"><Sparkles size={16} /><strong>No history yet</strong><small>Design changes will appear here as a clickable timeline.</small></div>
        )}
        {[...history].reverse().map((entry, offset) => {
          const index = history.length - 1 - offset;
          return (
            <button key={`${entry.at}-${index}`} type="button" className="cover-history-row" onClick={() => onJump(index)} title="Restore this state">
              <span className="cover-history-dot" />
              <span className="cover-history-copy"><strong>{entry.label}</strong><small>{historyTime(entry.at)} · Click to restore</small></span>
            </button>
          );
        })}
      </div>
      {future.length > 0 && <div className="cover-history-redo"><Redo2 size={12} /> {future.length} redo {future.length === 1 ? "step" : "steps"} available</div>}
      <div className="cover-layer-hint"><Move size={11} /> Click any state to travel back in time</div>
      <div className="cover-layer-hint">Saved automatically with this book</div>
    </div>
  );
}

function historyTime(value: number) {
  return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

/* ========================================================================== */

function preflightIcon(severity: CoverPreflightCheck["severity"]) {
  if (severity === "error") return <AlertCircle size={15} />;
  if (severity === "warning") return <AlertTriangle size={15} />;
  if (severity === "pass") return <CheckCircle2 size={15} />;
  return <Info size={15} />;
}

function PreflightModal({ book, cover, output, onReveal, onShowProof, onFix, onClose, onPackage }: { book: Book; cover: BookCoverDesign; output: CoverPreflightOptions; onReveal: (id: string | null) => void; onShowProof: (check: CoverPreflightCheck) => void; onFix: (check: CoverPreflightCheck) => void; onClose: () => void; onPackage: () => void }) {
  const checks = useMemo(() => coverPreflight(book, cover, output), [book, cover, output]);
  const summary = useMemo(() => coverPreflightSummary(checks), [checks]);
  const order: Record<CoverPreflightCheck["severity"], number> = { error: 0, warning: 1, info: 2, pass: 3 };
  const [filter, setFilter] = useState<CoverPreflightCheck["severity"] | "all">("all");
  const filtered = checks.filter((check) => filter === "all" || check.severity === filter);
  const sorted = filtered.sort((a, b) => order[a.severity] - order[b.severity]);
  const filters = [
    { value: "all", label: "All", count: summary.total },
    { value: "error", label: "Errors", count: summary.errors },
    { value: "warning", label: "Warnings", count: summary.warnings },
    { value: "info", label: "Notes", count: summary.infos },
    { value: "pass", label: "Passed", count: summary.passes },
  ] as const;
  const headline = summary.errors > 0
    ? `${summary.errors} blocking issue${summary.errors === 1 ? "" : "s"}`
    : summary.warnings > 0
      ? `${summary.warnings} thing${summary.warnings === 1 ? "" : "s"} to review`
      : "Ready for print.";
  return (
    <div className="cover-modal-overlay" role="dialog" aria-modal="true" aria-label="Print preflight" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="cover-preflight-modal">
        <div className="cover-preflight-head">
          <div>
            <span className="books-eyebrow"><ShieldCheck size={13} /> Preflight</span>
            <h2>{headline}</h2>
            <p>{summary.errors > 0 ? "Fix the blocking issues before sending this wrap to a printer." : summary.warnings > 0 ? "These are not blockers, but they are worth checking before handoff." : "Live checks passed for the current wrap. You can download the production package with confidence."}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close preflight"><X size={18} /></button>
        </div>
        <div className="cover-preflight-summary" role="group" aria-label="Filter print checks">
          {filters.map(({ value, label, count }) => (
            <button key={value} type="button" className={`cover-preflight-pill ${value}`} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label} <strong>{count}</strong></button>
          ))}
        </div>
        <div className="cover-preflight-list">
          {sorted.length === 0 && <p className="cover-preflight-empty" role="status">No checks in this filter.</p>}
          {sorted.map((check) => (
            <div key={check.id} className={`cover-preflight-row severity-${check.severity}`}>
              <span className="cover-preflight-icon">{preflightIcon(check.severity)}</span>
              <div className="cover-preflight-copy"><strong>{check.label}</strong><small>{check.detail}</small></div>
              <div className="cover-preflight-actions">
                {check.fix && <button type="button" className="cover-preflight-fix" onClick={() => onFix(check)}><Wand2 size={11} /> {check.fix.label}</button>}
                {["bleed", "safe-zone", "spine", "spine-type", "barcode-placement", "barcode-size"].includes(check.id) && <button type="button" className="cover-preflight-jump" onClick={() => onShowProof(check)}><ShieldCheck size={11} /> Show proof</button>}
                {check.layerId && <button type="button" className="cover-preflight-jump" onClick={() => onReveal(check.layerId!)}>Reveal layer <ArrowRight size={12} /></button>}
                {check.target === "background" && <button type="button" className="cover-preflight-jump" onClick={() => onReveal(null)}>Edit background <ArrowRight size={12} /></button>}
              </div>
            </div>
          ))}
        </div>
        <div className="cover-preflight-foot">
          <span><ShieldCheck size={12} /> Checks run against the live cover and print setup.</span>
          <div>
            <button type="button" className="cover-outline-button" onClick={onClose}>Close</button>
            <button type="button" className="cover-primary-button" onClick={onPackage}><Package size={13} /> Download package</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ========================================================================== */

function LayerContextMenu({
  x,
  y,
  layers,
  layer,
  group,
  allVisible,
  allLocked,
  onReveal,
  onCopy,
  onPaste,
  onCopyStyle,
  onPasteStyle,
  canPasteStyle,
  clipShape,
  onClipToShape,
  onReleaseClip,
  onDuplicate,
  onBringFront,
  onSendBack,
  onGroup,
  onUngroup,
  onToggleVisible,
  onToggleLocked,
  onDelete,
  onClose,
}: {
  x: number;
  y: number;
  layers: CoverLayer[];
  layer: CoverLayer;
  group: CoverLayerGroup | null;
  allVisible: boolean;
  allLocked: boolean;
  onReveal: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onCopyStyle: () => void;
  onPasteStyle: () => void;
  canPasteStyle: boolean;
  clipShape: CoverShapeLayer | null;
  onClipToShape: () => void;
  onReleaseClip: () => void;
  onDuplicate: () => void;
  onBringFront: () => void;
  onSendBack: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onToggleVisible: () => void;
  onToggleLocked: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const width = 232;
  const height = 520;
  const left = Math.max(8, Math.min(x, (typeof window === "undefined" ? 1280 : window.innerWidth) - width - 8));
  const top = Math.max(8, Math.min(y, (typeof window === "undefined" ? 800 : window.innerHeight) - height - 8));
  const count = layers.length;
  const run = (action: () => void) => () => { action(); onClose(); };
  return (
    <div className="cover-context-menu" role="menu" style={{ left, top, width, maxHeight: `calc(100vh - ${top + 8}px)` }} onContextMenu={(event) => event.preventDefault()}>
      <div className="cover-context-head"><strong>{count > 1 ? `${count} layers` : layer.name}</strong><small>{count > 1 ? "Selection" : layerLabel(layer.type)}</small></div>
      <button type="button" role="menuitem" onClick={run(onReveal)}><PanelLeftOpen size={14} /><span>Reveal in Layers</span></button>
      <button type="button" role="menuitem" onClick={run(onDuplicate)}><Files size={14} /><span>Duplicate</span><kbd>⌘D</kbd></button>
      <button type="button" role="menuitem" onClick={run(onCopy)}><ClipboardCopy size={14} /><span>Copy</span><kbd>⌘C</kbd></button>
      <button type="button" role="menuitem" onClick={run(onPaste)}><ClipboardPaste size={14} /><span>Paste</span><kbd>⌘V</kbd></button>
      <button type="button" role="menuitem" onClick={run(onCopyStyle)}><Paintbrush size={14} /><span>Copy style</span><kbd>⌥⌘C</kbd></button>
      <button type="button" role="menuitem" disabled={!canPasteStyle} onClick={run(onPasteStyle)}><ClipboardPaste size={14} /><span>Paste style</span><kbd>⌥⌘V</kbd></button>
      <span className="cover-context-sep" />
      {layer.clipTo
        ? <button type="button" role="menuitem" onClick={run(onReleaseClip)}><Unlink2 size={14} /><span>Release clipping mask</span></button>
        : clipShape && <button type="button" role="menuitem" onClick={run(onClipToShape)}><Link2 size={14} /><span>Clip to {clipShape.name}</span></button>}
      {(layer.clipTo || clipShape) && <span className="cover-context-sep" />}
      <button type="button" role="menuitem" onClick={run(onBringFront)}><BringToFront size={14} /><span>Bring to front</span></button>
      <button type="button" role="menuitem" onClick={run(onSendBack)}><SendToBack size={14} /><span>Send to back</span></button>
      <span className="cover-context-sep" />
      <button type="button" role="menuitem" onClick={run(onGroup)}><FolderPlus size={14} /><span>Group selection</span><kbd>⌘G</kbd></button>
      {group && <button type="button" role="menuitem" onClick={run(onUngroup)}><FolderMinus size={14} /><span>Ungroup {group.name}</span><kbd>⇧⌘G</kbd></button>}
      <span className="cover-context-sep" />
      <button type="button" role="menuitem" onClick={run(onToggleVisible)}>{allVisible ? <EyeOff size={14} /> : <Eye size={14} />}<span>{allVisible ? "Hide layers" : "Show layers"}</span></button>
      <button type="button" role="menuitem" onClick={run(onToggleLocked)}>{allLocked ? <Unlock size={14} /> : <Lock size={14} />}<span>{allLocked ? "Unlock layers" : "Lock layers"}</span></button>
      <span className="cover-context-sep" />
      <button type="button" role="menuitem" className="danger" onClick={run(onDelete)}><Trash2 size={14} /><span>Delete</span><kbd>⌫</kbd></button>
    </div>
  );
}

/* ========================================================================== */

function coverEditorViewRect(metrics: ReturnType<typeof coverMetrics>, panel: CoverPanel) {
  if (panel === "wrap") return coverPanelRect(metrics, panel);
  const trim = coverPanelRect(metrics, panel);
  return { x: Math.max(0, trim.x - metrics.bleed), y: 0, width: trim.width + metrics.bleed * 2, height: metrics.fullHeight };
}

function CoverProofKey({
  metrics,
  panel,
  showGuides,
  showGrid,
  showBleed,
  onViewChange,
}: {
  metrics: ReturnType<typeof coverMetrics>;
  panel: CoverPanel;
  showGuides: boolean;
  showGrid: boolean;
  showBleed: boolean;
  onViewChange: CoverStageProps["onViewChange"];
}) {
  const panelLabel = panel === "wrap" ? "Full wrap" : panel === "front" ? "Front cover" : panel === "back" ? "Back cover" : "Spine";
  const activeCount = [showGuides, showBleed, showGrid].filter(Boolean).length;
  return (
    <details className="cover-proof-key">
      <summary className="cover-proof-toggle" aria-label="Open print proof overlays">
        <ShieldCheck size={13} />
        <span>Proof</span>
        <small>{activeCount ? `${activeCount} on` : "Off"}</small>
        <ChevronDown size={12} />
      </summary>
      <div className="cover-proof-popover">
        <div className="cover-proof-popover-head">
          <div><strong>Print geometry</strong><small>{panelLabel} · live overlay</small></div>
          <span className="cover-proof-status"><span /> {activeCount ? "Review" : "Hidden"}</span>
        </div>
        <div className="cover-proof-measures" aria-label="Print dimensions">
          <div><span>Trim</span><strong>{formatDimension(metrics.trimWidth)} × {formatDimension(metrics.trimHeight)} in</strong></div>
          <div><span>Bleed</span><strong>{formatDimension(metrics.bleed)} in / side</strong></div>
          <div><span>Spine</span><strong>{formatDimension(metrics.spineWidth)} in</strong></div>
          <div><span>Safe inset</span><strong>0.25 in</strong></div>
        </div>
        <div className="cover-proof-options" role="group" aria-label="Print proof overlays">
          <button type="button" className={`cover-proof-option ${showGuides ? "active" : ""}`} aria-pressed={showGuides} onClick={() => onViewChange({ showGuides: !showGuides }, { key: "guides" })}>
            <span className="cover-proof-swatch trim" />
            <span><strong>Trim + safe zone</strong><small>Panel edges, spine folds, live area</small></span>
            {showGuides && <Check size={12} />}
          </button>
          <button type="button" className={`cover-proof-option ${showBleed ? "active" : ""}`} aria-pressed={showBleed} onClick={() => onViewChange({ showBleed: !showBleed }, { key: "bleed-overlay" })}>
            <span className="cover-proof-swatch bleed" />
            <span><strong>Bleed boundary</strong><small>{formatDimension(metrics.bleed)} in beyond trim</small></span>
            {showBleed && <Check size={12} />}
          </button>
          <button type="button" className={`cover-proof-option ${showGrid ? "active" : ""}`} aria-pressed={showGrid} onClick={() => onViewChange({ showGrid: !showGrid }, { key: "grid" })}>
            <span className="cover-proof-swatch grid" />
            <span><strong>Quarter-inch grid</strong><small>Alignment reference only</small></span>
            {showGrid && <Check size={12} />}
          </button>
        </div>
        <p className="cover-proof-note">These overlays stay out of exported artwork and print PDFs.</p>
      </div>
    </details>
  );
}

function CoverStage({ book, cover, panel, selectedId, selectedIds, showGuides, showGrid, showBleed, previewing, eyedropper, eraser, handTool, zoomTool, imagePanMode, zoom, autoFit, onSelect, onZoom, onFit, onLayersChange, onInteractionStart, onInteractionEnd, onInteractionCancel, onEditText, onDropImage, onAddText, onAddImage, onOpenTemplates, onSample, onContextMenu, onGuideAdd, onGuideChange, onGuideDelete, onViewChange, onAlignSelection, onDistributeSelection, onGroupSelection, onDuplicateSelection, onDeleteSelection }: CoverStageProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [interaction, setInteraction] = useState<{
    mode: "move" | "resize" | "rotate" | "pan" | "erase" | "selection-resize" | "selection-rotate";
    layerId: string;
    handle?: string;
    startClientX: number;
    startClientY: number;
    startLayer: CoverLayer;
    startLayers: CoverLayer[];
    startScale: number;
    startAngle?: number;
    startRotation?: number;
    centerX?: number;
    centerY?: number;
    startFocusX?: number;
    startFocusY?: number;
    overflowX?: number;
    overflowY?: number;
    startDoc?: BookCoverDocument;
    startBounds?: CoverRect;
  } | null>(null);
  const [guideDraft, setGuideDraft] = useState<{ id: string; axis: "x" | "y"; spread: number } | null>(null);
  const [guideInteraction, setGuideInteraction] = useState<{ mode: "new" | "move"; id: string; axis: "x" | "y"; startClientX: number; startClientY: number } | null>(null);
  const guideMovedRef = useRef(false);
  const guidePositionRef = useRef(0);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [snapGuides, setSnapGuides] = useState<{ vertical: number[]; horizontal: number[] }>({ vertical: [], horizontal: [] });
  const movedRef = useRef(false);
  const metrics = useMemo(() => coverMetrics(book.trim_size, cover), [book.trim_size, cover.pageCount, cover.paperStock, cover.spineWidthOverride, cover.bleed]);
  const viewRect = coverEditorViewRect(metrics, panel);
  const fitScale = viewport.width > 0 && viewport.height > 0
    ? Math.min((viewport.width - 76) / (viewRect.width * 96), (viewport.height - 86) / (viewRect.height * 96), 1.35)
    : 0.6;
  const effectiveZoom = autoFit ? Math.max(0.05, fitScale) : zoom;
  const contentWidth = viewRect.width * 96 * effectiveZoom;
  const contentHeight = viewRect.height * 96 * effectiveZoom;
  const stageRef = useRef<HTMLDivElement>(null);
  const currentDesignPanel: Exclude<CoverPanel, "wrap"> = panel === "wrap" ? "front" : panel;
  const selectionLayers = cover.doc.layers.filter((layer) => selectedIds.includes(layer.id));
  const selectionBounds = selectionLayers.length > 1 ? coverSelectionBounds(metrics, selectionLayers) : null;
  const selectionLocked = selectionLayers.some((layer) => coverLayerLocked(cover.doc, layer));
  const eraserActive = Boolean(eraser);
  const eraserRef = useRef<CoverEraserSettings | null>(eraser);
  eraserRef.current = eraser;
  const maskEditorRef = useRef<CoverMaskEditor | null>(null);
  const eraserCursorRef = useRef<HTMLSpanElement | null>(null);
  const [handDrag, setHandDrag] = useState<{ x: number; y: number; left: number; top: number } | null>(null);

  const flushMaskEditor = useCallback((editor: CoverMaskEditor, force = false) => {
    if (!editor.ready || !editor.changed) return;
    const now = performance.now();
    if (!force && now - editor.lastEmit < 75) return;
    editor.lastEmit = now;
    editor.changed = false;
    const webp = editor.canvas.toDataURL("image/webp", 0.92);
    const data = webp.startsWith("data:image/webp") ? webp : editor.canvas.toDataURL("image/png");
    editor.sourceMask = data;
    onLayersChange([{ id: editor.layerId, patch: { eraseMask: data } }], { history: false });
  }, [onLayersChange]);

  const ensureMaskEditor = useCallback((layer: CoverImageLayer): CoverMaskEditor => {
    const cached = maskEditorRef.current;
    if (
      cached
      && cached.layerId === layer.id
      && cached.sourceMask === layer.eraseMask
      && Math.abs(cached.layerWidth - layer.width) < 0.0001
      && Math.abs(cached.layerHeight - layer.height) < 0.0001
    ) return cached;
    const density = 192;
    const maxSide = 1400;
    let width = Math.max(40, Math.round(layer.width * density));
    let height = Math.max(40, Math.round(layer.height * density));
    const scale = Math.min(1, maxSide / Math.max(width, height));
    width = Math.max(32, Math.round(width * scale));
    height = Math.max(32, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("The mask canvas could not be created.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    const editor: CoverMaskEditor = {
      layerId: layer.id,
      layerWidth: layer.width,
      layerHeight: layer.height,
      canvas,
      ctx,
      width,
      height,
      sourceMask: layer.eraseMask,
      ready: !layer.eraseMask,
      pending: [],
      lastX: null,
      lastY: null,
      changed: false,
      lastEmit: 0,
    };
    maskEditorRef.current = editor;
    const replayPending = () => {
      const pending = editor.pending.splice(0);
      if (pending.length === 0) return;
      editor.lastX = null;
      editor.lastY = null;
      const settings = eraserRef.current ?? DEFAULT_ERASER;
      for (const point of pending) strokeEraserMask(editor, settings, point.x, point.y);
      flushMaskEditor(editor, true);
    };
    if (layer.eraseMask) {
      const image = new Image();
      image.onload = () => {
        if (maskEditorRef.current !== editor) return;
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(image, 0, 0, width, height);
        editor.ready = true;
        replayPending();
      };
      image.onerror = () => {
        if (maskEditorRef.current !== editor) return;
        editor.ready = true;
        replayPending();
      };
      image.src = layer.eraseMask;
    }
    return editor;
  }, [flushMaskEditor]);

  useEffect(() => {
    if (!eraserActive) {
      maskEditorRef.current = null;
      return;
    }
    if (!selectedId) return;
    const layer = cover.doc.layers.find((item): item is CoverImageLayer => item.id === selectedId && item.type === "image");
    if (layer) ensureMaskEditor(layer);
  }, [eraserActive, selectedId, cover.doc.layers, ensureMaskEditor]);

  useEffect(() => {
    if (!handDrag) return;
    const move = (event: PointerEvent) => {
      const scroll = stageRef.current;
      if (!scroll) return;
      scroll.scrollLeft = handDrag.left - (event.clientX - handDrag.x);
      scroll.scrollTop = handDrag.top - (event.clientY - handDrag.y);
    };
    const up = () => setHandDrag(null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [handDrag]);

  const eraserPointFor = (layer: CoverLayer, editor: CoverMaskEditor, clientX: number, clientY: number, rect: DOMRect, scale: number) => {
    const layerRect = coverSpreadRect(metrics, layer);
    const spreadX = (clientX - rect.left) / scale;
    const spreadY = (clientY - rect.top) / scale;
    const centerX = layerRect.x + layerRect.width / 2;
    const centerY = layerRect.y + layerRect.height / 2;
    const rotation = (-layer.rotation * Math.PI) / 180;
    const dx = spreadX - centerX;
    const dy = spreadY - centerY;
    const localX = dx * Math.cos(rotation) - dy * Math.sin(rotation) + layerRect.width / 2;
    const localY = dx * Math.sin(rotation) + dy * Math.cos(rotation) + layerRect.height / 2;
    return {
      x: (localX / Math.max(0.0001, layerRect.width)) * editor.width,
      y: (localY / Math.max(0.0001, layerRect.height)) * editor.height,
    };
  };

  const eraserImageAt = (clientX: number, clientY: number): CoverImageLayer | null => {
    const sheet = sheetRef.current;
    if (!sheet) return null;
    const rect = sheet.getBoundingClientRect();
    const scale = rect.width / metrics.fullWidth;
    if (scale <= 0) return null;
    const spreadX = (clientX - rect.left) / scale;
    const spreadY = (clientY - rect.top) / scale;
    for (let index = cover.doc.layers.length - 1; index >= 0; index -= 1) {
      const item = cover.doc.layers[index];
      if (item.type !== "image" || !coverLayerVisible(cover.doc, item)) continue;
      const layerRect = coverSpreadRect(metrics, item);
      const centerX = layerRect.x + layerRect.width / 2;
      const centerY = layerRect.y + layerRect.height / 2;
      const rotation = (-item.rotation * Math.PI) / 180;
      const dx = spreadX - centerX;
      const dy = spreadY - centerY;
      const localX = dx * Math.cos(rotation) - dy * Math.sin(rotation) + layerRect.width / 2;
      const localY = dx * Math.sin(rotation) + dy * Math.cos(rotation) + layerRect.height / 2;
      if (localX >= 0 && localX <= layerRect.width && localY >= 0 && localY <= layerRect.height) return item;
    }
    return null;
  };

  const moveEraserCursor = (event: ReactPointerEvent<HTMLElement>) => {
    if (!eraser) return;
    const cursor = eraserCursorRef.current;
    const root = viewportRef.current;
    if (!cursor || !root) return;
    const rect = root.getBoundingClientRect();
    const diameter = Math.max(4, eraser.size * 96 * effectiveZoom);
    cursor.style.width = `${diameter}px`;
    cursor.style.height = `${diameter * Math.max(0.05, eraser.roundness)}px`;
    cursor.style.borderRadius = eraser.shape === "round" ? "50%" : "2px";
    cursor.style.left = `${event.clientX - rect.left}px`;
    cursor.style.top = `${event.clientY - rect.top}px`;
    cursor.style.transform = `translate(-50%, -50%) rotate(${eraser.angle}deg)`;
    cursor.dataset.mode = eraser.mode;
    cursor.style.display = "block";
  };

  const hideEraserCursor = () => {
    if (eraserCursorRef.current) eraserCursorRef.current.style.display = "none";
  };

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const update = () => setViewport({ width: element.clientWidth, height: element.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const listener = (event: WheelEvent) => {
      if (!event.metaKey && !event.ctrlKey) return;
      event.preventDefault();
      onZoom(Math.min(3, Math.max(0.08, effectiveZoom - normalizeWheelDelta(event) * 0.0015)));
    };
    element.addEventListener("wheel", listener, { passive: false });
    return () => element.removeEventListener("wheel", listener);
  }, [effectiveZoom, onZoom]);

  useEffect(() => {
    if (!guideInteraction) return;
    const move = (event: PointerEvent) => {
      const sheet = sheetRef.current;
      if (!sheet) return;
      const rect = sheet.getBoundingClientRect();
      const scale = rect.width / metrics.fullWidth;
      if (scale <= 0) return;
      const spread = (guideInteraction.axis === "x" ? event.clientX - rect.left : event.clientY - rect.top) / scale;
      guidePositionRef.current = Math.round(spread * 1000) / 1000;
      if (Math.abs(event.clientX - guideInteraction.startClientX) > 3 || Math.abs(event.clientY - guideInteraction.startClientY) > 3) guideMovedRef.current = true;
      if (guideInteraction.mode === "new") {
        setGuideDraft({ id: guideInteraction.id, axis: guideInteraction.axis, spread: guidePositionRef.current });
      } else {
        onGuideChange(guideInteraction.id, guidePositionRef.current);
      }
    };
    const up = () => {
      if (guideInteraction.mode === "new" && guideMovedRef.current) {
        const limit = guideInteraction.axis === "x" ? metrics.fullWidth : metrics.fullHeight;
        if (guidePositionRef.current >= 0 && guidePositionRef.current <= limit) onGuideAdd(guideInteraction.axis, guidePositionRef.current);
      }
      setGuideDraft(null);
      setGuideInteraction(null);
      guideMovedRef.current = false;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [guideInteraction, metrics.fullWidth, metrics.fullHeight, onGuideAdd, onGuideChange]);

  useEffect(() => {
    if (!interaction) return;
    const move = (event: PointerEvent) => {
      if (interaction.mode === "erase") {
        const editor = maskEditorRef.current;
        const settings = eraserRef.current;
        const sheet = sheetRef.current;
        if (!editor || !settings || !sheet) return;
        const rect = sheet.getBoundingClientRect();
        const scale = rect.width / metrics.fullWidth;
        const point = eraserPointFor(interaction.startLayer, editor, event.clientX, event.clientY, rect, scale);
        strokeEraserMask(editor, settings, point.x, point.y);
        flushMaskEditor(editor, false);
        return;
      }
      const layer = interaction.startLayer;
      const dx = (event.clientX - interaction.startClientX) / interaction.startScale;
      const dy = (event.clientY - interaction.startClientY) / interaction.startScale;
      if (!movedRef.current && (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002)) {
        movedRef.current = true;
        onInteractionStart(`${interaction.mode}:${interaction.layerId}${interaction.handle ? `:${interaction.handle}` : ""}`);
      }
      if (!movedRef.current) return;
      if ((interaction.mode === "selection-resize" || interaction.mode === "selection-rotate") && interaction.startBounds && interaction.startDoc) {
        const bounds = interaction.startBounds;
        let change: CoverSelectionTransform;
        if (interaction.mode === "selection-resize") {
          const west = interaction.handle?.includes("w"), north = interaction.handle?.includes("n");
          const vx = west ? -bounds.width : bounds.width, vy = north ? -bounds.height : bounds.height;
          const scale = Math.max(0.001, (vx * (vx + dx) + vy * (vy + dy)) / (vx * vx + vy * vy));
          change = { scale, anchor: { x: west ? bounds.x + bounds.width : bounds.x, y: north ? bounds.y + bounds.height : bounds.y } };
        } else {
          const angle = Math.atan2(event.clientY - interaction.centerY!, event.clientX - interaction.centerX!) * 180 / Math.PI;
          let rotation = angle - interaction.startAngle!;
          if (event.shiftKey) rotation = Math.round(rotation / 15) * 15;
          change = { rotation };
        }
        const updates = transformCoverSelection(metrics, interaction.startDoc, interaction.startLayers.map((item) => item.id), change);
        if (updates.length) onLayersChange(updates, { history: false });
        return;
      }
      if (interaction.mode === "pan") {
        const rotation = (-layer.rotation * Math.PI) / 180;
        const localX = dx * Math.cos(rotation) - dy * Math.sin(rotation);
        const localY = dx * Math.sin(rotation) + dy * Math.cos(rotation);
        const focus = panCoverImageFocus(interaction.startFocusX ?? 0.5, interaction.startFocusY ?? 0.5, localX, localY, { x: interaction.overflowX ?? 0, y: interaction.overflowY ?? 0 });
        onLayersChange([{ id: layer.id, patch: focus }], { history: false });
        return;
      }
      if (interaction.mode === "move") {
        let x = layer.x + dx;
        let y = layer.y + dy;
        const stageWidth = layer.panel === "wrap" ? metrics.fullWidth : layer.panel === "back" ? metrics.panelWidths.back : layer.panel === "spine" ? metrics.panelWidths.spine : metrics.panelWidths.front;
        const stageHeight = layer.panel === "wrap" ? metrics.fullHeight : metrics.trimHeight;
        const vertical: number[] = [];
        const horizontal: number[] = [];
        if (!event.altKey) {
          const targetsX = [0, stageWidth / 2, stageWidth];
          const targetsY = [0, stageHeight / 2, stageHeight];
          if (layer.panel === "wrap") {
            targetsX.push(metrics.bleed, metrics.bleed + metrics.trimWidth, metrics.bleed + metrics.trimWidth + metrics.spineWidth, metrics.fullWidth - metrics.bleed);
            targetsY.push(metrics.bleed, metrics.fullHeight - metrics.bleed);
          }
          if (showGrid) {
            for (let gridX = 0.25; gridX < stageWidth; gridX += 0.25) targetsX.push(gridX);
            for (let gridY = 0.25; gridY < stageHeight; gridY += 0.25) targetsY.push(gridY);
          }
          const origin = layer.panel === "wrap" ? { x: 0, y: 0 } : metrics.panelOrigins[layer.panel];
          const otherLayers = cover.doc.layers.filter((item) => item.id !== layer.id && coverLayerVisible(cover.doc, item) && item.panel === layer.panel && !selectedIds.includes(item.id));
          for (const other of otherLayers) {
            const rect = coverSelectionBounds(metrics, [other])!;
            targetsX.push(rect.x - origin.x, rect.x - origin.x + rect.width / 2, rect.x - origin.x + rect.width);
            targetsY.push(rect.y - origin.y, rect.y - origin.y + rect.height / 2, rect.y - origin.y + rect.height);
          }
          for (const guide of cover.doc.guides) {
            let position = guide.position;
            if (guide.panel !== layer.panel && layer.panel !== "wrap" && guide.panel === "wrap") position -= guide.axis === "x" ? origin.x : origin.y;
            else if (guide.panel !== layer.panel && layer.panel === "wrap" && guide.panel !== "wrap") position += guide.axis === "x" ? metrics.panelOrigins[guide.panel].x : metrics.panelOrigins[guide.panel].y;
            else if (guide.panel !== layer.panel) continue;
            if (guide.axis === "x") targetsX.push(position);
            else targetsY.push(position);
          }
          const bounds = coverSelectionBounds(metrics, interaction.startLayers)!;
          const moving = { x: bounds.x - origin.x + dx, y: bounds.y - origin.y + dy, width: bounds.width, height: bounds.height };
          const snapped = snapCoverRect(moving, targetsX, targetsY);
          x += snapped.x - moving.x;
          y += snapped.y - moving.y;
          vertical.push(...snapped.vertical.map((position) => position + origin.x));
          horizontal.push(...snapped.horizontal.map((position) => position + origin.y));
        }
        setSnapGuides({ vertical, horizontal });
        const moveX = x - layer.x;
        const moveY = y - layer.y;
        const updates = transformCoverSelection(metrics, { ...cover.doc, layers: interaction.startLayers }, interaction.startLayers.map((item) => item.id), { dx: moveX, dy: moveY });
        if (updates.length) onLayersChange(updates, { history: false });
        return;
      }
      if (interaction.mode === "resize") {
        const handle = interaction.handle ?? "se";
        const rotation = (-layer.rotation * Math.PI) / 180;
        const localX = dx * Math.cos(rotation) - dy * Math.sin(rotation);
        const localY = dx * Math.sin(rotation) + dy * Math.cos(rotation);
        let x = layer.x;
        let y = layer.y;
        let width = layer.width;
        let height = layer.height;
        if (handle.includes("e")) width += localX;
        if (handle.includes("w")) { x += localX; width -= localX; }
        if (handle.includes("s")) height += localY;
        if (handle.includes("n")) { y += localY; height -= localY; }
        if (width < 0.08) {
          if (handle.includes("w")) x -= 0.08 - width;
          width = 0.08;
        }
        const minimumHeight = coverLayerMinimumHeight(layer.type);
        if (height < minimumHeight) {
          if (handle.includes("n")) y -= minimumHeight - height;
          height = minimumHeight;
        }
        onLayersChange([{ id: layer.id, patch: { x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, width: Math.round(width * 1000) / 1000, height: Math.round(height * 1000) / 1000 } }], { history: false });
        return;
      }
      if (interaction.mode === "rotate" && interaction.centerX !== undefined && interaction.centerY !== undefined && interaction.startAngle !== undefined) {
        const angle = (Math.atan2(event.clientY - interaction.centerY, event.clientX - interaction.centerX) * 180) / Math.PI;
        let rotation = (interaction.startRotation ?? 0) + angle - interaction.startAngle;
        if (event.shiftKey) rotation = Math.round(rotation / 15) * 15;
        onLayersChange([{ id: layer.id, patch: { rotation: Math.round(rotation * 10) / 10 } }], { history: false });
      }
    };
    const up = () => {
      if (interaction.mode === "erase") {
        const editor = maskEditorRef.current;
        if (editor) flushMaskEditor(editor, true);
      }
      movedRef.current = false;
      setInteraction(null);
      setSnapGuides({ vertical: [], horizontal: [] });
      onInteractionEnd();
    };
    const cancel = () => {
      maskEditorRef.current = null;
      movedRef.current = false; setInteraction(null); setSnapGuides({ vertical: [], horizontal: [] });
      onInteractionCancel();
    };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); cancel(); } };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", cancel);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("keydown", key, true);
    };
  }, [interaction, cover.doc.guides, metrics, onLayersChange, onInteractionEnd, onInteractionCancel, onInteractionStart, selectedIds, flushMaskEditor, eraserPointFor]);

  const beginErase = (event: ReactPointerEvent<HTMLDivElement>, layer: CoverImageLayer) => {
    const settings = eraserRef.current;
    const sheet = (event.currentTarget.closest("[data-cover-sheet]") as HTMLElement | null) ?? sheetRef.current;
    if (!settings || !sheet) return;
    const rect = sheet.getBoundingClientRect();
    const scale = rect.width / metrics.fullWidth;
    const editor = ensureMaskEditor(layer);
    const point = eraserPointFor(layer, editor, event.clientX, event.clientY, rect, scale);
    onInteractionStart(`erase:${settings.mode}:${layer.id}`);
    if (!event.shiftKey) {
      editor.lastX = null;
      editor.lastY = null;
    }
    strokeEraserMask(editor, settings, point.x, point.y);
    flushMaskEditor(editor, false);
    movedRef.current = true;
    setInteraction({
      mode: "erase",
      layerId: layer.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startLayer: layer,
      startLayers: [layer],
      startScale: scale,
    });
  };

  const beginMove = (event: ReactPointerEvent<HTMLDivElement>, layer: CoverLayer) => {
    if (event.button !== 0) return;
    if (previewing) return;
    if (handTool || zoomTool) return;
    if (eraser) {
      event.stopPropagation();
      event.preventDefault();
      const image = eraserImageAt(event.clientX, event.clientY);
      if (!image) {
        onSelect(layer.id);
        return;
      }
      onSelect(image.id);
      if (coverLayerLocked(cover.doc, image)) {
        notify("info", "Layer is locked", "Unlock the image or its group before erasing.");
        return;
      }
      beginErase(event, image);
      return;
    }
    if (coverLayerLocked(cover.doc, layer)) return;
    if ((event.target as HTMLElement).closest(".cover-selection-handle, .cover-rotate-handle")) return;
    if (layer.type === "image" && (imagePanMode || event.altKey) && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      const image = event.currentTarget.querySelector("img.cover-doc-image") as HTMLImageElement | null;
      if (!image || !image.naturalWidth || !image.naturalHeight) return;
      const overflow = coverImageOverflow(layer, image.naturalWidth, image.naturalHeight);
      if (overflow.x <= 0 && overflow.y <= 0) return;
      event.stopPropagation();
      onSelect(layer.id);
      const sheet = (event.currentTarget.closest("[data-cover-sheet]") as HTMLElement | null) ?? stageRef.current;
      if (!sheet) return;
      const rect = sheet.getBoundingClientRect();
      const scale = rect.width / metrics.fullWidth;
      movedRef.current = false;
      setInteraction({
        mode: "pan",
        layerId: layer.id,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startLayer: layer,
        startLayers: [layer],
        startScale: scale,
        startFocusX: layer.focusX,
        startFocusY: layer.focusY,
        overflowX: overflow.x,
        overflowY: overflow.y,
      });
      return;
    }
    event.stopPropagation();
    if (event.shiftKey || event.metaKey || event.ctrlKey) {
      onSelect(layer.id, true);
      return;
    }
    const wasSelected = selectedIds.includes(layer.id);
    if (!wasSelected) onSelect(layer.id);
    const ids = wasSelected ? selectedIds : [layer.id];
    const startLayers = cover.doc.layers.filter((item) => ids.includes(item.id));
    if (startLayers.some((item) => coverLayerLocked(cover.doc, item))) return;
    const sheet = (event.currentTarget.closest("[data-cover-sheet]") as HTMLElement | null) ?? stageRef.current;
    if (!sheet) return;
    const rect = sheet.getBoundingClientRect();
    const scale = rect.width / metrics.fullWidth;
    movedRef.current = false;
    setInteraction({
      mode: "move",
      layerId: layer.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startLayer: layer,
      startLayers: startLayers.length ? startLayers : [layer],
      startScale: scale,
    });
  };

  const beginResize = (event: ReactPointerEvent<HTMLButtonElement>, layer: CoverLayer, handle: string) => {
    if (event.button !== 0 || previewing || coverLayerLocked(cover.doc, layer)) return;
    event.stopPropagation();
    event.preventDefault();
    const sheet = event.currentTarget.closest("[data-cover-sheet]") as HTMLElement | null;
    if (!sheet) return;
    const rect = sheet.getBoundingClientRect();
    const scale = rect.width / metrics.fullWidth;
    movedRef.current = false;
    setInteraction({
      mode: "resize",
      layerId: layer.id,
      handle,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startLayer: layer,
      startLayers: [layer],
      startScale: scale,
    });
  };

  const beginRotate = (event: ReactPointerEvent<HTMLButtonElement>, layer: CoverLayer) => {
    if (event.button !== 0 || previewing || coverLayerLocked(cover.doc, layer)) return;
    event.stopPropagation();
    event.preventDefault();
    const sheet = event.currentTarget.closest("[data-cover-sheet]") as HTMLElement | null;
    if (!sheet) return;
    const rect = sheet.getBoundingClientRect();
    const scale = rect.width / metrics.fullWidth;
    const layerRect = spreadRectFor(layer);
    const centerX = rect.left + (layerRect.x + layerRect.width / 2) * scale;
    const centerY = rect.top + (layerRect.y + layerRect.height / 2) * scale;
    const angle = (Math.atan2(event.clientY - centerY, event.clientX - centerX) * 180) / Math.PI;
    movedRef.current = false;
    setInteraction({
      mode: "rotate",
      layerId: layer.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startLayer: layer,
      startLayers: [layer],
      startScale: scale,
      startAngle: angle,
      startRotation: layer.rotation,
      centerX,
      centerY,
    });
  };

  const beginSelectionTransform = (event: ReactPointerEvent<HTMLButtonElement>, mode: "selection-resize" | "selection-rotate", handle?: string) => {
    if (event.button !== 0 || !selectionBounds || selectionLocked || previewing || eraser || handTool || zoomTool) return;
    event.preventDefault(); event.stopPropagation();
    const sheet = sheetRef.current;
    if (!sheet) return;
    const rect = sheet.getBoundingClientRect();
    const scale = rect.width / metrics.fullWidth;
    const centerX = rect.left + (selectionBounds.x + selectionBounds.width / 2) * scale;
    const centerY = rect.top + (selectionBounds.y + selectionBounds.height / 2) * scale;
    movedRef.current = false;
    setInteraction({ mode, handle, layerId: selectedId!, startClientX: event.clientX, startClientY: event.clientY, startScale: scale,
      startLayer: selectionLayers[0], startLayers: selectionLayers, startDoc: cover.doc, startBounds: selectionBounds,
      centerX, centerY, startAngle: Math.atan2(event.clientY - centerY, event.clientX - centerX) * 180 / Math.PI });
  };

  const spreadRectFor = (layer: CoverLayer) => coverSpreadRect(metrics, layer);

  const onDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (previewing) return;
    const file = Array.from(event.dataTransfer.files).find((item) => item.type.startsWith("image/"));
    if (!file) return;
    try {
      const image = await readImageFile(file);
      const sheet = event.currentTarget;
      const rect = sheet.getBoundingClientRect();
      const scale = rect.width / metrics.fullWidth;
      const spreadX = (event.clientX - rect.left) / scale;
      const spreadY = (event.clientY - rect.top) / scale;
      const origin = metrics.panelOrigins[currentDesignPanel];
      const width = Math.min(currentDesignPanel === "spine" ? metrics.spineWidth : metrics.panelWidths[currentDesignPanel] * 0.6, 3.4);
      const height = Math.min(metrics.trimHeight * 0.5, width * 0.75);
      onDropImage(image.src, spreadX - origin.x - width / 2, spreadY - origin.y - height / 2, image.width, image.height);
    } catch (error) {
      notify("error", "Image could not be dropped", String(error));
    }
  };

  const beginNewGuide = (event: ReactPointerEvent<HTMLDivElement>, axis: "x" | "y") => {
    if (previewing) return;
    event.preventDefault();
    event.stopPropagation();
    guideMovedRef.current = false;
    setGuideInteraction({ mode: "new", id: `draft-${axis}`, axis, startClientX: event.clientX, startClientY: event.clientY });
  };

  const beginGuideMove = (event: ReactPointerEvent<HTMLSpanElement>, guide: CoverGuideline) => {
    if (previewing) return;
    event.preventDefault();
    event.stopPropagation();
    guideMovedRef.current = false;
    setGuideInteraction({ mode: "move", id: guide.id, axis: guide.axis, startClientX: event.clientX, startClientY: event.clientY });
  };

  return (
    <main
      className={`cover-stage ${previewing ? "is-previewing" : ""} ${eyedropper ? "is-eyedropper" : ""} ${eraserActive ? "is-eraser-tool" : ""} ${handTool ? "is-hand-tool" : ""} ${handDrag ? "is-panning" : ""} ${zoomTool ? "is-zoom-tool" : ""}`}
      ref={viewportRef}
      onPointerMove={moveEraserCursor}
      onPointerLeave={hideEraserCursor}
    >
      <span ref={eraserCursorRef} className="cover-eraser-cursor" aria-hidden="true" />
      <div className="cover-stage-meta">
        <span className="cover-stage-context">{panel === "wrap" ? "Full wrap" : panel === "front" ? "Front cover" : panel === "back" ? "Back cover" : "Spine"}</span>
        <span className="cover-stage-sep" />
        <span className="cover-stage-trim">{formatDimension(metrics.trimWidth)} × {formatDimension(metrics.trimHeight)} in trim</span>
        <span className="cover-stage-spacer" />
        <span className="cover-stage-spine">{formatDimension(metrics.spineWidth)} in spine · {cover.pageCount.toLocaleString()} pages</span>
        <CoverProofKey metrics={metrics} panel={panel} showGuides={showGuides} showGrid={showGrid} showBleed={showBleed} onViewChange={onViewChange} />
      </div>
      {selectedIds.length > 1 && !previewing && (
        <div className="cover-selection-bar" role="toolbar" aria-label="Selection tools">
          <span className="cover-selection-count">{selectedIds.length} layers</span>
          <span className="cover-selection-sep" />
          <button type="button" title="Align left edges" aria-label="Align left edges" disabled={selectionLocked} onClick={() => onAlignSelection("left")}><AlignLeft size={14} /></button>
          <button type="button" title="Align horizontal centres" aria-label="Align horizontal centres" disabled={selectionLocked} onClick={() => onAlignSelection("center-x")}><AlignCenter size={14} /></button>
          <button type="button" title="Align right edges" aria-label="Align right edges" disabled={selectionLocked} onClick={() => onAlignSelection("right")}><AlignRight size={14} /></button>
          <button type="button" title="Align top edges" aria-label="Align top edges" disabled={selectionLocked} onClick={() => onAlignSelection("top")}><AlignStartVertical size={14} /></button>
          <button type="button" title="Align vertical centres" aria-label="Align vertical centres" disabled={selectionLocked} onClick={() => onAlignSelection("middle")}><AlignCenter size={14} /></button>
          <button type="button" title="Align bottom edges" aria-label="Align bottom edges" disabled={selectionLocked} onClick={() => onAlignSelection("bottom")}><AlignEndVertical size={14} /></button>
          <span className="cover-selection-sep" />
          <button type="button" title="Distribute horizontally" aria-label="Distribute horizontally" disabled={selectionLocked || selectedIds.length < 3} onClick={() => onDistributeSelection("horizontal")}><AlignHorizontalDistributeCenter size={14} /></button>
          <button type="button" title="Distribute vertically" aria-label="Distribute vertically" disabled={selectionLocked || selectedIds.length < 3} onClick={() => onDistributeSelection("vertical")}><AlignVerticalDistributeCenter size={14} /></button>
          <span className="cover-selection-sep" />
          <button type="button" title="Group selected layers" aria-label="Group selected layers" disabled={selectionLocked} onClick={onGroupSelection}><FolderPlus size={14} /></button>
          <button type="button" title="Duplicate selected layers" aria-label="Duplicate selected layers" onClick={onDuplicateSelection}><Copy size={14} /></button>
          <button type="button" className="danger" title="Delete selected layers" aria-label="Delete selected layers" onClick={onDeleteSelection}><Trash2 size={14} /></button>
          <button type="button" title="Deselect all" aria-label="Deselect all" onClick={() => onSelect(null)}><X size={14} /></button>
        </div>
      )}
      <div
        className="cover-stage-scroll"
        ref={stageRef}
        onPointerDown={(event) => {
          if (!handTool || event.button !== 0) return;
          const scroll = stageRef.current;
          if (!scroll) return;
          event.preventDefault();
          setHandDrag({ x: event.clientX, y: event.clientY, left: scroll.scrollLeft, top: scroll.scrollTop });
        }}
      >
        <div className="cover-stage-canvas" style={{ width: contentWidth, height: contentHeight }}>
          <div
            ref={sheetRef}
            className="cover-stage-sheet"
            data-cover-sheet
            onPointerDown={(event) => { if (event.target === event.currentTarget && !eraser) onSelect(null); }}
            onPointerDownCapture={(event) => {
              if (zoomTool) {
                event.preventDefault();
                event.stopPropagation();
                onZoom(Math.min(3, Math.max(0.08, effectiveZoom * (event.altKey ? 0.8 : 1.25))));
                return;
              }
              if (!eyedropper) return;
              event.preventDefault();
              event.stopPropagation();
              if (event.button !== 0) return;
              const rect = event.currentTarget.getBoundingClientRect();
              const scale = rect.width / metrics.fullWidth;
              onSample((event.clientX - rect.left) / scale, (event.clientY - rect.top) / scale, event.shiftKey);
            }}
            onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; }}
            onDrop={(event) => void onDrop(event)}
            style={{
              width: `${metrics.fullWidth}in`,
              height: `${metrics.fullHeight}in`,
              transform: `translate(${-viewRect.x * 96 * effectiveZoom}px, ${-viewRect.y * 96 * effectiveZoom}px) scale(${effectiveZoom})`,
              transformOrigin: "0 0",
              background: coverFillCss(cover.doc.background),
              ["--cover-zoom" as string]: String(effectiveZoom),
            }}
          >
            {cover.doc.backgroundImage?.src && <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }} dangerouslySetInnerHTML={{ __html: coverBackgroundImageMarkup(cover.doc.backgroundImage, metrics.fullWidth, metrics.fullHeight) }} />}
            {cover.doc.layers.map((layer) => {
              if (!coverLayerVisible(cover.doc, layer)) return null;
              const rect = spreadRectFor(layer);
              const isSelected = selectedIds.includes(layer.id) && !previewing;
              const isPrimary = selectedId === layer.id && !previewing;
              const locked = coverLayerLocked(cover.doc, layer);
              return (
                <div
                  key={layer.id}
                  className={`cover-canvas-layer ${isSelected ? "selected" : ""} ${locked ? "locked" : ""} ${isSelected && layer.type === "image" && (imagePanMode || interaction?.mode === "pan") ? "pan-target" : ""} ${interaction?.mode === "pan" && interaction.layerId === layer.id ? "panning" : ""} ${layer.panel !== panel && panel !== "wrap" && layer.panel !== "wrap" ? "out-of-panel" : ""}`}
                  style={{
                    left: `${rect.x}in`,
                    top: `${rect.y}in`,
                    width: `${rect.width}in`,
                    height: `${rect.height}in`,
                    transform: `rotate(${layer.rotation}deg)`,
                    opacity: layer.opacity,
                    mixBlendMode: layer.blendMode as CSSProperties["mixBlendMode"],
                    filter: coverLayerEffectsCss(layer) || undefined,
                    ...coverLayerClipCss(book, cover, layer),
                    zIndex: undefined,
                  }}
                  onPointerDown={(event) => beginMove(event, layer)}
                  onContextMenu={(event) => onContextMenu(event, layer.id)}
                  onDoubleClick={() => { if (!eyedropper && !eraser && !handTool && !zoomTool && layer.type === "text") onEditText(layer.id); }}
                  title={locked ? `${layer.name} (locked)` : layer.name}
                >
                  <div className="cover-canvas-layer-content" style={{ pointerEvents: "none", ...coverLayerFadeCss(layer) }} dangerouslySetInnerHTML={{ __html: coverLayerInnerHtml(book, cover, layer, "editor") }} />
                  {isSelected && (
                    <>
                      <span className="cover-selection-outline" />
                      {isPrimary && selectedIds.length === 1 && !locked && !eraser && !handTool && !zoomTool && (
                        <>
                          {(["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const).map((handle) => (
                            <button key={handle} type="button" className={`cover-selection-handle handle-${handle}`} onPointerDown={(event) => beginResize(event, layer, handle)} aria-label={`Resize ${handle}`} />
                          ))}
                          <button type="button" className="cover-rotate-handle" onPointerDown={(event) => beginRotate(event, layer)} aria-label="Rotate layer"><RotateCw size={11} /></button>
                        </>
                      )}
                    </>
                  )}
                </div>
              );
            })}
            {selectionBounds && !previewing && <div className="cover-selection-box" aria-label="Selection bounds" style={{ left: `${selectionBounds.x}in`, top: `${selectionBounds.y}in`, width: `${selectionBounds.width}in`, height: `${selectionBounds.height}in` }}>
              <span className="cover-selection-outline" />
              {!selectionLocked && !eraser && !handTool && !zoomTool && <>
                {(["nw", "ne", "se", "sw"] as const).map((handle) => <button key={handle} type="button" className={`cover-selection-handle handle-${handle}`} aria-label={`Resize selection ${handle}`} onPointerDown={(event) => beginSelectionTransform(event, "selection-resize", handle)} />)}
                <button type="button" className="cover-rotate-handle" aria-label="Rotate selection" onPointerDown={(event) => beginSelectionTransform(event, "selection-rotate")}><RotateCw size={11} /></button>
              </>}
            </div>}
            {showGrid && <span className="cover-grid-overlay" />}
            {showBleed && (
              <span className="cover-bleed-guide" style={{ left: `${metrics.bleed}in`, top: `${metrics.bleed}in`, width: `${metrics.trimWidthTotal}in`, height: `${metrics.trimHeight}in` }} />
            )}
            {showGuides && (
              <>
                <span className="cover-trim-guide" style={{ left: `${metrics.bleed}in`, top: `${metrics.bleed}in`, width: `${metrics.trimWidthTotal}in`, height: `${metrics.trimHeight}in` }} />
                <span className="cover-spine-guide" style={{ left: `${metrics.bleed + metrics.trimWidth}in`, top: `${metrics.bleed}in`, height: `${metrics.trimHeight}in` }} />
                <span className="cover-spine-guide" style={{ left: `${metrics.bleed + metrics.trimWidth + metrics.spineWidth}in`, top: `${metrics.bleed}in`, height: `${metrics.trimHeight}in` }} />
                <span className="cover-safe-guide" style={{ left: `${metrics.bleed + 0.25}in`, top: `${metrics.bleed + 0.25}in`, width: `${metrics.trimWidthTotal - 0.5}in`, height: `${metrics.trimHeight - 0.5}in` }} />
                <span className="cover-panel-label label-back" style={{ left: `${metrics.bleed + 0.08}in`, top: `${metrics.bleed + 0.07}in` }}>BACK COVER</span>
                <span className="cover-panel-label label-spine" style={{ left: `${metrics.bleed + metrics.trimWidth + metrics.spineWidth / 2}in`, top: `${metrics.bleed + 0.07}in` }}>SPINE</span>
                <span className="cover-panel-label label-front" style={{ left: `${metrics.bleed + metrics.trimWidth + metrics.spineWidth + 0.08}in`, top: `${metrics.bleed + 0.07}in` }}>FRONT COVER</span>
                {cover.doc.guides.filter((guide) => coverGuideVisible(guide, panel)).map((guide) => {
                  const position = coverGuideSpreadPosition(metrics, guide);
                  return (
                    <span
                      key={guide.id}
                      className={`cover-custom-guide ${guide.axis === "x" ? "vertical" : "horizontal"}`}
                      style={guide.axis === "x"
                        ? { left: `${position}in`, top: 0, height: `${metrics.fullHeight}in` }
                        : { top: `${position}in`, left: 0, width: `${metrics.fullWidth}in` }}
                      onPointerDown={(event) => beginGuideMove(event, guide)}
                      onDoubleClick={(event) => { event.stopPropagation(); onGuideDelete(guide.id); }}
                      title="Drag to move · Double-click to remove"
                    />
                  );
                })}
              </>
            )}
            {guideDraft && (
              <span
                className={`cover-custom-guide draft ${guideDraft.axis === "x" ? "vertical" : "horizontal"}`}
                style={guideDraft.axis === "x"
                  ? { left: `${guideDraft.spread}in`, top: 0, height: `${metrics.fullHeight}in` }
                  : { top: `${guideDraft.spread}in`, left: 0, width: `${metrics.fullWidth}in` }}
              />
            )}
            {cover.doc.showRulers && !previewing && (
              <>
                <div
                  className="cover-ruler cover-ruler-top"
                  style={{ left: `${viewRect.x}in`, top: 0, width: `${viewRect.width}in`, height: `${16 / effectiveZoom}px` }}
                  onPointerDown={(event) => beginNewGuide(event, "y")}
                  title="Drag down to add a horizontal guide"
                >
                  {Array.from({ length: Math.floor(viewRect.width) + 2 }, (_, index) => Math.floor(viewRect.x) + index).map((inch) => (
                    <span key={inch} style={{ left: `${inch - viewRect.x}in`, fontSize: `${8 / effectiveZoom}px` }}>{inch}</span>
                  ))}
                </div>
                <div
                  className="cover-ruler cover-ruler-left"
                  style={{ left: `${viewRect.x}in`, top: 0, height: `${viewRect.height}in`, width: `${16 / effectiveZoom}px` }}
                  onPointerDown={(event) => beginNewGuide(event, "x")}
                  title="Drag right to add a vertical guide"
                >
                  {Array.from({ length: Math.floor(viewRect.height) + 2 }, (_, index) => Math.floor(viewRect.y) + index).map((inch) => (
                    <span key={inch} style={{ top: `${inch - viewRect.y}in`, fontSize: `${8 / effectiveZoom}px` }}>{inch}</span>
                  ))}
                </div>
              </>
            )}
            {snapGuides.vertical.map((position, index) => {
              return <span key={`v-${index}`} className="cover-snap-guide vertical" style={{ left: `${position}in`, top: 0, height: `${metrics.fullHeight}in` }} />;
            })}
            {snapGuides.horizontal.map((position, index) => {
              return <span key={`h-${index}`} className="cover-snap-guide horizontal" style={{ top: `${position}in`, left: 0, width: `${metrics.fullWidth}in` }} />;
            })}
          </div>
        </div>
      </div>
      {cover.doc.layers.length === 0 && !previewing && (
        <div className="cover-empty-canvas" onPointerDown={(event) => event.stopPropagation()}>
          <span className="cover-empty-mark"><Feather size={18} /></span>
          <strong>Blank paper</strong>
          <small>Add a title, drop in artwork, or start from a complete template.</small>
          <div>
            <button type="button" className="cover-primary-button small" onClick={onAddText}><Type size={12} /> Add text</button>
            <button type="button" className="cover-outline-button small" onClick={onAddImage}><ImagePlus size={12} /> Add image</button>
            <button type="button" className="cover-outline-button small" onClick={onOpenTemplates}><LayoutTemplate size={12} /> Templates</button>
          </div>
        </div>
      )}
      <div className="cover-stage-footer">
        <div className="cover-zoom-controls">
          <button type="button" onClick={() => onZoom(Math.max(0.08, effectiveZoom - 0.1))} aria-label="Zoom out"><ZoomOut size={14} /></button>
          <span>{Math.round(effectiveZoom * 100)}%</span>
          <button type="button" onClick={() => onZoom(Math.min(3, effectiveZoom + 0.1))} aria-label="Zoom in"><ZoomIn size={14} /></button>
          <button type="button" className={autoFit ? "active" : ""} onClick={onFit}><Maximize2 size={13} /> Fit</button>
        </div>
        <span className="cover-stage-hint">{eraser ? <><Eraser size={12} /> Drag on an image to {eraser.mode === "erase" ? "erase" : "restore"} · Shift for a straight stroke · Esc cancels stroke or exits</> : handTool ? <><Hand size={12} /> Drag to pan the canvas · Esc to finish</> : zoomTool ? <><ZoomIn size={12} /> Click to zoom in · Alt-click to zoom out · Esc to finish</> : eyedropper ? <><Pipette size={12} /> Click to sample · Shift-click saves to the palette · Esc exits</> : imagePanMode ? <><Hand size={12} /> Drag the photo to reposition it inside its frame · Esc to finish</> : selectedIds.length > 1 ? <><Move size={12} /> Drag selection to move · corners resize · use the rotation handle to turn · Esc cancels a drag</> : <><Move size={12} /> Drag to move · Shift-click multi-select · Alt-drag a photo to reposition it · Drag from rulers for guides</>}</span>
      </div>
    </main>
  );
}

/* ========================================================================== */

function Inspector({ book, cover, metrics, selected, selectedCount, selectionInspector, pageEstimate, browserPageCount, browserPagination, verifiedPageCount, verifiedPagination, onSelect, onRevealLayer, onUpdateLayer, onUpdateCover, onUpdateDoc, onApplyTemplate, onEstimatePages, onUseBrowserPages, onUseVerifiedPages, onPageCount, onPaperStock, onSpineOverride, onBleed, onTrimSize, onOpenSettings, onReplaceImage, onCopyImageToBackground, busyImageAction, onPickBackgroundImage, onUseBackgroundImage, onLiftBackground, onUploadBarcode, onClearBarcode, tool, eraser, onEraser, onClearEraseMask, onStartErasing, imagePanMode, onImagePanMode, stylePanel, onExtractPalette, onExtractViewPalette, extractingViewPalette, onOpenImageLibrary, imageLibrary, onUseLibraryImage, brandPalettes, onSaveBrandPalette, onApplyBrandPalette, onDeleteBrandPalette, focusContent }: InspectorProps) {
  const eraserActive = tool === "eraser";
  const eraserTarget = selected?.type === "image" ? selected : null;
  const imageLayers = cover.doc.layers.filter((layer): layer is CoverImageLayer => layer.type === "image");
  return (
    <aside className="cover-inspector" aria-label={selected ? "Layer properties" : "Cover properties"}>
      <div className="cover-inspector-head">
        <div>
          <span className="cover-panel-eyebrow">{eraserActive ? "Eraser tool" : selected ? layerLabel(selected.type) : "Cover"}{selectedCount > 1 ? ` · ${selectedCount} selected` : ""}</span>
          <strong>{eraserActive ? eraserTarget?.name || "Select an image layer" : selectedCount > 1 ? `${selectedCount} layers selected` : selectedLayerName(selected)}</strong>
        </div>
        {selected ? <div className="cover-inspector-nav">
          {selectedCount === 1 && <button type="button" onClick={() => onRevealLayer(selected.id)} title="Reveal in Layers" aria-label="Reveal in Layers"><PanelLeftOpen size={15} /></button>}
          <button type="button" onClick={() => onSelect(null)} title="Document settings" aria-label="Document settings"><SlidersHorizontal size={15} /></button>
        </div> : <span className="cover-inspector-badge">Document</span>}
      </div>
      <div className="cover-inspector-scroll">
        {eraserActive && (
          <EraserControls
            settings={eraser}
            onChange={onEraser}
            target={eraserTarget}
            imageLayers={imageLayers}
            onSelectImage={(id: string) => onSelect(id)}
            onClearMask={() => onClearEraseMask(eraserTarget?.id)}
            onEraseBackground={cover.doc.backgroundImage?.src ? () => onLiftBackground("eraser") : undefined}
          />
        )}
        {selectionInspector && !eraserActive ? <>{selectionInspector}{stylePanel}</> : selected ? (
          <LayerInspector
            book={book}
            cover={cover}
            layer={selected}
            metrics={metrics}
            onUpdate={(patch, options) => onUpdateLayer(selected.id, patch, options)}
            onUpdateCover={onUpdateCover}
            onReplaceImage={onReplaceImage}
            onCopyImageToBackground={onCopyImageToBackground}
            busyImageAction={busyImageAction}
            onUploadBarcode={onUploadBarcode}
            onClearBarcode={onClearBarcode}
            imagePanMode={imagePanMode}
            onImagePanMode={onImagePanMode}
            stylePanel={stylePanel}
            onExtractPalette={onExtractPalette}
            onOpenImageLibrary={onOpenImageLibrary}
            imageLibrary={imageLibrary}
            onUseLibraryImage={onUseLibraryImage}
            onStartErasing={onStartErasing}
            onClearEraseMask={onClearEraseMask}
            focusContent={focusContent}
            onRevealLayer={onRevealLayer}
          />
        ) : (
          <DocumentInspector
            book={book}
            cover={cover}
            metrics={metrics}
            pageEstimate={pageEstimate}
            browserPagination={browserPagination}
            browserPageCount={browserPageCount}
            verifiedPagination={verifiedPagination}
            verifiedPageCount={verifiedPageCount}
            onUpdateCover={onUpdateCover}
            onUpdateDoc={onUpdateDoc}
            onApplyTemplate={onApplyTemplate}
            onEstimatePages={onEstimatePages}
            onUseBrowserPages={onUseBrowserPages}
            onUseVerifiedPages={onUseVerifiedPages}
            onPageCount={onPageCount}
            onPaperStock={onPaperStock}
            onSpineOverride={onSpineOverride}
            onBleed={onBleed}
            onTrimSize={onTrimSize}
            onOpenSettings={onOpenSettings}
            onPickBackgroundImage={onPickBackgroundImage}
            onUseBackgroundImage={onUseBackgroundImage}
            onLiftBackground={onLiftBackground}
            onOpenImageLibrary={onOpenImageLibrary}
            imageLibrary={imageLibrary}
            onExtractBackgroundPalette={() => onExtractPalette(cover.doc.backgroundImage?.src ?? "", "background")}
            onExtractViewPalette={onExtractViewPalette}
            extractingViewPalette={extractingViewPalette}
            onUploadBarcode={onUploadBarcode}
            onClearBarcode={onClearBarcode}
            brandPalettes={brandPalettes}
            onSaveBrandPalette={onSaveBrandPalette}
            onApplyBrandPalette={onApplyBrandPalette}
            onDeleteBrandPalette={onDeleteBrandPalette}
          />
        )}
      </div>
    </aside>
  );
}

function Section({ title, hint, children, defaultOpen = true }: { title: string; hint?: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`cover-inspector-section ${open ? "open" : ""}`}>
      <button type="button" className="cover-inspector-section-head" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span>{title}{hint && <small>{hint}</small>}</span>
        <ChevronDown size={14} />
      </button>
      {open && <div className="cover-inspector-section-body">{children}</div>}
    </section>
  );
}

function NumberField({ label, value, onChange, step = 0.05, min, max, suffix = "in", compact = false }: { label: string; value: number; onChange: (value: number) => void; step?: number; min?: number; max?: number; suffix?: string; compact?: boolean }) {
  return (
    <label className={`cover-number-field ${compact ? "compact" : ""}`}>
      <span>{label}</span>
      <span className="cover-number-input">
        <input
          type="number"
          value={Number.isFinite(value) ? Math.round(value * 1000) / 1000 : 0}
          step={step}
          min={min}
          max={max}
          onChange={(event) => onChange(parseNumeric(event.target.value, value))}
        />
        {suffix && <small>{suffix}</small>}
      </span>
    </label>
  );
}

function SliderField({ label, value, onChange, min, max, step, suffix = "" }: { label: string; value: number; onChange: (value: number) => void; min: number; max: number; step: number; suffix?: string }) {
  return (
    <label className="cover-slider-field">
      <span>{label}<small>{Math.round(value * 100) / 100}{suffix}</small></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <CoverColorField label={label} value={value} onChange={onChange} />;
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (value: T) => void }) {
  return (
    <div className="cover-segmented" role="group">
      {options.map((option) => (
        <button key={option.value} type="button" className={value === option.value ? "active" : ""} title={option.title} onClick={() => onChange(option.value)}>{option.label}</button>
      ))}
    </div>
  );
}

function FillEditor({ label, fill, onChange }: { label: string; fill: CoverFill; onChange: (fill: CoverFill, key?: string) => void }) {
  const { palette } = useCoverColors();
  const paletteGradient = fill.type === "gradient" ? coverGradientFromPalette(palette, fill.gradient) : null;
  const update = (patch: Partial<CoverFill>) => onChange({ ...fill, ...patch });
  const updateGradient = (patch: Partial<CoverFill["gradient"]>) => update({ gradient: { ...fill.gradient, ...patch } });
  const pattern = fill.pattern ?? coverPattern(fill.color);
  const updatePattern = (patch: Partial<typeof pattern>) => update({ pattern: { ...pattern, ...patch } });
  const setStop = (index: number, patch: Partial<{ color: string; position: number }>) => updateGradient({ stops: fill.gradient.stops.map((stop, stopIndex) => stopIndex === index ? { ...stop, ...patch } : stop) });
  return (
    <div className="cover-fill-editor">
      <div className="cover-fill-head"><span>{label}</span><Segmented value={fill.type} options={[{ value: "solid", label: "Solid" }, { value: "gradient", label: "Gradient" }, { value: "pattern", label: "Pattern" }, { value: "none", label: "None" }]} onChange={(type) => update({ type })} /></div>
      {fill.type === "solid" && <ColorField label="Colour" value={fill.color} onChange={(color) => update({ color })} />}
      {fill.type === "pattern" && (
        <div className="cover-pattern-editor">
          <div className="cover-fill-row">
            <label>Pattern<select value={pattern.type} onChange={(event) => updatePattern({ type: event.target.value as CoverPatternId })}><option value="dots">Dots</option><option value="stripes">Stripes</option><option value="grid">Grid</option><option value="checks">Checks</option><option value="waves">Waves</option><option value="crosshatch">Crosshatch</option><option value="diagonal">Diagonal</option><option value="confetti">Confetti</option></select></label>
            <NumberField label="Scale" value={pattern.scale} onChange={(scale) => updatePattern({ scale: Math.max(0.08, scale) })} step={0.05} min={0.08} max={2} suffix="in" />
          </div>
          <ColorField label="Pattern ink" value={pattern.color} onChange={(color) => updatePattern({ color })} />
          <ColorField label="Paper colour" value={pattern.background} onChange={(background) => updatePattern({ background })} />
          <SliderField label="Angle" value={pattern.angle} onChange={(angle) => updatePattern({ angle })} min={0} max={360} step={1} suffix="°" />
          <div className="cover-pattern-preview" style={{ background: coverFillCss({ ...fill, type: "pattern", pattern }) }} />
        </div>
      )}
      {fill.type === "gradient" && (
        <div className="cover-gradient-editor">
          <div className="cover-fill-row">
            <label>Style<select value={fill.gradient.type} onChange={(event) => updateGradient({ type: event.target.value === "radial" ? "radial" : "linear" })}><option value="linear">Linear</option><option value="radial">Radial</option></select></label>
            {fill.gradient.type === "linear" && <NumberField label="Angle" value={fill.gradient.angle} onChange={(angle) => updateGradient({ angle })} step={1} min={0} max={360} suffix="°" />}
          </div>
          <div className="cover-gradient-presets" role="group" aria-label="Gradient presets">
            {COVER_GRADIENT_PRESETS.map((preset) => (
              <button key={preset.id} type="button" title={preset.label} aria-label={preset.label} style={{ background: coverGradientCss(preset.gradient) }} onClick={() => update({ gradient: { ...preset.gradient, stops: preset.gradient.stops.map((stop) => ({ ...stop })) } })} />
            ))}
          </div>
          <div className="cover-gradient-stops">
            {fill.gradient.stops.map((stop, index) => (
              <div className="cover-gradient-stop" key={index}>
                <CoverColorSwatch value={stop.color} onChange={(color) => setStop(index, { color })} label={`Gradient stop ${index + 1} colour`} />
                <input type="range" min={0} max={1} step={0.01} value={stop.position} onChange={(event) => setStop(index, { position: Number(event.target.value) })} aria-label={`Gradient stop ${index + 1} position`} />
                <span>{Math.round(stop.position * 100)}%</span>
                {fill.gradient.stops.length > 2 && <button type="button" onClick={() => updateGradient({ stops: fill.gradient.stops.filter((_item, stopIndex) => stopIndex !== index) })} aria-label="Remove gradient stop"><X size={11} /></button>}
              </div>
            ))}
          </div>
          <div className="cover-gradient-actions">
            <button type="button" className="cover-mini-button" disabled={!paletteGradient} title="Use the first two to four document colours" onClick={() => {
              if (paletteGradient) onChange({ ...fill, gradient: paletteGradient }, "gradient:palette");
            }}><Palette size={12} /> Use palette</button>
            <button type="button" className="cover-mini-button" onClick={() => update({ gradient: reverseCoverGradient(fill.gradient) })}><FlipHorizontal2 size={12} /> Reverse</button>
            {fill.gradient.stops.length < 4 && <button type="button" className="cover-mini-button" onClick={() => updateGradient({ stops: [...fill.gradient.stops, { color: "#ffffff", position: 1 }] })}><Plus size={12} /> Add stop</button>}
          </div>
        </div>
      )}
    </div>
  );
}

function EraserControls({
  settings,
  onChange,
  target,
  imageLayers,
  onSelectImage,
  onClearMask,
  onEraseBackground,
}: {
  settings: CoverEraserSettings;
  onChange: (settings: CoverEraserSettings) => void;
  target: CoverImageLayer | null;
  imageLayers: CoverImageLayer[];
  onSelectImage: (id: string) => void;
  onClearMask: () => void;
  onEraseBackground?: () => void;
}) {
  const set = (patch: Partial<CoverEraserSettings>) => onChange({ ...settings, ...patch });
  return (
    <div className="cover-eraser-controls">
      <div className="cover-eraser-title">
        <span className="cover-eraser-mark"><Eraser size={15} /></span>
        <span><strong>Mask eraser</strong><small>Non-destructive · paints the layer mask</small></span>
        <kbd>X</kbd>
      </div>
      <div className="cover-eraser-mode">
        <Segmented
          value={settings.mode}
          options={[
            { value: "erase", label: "Erase", title: "Remove pixels from the layer" },
            { value: "restore", label: "Restore", title: "Paint erased pixels back" },
          ]}
          onChange={(mode) => set({ mode })}
        />
        <Segmented
          value={settings.shape}
          options={[
            { value: "round", label: "Round", title: "Round brush" },
            { value: "square", label: "Square", title: "Square brush" },
          ]}
          onChange={(shape) => set({ shape })}
        />
      </div>
      <SliderField label="Size" value={settings.size} onChange={(size) => set({ size })} min={0.05} max={2.4} step={0.01} suffix="in" />
      <SliderField label="Hardness" value={settings.hardness * 100} onChange={(hardness) => set({ hardness: hardness / 100 })} min={0} max={100} step={1} suffix="%" />
      <SliderField label="Roundness" value={settings.roundness * 100} onChange={(roundness) => set({ roundness: roundness / 100 })} min={5} max={100} step={1} suffix="%" />
      <SliderField label="Angle" value={settings.angle} onChange={(angle) => set({ angle })} min={-90} max={90} step={1} suffix="°" />
      <SliderField label="Flow" value={settings.opacity * 100} onChange={(opacity) => set({ opacity: opacity / 100 })} min={5} max={100} step={1} suffix="%" />
      <div className="cover-eraser-actions">
        <button type="button" onClick={onClearMask} disabled={!target?.eraseMask}><RotateCcw size={12} /> Clear mask</button>
        <button type="button" onClick={() => onChange(DEFAULT_ERASER)}><Settings2 size={12} /> Reset brush</button>
      </div>
      {target ? (
        <p className="cover-field-hint">Painting <strong>{target.name}</strong>. Erase cuts transparent holes; Restore paints the original pixels back. The image file is never changed.</p>
      ) : (
        <div className="cover-eraser-targets">
          <span className="cover-field-heading">Choose an image layer</span>
          {onEraseBackground && <button type="button" className="cover-wide-button" onClick={onEraseBackground}><Eraser size={13} /> Erase on background image</button>}
          {imageLayers.length === 0 ? (
            <p className="cover-inspector-note">Add an image to the canvas first, then switch back to the eraser.</p>
          ) : (
            <div className="cover-eraser-target-row">
              {imageLayers.slice(0, 6).map((layer) => (
                <button key={layer.id} type="button" onClick={() => onSelectImage(layer.id)} title={`Erase on ${layer.name}`}>
                  {layer.src ? <img src={layer.src} alt="" /> : <FileImage size={13} />}
                  <span>{layer.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <small className="cover-field-hint">Shortcut X. Shift-drag a straight stroke. The brush preview follows the canvas.</small>
    </div>
  );
}

function LayerInspector({
  book,
  cover,
  layer,
  metrics,
  onUpdate,
  onUpdateCover,
  onReplaceImage,
  onCopyImageToBackground,
  busyImageAction,
  onUploadBarcode,
  onClearBarcode,
  imagePanMode,
  onImagePanMode,
  stylePanel,
  onExtractPalette,
  onOpenImageLibrary,
  imageLibrary,
  onUseLibraryImage,
  onStartErasing,
  onClearEraseMask,
  focusContent,
  onRevealLayer,
}: {
  book: Book;
  cover: BookCoverDesign;
  layer: CoverLayer;
  metrics: ReturnType<typeof coverMetrics>;
  onUpdate: (patch: Partial<CoverLayer>, options?: CommitOptions) => void;
  onUpdateCover: (patch: Partial<BookCoverDesign>, options?: CommitOptions) => void;
  onReplaceImage: () => void;
  onCopyImageToBackground: () => void;
  busyImageAction: boolean;
  onUploadBarcode: () => void;
  onClearBarcode: () => void;
  imagePanMode: boolean;
  onImagePanMode: (value: boolean) => void;
  stylePanel: ReactNode;
  onExtractPalette: (source: string, id: string) => void;
  onOpenImageLibrary: (target: "add" | "replace" | "background") => void;
  imageLibrary: CoverImageAsset[];
  onUseLibraryImage: (asset: CoverImageAsset) => void;
  onStartErasing: () => void;
  onClearEraseMask: (id?: string) => void;
  focusContent: number;
  onRevealLayer: (id: string) => void;
}) {
  const contentRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (focusContent > 0) {
      const timer = window.setTimeout(() => {
        contentRef.current?.focus();
        contentRef.current?.select();
      }, 40);
      return () => window.clearTimeout(timer);
    }
  }, [focusContent]);

  const contentTokens = ["{{title}}", "{{subtitle}}", "{{tagline}}", "{{author}}", "{{authorBio}}", "{{description}}", "{{backCopy}}", "{{genre}}", "{{publisher}}", "{{isbn}}", "{{year}}"];
  const panelBounds = layer.panel === "wrap" ? { width: metrics.fullWidth, height: metrics.fullHeight } : layer.panel === "back" ? { width: metrics.panelWidths.back, height: metrics.trimHeight } : layer.panel === "spine" ? { width: metrics.panelWidths.spine, height: metrics.trimHeight } : { width: metrics.panelWidths.front, height: metrics.trimHeight };
  const imageDpi = layer.type === "image" && layer.sourceWidth > 0 && layer.sourceHeight > 0 && layer.width > 0 && layer.height > 0
    ? Math.floor(Math.min(layer.sourceWidth / layer.width, layer.sourceHeight / layer.height))
    : 0;
  const clipShapes = cover.doc.layers.filter((item): item is CoverShapeLayer => item.type === "shape" && item.id !== layer.id);

  const clippingShape = clipShapes.find((shape) => shape.id === layer.clipTo);
  const clippedLayers = layer.type === "shape" ? cover.doc.layers.filter((item) => item.clipTo === layer.id) : [];

  const fitTextToFrame = () => {
    if (layer.type !== "text") return;
    const value = resolveCoverTokenText(layer.text, book, cover) || "Text";
    const maxWidth = Math.max(0.2, layer.width) * 96;
    const maxHeight = Math.max(0.2, layer.height) * 96;
    const fontCss = coverFontCss(layer.fontFamily, layer.customFont);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const fits = (px: number) => {
      ctx.font = `${layer.italic ? "italic " : ""}${layer.fontWeight} ${px}px ${fontCss}`;
      const tracking = layer.letterSpacing * px;
      if (layer.curve !== 0) {
        const width = ctx.measureText(value.replace(/\s*\n+\s*/g, " ")).width + tracking * Math.max(0, value.length - 1);
        return width <= maxWidth && px <= maxHeight;
      }
      const lines: string[] = [];
      for (const paragraph of value.split("\n")) {
        if (paragraph === "") {
          lines.push("");
          continue;
        }
        let line = "";
        for (const word of paragraph.split(/\s+/)) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width + tracking * test.length > maxWidth && line) {
            lines.push(line);
            line = word;
          } else {
            line = test;
          }
        }
        if (line) lines.push(line);
      }
      return Math.max(1, lines.length) * px * layer.lineHeight <= maxHeight;
    };
    let fit = Math.max(4, (layer.fontSize * 96) / 72);
    while (fit > 4 && !fits(fit)) fit -= 0.5;
    const points = Math.max(4, Math.round(((fit * 72) / 96) * 10) / 10);
    onUpdate({ fontSize: points }, { key: `fit-text:${layer.id}` });
  };

  const align = (horizontal: "left" | "center" | "right", vertical: "top" | "middle" | "bottom") => {
    const x = horizontal === "left" ? 0 : horizontal === "center" ? (panelBounds.width - layer.width) / 2 : panelBounds.width - layer.width;
    const y = vertical === "top" ? 0 : vertical === "middle" ? (panelBounds.height - layer.height) / 2 : panelBounds.height - layer.height;
    onUpdate({ x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 }, { key: `align:${layer.id}` });
  };

  return (
    <>
      <Section title="Layer" hint="Position, size, order">
        <div className="cover-transform-grid">
          <NumberField label="X" value={layer.x} onChange={(x) => onUpdate({ x }, { key: `x:${layer.id}` })} />
          <NumberField label="Y" value={layer.y} onChange={(y) => onUpdate({ y }, { key: `y:${layer.id}` })} />
          <NumberField label="W" value={layer.width} onChange={(width) => onUpdate({ width: Math.max(0.02, width) }, { key: `w:${layer.id}` })} min={0.02} />
          <NumberField label="H" value={layer.height} onChange={(height) => onUpdate({ height: Math.max(coverLayerMinimumHeight(layer.type), height) }, { key: `h:${layer.id}` })} min={coverLayerMinimumHeight(layer.type)} />
          <NumberField label="Rotate" value={layer.rotation} onChange={(rotation) => onUpdate({ rotation }, { key: `rot:${layer.id}` })} step={1} suffix="°" />
          <label className="cover-select-field"><span>Panel</span><select value={layer.panel} onChange={(event) => onUpdate({ panel: event.target.value as CoverPanel }, { key: `panel:${layer.id}` })}><option value="front">Front</option><option value="spine">Spine</option><option value="back">Back</option><option value="wrap">Whole wrap</option></select></label>
        </div>
        <div className="cover-align-row">
          <span>Align</span>
          <button type="button" className="cover-mini-icon" title="Align left" onClick={() => align("left", "top")}><AlignLeft size={13} /></button>
          <button type="button" className="cover-mini-icon" title="Align centre" onClick={() => align("center", "top")}><AlignCenter size={13} /></button>
          <button type="button" className="cover-mini-icon" title="Align right" onClick={() => align("right", "top")}><AlignRight size={13} /></button>
          <button type="button" className="cover-mini-icon" title="Align top" onClick={() => align("left", "top")}><AlignStartVertical size={13} /></button>
          <button type="button" className="cover-mini-icon" title="Align middle" onClick={() => align("left", "middle")}><AlignCenter size={13} /></button>
          <button type="button" className="cover-mini-icon" title="Align bottom" onClick={() => align("left", "bottom")}><AlignEndVertical size={13} /></button>
        </div>
        <div className="cover-transform-actions">
          <button type="button" className="cover-mini-button" onClick={() => onUpdate({ rotation: layer.rotation - 90 }, { key: `rot:${layer.id}` })}><RotateCcw size={12} /> -90°</button>
          <button type="button" className="cover-mini-button" onClick={() => onUpdate({ rotation: layer.rotation + 90 }, { key: `rot:${layer.id}` })}><RotateCw size={12} /> +90°</button>
          <button type="button" className="cover-mini-button" onClick={() => onUpdate({ x: 0, y: 0, width: Math.round(panelBounds.width * 1000) / 1000, height: Math.round(panelBounds.height * 1000) / 1000 }, { key: `fill-panel:${layer.id}` })}><Maximize2 size={12} /> Fill</button>
          <button type="button" className={`cover-mini-button ${layer.locked ? "active" : ""}`} onClick={() => onUpdate({ locked: !layer.locked }, { key: `lock:${layer.id}` })}>{layer.locked ? <Lock size={12} /> : <Unlock size={12} />} {layer.locked ? "Locked" : "Lock"}</button>
          <button type="button" className={`cover-mini-button ${layer.visible ? "active" : ""}`} onClick={() => onUpdate({ visible: !layer.visible }, { key: `visible:${layer.id}` })}>{layer.visible ? <Eye size={12} /> : <EyeOff size={12} />} {layer.visible ? "Visible" : "Hidden"}</button>
        </div>
        <label className="cover-text-input"><span>Layer name</span><input value={layer.name} onChange={(event) => onUpdate({ name: event.target.value }, { key: `name:${layer.id}` })} /></label>
        <div className="cover-opacity-row">
          <SliderField label="Opacity" value={layer.opacity} onChange={(opacity) => onUpdate({ opacity }, { key: `opacity:${layer.id}` })} min={0} max={1} step={0.01} suffix="" />
          <label className="cover-select-field"><span>Blend</span><select value={layer.blendMode} onChange={(event) => onUpdate({ blendMode: event.target.value as CoverBlendMode }, { key: `blend:${layer.id}` })}><option value="normal">Normal</option><option value="multiply">Multiply</option><option value="screen">Screen</option><option value="overlay">Overlay</option><option value="soft-light">Soft light</option><option value="hard-light">Hard light</option><option value="color-dodge">Color dodge</option><option value="color-burn">Color burn</option><option value="darken">Darken</option><option value="lighten">Lighten</option><option value="difference">Difference</option><option value="exclusion">Exclusion</option><option value="hue">Hue</option><option value="saturation">Saturation</option><option value="color">Color</option><option value="luminosity">Luminosity</option></select></label>
        </div>
      </Section>

      <Section title="Clipping mask" hint="Shape silhouette" defaultOpen={Boolean(layer.clipTo || clippedLayers.length)}>
        {clipShapes.length === 0 ? (
          <p className="cover-inspector-note">Add a shape layer first, then paint this layer inside its silhouette.</p>
        ) : (
          <>
            <label className="cover-select-field full"><span>Clip to shape</span><select value={layer.clipTo ?? ""} onChange={(event) => onUpdate({ clipTo: event.target.value || null }, { key: `clip:${layer.id}` })}><option value="">No clipping mask</option>{clipShapes.map((shape) => <option key={shape.id} value={shape.id}>{shape.name} · {shape.panel}</option>)}</select></label>
            <small className="cover-field-hint">The shape stays visible; this layer is painted only inside it. Move, rotate, or resize the shape to reposition the mask.</small>
            {clippingShape && <button type="button" className="cover-wide-button subtle" onClick={() => onRevealLayer(clippingShape.id)}><Link2 size={13} /> Reveal masking shape</button>}
          </>
        )}
        {clippedLayers.length > 0 && <div className="cover-clip-links">
          <span className="cover-field-heading">Layers using this mask</span>
          {clippedLayers.map((item) => <button key={item.id} type="button" className="cover-wide-button subtle" onClick={() => onRevealLayer(item.id)}><PanelLeftOpen size={13} /><span>{item.name || layerLabel(item.type)}</span></button>)}
        </div>}
      </Section>

      {stylePanel}

      <Section title="Layer mask" hint="Gradient fade" defaultOpen={layer.fade.mode !== "none"}>
        <label className="cover-select-field full"><span>Fade edge</span><select value={layer.fade.mode} onChange={(event) => onUpdate({ fade: { ...layer.fade, mode: event.target.value as CoverLayer["fade"]["mode"] } }, { key: `fade-mode:${layer.id}` })}><option value="none">No mask</option><option value="bottom">Fade bottom</option><option value="top">Fade top</option><option value="left">Fade left</option><option value="right">Fade right</option><option value="vignette">Vignette</option></select></label>
        {layer.fade.mode !== "none" && (
          <>
            <SliderField label={layer.fade.mode === "vignette" ? "Fade spread" : "Fade length"} value={layer.fade.size} onChange={(size) => onUpdate({ fade: { ...layer.fade, size } }, { key: `fade-size:${layer.id}` })} min={0.02} max={0.95} step={0.01} suffix="" />
            <div className="cover-mask-preview" style={{ background: "var(--book-accent)", ...coverLayerFadeCss(layer) }} />
          </>
        )}
        <small className="cover-field-hint">Fades this layer to transparent without changing its pixels. The mask carries through panel exports, mockups, HTML, and print PDFs.</small>
      </Section>

      {layer.type === "text" && (
        <Section title="Typography" hint="Type & effect">
          <label className="cover-text-input"><span>Content</span><textarea ref={contentRef} id="cover-text-content" value={layer.text} rows={4} onChange={(event) => onUpdate({ text: event.target.value }, { key: `text:${layer.id}` })} /></label>
          <div className="cover-token-row">{contentTokens.map((token) => <button key={token} type="button" onClick={() => onUpdate({ text: `${layer.text}${layer.text ? " " : ""}${token}` }, { key: `text:${layer.id}` })}>{token.replace(/[{}]/g, "")}</button>)}</div>
          <div className="cover-select-grid">
            <label className="cover-select-field full"><span>Typeface</span><CoverFontPicker fontFamily={layer.fontFamily} customFont={layer.customFont} onChange={(patch) => onUpdate(patch, { key: `font:${layer.id}` })} /></label>
            <NumberField label="Size" value={layer.fontSize} onChange={(fontSize) => onUpdate({ fontSize: Math.max(4, fontSize) }, { key: `size:${layer.id}` })} step={1} min={4} max={240} suffix="pt" />
            <label className="cover-select-field"><span>Weight</span><select value={layer.fontWeight} onChange={(event) => onUpdate({ fontWeight: Number(event.target.value) }, { key: `weight:${layer.id}` })}>{[300, 400, 500, 600, 700, 800, 900].map((weight) => <option key={weight} value={weight}>{weight}</option>)}</select></label>
          </div>
          <label className="cover-text-input"><span>Installed font override</span><InstalledFontInput value={layer.customFont} maxLength={80} placeholder="e.g. Bodoni 72 Smallcaps" ariaLabel="Installed cover font override" showHint={false} onChange={(customFont) => onUpdate({ customFont }, { key: `custom-font:${layer.id}` })} /></label>
          <small className="cover-field-hint">Choose from fonts installed on this computer, or leave blank to use the selected family.</small>
          <button type="button" className="cover-wide-button subtle" onClick={fitTextToFrame}><Maximize2 size={13} /> Fit text to frame</button>
          <div className="cover-text-format-row">
            <button type="button" className={layer.italic ? "active" : ""} onClick={() => onUpdate({ italic: !layer.italic }, { key: `italic:${layer.id}` })} title="Italic"><Italic size={13} /></button>
            <button type="button" className={layer.uppercase ? "active" : ""} onClick={() => onUpdate({ uppercase: !layer.uppercase }, { key: `case:${layer.id}` })} title="Uppercase"><CaseUpper size={13} /></button>
            <span className="cover-text-format-sep" />
            <button type="button" className={layer.align === "left" ? "active" : ""} onClick={() => onUpdate({ align: "left" as CoverTextAlign }, { key: `align:${layer.id}` })} title="Align left"><AlignLeft size={13} /></button>
            <button type="button" className={layer.align === "center" ? "active" : ""} onClick={() => onUpdate({ align: "center" as CoverTextAlign }, { key: `align:${layer.id}` })} title="Align center"><AlignCenter size={13} /></button>
            <button type="button" className={layer.align === "right" ? "active" : ""} onClick={() => onUpdate({ align: "right" as CoverTextAlign }, { key: `align:${layer.id}` })} title="Align right"><AlignRight size={13} /></button>
            <span className="cover-text-format-sep" />
            <button type="button" className={layer.verticalAlign === "top" ? "active" : ""} onClick={() => onUpdate({ verticalAlign: "top" as CoverVerticalAlign }, { key: `valign:${layer.id}` })} title="Top"><AlignStartVertical size={13} /></button>
            <button type="button" className={layer.verticalAlign === "middle" ? "active" : ""} onClick={() => onUpdate({ verticalAlign: "middle" as CoverVerticalAlign }, { key: `valign:${layer.id}` })} title="Middle"><AlignCenter size={13} /></button>
            <button type="button" className={layer.verticalAlign === "bottom" ? "active" : ""} onClick={() => onUpdate({ verticalAlign: "bottom" as CoverVerticalAlign }, { key: `valign:${layer.id}` })} title="Bottom"><AlignEndVertical size={13} /></button>
          </div>
          <ColorField label="Ink colour" value={layer.color} onChange={(color) => onUpdate({ color }, { key: `color:${layer.id}` })} />
          <div className="cover-transform-grid">
            <NumberField label="Leading" value={layer.lineHeight} onChange={(lineHeight) => onUpdate({ lineHeight }, { key: `leading:${layer.id}` })} step={0.01} min={0.7} max={3} suffix="×" />
            <NumberField label="Tracking" value={layer.letterSpacing} onChange={(letterSpacing) => onUpdate({ letterSpacing }, { key: `tracking:${layer.id}` })} step={0.005} min={-0.15} max={1} suffix="em" />
          </div>
          <SliderField label="Curve" value={layer.curve} onChange={(curve) => onUpdate({ curve }, { key: `curve:${layer.id}` })} min={-100} max={100} step={1} suffix="%" />
          {layer.curve !== 0 && <p className="cover-inspector-note">Curved text is set on a single line. Line breaks are converted to spaces.</p>}
          <div className="cover-highlight-editor">
            <label className="cover-toggle-row">
              <span><strong>Highlight box</strong><small>A marker block behind the text.</small></span>
              <input type="checkbox" checked={layer.highlight.enabled} onChange={(event) => onUpdate({ highlight: { ...layer.highlight, enabled: event.target.checked } }, { key: `highlight-toggle:${layer.id}` })} />
            </label>
            {layer.highlight.enabled && (
              <div className="cover-highlight-fields">
                <ColorField label="Highlight colour" value={layer.highlight.color} onChange={(highlightColor) => onUpdate({ highlight: { ...layer.highlight, color: highlightColor } }, { key: `highlight-color:${layer.id}` })} />
                <SliderField label="Opacity" value={layer.highlight.opacity} onChange={(opacity) => onUpdate({ highlight: { ...layer.highlight, opacity } }, { key: `highlight-opacity:${layer.id}` })} min={0} max={1} step={0.01} suffix="" />
                <SliderField label="Padding" value={layer.highlight.padding} onChange={(padding) => onUpdate({ highlight: { ...layer.highlight, padding } }, { key: `highlight-padding:${layer.id}` })} min={0} max={0.2} step={0.005} suffix="in" />
                <SliderField label="Radius" value={layer.highlight.radius} onChange={(radius) => onUpdate({ highlight: { ...layer.highlight, radius } }, { key: `highlight-radius:${layer.id}` })} min={0} max={0.2} step={0.005} suffix="in" />
                {layer.curve !== 0 && <small className="cover-field-hint">Curved text uses a marker halo; the box padding controls the halo width.</small>}
              </div>
            )}
          </div>
          <div className="cover-select-grid">
            <label className="cover-select-field"><span>Effect</span><select value={layer.effect} onChange={(event) => onUpdate({ effect: event.target.value as CoverTextEffect }, { key: `effect:${layer.id}` })}><option value="none">None</option><option value="soft">Soft shadow</option><option value="hard">Hard shadow</option><option value="glow">Glow</option><option value="outline">Outline</option></select></label>
            {layer.effect !== "none" && <ColorField label="Effect colour" value={layer.effectColor} onChange={(effectColor) => onUpdate({ effectColor }, { key: `effect-color:${layer.id}` })} />}
          </div>
        </Section>
      )}

      {layer.type === "image" && (
        <Section title="Image lab" hint="Crop, tone & frame">
          <button type="button" className="cover-wide-button" onClick={() => onOpenImageLibrary("replace")}><Images size={13} /> Browse studio images</button>
          <button type="button" className="cover-wide-button" onClick={onReplaceImage}><Upload size={13} /> Replace image</button>
          <SaveStudioImageButton image={{ name: layer.name, src: layer.src, alt: layer.alt, credit: layer.credit, license: layer.license }} className="cover-wide-button subtle" />
          <button type="button" className="cover-wide-button subtle" onClick={onCopyImageToBackground} disabled={busyImageAction || !layer.src || !coverLayerVisible(cover.doc, layer) || coverLayerLocked(cover.doc, layer)}>{busyImageAction ? <LoaderCircle size={13} className="cover-tool-busy" /> : <ImagePlus size={13} />}{busyImageAction ? "Copying image" : "Copy to wrap background"}</button>
          <div className="cover-eraser-mask-row">
            <span><strong>{layer.eraseMask ? "Erase mask active" : "No erase mask"}</strong><small>{layer.eraseMask ? "Brush away pixels with the mask eraser." : "Paint transparent cut-outs without touching the file."}</small></span>
            <div>
              <button type="button" className="cover-mini-button" onClick={onStartErasing}><Eraser size={12} /> {layer.eraseMask ? "Edit mask" : "Erase"}</button>
              {layer.eraseMask && <button type="button" className="cover-mini-button" onClick={() => onClearEraseMask(layer.id)}><RotateCcw size={12} /> Clear</button>}
            </div>
          </div>
          <button type="button" className="cover-wide-button subtle" onClick={() => onExtractPalette(layer.src, layer.id)}><Palette size={13} /> Extract image palette</button>
          {imageLibrary.length > 0 && (
            <div className="cover-image-library">
              <span className="cover-field-heading">Image library</span>
              <div className="cover-image-library-row">
                {imageLibrary.slice(0, 6).map((asset) => (
                  <div className="cover-image-library-item" key={asset.id}>
                    <button type="button" title={`Use ${asset.name}`} aria-label={`Use ${asset.name}`} onClick={() => onUseLibraryImage(asset)}><img src={asset.src} alt="" /></button>
                  </div>
                ))}
              </div>
              <small className="cover-field-hint">Click a saved image to swap it into this frame. Uploads are stored locally for reuse across covers.</small>
            </div>
          )}
          <label className="cover-text-input"><span>Alt text</span><input value={layer.alt ?? ""} maxLength={500} onChange={(event) => onUpdate({ alt: event.target.value }, { key: `image-alt:${layer.id}` })} /></label>
          <label className="cover-text-input"><span>Photo credit</span><input value={layer.credit ?? ""} maxLength={240} onChange={(event) => onUpdate({ credit: event.target.value }, { key: `image-credit:${layer.id}` })} /></label>
          <label className="cover-text-input"><span>License / source notes</span><input value={layer.license ?? ""} maxLength={500} onChange={(event) => onUpdate({ license: event.target.value }, { key: `image-license:${layer.id}` })} /></label>
          <div className="cover-image-preset-grid">
            {COVER_IMAGE_PRESETS.map((preset) => (
              <button key={preset.id} type="button" title={preset.description} onClick={() => onUpdate(preset.patch, { key: `image-preset:${layer.id}:${preset.id}` })}>{preset.label}</button>
            ))}
          </div>
          <div className="cover-select-grid">
            <label className="cover-select-field"><span>Fit</span><select value={layer.fit} onChange={(event) => onUpdate({ fit: event.target.value === "contain" ? "contain" : "cover" }, { key: `fit:${layer.id}` })}><option value="cover">Fill frame</option><option value="contain">Fit inside</option></select></label>
            <label className="cover-select-field"><span>Mask</span><select value={layer.mask} onChange={(event) => onUpdate({ mask: event.target.value as CoverImageMask }, { key: `mask:${layer.id}` })}><option value="none">Rectangle</option><option value="circle">Circle</option><option value="arch">Arch</option><option value="diamond">Diamond</option><option value="hexagon">Hexagon</option></select></label>
            <NumberField label="Radius" value={layer.radius} onChange={(radius) => onUpdate({ radius: Math.max(0, radius) }, { key: `radius:${layer.id}` })} step={0.01} min={0} suffix="in" />
          </div>
          {imageDpi > 0 && <p className={`cover-image-resolution ${imageDpi < 150 ? "low" : imageDpi < 220 ? "review" : "good"}`}>Source {layer.sourceWidth.toLocaleString()} × {layer.sourceHeight.toLocaleString()} px · <strong>~{imageDpi.toLocaleString()} DPI</strong> at this size</p>}
          <div className="cover-image-sliders">
            <SliderField label="Brightness" value={layer.brightness} onChange={(brightness) => onUpdate({ brightness }, { key: `brightness:${layer.id}` })} min={20} max={180} step={1} suffix="%" />
            <SliderField label="Contrast" value={layer.contrast} onChange={(contrast) => onUpdate({ contrast }, { key: `contrast:${layer.id}` })} min={20} max={220} step={1} suffix="%" />
            <SliderField label="Saturation" value={layer.saturation} onChange={(saturation) => onUpdate({ saturation }, { key: `saturation:${layer.id}` })} min={0} max={220} step={1} suffix="%" />
            <SliderField label="Hue" value={layer.hue} onChange={(hue) => onUpdate({ hue }, { key: `hue:${layer.id}` })} min={-180} max={180} step={1} suffix="°" />
            <SliderField label="Blur" value={layer.blur} onChange={(blur) => onUpdate({ blur }, { key: `blur:${layer.id}` })} min={0} max={0.08} step={0.002} suffix="in" />
          </div>
          <div className="cover-toggle-grid">
            <label className="cover-toggle-row"><span>Grayscale</span><input type="checkbox" checked={layer.grayscale} onChange={(event) => onUpdate({ grayscale: event.target.checked }, { key: `gray:${layer.id}` })} /></label>
            <label className="cover-toggle-row"><span>Sepia</span><input type="checkbox" checked={layer.sepia} onChange={(event) => onUpdate({ sepia: event.target.checked }, { key: `sepia:${layer.id}` })} /></label>
          </div>
          <div className="cover-tint-editor">
            <ColorField label="Duotone tint" value={layer.tint} onChange={(tint) => onUpdate({ tint }, { key: `tint:${layer.id}` })} />
            <SliderField label="Tint strength" value={layer.tintStrength} onChange={(tintStrength) => onUpdate({ tintStrength }, { key: `tint-strength:${layer.id}` })} min={0} max={1} step={0.01} suffix="" />
          </div>
          <div className="cover-focus-block">
            <span className="cover-field-heading">Crop focus</span>
            <CoverImageFocus src={layer.src} fit={layer.fit} focusX={layer.focusX} focusY={layer.focusY} aspectRatio={layer.width / layer.height} filter={coverImageFilterCss(layer)} label="Image crop focus" onChange={(focusX, focusY) => onUpdate({ focusX, focusY }, { key: `focus:${layer.id}` })} />
            <div className="cover-image-quick-actions">
              <button type="button" onClick={() => onUpdate(resetCoverImageCrop(layer), { key: `crop-reset:${layer.id}` })}><RotateCcw size={12} /> Reset crop</button>
              <button type="button" disabled={!layer.sourceWidth || !layer.sourceHeight} onClick={() => { const patch = matchCoverImageRatio(layer); if (patch) onUpdate(patch, { key: `image-ratio:${layer.id}` }); }}><Frame size={12} /> Match photo ratio</button>
            </div>
            <button type="button" className={`cover-wide-button ${imagePanMode ? "active" : ""}`} onClick={() => onImagePanMode(!imagePanMode)}><Hand size={13} /> {imagePanMode ? "Panning — drag the photo" : "Reposition in frame"}</button>
            <small className="cover-field-hint">Or hold ⌥ and drag the photo on the canvas. The frame, crop mask, and effects stay put.</small>
            <SliderField label="Horizontal" value={layer.focusX} onChange={(focusX) => onUpdate({ focusX }, { key: `focus-x:${layer.id}` })} min={0} max={1} step={0.01} suffix="" />
            <SliderField label="Vertical" value={layer.focusY} onChange={(focusY) => onUpdate({ focusY }, { key: `focus-y:${layer.id}` })} min={0} max={1} step={0.01} suffix="" />
            <div className="cover-image-flip-row">
              <button type="button" className={layer.flipX ? "active" : ""} onClick={() => onUpdate({ flipX: !layer.flipX }, { key: `flip-x:${layer.id}` })}><FlipHorizontal2 size={13} /> Flip H</button>
              <button type="button" className={layer.flipY ? "active" : ""} onClick={() => onUpdate({ flipY: !layer.flipY }, { key: `flip-y:${layer.id}` })}><FlipVertical2 size={13} /> Flip V</button>
              <button type="button" onClick={() => onUpdate(resetCoverImageTone(layer), { key: `image-reset:${layer.id}` })}><RotateCcw size={12} /> Reset tone</button>
            </div>
          </div>
        </Section>
      )}

      {layer.type === "shape" && (
        <Section title="Shape" hint="Fill, outline & form">
          <label className="cover-select-field"><span>Shape</span><select value={layer.shape} onChange={(event) => onUpdate({ shape: event.target.value as CoverShapeKind }, { key: `shape:${layer.id}` })}><option value="rectangle">Rectangle</option><option value="ellipse">Ellipse</option><option value="triangle">Triangle</option><option value="diamond">Diamond</option><option value="star">Star</option><option value="burst">Burst</option><option value="heart">Heart</option><option value="arch">Arch</option><option value="octagon">Octagon</option><option value="shield">Shield</option><option value="ticket">Ticket</option><option value="banner">Banner</option><option value="leaf">Leaf</option><option value="arrow">Arrow</option></select></label>
          <div className="cover-shape-grid" role="group" aria-label="Shape presets">
            {(["rectangle", "ellipse", "triangle", "diamond", "star", "burst", "heart", "arch", "octagon", "shield", "ticket", "banner", "leaf", "arrow"] as CoverShapeKind[]).map((shape) => (
              <button key={shape} type="button" className={layer.shape === shape ? "active" : ""} title={shape} aria-label={shape} onClick={() => onUpdate({ shape }, { key: `shape:${layer.id}:${shape}` })}>
                <svg viewBox="0 0 100 100" aria-hidden="true">{shape === "rectangle" ? <rect x="10" y="16" width="80" height="68" rx="6" /> : shape === "ellipse" ? <ellipse cx="50" cy="50" rx="42" ry="34" /> : <path d={coverShapePath(shape)} />}</svg>
              </button>
            ))}
          </div>
          <FillEditor label="Fill" fill={layer.fill} onChange={(fill, key = "fill") => onUpdate({ fill }, { key: `${key}:${layer.id}` })} />
          <div className="cover-transform-grid">
            {layer.shape === "rectangle" && <NumberField label="Corner" value={layer.radius} onChange={(radius) => onUpdate({ radius: Math.max(0, radius) }, { key: `radius:${layer.id}` })} step={0.01} min={0} suffix="in" />}
            <NumberField label="Stroke" value={layer.strokeWidth} onChange={(strokeWidth) => onUpdate({ strokeWidth: Math.max(0, strokeWidth) }, { key: `stroke:${layer.id}` })} step={0.005} min={0} suffix="in" />
          </div>
          {layer.strokeWidth > 0 && (
            <>
              <ColorField label="Stroke colour" value={layer.strokeColor} onChange={(strokeColor) => onUpdate({ strokeColor }, { key: `stroke-color:${layer.id}` })} />
              <label className="cover-select-field"><span>Stroke style</span><select value={layer.dash} onChange={(event) => onUpdate({ dash: event.target.value as CoverShapeLayer["dash"] }, { key: `dash:${layer.id}` })}><option value="solid">Solid</option><option value="dashed">Dashed</option><option value="dotted">Dotted</option></select></label>
            </>
          )}
        </Section>
      )}

      {layer.type === "line" && (
        <Section title="Rule" hint="Colour & style">
          <ColorField label="Colour" value={layer.color} onChange={(color) => onUpdate({ color }, { key: `line-color:${layer.id}` })} />
          <label className="cover-select-field"><span>Style</span><select value={layer.dash} onChange={(event) => onUpdate({ dash: event.target.value as CoverLineLayer["dash"] }, { key: `line-dash:${layer.id}` })}><option value="solid">Solid</option><option value="dashed">Dashed</option><option value="dotted">Dotted</option></select></label>
        </Section>
      )}

      {layer.type === "symbol" && (
        <Section title="Ornament" hint="Glyph & colour">
          <ColorField label="Colour" value={layer.color} onChange={(color) => onUpdate({ color }, { key: `symbol-color:${layer.id}` })} />
          <div className="cover-symbol-grid inspector-symbols">{COVER_SYMBOLS.map((glyph) => <button key={glyph} type="button" className={layer.glyph === glyph ? "active" : ""} onClick={() => onUpdate({ glyph }, { key: `glyph:${layer.id}` })}>{glyph}</button>)}</div>
        </Section>
      )}

      {layer.type === "artwork" && (
        <Section title="Artwork" hint="Library & colour">
          <label className="cover-select-field full"><span>Graphic</span><select value={layer.graphicId} onChange={(event) => onUpdate({ graphicId: event.target.value }, { key: `graphic:${layer.id}` })}>{BOOK_GRAPHIC_CATEGORIES.map((category) => <optgroup key={category} label={category}>{BOOK_GRAPHICS.filter((graphic) => graphic.category === category).map((graphic) => <option key={graphic.id} value={graphic.id}>{graphic.label}</option>)}</optgroup>)}</select></label>
          <ColorField label="Ink colour" value={layer.color} onChange={(color) => onUpdate({ color }, { key: `artwork-color:${layer.id}` })} />
          <div className="cover-artwork-inspector-preview"><img src={coverArtworkDataUrl(layer)} alt="" draggable={false} /></div>
        </Section>
      )}

      {layer.type === "barcode" && (
        <BarcodeControls cover={cover} layer={layer} onUpdateCover={onUpdateCover} updateLayer={(patch) => onUpdate(patch, { key: `barcode:${layer.id}` })} onUploadBarcode={onUploadBarcode} onClearBarcode={onClearBarcode} />
      )}

      <Section title="Effects" hint="Shadow & glow" defaultOpen={false}>
        <div className="cover-effect-editor">
          <label className="cover-toggle-row">
            <span><strong>Drop shadow</strong><small>Lifts the layer off the paper.</small></span>
            <input type="checkbox" checked={layer.shadow.enabled} onChange={(event) => onUpdate({ shadow: { ...layer.shadow, enabled: event.target.checked } }, { key: `shadow-toggle:${layer.id}` })} />
          </label>
          {layer.shadow.enabled && (
            <div className="cover-effect-fields">
              <ColorField label="Shadow colour" value={layer.shadow.color} onChange={(shadowColor) => onUpdate({ shadow: { ...layer.shadow, color: shadowColor } }, { key: `shadow-color:${layer.id}` })} />
              <SliderField label="Blur" value={layer.shadow.blur} onChange={(shadowBlur) => onUpdate({ shadow: { ...layer.shadow, blur: shadowBlur } }, { key: `shadow-blur:${layer.id}` })} min={0} max={1} step={0.01} suffix="in" />
              <div className="cover-transform-grid">
                <NumberField label="Offset X" value={layer.shadow.offsetX} onChange={(offsetX) => onUpdate({ shadow: { ...layer.shadow, offsetX } }, { key: `shadow-x:${layer.id}` })} step={0.01} min={-1} max={1} suffix="in" />
                <NumberField label="Offset Y" value={layer.shadow.offsetY} onChange={(offsetY) => onUpdate({ shadow: { ...layer.shadow, offsetY } }, { key: `shadow-y:${layer.id}` })} step={0.01} min={-1} max={1} suffix="in" />
              </div>
              <SliderField label="Shadow opacity" value={layer.shadow.opacity} onChange={(shadowOpacity) => onUpdate({ shadow: { ...layer.shadow, opacity: shadowOpacity } }, { key: `shadow-opacity:${layer.id}` })} min={0} max={1} step={0.01} suffix="" />
            </div>
          )}
        </div>
        <div className="cover-effect-editor">
          <label className="cover-toggle-row">
            <span><strong>Outer glow</strong><small>A soft halo around the layer.</small></span>
            <input type="checkbox" checked={layer.glow.enabled} onChange={(event) => onUpdate({ glow: { ...layer.glow, enabled: event.target.checked } }, { key: `glow-toggle:${layer.id}` })} />
          </label>
          {layer.glow.enabled && (
            <div className="cover-effect-fields">
              <ColorField label="Glow colour" value={layer.glow.color} onChange={(glowColor) => onUpdate({ glow: { ...layer.glow, color: glowColor } }, { key: `glow-color:${layer.id}` })} />
              <SliderField label="Glow blur" value={layer.glow.blur} onChange={(glowBlur) => onUpdate({ glow: { ...layer.glow, blur: glowBlur } }, { key: `glow-blur:${layer.id}` })} min={0} max={1} step={0.01} suffix="in" />
              <SliderField label="Glow opacity" value={layer.glow.opacity} onChange={(glowOpacity) => onUpdate({ glow: { ...layer.glow, opacity: glowOpacity } }, { key: `glow-opacity:${layer.id}` })} min={0} max={1} step={0.01} suffix="" />
            </div>
          )}
        </div>
      </Section>
    </>
  );
}

function BarcodeControls({
  cover,
  layer,
  onUpdateCover,
  updateLayer,
  onUploadBarcode,
  onClearBarcode,
}: {
  cover: BookCoverDesign;
  layer: CoverBarcodeLayer;
  onUpdateCover: (patch: Partial<BookCoverDesign>, options?: CommitOptions) => void;
  updateLayer: (patch: Partial<CoverBarcodeLayer>) => void;
  onUploadBarcode: () => void;
  onClearBarcode: () => void;
}) {
  const digits = isbnDigits(cover.isbn);
  const valid = isbnIsValid(cover.isbn);
  const normalized = normalizeIsbn13(cover.isbn);
  return (
    <Section title="ISBN barcode" hint="Scan-safe & movable">
      <label className="cover-text-input"><span>ISBN number</span><input value={cover.isbn} onChange={(event) => onUpdateCover({ isbn: event.target.value }, { key: "isbn" })} placeholder="978-1-234-56789-0" spellCheck={false} /></label>
      <p className="cover-inspector-note">{valid ? <>EAN-13 pattern ready · check digit {normalized.slice(-1)}</> : digits.length === 0 ? "Add your ISBN for a generated, scannable EAN-13 barcode. You can also upload a barcode image." : "Use 10, 12, or 13 digits. The check digit is calculated for you."}</p>
      <div className="cover-inspector-row">
        <button type="button" className="cover-wide-button" onClick={onUploadBarcode}><Upload size={13} /> Upload barcode image</button>
        {cover.barcodeImage && <button type="button" className="cover-mini-button danger" onClick={onClearBarcode}><Trash2 size={12} /> Remove</button>}
      </div>
      <div className="cover-toggle-grid">
        <label className="cover-toggle-row"><span>Show ISBN digits</span><input type="checkbox" checked={layer.showText} onChange={(event) => updateLayer({ showText: event.target.checked })} /></label>
      </div>
      <div className="cover-transform-grid">
        <ColorField label="Bars" value={layer.barColor} onChange={(barColor) => updateLayer({ barColor })} />
        <ColorField label="Swatch" value={layer.background} onChange={(background) => updateLayer({ background })} />
      </div>
      <div className="cover-barcode-preview"><span>{cover.isbn || "ISBN"}</span><span dangerouslySetInnerHTML={{ __html: barcodeSvgMarkup(cover.isbn, layer.barColor) }} /></div>
    </Section>
  );
}

function DocumentInspector({
  book,
  cover,
  metrics,
  pageEstimate,
  browserPageCount,
  browserPagination,
  verifiedPageCount,
  verifiedPagination,
  onUpdateCover,
  onUpdateDoc,
  onApplyTemplate,
  onEstimatePages,
  onUseBrowserPages,
  onUseVerifiedPages,
  onPageCount,
  onPaperStock,
  onSpineOverride,
  onBleed,
  onTrimSize,
  onOpenSettings,
  onPickBackgroundImage,
  onUseBackgroundImage,
  onLiftBackground,
  onOpenImageLibrary,
  imageLibrary,
  onExtractBackgroundPalette,
  onExtractViewPalette,
  extractingViewPalette,
  onUploadBarcode,
  onClearBarcode,
  brandPalettes,
  onSaveBrandPalette,
  onApplyBrandPalette,
  onDeleteBrandPalette,
}: {
  book: Book;
  cover: BookCoverDesign;
  metrics: ReturnType<typeof coverMetrics>;
  pageEstimate: number;
  browserPageCount: number;
  browserPagination: BookPaginationMeasurement | null;
  verifiedPageCount: number;
  verifiedPagination: BookPaginationProof | null;
  onUpdateCover: (patch: Partial<BookCoverDesign>, options?: CommitOptions) => void;
  onUpdateDoc: (doc: BookCoverDocument, options?: CommitOptions) => void;
  onApplyTemplate: () => void;
  onEstimatePages: () => void;
  onUseBrowserPages: () => void;
  onUseVerifiedPages: () => void;
  onPageCount: (value: number) => void;
  onPaperStock: (value: string) => void;
  onSpineOverride: (value: number) => void;
  onBleed: (value: number) => void;
  onTrimSize: (value: string) => void;
  onOpenSettings: () => void;
  onPickBackgroundImage: () => void;
  onUseBackgroundImage: (image: ReadCoverImage) => void;
  onLiftBackground: (tool?: "select" | "eraser") => void;
  onOpenImageLibrary: (target: "add" | "replace" | "background") => void;
  imageLibrary: CoverImageAsset[];
  onExtractBackgroundPalette: () => void;
  onExtractViewPalette: () => void;
  extractingViewPalette: boolean;
  onUploadBarcode: () => void;
  onClearBarcode: () => void;
  brandPalettes: CoverBrandPalette[];
  onSaveBrandPalette: () => void;
  onApplyBrandPalette: (palette: CoverBrandPalette) => void;
  onDeleteBrandPalette: (id: string) => void;
}) {
  const doc = cover.doc;
  const finish = doc.background;
  const pattern = finish.pattern ?? coverPattern(finish.color);
  const finishColors = finish.type === "solid" ? [finish.color]
    : finish.type === "gradient" ? finish.gradient.stops.map((stop) => stop.color)
    : finish.type === "pattern" ? [pattern.color, pattern.background]
    : [];
  const isbn = normalizeIsbn13(cover.isbn);
  const validIsbn = isbnIsValid(cover.isbn);
  const useStockBackground = (src: string) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas is not available.");
        context.drawImage(image, 0, 0);
        onUseBackgroundImage({ src: canvas.toDataURL("image/jpeg", 0.95), width: image.naturalWidth, height: image.naturalHeight });
      } catch (error) { notify("error", "Background image could not be added", String(error)); }
    };
    image.onerror = () => notify("error", "Background image could not be loaded");
    image.src = src;
  };
  return (
    <>
      <div className="cover-document-pills">
        <span className="cover-pill accent"><Palette size={12} /> {doc.templateId ? COVER_TEMPLATE_PRESETS.find((template) => template.id === doc.templateId)?.label ?? "Custom design" : "Custom design"}</span>
        <button type="button" className="cover-pill" onClick={onApplyTemplate}><LayoutTemplate size={12} /> Change template</button>
      </div>
      <Section title="Background" hint="Paper, colour or image">
        <FillEditor label="Cover finish" fill={doc.background} onChange={(background, key) => onUpdateDoc({ ...doc, background }, { key: key ?? "background" })} />
        <div className="cover-swatch-row">
          {["#f6efe3", "#fffdf8", "#1f3a2d", "#14161a", "#e4583a", "#315f73", "#d4b26b", "#e8d9c7"].map((color) => <button key={color} type="button" style={{ background: color }} onClick={() => onUpdateDoc({ ...doc, background: coverFill(color) }, { key: "background-swatch" })} aria-label={`Set background ${color}`} />)}
        </div>
        <div className="cover-background-image-editor">
          <div className="cover-bg-image-head"><span className="cover-field-heading">Background image</span>{doc.backgroundImage?.src && <button type="button" className="cover-bg-clear" onClick={() => onUpdateDoc({ ...doc, backgroundImage: null }, { key: "background-image" })}>Remove</button>}</div>
          {doc.backgroundImage?.src ? (
            <>
              <CoverImageFocus src={doc.backgroundImage.src} fit={doc.backgroundImage.fit} focusX={doc.backgroundImage.focusX} focusY={doc.backgroundImage.focusY} aspectRatio={metrics.fullWidth / metrics.fullHeight} label="Background crop focus" onChange={(focusX, focusY) => onUpdateDoc({ ...doc, backgroundImage: { ...doc.backgroundImage!, focusX, focusY } }, { key: "background-image:focus" })} />
              <SaveStudioImageButton image={{ name: "Wrap background", src: doc.backgroundImage.src, alt: doc.backgroundImage.alt, credit: doc.backgroundImage.credit, license: doc.backgroundImage.license }} className="cover-wide-button subtle" />
              <button type="button" className="cover-wide-button subtle" onClick={() => onLiftBackground()}><LayersGlyph /> Edit as image layer</button>
              <div className="cover-select-grid">
                <label className="cover-select-field"><span>Fit</span><select value={doc.backgroundImage.fit} onChange={(event) => onUpdateDoc({ ...doc, backgroundImage: { ...doc.backgroundImage!, fit: event.target.value === "contain" ? "contain" : "cover" } }, { key: "background-image" })}><option value="cover">Fill wrap</option><option value="contain">Fit inside</option></select></label>
                <NumberField label="Blur" value={doc.backgroundImage.blur} onChange={(blur) => onUpdateDoc({ ...doc, backgroundImage: { ...doc.backgroundImage!, blur: Math.max(0, blur) } }, { key: "background-image" })} step={0.002} min={0} max={0.08} suffix="in" />
              </div>
              <SliderField label="Opacity" value={doc.backgroundImage.opacity} onChange={(opacity) => onUpdateDoc({ ...doc, backgroundImage: { ...doc.backgroundImage!, opacity } }, { key: "background-image" })} min={0} max={1} step={0.01} suffix="" />
              <SliderField label="Horizontal focus" value={doc.backgroundImage.focusX} onChange={(focusX) => onUpdateDoc({ ...doc, backgroundImage: { ...doc.backgroundImage!, focusX } }, { key: "background-image" })} min={0} max={1} step={0.01} suffix="" />
              <SliderField label="Vertical focus" value={doc.backgroundImage.focusY} onChange={(focusY) => onUpdateDoc({ ...doc, backgroundImage: { ...doc.backgroundImage!, focusY } }, { key: "background-image" })} min={0} max={1} step={0.01} suffix="" />
              {([['alt', 'Alt text', 500], ['credit', 'Photo credit', 240], ['license', 'License / source notes', 500]] as const).map(([key, label, maxLength]) => <label className="cover-text-input" key={key}><span>{label}</span><input value={doc.backgroundImage?.[key] ?? ""} maxLength={maxLength} onChange={(event) => onUpdateDoc({ ...doc, backgroundImage: { ...doc.backgroundImage!, [key]: event.target.value } }, { key: `background-image:${key}` })} /></label>)}
              <ColorField label="Image tint" value={doc.backgroundImage.tint} onChange={(tint) => onUpdateDoc({ ...doc, backgroundImage: { ...doc.backgroundImage!, tint } }, { key: "background-image" })} />
              <SliderField label="Tint strength" value={doc.backgroundImage.tintStrength} onChange={(tintStrength) => onUpdateDoc({ ...doc, backgroundImage: { ...doc.backgroundImage!, tintStrength } }, { key: "background-image" })} min={0} max={1} step={0.01} suffix="" />
              <button type="button" className="cover-wide-button subtle" onClick={onPickBackgroundImage}><Upload size={13} /> Replace background image</button>
              <button type="button" className="cover-wide-button subtle" onClick={onExtractBackgroundPalette}><Palette size={13} /> Extract background palette</button>
            </>
          ) : (
            <button type="button" className="cover-wide-button" onClick={onPickBackgroundImage}><ImagePlus size={13} /> Choose a background image</button>
          )}
          <button type="button" className="cover-wide-button subtle" onClick={() => onOpenImageLibrary("background")}><Images size={13} /> Browse studio images</button>
          {imageLibrary.length > 0 && <div className="cover-bg-stock-row" role="group" aria-label="Saved background images">
            {imageLibrary.slice(0, 6).map((asset) => <button key={asset.id} type="button" title={`Use ${asset.name} as background`} aria-label={`Use ${asset.name} as background`} onClick={() => onUseBackgroundImage(asset)}><img src={asset.src} alt="" /></button>)}
          </div>}
          <div className="cover-bg-stock-row" role="group" aria-label="Stock backgrounds">
            {Object.entries(COVER_STOCK_PHOTOS).map(([stock, src]) => (
              <button key={stock} type="button" title={`Use ${stock} stock photo as background`} aria-label={`Use ${stock} background`} onClick={() => useStockBackground(src)}>
                <img src={src} alt="" />
              </button>
            ))}
          </div>
          <small className="cover-field-hint">Background images fill the full wrap behind every layer, stay embedded in exports, and still respect the paper fill when set to Fit inside.</small>
        </div>
      </Section>

      <Section title="Document palette" hint="Sampled colours">
        <button type="button" className="cover-wide-button subtle" disabled={extractingViewPalette} onClick={onExtractViewPalette}>
          {extractingViewPalette ? <LoaderCircle size={13} className="cover-tool-busy" /> : <Palette size={13} />}
          {extractingViewPalette ? "Extracting colours…" : "Extract artboard palette"}
        </button>
        {doc.palette.length === 0 ? (
          <p className="cover-inspector-note">Use the eyedropper (<strong>E</strong>) to sample colours from the cover. They collect here for reuse.</p>
        ) : (
          <div className="cover-palette-row">
            {doc.palette.map((color) => (
              <button
                key={color}
                type="button"
                className="cover-palette-swatch"
                style={{ background: color }}
                title={`${color} · Click to set background · Shift-click to remove`}
                aria-label={`Use palette colour ${color}`}
                onClick={(event) => {
                  if (event.shiftKey) onUpdateDoc({ ...doc, palette: doc.palette.filter((entry) => entry !== color) }, { key: `palette-remove:${color}` });
                  else onUpdateDoc({ ...doc, background: coverFill(color) }, { key: `palette-background:${color}` });
                }}
              />
            ))}
          </div>
        )}
        <button type="button" className="cover-wide-button subtle" disabled={!finishColors.length} onClick={() => {
          const palette = mergeCoverPalette(finishColors, doc.palette);
          if (palette.length !== doc.palette.length || palette.some((color, index) => color !== doc.palette[index])) {
            onUpdateDoc({ ...doc, palette }, { key: "palette-add-background" });
          }
        }}><Palette size={13} /> Save background colours</button>
        <div className="cover-brand-palettes">
          <div className="cover-brand-palettes-head"><span className="cover-field-heading">Brand palettes</span><button type="button" className="cover-mini-button" disabled={doc.palette.length === 0} onClick={onSaveBrandPalette}><BookmarkPlus size={11} /> Save current</button></div>
          {brandPalettes.length === 0 ? (
            <p className="cover-inspector-note">{doc.palette.length === 0 ? "Sample or extract a colour first, then save the palette for a series." : "Save this palette to reuse the same colours across a series."}</p>
          ) : (
            <div className="cover-brand-palette-list">
              {brandPalettes.map((palette) => (
                <div className="cover-brand-palette" key={palette.id}>
                  <button type="button" className="cover-brand-palette-apply" onClick={() => onApplyBrandPalette(palette)} title={`Apply ${palette.name}`}>
                    <span className="cover-brand-palette-swatches">{palette.colors.slice(0, 6).map((color) => <i key={color} style={{ background: color }} />)}</span>
                    <span>{palette.name}</span>
                  </button>
                  <button type="button" className="cover-brand-palette-delete" onClick={() => onDeleteBrandPalette(palette.id)} title={`Delete ${palette.name}`} aria-label={`Delete ${palette.name}`}><Trash2 size={10} /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Section>

      <Section title="Print setup" hint="Trim, spine & bleed">
        <label className="cover-select-field full"><span>Trim size</span><select value={book.trim_size} onChange={(event) => onTrimSize(event.target.value)}>{TRIM_SIZES.map((size) => <option key={size.value} value={size.value}>{size.label} — {size.description}</option>)}</select></label>
        <div className="cover-spine-readout">
          <div><span>Spine width</span><strong>{formatDimension(metrics.spineWidth)} in</strong><small>{spineWidthMillimetres(metrics.spineWidth)} mm</small></div>
          <div><span>Full wrap</span><strong>{formatDimension(metrics.fullWidth)} × {formatDimension(metrics.fullHeight)} in</strong><small>with {cover.bleed} in bleed</small></div>
        </div>
        <div className={`cover-page-estimate ${pageEstimate > 0 && pageEstimate !== cover.pageCount ? "is-mismatch" : pageEstimate > 0 ? "is-matched" : ""}`}>
          <div className="cover-page-estimate-reading"><div><span>Cover spine pages</span><strong>{cover.pageCount.toLocaleString()} pages</strong><small>{cover.spineWidthOverride > 0 ? "Custom spine override" : `${COVER_PAPER_STOCKS.find((stock) => stock.id === cover.paperStock)?.label ?? "Paper"} · ${spineWidthMillimetres(metrics.spineWidth)} mm`}</small></div></div>
          {pageEstimate > 0 && <div className="cover-page-estimate-sync estimate" role="status">
            <span className="cover-page-proof-icon" aria-hidden="true"><BookOpen size={12} /></span>
            <div><strong>{pageEstimate === cover.pageCount ? "Matches page map" : "Page map estimate"}</strong><small>{pageEstimate.toLocaleString()} reader-facing {pageEstimate === 1 ? "page" : "pages"} · includes contents, matter & visual blocks</small></div>
            {pageEstimate !== cover.pageCount && <button type="button" className="cover-mini-button" onClick={onEstimatePages}><Sparkles size={12} /> Use estimate</button>}
          </div>}
          {browserPagination && browserPageCount > 0 && <div className="cover-page-estimate-sync browser" role="status">
            <span className="cover-page-proof-icon" aria-hidden="true"><ScanLine size={12} /></span>
            <div><strong>{browserPageCount === cover.pageCount ? "Matches browser proof" : "Browser proof available"}</strong><small>{browserPageCount.toLocaleString()} measured interior {browserPageCount === 1 ? "page" : "pages"} · {browserPagination.includesContents ? "contents included" : "contents excluded"}{browserPagination.includesCover ? " · cover excluded" : ""}</small></div>
            {browserPageCount !== cover.pageCount && <button type="button" className="cover-mini-button" onClick={onUseBrowserPages}><ScanLine size={12} /> Use browser proof</button>}
          </div>}
          {verifiedPagination && verifiedPageCount > 0 && <div className="cover-page-estimate-sync verified" role="status">
            <span className="cover-page-proof-icon" aria-hidden="true"><CheckCircle2 size={12} /></span>
            <div><strong>{verifiedPageCount === cover.pageCount ? "Matches verified PDF" : "Verified PDF page count"}</strong><small>{verifiedPageCount.toLocaleString()} interior {verifiedPageCount === 1 ? "page" : "pages"} · {verifiedPagination.filename}{verifiedPagination.includesCover ? " · cover excluded" : ""}</small></div>
            {verifiedPageCount !== cover.pageCount && <button type="button" className="cover-mini-button" onClick={onUseVerifiedPages}><CheckCircle2 size={12} /> Use verified</button>}
          </div>}
        </div>
        <div className="cover-transform-grid">
          <NumberField label="Pages" value={cover.pageCount} onChange={(pageCount) => onPageCount(Math.min(8000, Math.max(1, Math.round(pageCount))))} step={1} min={1} max={8000} suffix="" />
          <label className="cover-select-field"><span>Paper stock</span><select value={cover.paperStock} onChange={(event) => onPaperStock(event.target.value)}>{COVER_PAPER_STOCKS.map((stock) => <option key={stock.id} value={stock.id}>{stock.label}</option>)}</select></label>
          <NumberField label="Spine" value={cover.spineWidthOverride > 0 ? cover.spineWidthOverride : metrics.spineWidth} onChange={onSpineOverride} step={0.01} min={0} suffix="in" />
          <NumberField label="Bleed" value={cover.bleed} onChange={onBleed} step={0.005} min={0} max={0.5} suffix="in" />
        </div>
        <p className="cover-inspector-note">Spine width is calculated as <strong>pages × paper thickness</strong>. Change the page count when your final pagination changes, or type a custom spine width to override it.</p>
      </Section>

      <Section title="ISBN & barcode" hint="Back cover commerce block">
        <label className="cover-text-input"><span>ISBN</span><input value={cover.isbn} onChange={(event) => onUpdateCover({ isbn: event.target.value }, { key: "isbn" })} placeholder="978-1-234-56789-0" spellCheck={false} /></label>
        <p className={`cover-inspector-note ${validIsbn ? "success" : ""}`}>{validIsbn ? <>Generated EAN-13: <strong>{isbn}</strong>. The barcode is a free layer — drag it anywhere on the back cover.</> : "Paste an ISBN-10 or ISBN-13. We generate a scannable EAN-13 barcode and keep the ISBN digits on the block."}</p>
        <div className="cover-inspector-row">
          <button type="button" className="cover-wide-button" onClick={onUploadBarcode}><Upload size={13} /> Upload barcode image</button>
          {cover.barcodeImage && <button type="button" className="cover-mini-button danger" onClick={onClearBarcode}><Trash2 size={12} /> Clear</button>}
        </div>
        {cover.barcodeImage && <p className="cover-inspector-note success">A custom barcode image replaces the generated EAN-13 in every barcode layer.</p>}
        <label className="cover-text-input"><span>Publisher / imprint</span><input value={cover.publisher} onChange={(event) => onUpdateCover({ publisher: event.target.value }, { key: "publisher" })} placeholder="Your imprint" /></label>
      </Section>

      <Section title="Back cover copy" hint="Blurb & author">
        <label className="cover-text-input"><span>Description override</span><textarea value={cover.backCopy} rows={5} onChange={(event) => onUpdateCover({ backCopy: event.target.value }, { key: "back-copy" })} placeholder={book.description || "Write the back cover blurb. Leave blank to inherit the book description."} /></label>
        <label className="cover-text-input"><span>Author bio</span><textarea value={cover.authorBio} rows={3} onChange={(event) => onUpdateCover({ authorBio: event.target.value }, { key: "author-bio" })} placeholder="A short author biography for the back cover." /></label>
        <button type="button" className="cover-wide-button subtle" onClick={onOpenSettings}><Settings2 size={13} /> Book metadata & settings</button>
      </Section>

      <Section title="Export" hint="Print & digital">
        <label className="cover-toggle-row"><span><strong>Include cover in print &amp; export</strong><small>Adds the full wrap to print, and the front panel to digital exports.</small></span><input type="checkbox" checked={cover.enabled} onChange={(event) => onUpdateCover({ enabled: event.target.checked }, { key: "enabled" })} /></label>
        <div className="cover-toggle-grid">
          <label className="cover-toggle-row"><span>Guides</span><input type="checkbox" checked={doc.showGuides} onChange={(event) => onUpdateDoc({ ...doc, showGuides: event.target.checked }, { key: "guides" })} /></label>
          <label className="cover-toggle-row"><span>Rulers</span><input type="checkbox" checked={doc.showRulers} onChange={(event) => onUpdateDoc({ ...doc, showRulers: event.target.checked }, { key: "rulers" })} /></label>
          <label className="cover-toggle-row"><span>Grid</span><input type="checkbox" checked={doc.showGrid} onChange={(event) => onUpdateDoc({ ...doc, showGrid: event.target.checked }, { key: "grid" })} /></label>
          <label className="cover-toggle-row"><span>Bleed overlay</span><input type="checkbox" checked={doc.showBleed} onChange={(event) => onUpdateDoc({ ...doc, showBleed: event.target.checked }, { key: "bleed-overlay" })} /></label>
        </div>
        <p className="cover-inspector-note">The full wrap uses {formatDimension(metrics.fullWidth)} × {formatDimension(metrics.fullHeight)} in with {cover.bleed} in bleed. Front, back, and spine download separately at trim size.</p>
      </Section>
    </>
  );
}

/* ========================================================================== */

function ShortcutsModal({ onClose }: { onClose: () => void }) {
  const groups = [
    {
      title: "Tools",
      rows: [
        ["V", "Select and move"],
        ["H / Z", "Hand · zoom"],
        ["X", "Eraser · mask brush"],
        ["E", "Eyedropper"],
        ["T", "Add text"],
        ["I", "Import image"],
        ["R / O", "Rectangle / ellipse"],
        ["L / B", "Rule / barcode"],
        ["S / A", "Symbols / artwork"],
        ["?", "This guide"],
      ],
    },
    {
      title: "Layers",
      rows: [
        ["⌘Z / ⇧⌘Z", "Undo / redo"],
        ["⌘C / ⌘V", "Copy / paste layers"],
        ["⌥⌘C / ⌥⌘V", "Copy / paste style"],
        ["⌘D", "Duplicate"],
        ["⌘G / ⇧⌘G", "Group / ungroup"],
        ["⌫", "Delete selection"],
        ["Arrows", "Nudge · Shift for 0.1 in"],
        ["⌘A", "Select all layers"],
      ],
    },
    {
      title: "Canvas",
      rows: [
        ["⌘ scroll", "Zoom the artboard"],
        ["Shift-click", "Multi-select"],
        ["⌥-drag photo", "Reposition inside frame"],
        ["⌥ while moving", "Disable snapping"],
        ["Drag ruler", "Create a guide"],
        ["Double-click text", "Edit copy"],
      ],
    },
    {
      title: "Production",
      rows: [
        ["Clipping mask", "Clip any layer to a shape"],
        ["Brand palettes", "Save colours in Document settings"],
        ["Image library", "Reuse uploads from the Image lab"],
        ["Proof watermark", "Toggle in Download"],
        ["Hardcover", "Choose in the 3D mockup"],
        ["Preflight", "Fix issues in one click"],
      ],
    },
  ];
  return (
    <div className="cover-modal-overlay" role="dialog" aria-modal="true" aria-label="Shortcuts and studio guide" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="cover-shortcuts-modal">
        <div className="cover-template-modal-head">
          <div><span className="books-eyebrow"><Keyboard size={13} /> Studio guide</span><h2>Shortcuts & tools.</h2><p>Everything in the cover studio is reachable from the canvas, the inspector, or a shortcut. Press <strong>?</strong> anytime to reopen this guide.</p></div>
          <button type="button" onClick={onClose} aria-label="Close guide"><X size={18} /></button>
        </div>
        <div className="cover-shortcut-grid">
          {groups.map((group) => (
            <section className="cover-shortcut-group" key={group.title}>
              <h3>{group.title}</h3>
              {group.rows.map(([keys, label]) => (
                <div className="cover-shortcut-row" key={`${group.title}-${keys}-${label}`}><kbd>{keys}</kbd><span>{label}</span></div>
              ))}
            </section>
          ))}
        </div>
        <div className="cover-template-modal-foot"><span>Tip: most inspector sections start collapsed. Open only the tools you need.</span><button type="button" className="cover-primary-button" onClick={onClose}>Got it</button></div>
      </div>
    </div>
  );
}

function TemplateModal({ book, cover, savedTemplates, onApply, onApplySaved, onDeleteSaved, onRenameSaved, onSaveCurrent, onImportTemplate, onExportTemplate, onClose }: TemplateModalProps) {
  const imageLayerSource = cover.doc.layers.find((layer): layer is CoverImageLayer => layer.type === "image" && Boolean(layer.src));
  const previewCover = { ...cover, image: cover.image || imageLayerSource?.src || "" };
  const metrics = coverMetrics(book.trim_size, previewCover);
  const templates = COVER_TEMPLATE_PRESETS.map((preset) => ({ preset, doc: createCoverDocument(preset.id, book, previewCover), metrics }));
  const savedPreviews = savedTemplates.map((template) => ({ template, doc: savedTemplateDocument(template, metrics) }));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [importError, setImportError] = useState("");
  const importRef = useRef<HTMLInputElement>(null);

  const importFile = async (file: File | null) => {
    if (!file) return;
    setImportError("");
    try {
      const template = parseCoverTemplateFile(await file.text());
      if (!template) {
        setImportError("That file isn't a valid Book Studio .bookcover template.");
        return;
      }
      onImportTemplate(template);
    } catch {
      setImportError("The template file couldn't be read.");
    }
  };

  const commitRename = (template: SavedCoverTemplate) => {
    const name = draftName.trim();
    if (name && name !== template.name) onRenameSaved(template.id, name);
    setEditingId(null);
  };

  return (
    <div className="cover-modal-overlay" role="dialog" aria-modal="true" aria-label="Cover templates" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="cover-template-modal">
        <div className="cover-template-modal-head">
          <div><span className="books-eyebrow"><LayoutTemplate size={13} /> Cover templates</span><h2>Start from a complete wrap.</h2><p>Each template includes a designed front, spine, back, blurb zone, and a movable ISBN barcode. Metadata, trim size, and page count stay yours — saved templates reflow to the active book.</p></div>
          <button type="button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="cover-template-grid">
          <div className="cover-template-section-head">
            <div><span className="books-eyebrow"><BookmarkPlus size={12} /> My templates</span><strong>{savedTemplates.length === 0 ? "Build your own library" : `${savedTemplates.length} saved ${savedTemplates.length === 1 ? "design" : "designs"}`}</strong></div>
            <div className="cover-template-section-actions">
              <input ref={importRef} type="file" accept=".bookcover,application/json" className="cover-hidden-input" onChange={(event) => { void importFile(event.target.files?.[0] ?? null); event.target.value = ""; }} />
              <button type="button" className="cover-outline-button small" onClick={() => importRef.current?.click()}><FileUp size={13} /> Import file</button>
              <button type="button" className="cover-outline-button small" onClick={onSaveCurrent}><BookmarkPlus size={13} /> Save current design</button>
            </div>
          </div>
          {importError && <p className="cover-template-import-error" role="alert"><AlertCircle size={12} /> {importError}</p>}
          {savedTemplates.length === 0 ? (
            <div className="cover-template-empty">
              <span><BookmarkPlus size={19} /></span>
              <strong>No saved templates yet</strong>
              <p>Save this wrap to reuse its layers, type, artwork, and token copy across books. Trim size and spine width adapt automatically.</p>
              <div className="cover-template-empty-actions">
                <button type="button" className="cover-outline-button" onClick={onSaveCurrent}><BookmarkPlus size={13} /> Save this cover</button>
                <button type="button" className="cover-outline-button" onClick={() => importRef.current?.click()}><FileUp size={13} /> Import .bookcover</button>
              </div>
            </div>
          ) : savedPreviews.map(({ template, doc }) => {
            const scale = 240 / (metrics.fullWidth * 96);
            const palette = template.doc.palette;
            return (
              <article className="cover-template-card saved" key={template.id}>
                <div className="cover-template-preview" style={{ height: metrics.fullHeight * 96 * scale }}>
                  <div style={{ transform: `scale(${scale})`, transformOrigin: "0 0", width: metrics.fullWidth * 96, height: metrics.fullHeight * 96 }} dangerouslySetInnerHTML={{ __html: coverDocMarkup(book, { ...previewCover, doc }, "wrap", { instanceId: `saved-${template.id}` }) }} />
                </div>
                <div className="cover-template-card-body">
                  <div className="cover-template-card-title">
                    <span style={{ background: palette[0] || "#d8c7ae" }} />
                    <span style={{ background: palette[2] || template.doc.background.color || "#a56b3e" }} />
                    {editingId === template.id ? (
                      <input
                        className="cover-template-rename"
                        value={draftName}
                        autoFocus
                        maxLength={60}
                        aria-label="Template name"
                        onChange={(event) => setDraftName(event.target.value)}
                        onBlur={() => commitRename(template)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") { event.preventDefault(); commitRename(template); }
                          if (event.key === "Escape") setEditingId(null);
                        }}
                      />
                    ) : (
                      <strong>{template.name}</strong>
                    )}
                    <em>Saved</em>
                  </div>
                  <p>{doc.layers.length} layers{doc.groups.length > 0 ? ` · ${doc.groups.length} groups` : ""} · updated {new Date(template.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</p>
                  <div className="cover-template-card-actions">
                    <button type="button" className="cover-primary-button small" onClick={() => onApplySaved(template)}><Check size={13} /> Use template</button>
                    <button type="button" className="cover-icon-button" title={`Rename ${template.name}`} aria-label={`Rename ${template.name}`} onClick={() => { setEditingId(template.id); setDraftName(template.name); }}><Pencil size={13} /></button>
                    <button type="button" className="cover-icon-button" title={`Export ${template.name} as a .bookcover file`} aria-label={`Export ${template.name}`} onClick={() => onExportTemplate(template)}><FileJson size={13} /></button>
                    <button type="button" className="cover-icon-button danger" title={`Delete ${template.name}`} aria-label={`Delete ${template.name}`} onClick={() => { if (window.confirm(`Delete template “${template.name}”?`)) onDeleteSaved(template.id); }}><Trash2 size={13} /></button>
                  </div>
                </div>
              </article>
            );
          })}

          <div className="cover-template-section-head">
            <div><span className="books-eyebrow"><LayoutTemplate size={12} /> Studio templates</span><strong>{COVER_TEMPLATE_PRESETS.length} complete starting points</strong></div>
          </div>
          {templates.map(({ preset, doc }) => {
            const scale = 240 / (metrics.fullWidth * 96);
            return (
              <article className="cover-template-card" key={preset.id}>
                <div className="cover-template-preview" style={{ height: metrics.fullHeight * 96 * scale }}>
                  <div style={{ transform: `scale(${scale})`, transformOrigin: "0 0", width: metrics.fullWidth * 96, height: metrics.fullHeight * 96 }} dangerouslySetInnerHTML={{ __html: coverDocMarkup(book, { ...previewCover, doc }, "wrap", { instanceId: `template-${preset.id}` }) }} />
                </div>
                <div className="cover-template-card-body">
                  <div className="cover-template-card-title"><span style={{ background: preset.palette[0] }} /><span style={{ background: preset.palette[2] }} /><strong>{preset.label}</strong><em>{preset.mood}</em></div>
                  <p>{preset.description}</p>
                  <button type="button" className="cover-primary-button small" onClick={() => onApply(preset.id)}><Check size={13} /> Use template</button>
                </div>
              </article>
            );
          })}
          <article className="cover-template-card blank">
            <div className="cover-template-preview blank-canvas" style={{ height: 174 }}>
              <span><Plus size={20} /></span>
              <strong>Blank wrap</strong>
              <small>{formatDimension(metrics.fullWidth)} × {formatDimension(metrics.fullHeight)} in</small>
            </div>
            <div className="cover-template-card-body">
              <div className="cover-template-card-title"><strong>Blank canvas</strong><em>Custom</em></div>
              <p>Start with a clean paper surface and build every layer yourself.</p>
              <button type="button" className="cover-outline-button" onClick={() => onApply("blank")}><Plus size={13} /> Start blank</button>
            </div>
          </article>
        </div>
        <div className="cover-template-modal-foot"><span>Tip: all templates use <strong>{`{{title}}`}</strong>, <strong>{`{{author}}`}</strong> and <strong>{`{{backCopy}}`}</strong> tokens so copy stays connected to the manuscript.</span><button type="button" className="cover-outline-button" onClick={onClose}>Cancel</button></div>
      </div>
    </div>
  );
}

function SaveTemplateModal({ book, cover, onSave, onExportFile, onClose }: { book: Book; cover: BookCoverDesign; onSave: (name: string) => boolean; onExportFile: (name: string) => Promise<boolean>; onClose: () => void }) {
  const [name, setName] = useState(() => `${book.title?.trim() || "Untitled"} cover`);
  const metrics = coverMetrics(book.trim_size, cover);
  const scale = 240 / (metrics.fullWidth * 96);
  const trimmed = name.trim();
  const save = () => { if (trimmed) onSave(trimmed); };
  return (
    <div className="cover-modal-overlay" role="dialog" aria-modal="true" aria-label="Save cover template" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="cover-template-modal cover-save-template-modal">
        <div className="cover-template-modal-head">
          <div><span className="books-eyebrow"><BookmarkPlus size={13} /> Save template</span><h2>Reuse this wrap.</h2><p>Keep every layer, group, guide, effect, and token. The template will adapt its layout when you use it on a book with a different trim size or spine.</p></div>
          <button type="button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="cover-save-template-body">
          <div className="cover-save-template-preview" style={{ height: metrics.fullHeight * 96 * scale }}>
            <div style={{ transform: `scale(${scale})`, transformOrigin: "0 0", width: metrics.fullWidth * 96, height: metrics.fullHeight * 96 }} dangerouslySetInnerHTML={{ __html: coverDocMarkup(book, cover, "wrap", { instanceId: "save-template-preview" }) }} />
          </div>
          <div className="cover-save-template-form">
            <label className="cover-save-template-name"><span>Template name</span><input value={name} maxLength={60} autoFocus onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); save(); } }} /></label>
            <div className="cover-save-template-meta">
              <span><strong>{cover.doc.layers.length}</strong> layers</span>
              {cover.doc.groups.length > 0 && <span><strong>{cover.doc.groups.length}</strong> groups</span>}
              <span><strong>{formatDimension(metrics.fullWidth)} × {formatDimension(metrics.fullHeight)}</strong> in wrap</span>
              <span><strong>{formatDimension(metrics.spineWidth)}</strong> in spine</span>
            </div>
            <p className="cover-save-template-note"><Feather size={13} /><span>Text that uses <strong>{`{{title}}`}</strong>, <strong>{`{{author}}`}</strong>, or <strong>{`{{backCopy}}`}</strong> stays linked to each book when the template is applied. Literal copy is preserved exactly.</span></p>
            <div className="cover-save-template-actions">
              <button type="button" className="cover-outline-button" onClick={onClose}>Cancel</button>
              <button type="button" className="cover-outline-button" disabled={!trimmed} onClick={() => { void onExportFile(trimmed).then((ok) => { if (ok) onClose(); }); }}><FileJson size={13} /> Export .bookcover</button>
              <button type="button" className="cover-primary-button" disabled={!trimmed} onClick={save}><BookmarkPlus size={13} /> Save template</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

