import { zipSync } from "fflate";
import type { Book } from "./types";
import type { BookCoverDesign } from "./bookLayout";
import { coverLayerVisible, COVER_PAPER_STOCKS, coverExportFilename, coverMetrics, renderCoverCanvas, saveCoverBlob, spineWidthMillimetres } from "./bookCoverDoc";
import { buildCoverPdfFile } from "./bookCoverPdf";
import { coverMockupFilename, renderCoverMockup, type CoverMockupFormat } from "./bookCoverMockup";
import { coverPreflight, coverPreflightSummary, type CoverPreflightOptions } from "./bookCoverPreflight";
import { inspectCoverPdfProof, type CoverPdfProof } from "./bookPdfProof";

export interface CoverPackageOptions {
  dpi?: number;
  pdfx?: boolean;
  mockup?: boolean;
  mockupFormat?: CoverMockupFormat;
}

export interface CoverPackageFile {
  name: string;
  bytes: Uint8Array;
}

export interface CoverPackagePdfProof extends CoverPdfProof {
  filename: string;
}

export function coverPdfProofText(proof: CoverPackagePdfProof | null) {
  if (!proof) {
    return [
      "PDF PROOF",
      "  Status            FAILED",
      "  The generated cover PDF did not pass its structural checks.",
      "  Package creation should be stopped and the PDF builder reviewed.",
      "",
      "LIMIT",
      "  This is a structural self-check, not a print-shop PDF/X preflight.",
    ].join("\n");
  }
  return [
    "PDF PROOF",
    "  Status            VERIFIED",
    `  File              ${proof.filename}`,
    `  Format            PDF-${proof.version}${proof.expectedPdfx ? " / PDF/X-4" : ""}`,
    `  Pages             ${proof.pageCount}`,
    `  Size              ${proof.bytes.toLocaleString()} bytes`,
    `  MediaBox          ${proof.hasMediaBox ? "present" : "missing"}`,
    proof.expectedPdfx
      ? `  PDF/X geometry    ${proof.hasTrimBox && proof.hasBleedBox && proof.hasArtBox ? "trim · bleed · art boxes present" : "incomplete"}`
      : "  PDF/X geometry    not requested",
    proof.expectedPdfx
      ? `  Output intent     ${proof.hasOutputIntent && proof.hasPdfxInfo && proof.hasPdfxXmp ? "sRGB + markers present" : "incomplete"}`
      : "  Output intent     not requested",
    "",
    "LIMIT",
    "  This is a structural self-check, not a print-shop PDF/X preflight.",
    "  Open the PDF in the printer's preflight tool before production.",
  ].join("\n");
}

export function coverSpecsText(book: Book, cover: BookCoverDesign, options: Pick<CoverPackageOptions, "dpi" | "pdfx"> & { marks?: boolean; pdfProof?: CoverPackagePdfProof | null } = {}) {
  const metrics = coverMetrics(book.trim_size, cover);
  const stock = COVER_PAPER_STOCKS.find((item) => item.id === cover.paperStock)?.label ?? "Book paper";
  const preflight = cover.doc ? coverPreflightSummary(coverPreflight(book, cover, options)) : { errors: 0, warnings: 0, passes: 0, infos: 0, total: 0 };
  return [
    book.title || "Untitled",
    book.author || "Unknown author",
    "",
    "PRINT SPECIFICATION",
    `Trim size          ${metrics.trimWidth} x ${metrics.trimHeight} in`,
    `Spine width        ${metrics.spineWidth} in (${spineWidthMillimetres(metrics.spineWidth)} mm)`,
    `Page count         ${cover.pageCount.toLocaleString()} pages`,
    `Paper stock        ${stock}`,
    `Bleed              ${cover.bleed} in`,
    `Full wrap          ${metrics.fullWidth} x ${metrics.fullHeight} in`,
    `ISBN               ${cover.isbn || "Not supplied"}`,
    `Publisher          ${cover.publisher || "Not supplied"}`,
    "",
    "COLOUR & PDF",
    options.pdfx ? "PDF/X-4           sRGB output intent, flattened image, trim/bleed boxes" : "Standard PDF      sRGB JPEG, trim/bleed geometry",
    "",
    "PDF PROOF",
    options.pdfProof
      ? `  Verified           ${options.pdfProof.pageCount} page · ${options.pdfProof.bytes.toLocaleString()} bytes`
      : "  Generated during production-package creation; no proof supplied here.",
    "  Structural check   PDF header and generated page object",
    "  Full validation    Use the printer's PDF/X preflight tool before production.",
    "",
    "PREFLIGHT",
    `  ${preflight.errors} errors · ${preflight.warnings} warnings · ${preflight.passes} passed · ${preflight.infos} notes`,
    "  Full findings are included in preflight.txt.",
    "",
    "FILES",
    "  cover/*-full-wrap-print.pdf   Full wrap with crop marks, fold marks, colour bar and slug",
    "  cover/*-front.png            Front cover at trim size",
    "  cover/*-back.png             Back cover at trim size",
    "  cover/*-spine.png            Spine at trim size",
    "  cover/*-mockup-*.png         Presentation mockup",
    "  cover/*-preflight.txt        Print preflight findings",
    "  cover/*-image-credits.txt    Image credits and source notes",
    "",
    "NOTES",
    "  Open the PDF in a print-shop preflight tool before production.",
    "  The wrap already includes bleed. Crop marks sit outside the trim box.",
    `  Generated ${new Date().toISOString().slice(0, 10)} by NoteMe Cover Studio.`,
  ].join("\n");
}

/** Editable source notes accompany the production handoff without painting over artwork. */
export function coverImageCreditsText(book: Book, cover: BookCoverDesign) {
  const lines = [`${book.title || "Untitled"} — image credits`, ""];
  const background = cover.doc?.backgroundImage;
  if (background?.src) {
    lines.push("Wrap background", `  Credit: ${background.credit || "Not supplied"}`, `  License / source: ${background.license || "Not supplied"}`, "");
  }
  for (const layer of cover.doc?.layers ?? []) {
    if (layer.type !== "image" || !coverLayerVisible(cover.doc, layer)) continue;
    lines.push(`${layer.name} (${layer.panel})`, `  Credit: ${layer.credit || "Not supplied"}`, `  License / source: ${layer.license || "Not supplied"}`, "");
  }
  if (lines.length === 2) lines.push("No image sources in this cover.");
  return lines.join("\n");
}

export function coverPreflightText(book: Book, cover: BookCoverDesign, options: CoverPreflightOptions = {}) {
  const checks = cover.doc ? coverPreflight(book, cover, options) : [];
  const summary = coverPreflightSummary(checks);
  const order: Record<string, number> = { error: 0, warning: 1, info: 2, pass: 3 };
  const lines = [
    `${book.title || "Untitled"} — print preflight`,
    ...(book.author ? [`Author: ${book.author}`] : []),
    `Generated: ${new Date().toISOString()}`,
    "",
    `Errors: ${summary.errors}   Warnings: ${summary.warnings}   Passed: ${summary.passes}   Notes: ${summary.infos}`,
    "",
  ];
  for (const check of [...checks].sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9))) {
    lines.push(`[${check.severity.toUpperCase()}] ${check.label}`);
    lines.push(`  ${check.detail}`);
  }
  return lines.join("\n");
}

export function buildCoverPackageZip(files: CoverPackageFile[]): Uint8Array {
  const entries: Record<string, Uint8Array> = {};
  for (const file of files) entries[`cover/${file.name}`] = file.bytes;
  return zipSync(entries, { level: 6 });
}

async function canvasPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("A cover image could not be generated.");
  return new Uint8Array(await blob.arrayBuffer());
}

export async function createCoverPackage(book: Book, cover: BookCoverDesign, options: CoverPackageOptions = {}) {
  const dpi = Math.min(450, Math.max(72, Math.round(options.dpi ?? 300)));
  const panels = await Promise.all((["front", "back", "spine"] as const).map(async (target) => {
    const canvas = await renderCoverCanvas(book, cover, target, { dpi });
    return { target, bytes: await canvasPng(canvas) };
  }));
  const pdf = await buildCoverPdfFile(book, cover, { dpi, marks: true, pdfx: options.pdfx });
  const pdfProof = inspectCoverPdfProof(pdf.bytes, { pdfx: options.pdfx });
  if (!pdfProof || !pdfProof.valid) {
    const detail = pdfProof?.issues.join("; ") || "the file is not a readable PDF";
    throw new Error(`The generated cover PDF failed its structural proof: ${detail}.`);
  }
  const packagePdfProof: CoverPackagePdfProof = { ...pdfProof, filename: pdf.filename };
  const files: CoverPackageFile[] = panels.map((panel) => ({
    name: coverExportFilename(book, panel.target, "png"),
    bytes: panel.bytes,
  }));
  files.push({ name: pdf.filename, bytes: pdf.bytes });
  if (options.mockup !== false) {
    const canvas = await renderCoverMockup(book, cover, { width: 1600, height: 1600, background: "studio", format: options.mockupFormat });
    files.push({ name: coverMockupFilename(book, { width: 1600, height: 1600, background: "studio", format: options.mockupFormat }), bytes: await canvasPng(canvas) });
  }
  files.push({ name: coverExportFilename(book, "wrap", "txt").replace(/-full-wrap\.txt$/, "-specs.txt"), bytes: new TextEncoder().encode(coverSpecsText(book, cover, { ...options, pdfProof: packagePdfProof })) });
  files.push({ name: coverExportFilename(book, "wrap", "txt").replace(/-full-wrap\.txt$/, "-pdf-proof.txt"), bytes: new TextEncoder().encode(coverPdfProofText(packagePdfProof)) });
  files.push({ name: coverExportFilename(book, "wrap", "txt").replace(/-full-wrap\.txt$/, "-preflight.txt"), bytes: new TextEncoder().encode(coverPreflightText(book, cover, options)) });
  files.push({ name: coverExportFilename(book, "wrap", "txt").replace(/-full-wrap\.txt$/, "-image-credits.txt"), bytes: new TextEncoder().encode(coverImageCreditsText(book, cover)) });
  const filename = coverExportFilename(book, "wrap", "zip").replace(/-full-wrap\.zip$/, "-production-package.zip");
  return { filename, bytes: buildCoverPackageZip(files), files: files.map((file) => file.name) };
}

export async function downloadCoverPackage(book: Book, cover: BookCoverDesign, options: CoverPackageOptions = {}) {
  const pkg = await createCoverPackage(book, cover, options);
  return saveCoverBlob(new Blob([pkg.bytes], { type: "application/zip" }), pkg.filename);
}
