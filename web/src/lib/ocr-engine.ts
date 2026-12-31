import { createWorker, Worker } from 'tesseract.js';

export interface OcrProgress {
  status: string;
  progress: number; // 0..100
}

export interface OcrResult {
  text: string;
  confidence: number;
}

let workerPromise: Promise<Worker> | null = null;
let activeProgressCallback: ((info: OcrProgress) => void) | null = null;

async function getOcrWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = createWorker(['ind', 'eng'], 1, {
      logger: (message) => {
        if (!activeProgressCallback) return;
        const pct = typeof message.progress === 'number'
          ? Math.round(message.progress * 100)
          : 0;
        activeProgressCallback({
          status: message.status || 'processing',
          progress: pct,
        });
      },
    }).catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

/**
 * Lightweight, non-destructive image preparation for Tesseract LSTM:
 * - Composites onto white background (prevents transparent PNGs from breaking OCR).
 * - Upscales small images/screenshots (2x) with high-quality smoothing so thin strokes
 *   like the tail of 'Q' vs 'G' aren't lost at low pixel heights.
 * - Avoids thresholding, contrast, or sharpening filters that can degrade other glyphs.
 */
async function prepareImageForOcr(image: File | Blob | string): Promise<File | Blob | string> {
  if (typeof image === 'string' || typeof createImageBitmap === 'undefined') {
    return image;
  }

  const bitmap = await createImageBitmap(image);
  try {
    const maxDim = Math.max(bitmap.width, bitmap.height);
    const scale = maxDim < 1600 ? 2 : 1;
    const targetWidth = Math.min(bitmap.width * scale, 3200);
    const targetHeight = Math.min(bitmap.height * scale, 3200);

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return image;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    );
    return blob ?? image;
  } finally {
    bitmap.close();
  }
}

/**
 * Extract Latin text (Indonesian + English) from an image file completely client-side.
 */
export async function extractTextFromImage(
  image: File | Blob | string,
  onProgress?: (info: OcrProgress) => void,
): Promise<OcrResult> {
  activeProgressCallback = onProgress ?? null;
  try {
    const preparedImage = await prepareImageForOcr(image);
    const worker = await getOcrWorker();
    const { data } = await worker.recognize(preparedImage);
    return {
      text: (data.text || '').trim(),
      confidence: Math.round(data.confidence || 0),
    };
  } finally {
    activeProgressCallback = null;
  }
}

export async function terminateOcrWorker(): Promise<void> {
  if (!workerPromise) return;
  try {
    const worker = await workerPromise;
    await worker.terminate();
  } finally {
    workerPromise = null;
  }
}
