import { PDFDocument, degrees, rgb, StandardFonts } from 'pdf-lib';
import JSZip from 'jszip';

export interface PdfFileItem {
  id: string;
  name: string;
  size: number;
  data: Uint8Array;
  pageCount?: number;
}

export interface PageAction {
  id: string;
  pageNumber: number; // 1-based index for UI
  originalIndex: number; // 0-based index
  rotateAngle: number; // 0, 90, 180, 270
  isDeleted: boolean;
  thumbnailUrl?: string;
  sourceType?: 'pdf' | 'image' | 'blank';
  imageData?: Uint8Array;
  imageMimeType?: 'image/jpeg' | 'image/png';
  blankSize?: [number, number];
}

export interface SplitRange {
  id: string;
  start: number;
  end: number;
  name?: string;
}

export interface WatermarkOptions {
  text: string;
  opacity: number; // 0.05 to 1.0
  fontSize?: number;
  angle?: number; // default 45 degrees
  colorRgb?: [number, number, number]; // default [0.5, 0.5, 0.5]
}

export type TargetPaperSize = 'a4' | 'letter' | 'f4' | 'original';

export interface MergePdfOptions {
  paperSize?: TargetPaperSize; // default 'a4'
  orientation?: 'auto' | 'portrait' | 'landscape'; // default 'auto'
  margin?: number; // default 0 points (borderless)
}

export type PageNumberPosition =
  | 'bottom-center'
  | 'bottom-right'
  | 'bottom-left'
  | 'top-center'
  | 'top-right'
  | 'top-left';

export interface PageNumberOptions {
  position?: PageNumberPosition;
  formatTemplate?: string; // e.g. "Page {n} of {total}", "{n}", "- {n} -", "Halaman {n} dari {total}"
  fontSize?: number;
  skipCover?: boolean;
  startNumber?: number;
  marginOffset?: number; // in points
}

/**
 * Gets the total number of pages in a PDF document.
 */
export async function getPdfPageCount(pdfData: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(pdfData, { ignoreEncryption: true });
  return doc.getPageCount();
}

/**
 * Merges multiple PDF Uint8Array buffers into a single unified PDF document.
 * Supports CamScanner-style paper standardization (A4, Letter, F4) with auto-scaling and centering.
 */
export async function mergePdfs(
  pdfList: Array<{ data: Uint8Array; name: string }>,
  options: MergePdfOptions = { paperSize: 'a4', orientation: 'auto', margin: 0 }
): Promise<Uint8Array> {
  if (pdfList.length === 0) {
    throw new Error('No PDF files provided to merge.');
  }

  const mergedDoc = await PDFDocument.create();
  const paperSize = options.paperSize ?? 'a4';
  const margin = options.margin ?? 0;
  const orientationMode = options.orientation ?? 'auto';

  // Standard dimensions in PDF points (1 inch = 72 pt)
  const standardSizes: Record<string, [number, number]> = {
    a4: [595.28, 841.89], // 210 x 297 mm
    letter: [612.0, 792.0], // 8.5 x 11 in
    f4: [595.28, 935.43], // 215 x 330 mm (Folio)
  };

  for (const item of pdfList) {
    const srcDoc = await PDFDocument.load(item.data, { ignoreEncryption: true });
    const pageCount = srcDoc.getPageCount();

    if (paperSize === 'original') {
      // Direct as-is page copy
      const pageIndices = srcDoc.getPageIndices();
      const copiedPages = await mergedDoc.copyPages(srcDoc, pageIndices);
      for (const page of copiedPages) {
        mergedDoc.addPage(page);
      }
    } else {
      // CamScanner-style Unified Paper Standardization
      const [baseWidth, baseHeight] = standardSizes[paperSize] || standardSizes.a4;

      for (let i = 0; i < pageCount; i++) {
        const srcPage = srcDoc.getPage(i);
        const { width: origWidth, height: origHeight } = srcPage.getSize();
        const rotationAngle = (srcPage.getRotation().angle || 0) % 360;

        // Embed the page as an XObject
        const embeddedPage = await mergedDoc.embedPage(srcPage);

        // Determine if page should be portrait or landscape
        let isLandscape = false;
        if (orientationMode === 'landscape') {
          isLandscape = true;
        } else if (orientationMode === 'portrait') {
          isLandscape = false;
        } else {
          // Auto: match source page aspect ratio
          const effectiveWidth = rotationAngle === 90 || rotationAngle === 270 ? origHeight : origWidth;
          const effectiveHeight = rotationAngle === 90 || rotationAngle === 270 ? origWidth : origHeight;
          isLandscape = effectiveWidth > effectiveHeight;
        }

        const targetWidth = isLandscape ? Math.max(baseWidth, baseHeight) : Math.min(baseWidth, baseHeight);
        const targetHeight = isLandscape ? Math.min(baseWidth, baseHeight) : Math.max(baseWidth, baseHeight);

        // Calculate printable area after margins
        const printableWidth = targetWidth - margin * 2;
        const printableHeight = targetHeight - margin * 2;

        // Calculate proportional scale to fit cleanly inside printable area
        const scaleX = printableWidth / origWidth;
        const scaleY = printableHeight / origHeight;
        const scale = Math.min(scaleX, scaleY);

        const scaledWidth = origWidth * scale;
        const scaledHeight = origHeight * scale;

        // Center on target page
        const posX = margin + (printableWidth - scaledWidth) / 2;
        const posY = margin + (printableHeight - scaledHeight) / 2;

        const newPage = mergedDoc.addPage([targetWidth, targetHeight]);
        newPage.drawPage(embeddedPage, {
          x: posX,
          y: posY,
          xScale: scale,
          yScale: scale,
        });
      }
    }
  }

  return await mergedDoc.save();
}

export interface SplitPageFile {
  pageNumber: number;
  bytes: Uint8Array;
  filename: string;
}

export interface SplitSinglePagesResult {
  pages: SplitPageFile[];
  zipBlob: Blob;
  zipFilename: string;
  isSinglePage: boolean;
}

/**
 * Splits a PDF into individual single-page documents and packages them in a ZIP, while exposing individual files.
 */
export async function splitPdfIntoSinglePages(
  pdfData: Uint8Array,
  baseName = 'document'
): Promise<SplitSinglePagesResult> {
  const srcDoc = await PDFDocument.load(pdfData, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const zip = new JSZip();
  const cleanBase = baseName.replace(/\.pdf$/i, '');
  const pages: SplitPageFile[] = [];

  for (let i = 0; i < totalPages; i++) {
    const singleDoc = await PDFDocument.create();
    const [copiedPage] = await singleDoc.copyPages(srcDoc, [i]);
    singleDoc.addPage(copiedPage);

    const bytes = await singleDoc.save();
    const padIndex = String(i + 1).padStart(String(totalPages).length, '0');
    const filename = totalPages === 1 ? `${cleanBase}_page_1.pdf` : `${cleanBase}_page_${padIndex}.pdf`;

    pages.push({
      pageNumber: i + 1,
      bytes,
      filename,
    });
    zip.file(filename, bytes);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return {
    pages,
    zipBlob,
    zipFilename: `${cleanBase}_single_pages.zip`,
    isSinglePage: totalPages === 1,
  };
}

export interface SplitRangeFile {
  range: string;
  bytes: Uint8Array;
  filename: string;
}

export interface SplitRangesResult {
  ranges: SplitRangeFile[];
  zipBlob: Blob;
  zipFilename: string;
  isSingleRange: boolean;
}

/**
 * Splits a PDF by custom user-defined page ranges.
 */
export async function splitPdfByRanges(
  pdfData: Uint8Array,
  ranges: string[], // e.g. ['1-3', '4-5', '6']
  baseName = 'document'
): Promise<SplitRangesResult> {
  const srcDoc = await PDFDocument.load(pdfData, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const zip = new JSZip();
  const cleanBase = baseName.replace(/\.pdf$/i, '');
  const rangeFiles: SplitRangeFile[] = [];

  for (const rangeStr of ranges) {
    const trimmed = rangeStr.trim();
    if (!trimmed) continue;

    let start = 1;
    let end = 1;

    if (trimmed.includes('-')) {
      const parts = trimmed.split('-').map((s) => parseInt(s.trim(), 10));
      start = isNaN(parts[0]) ? 1 : Math.max(1, parts[0]);
      end = isNaN(parts[1]) ? totalPages : Math.min(totalPages, parts[1]);
    } else {
      const single = parseInt(trimmed, 10);
      if (isNaN(single)) continue;
      start = Math.max(1, single);
      end = Math.min(totalPages, single);
    }

    if (start > end) {
      const temp = start;
      start = end;
      end = temp;
    }

    const indicesToCopy: number[] = [];
    for (let p = start; p <= end; p++) {
      indicesToCopy.push(p - 1);
    }

    if (indicesToCopy.length === 0) continue;

    const rangeDoc = await PDFDocument.create();
    const copiedPages = await rangeDoc.copyPages(srcDoc, indicesToCopy);
    for (const page of copiedPages) {
      rangeDoc.addPage(page);
    }

    const bytes = await rangeDoc.save();
    const filename = `${cleanBase}_p${start}-${end}.pdf`;
    rangeFiles.push({
      range: `${start}-${end}`,
      bytes,
      filename,
    });
    zip.file(filename, bytes);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return {
    ranges: rangeFiles,
    zipBlob,
    zipFilename: `${cleanBase}_ranges.zip`,
    isSingleRange: rangeFiles.length === 1,
  };
}

/**
 * Extracts specific pages from a PDF into a single new PDF document.
 */
export async function extractSpecificPages(
  pdfData: Uint8Array,
  pageNumbers: number[]
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(pdfData, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();

  const validIndices = pageNumbers
    .filter((p) => p >= 1 && p <= totalPages)
    .map((p) => p - 1);

  if (validIndices.length === 0) {
    throw new Error('No valid page numbers selected for extraction.');
  }

  const outDoc = await PDFDocument.create();
  const copiedPages = await outDoc.copyPages(srcDoc, validIndices);
  for (const page of copiedPages) {
    outDoc.addPage(page);
  }

  return await outDoc.save();
}

async function appendPageActionToDoc(
  outDoc: PDFDocument,
  srcDoc: PDFDocument,
  action: PageAction
): Promise<void> {
  if (action.sourceType === 'blank') {
    const [width, height] = action.blankSize ?? [595.28, 841.89]; // Default A4
    const page = outDoc.addPage([width, height]);
    if (action.rotateAngle) {
      page.setRotation(degrees(action.rotateAngle % 360));
    }
    return;
  }

  if (action.sourceType === 'image' && action.imageData && action.imageMimeType) {
    const image = action.imageMimeType === 'image/png'
      ? await outDoc.embedPng(action.imageData)
      : await outDoc.embedJpg(action.imageData);
    const { width, height } = image.scale(1);
    const page = outDoc.addPage([width, height]);
    page.drawImage(image, { x: 0, y: 0, width, height });
    if (action.rotateAngle) {
      page.setRotation(degrees(action.rotateAngle % 360));
    }
    return;
  }

  const [copiedPage] = await outDoc.copyPages(srcDoc, [action.originalIndex]);
  const currentRotation = copiedPage.getRotation().angle;
  const additionalRotation = (action.rotateAngle || 0) % 360;
  copiedPage.setRotation(degrees((currentRotation + additionalRotation) % 360));
  outDoc.addPage(copiedPage);
}

/**
 * Reorders, rotates, and deletes pages in a PDF document based on page actions.
 */
export async function organizePdf(
  pdfData: Uint8Array,
  pageActions: PageAction[]
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(pdfData, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();

  const activePages = pageActions.filter((p) => !p.isDeleted);
  if (activePages.length === 0) {
    throw new Error('Cannot save PDF with all pages deleted.');
  }

  for (const action of activePages) {
    await appendPageActionToDoc(outDoc, srcDoc, action);
  }

  return await outDoc.save();
}

export interface FragmentFile {
  id: string;
  label: string;
  pageRangeLabel: string;
  pageCount: number;
  bytes: Uint8Array;
  filename: string;
}

/**
 * Parses a comma-separated range string (e.g. "1-3, 4-5, 7") into 1-based page index groups.
 */
export function parsePageRanges(input: string, maxPages: number): number[][] {
  if (maxPages <= 0) return [];
  const groups: number[][] = [];
  const tokens = input.split(',').map((t) => t.trim()).filter(Boolean);

  for (const token of tokens) {
    if (token.includes('-')) {
      const [rawStart, rawEnd] = token.split('-').map((s) => parseInt(s.trim(), 10));
      let start = isNaN(rawStart) ? 1 : Math.max(1, Math.min(maxPages, rawStart));
      let end = isNaN(rawEnd) ? maxPages : Math.max(1, Math.min(maxPages, rawEnd));
      if (start > end) [start, end] = [end, start];
      const pages: number[] = [];
      for (let p = start; p <= end; p++) pages.push(p);
      if (pages.length > 0) groups.push(pages);
    } else {
      const pageNum = parseInt(token, 10);
      if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= maxPages) {
        groups.push([pageNum]);
      }
    }
  }

  return groups;
}

/**
 * Fragments an organized list of PageActions into multiple independent PDF files.
 */
export async function fragmentPdfByGroups(
  pdfData: Uint8Array,
  groups: Array<{ label: string; pageRangeLabel: string; pages: PageAction[]; suffix: string }>,
  baseName = 'document'
): Promise<FragmentFile[]> {
  const srcDoc = await PDFDocument.load(pdfData, { ignoreEncryption: true });
  const cleanBase = baseName.replace(/\.pdf$/i, '');
  const results: FragmentFile[] = [];

  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    if (group.pages.length === 0) continue;

    const outDoc = await PDFDocument.create();
    for (const action of group.pages) {
      await appendPageActionToDoc(outDoc, srcDoc, action);
    }

    const bytes = await outDoc.save();
    results.push({
      id: `frag-${i + 1}-${Date.now()}`,
      label: group.label,
      pageRangeLabel: group.pageRangeLabel,
      pageCount: group.pages.length,
      bytes,
      filename: `${cleanBase}_${group.suffix}.pdf`,
    });
  }

  return results;
}

/**
 * Packages multiple FragmentFiles into a ZIP Blob if the user optionally requests an archive.
 */
export async function createZipFromFragments(fragments: FragmentFile[]): Promise<Blob> {
  const zip = new JSZip();
  for (const frag of fragments) {
    zip.file(frag.filename, frag.bytes);
  }
  return await zip.generateAsync({ type: 'blob' });
}

/**
 * Adds customizable watermark text diagonally to every page of a PDF document.
 */
export async function watermarkPdf(
  pdfData: Uint8Array,
  options: WatermarkOptions
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfData, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();
  const fontSize = options.fontSize || 42;
  const opacity = Math.max(0.01, Math.min(1.0, options.opacity));
  const angle = options.angle ?? 45;
  const [cr, cg, cb] = options.colorRgb || [0.4, 0.4, 0.4];

  for (const page of pages) {
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(options.text, fontSize);
    const textHeight = font.heightAtSize(fontSize);

    // Center coordinates
    const centerX = width / 2;
    const centerY = height / 2;

    page.drawText(options.text, {
      x: centerX - textWidth / 2,
      y: centerY - textHeight / 2,
      size: fontSize,
      font: font,
      color: rgb(cr, cg, cb),
      opacity: opacity,
      rotate: degrees(angle),
    });
  }

  return await doc.save();
}

/**
 * Adds page numbers to a PDF document with flexible positions, formats, and margin offsets.
 */
export async function addPageNumbersToPdf(
  pdfData: Uint8Array,
  options: PageNumberOptions = {}
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfData, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const totalPages = pages.length;

  const position = options.position || 'bottom-center';
  const template = options.formatTemplate || 'Page {n} of {total}';
  const fontSize = options.fontSize || 10;
  const skipCover = options.skipCover ?? false;
  const startNumber = options.startNumber || 1;
  const marginOffset = options.marginOffset || 25;

  const effectiveTotal = skipCover ? Math.max(1, totalPages - 1) : totalPages;

  for (let i = 0; i < totalPages; i++) {
    if (skipCover && i === 0) continue;

    const page = pages[i];
    const { width, height } = page.getSize();

    const currentNumber = (skipCover ? i - 1 : i) + startNumber;
    const text = template
      .replace(/\{n\}/g, String(currentNumber))
      .replace(/\{total\}/g, String(effectiveTotal));

    const textWidth = font.widthOfTextAtSize(text, fontSize);
    const textHeight = font.heightAtSize(fontSize);

    let x = marginOffset;
    let y = marginOffset;

    switch (position) {
      case 'bottom-left':
        x = marginOffset;
        y = marginOffset;
        break;
      case 'bottom-center':
        x = (width - textWidth) / 2;
        y = marginOffset;
        break;
      case 'bottom-right':
        x = width - marginOffset - textWidth;
        y = marginOffset;
        break;
      case 'top-left':
        x = marginOffset;
        y = height - marginOffset - textHeight;
        break;
      case 'top-center':
        x = (width - textWidth) / 2;
        y = height - marginOffset - textHeight;
        break;
      case 'top-right':
        x = width - marginOffset - textWidth;
        y = height - marginOffset - textHeight;
        break;
    }

    page.drawText(text, {
      x,
      y,
      size: fontSize,
      font,
      color: rgb(0.2, 0.2, 0.2),
    });
  }

  return await doc.save();
}
