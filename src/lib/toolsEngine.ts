import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type ImageOutputMime = 'image/jpeg' | 'image/webp' | 'image/png';

export interface SmartEncodeOptions {
  enforceTargetKb: boolean;
  targetKb: number;
  highClarityLock: boolean;
}

export interface SmartEncodeResult {
  blob: Blob;
  width: number;
  height: number;
  quality: number;
  scale: number;
  achievedKb: number;
  effectiveMime: ImageOutputMime;
  note: string;
}

export function formatFileBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1500);
}

export function loadImageElement(source: File | Blob | string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const isString = typeof source === 'string';
    const url = isString ? source : URL.createObjectURL(source);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!isString) URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      if (!isString) URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('इमेज तैयार करने में समस्या आई।'));
      },
      mimeType,
      quality
    );
  });
}

/**
 * Lightweight 3x3 unsharp-mask clarity boost so resized/compressed photos & PDF text stay crisp.
 */
export function applySharpenFilter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  amount: number
): void {
  if (amount <= 0 || width < 4 || height < 4) return;
  const clamped = Math.min(1.5, Math.max(0, amount));
  const srcData = ctx.getImageData(0, 0, width, height);
  const src = srcData.data;
  const out = new Uint8ClampedArray(src.length);
  out.set(src);

  const w4 = width * 4;
  for (let y = 1; y < height - 1; y++) {
    const row = y * w4;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x * 4;
      for (let c = 0; c < 3; c++) {
        const center = src[idx + c];
        const blur =
          (src[idx + c - w4] +
            src[idx + c + w4] +
            src[idx + c - 4] +
            src[idx + c + 4] +
            center * 2) /
          6;
        const val = center + (center - blur) * clamped * 1.8;
        out[idx + c] = val < 0 ? 0 : val > 255 ? 255 : val;
      }
      out[idx + 3] = src[idx + 3];
    }
  }
  ctx.putImageData(new ImageData(out, width, height), 0, 0);
}

function drawScaledCanvas(
  source: HTMLCanvasElement,
  scale: number,
  fillWhite: boolean,
  sharpenAmount: number
): HTMLCanvasElement {
  const tmp = document.createElement('canvas');
  tmp.width = Math.max(64, Math.round(source.width * scale));
  tmp.height = Math.max(64, Math.round(source.height * scale));
  const ctx = tmp.getContext('2d');
  if (!ctx) return tmp;
  if (fillWhite) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, tmp.width, tmp.height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, tmp.width, tmp.height);
  if (sharpenAmount > 0 && tmp.width * tmp.height <= 4_500_000) {
    applySharpenFilter(ctx, tmp.width, tmp.height, sharpenAmount);
  }
  return tmp;
}

/**
 * High-clarity target-KB encoder:
 * 1) Keeps original dimensions first and binary-searches quality to get as close as possible to targetKb.
 * 2) With highClarityLock ON, keeps quality high (>= 0.62) before gently downscaling in bicubic steps
 *    with light unsharp-mask clarity recovery so text/faces stay crisp and never muddy.
 */
export async function encodeCanvasSmart(
  sourceCanvas: HTMLCanvasElement,
  mimeType: ImageOutputMime,
  options: SmartEncodeOptions
): Promise<SmartEncodeResult> {
  const fillWhite = mimeType === 'image/jpeg';

  // PNG is lossless; only enforce KB by switching to WebP/JPEG if caller explicitly asks or if target mode is off.
  if (!options.enforceTargetKb || mimeType === 'image/png') {
    const base =
      fillWhite
        ? drawScaledCanvas(sourceCanvas, 1, true, 0)
        : sourceCanvas;
    const quality = mimeType === 'image/png' ? undefined : 0.94;
    const blob = await canvasToBlobAsync(base, mimeType, quality);
    return {
      blob,
      width: base.width,
      height: base.height,
      quality: quality ?? 1,
      scale: 1,
      achievedKb: blob.size / 1024,
      effectiveMime: mimeType,
      note:
        mimeType === 'image/png' && options.enforceTargetKb
          ? 'PNG लॉसलेस फॉर्मेट है। सटीक KB के लिए JPG या WebP चुनें।'
          : 'हाई क्वालिटी आउटपुट',
    };
  }

  const targetBytes = Math.max(4 * 1024, options.targetKb * 1024);
  const minFloorBytes = targetBytes * 0.84;

  // Step 1: Try full resolution first
  const fullCanvas = fillWhite ? drawScaledCanvas(sourceCanvas, 1, true, 0) : sourceCanvas;
  const maxQBlob = await canvasToBlobAsync(fullCanvas, mimeType, 0.97);

  if (maxQBlob.size <= targetBytes) {
    return {
      blob: maxQBlob,
      width: fullCanvas.width,
      height: fullCanvas.height,
      quality: 0.97,
      scale: 1,
      achievedKb: maxQBlob.size / 1024,
      effectiveMime: mimeType,
      note: 'ओरिजिनल साइज व बेस्ट क्वालिटी सुरक्षित',
    };
  }

  // Binary search quality at a given canvas
  const searchQuality = async (
    cvs: HTMLCanvasElement,
    minQ: number,
    maxQ: number
  ): Promise<{ blob: Blob; quality: number; fits: boolean }> => {
    let lo = minQ;
    let hi = maxQ;
    let bestFittingBlob: Blob | null = null;
    let bestFittingQ = minQ;
    let smallestBlob = await canvasToBlobAsync(cvs, mimeType, minQ);
    let smallestQ = minQ;

    if (smallestBlob.size <= targetBytes) {
      bestFittingBlob = smallestBlob;
      bestFittingQ = minQ;
      for (let i = 0; i < 8; i++) {
        const mid = (lo + hi) / 2;
        const b = await canvasToBlobAsync(cvs, mimeType, mid);
        if (b.size <= targetBytes) {
          bestFittingBlob = b;
          bestFittingQ = mid;
          lo = mid;
          if (b.size >= minFloorBytes) break;
        } else {
          hi = mid;
        }
      }
      return { blob: bestFittingBlob, quality: bestFittingQ, fits: true };
    }

    return { blob: smallestBlob, quality: smallestQ, fits: false };
  };

  // High clarity first pass: keep quality >= 0.62
  const firstMinQ = options.highClarityLock ? 0.62 : 0.35;
  let result = await searchQuality(fullCanvas, firstMinQ, 0.96);
  if (result.fits) {
    return {
      blob: result.blob,
      width: fullCanvas.width,
      height: fullCanvas.height,
      quality: result.quality,
      scale: 1,
      achievedKb: result.blob.size / 1024,
      effectiveMime: mimeType,
      note: `ओरिजिनल रेज़ोल्यूशन • क्वालिटी ${Math.round(result.quality * 100)}%`,
    };
  }

  // Step 2: Gently downscale in crisp bicubic steps while preserving sharp quality
  let scale = 1;
  let chosenCanvas = fullCanvas;
  for (let attempt = 0; attempt < 9; attempt++) {
    scale *= 0.86;
    if (sourceCanvas.width * scale < 160 && sourceCanvas.height * scale < 160) break;
    const sharpenAmt = options.highClarityLock ? 0.28 : 0.12;
    const candidate = drawScaledCanvas(sourceCanvas, scale, fillWhite, sharpenAmt);
    const attemptRes = await searchQuality(
      candidate,
      options.highClarityLock ? 0.68 : 0.42,
      0.95
    );
    chosenCanvas = candidate;
    result = attemptRes;
    if (attemptRes.fits) {
      return {
        blob: attemptRes.blob,
        width: candidate.width,
        height: candidate.height,
        quality: attemptRes.quality,
        scale,
        achievedKb: attemptRes.blob.size / 1024,
        effectiveMime: mimeType,
        note: `शार्प रिसाइज़ ${Math.round(scale * 100)}% • क्वालिटी ${Math.round(attemptRes.quality * 100)}%`,
      };
    }
  }

  // Final fallback: lower quality carefully to satisfy strict target KB
  const fallbackRes = await searchQuality(chosenCanvas, 0.22, 0.65);
  return {
    blob: fallbackRes.blob,
    width: chosenCanvas.width,
    height: chosenCanvas.height,
    quality: fallbackRes.quality,
    scale,
    achievedKb: fallbackRes.blob.size / 1024,
    effectiveMime: mimeType,
    note: `क्वालिटी ${Math.round(fallbackRes.quality * 100)}% • ${chosenCanvas.width}×${chosenCanvas.height}px`,
  };
}

export async function openPdfDocument(arrayBuffer: ArrayBuffer) {
  return pdfjsLib.getDocument({ data: arrayBuffer }).promise;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function convertCanvasToGrayscale(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const gray = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    // Gentle contrast boost so scanned text stays crisp after compression
    const boosted = Math.max(0, Math.min(255, Math.round((gray - 128) * 1.18 + 132)));
    d[i] = boosted;
    d[i + 1] = boosted;
    d[i + 2] = boosted;
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Automatically compresses a PDF file down to targetBytes (default 500 KB) right in the browser
 * while preserving readable text and exact original page dimensions.
 */
export async function autoCompressPdfToTarget(
  file: File,
  targetBytes = 500 * 1024,
  onProgress?: (percent: number, stageText: string) => void
): Promise<{
  bytes: Uint8Array;
  dataUrl: string;
  sizeBytes: number;
  pages: number;
  wasCompressed: boolean;
}> {
  const { PDFDocument } = await import('pdf-lib');
  onProgress?.(5, 'PDF पढ़ी जा रही है...');

  const srcBuffer = await file.arrayBuffer();
  const pdfJsDoc = await openPdfDocument(srcBuffer.slice(0));
  const numPages = pdfJsDoc.numPages;

  if (file.size <= targetBytes) {
    const raw = new Uint8Array(srcBuffer);
    return {
      bytes: raw,
      dataUrl: `data:application/pdf;base64,${uint8ToBase64(raw)}`,
      sizeBytes: raw.byteLength,
      pages: numPages,
      wasCompressed: false,
    };
  }

  // Adaptive pass configs: start sharp & color, tighten scale/grayscale only if still above target
  const baseScale =
    numPages <= 2 ? 1.45 : numPages <= 5 ? 1.2 : numPages <= 12 ? 0.95 : numPages <= 25 ? 0.78 : 0.62;

  const passes: Array<{ scale: number; minQ: number; maxQ: number; grayscale: boolean; label: string }> = [
    { scale: baseScale, minQ: 0.42, maxQ: 0.86, grayscale: false, label: 'ऑटो-कंप्रेस हो रहा है...' },
    { scale: Math.max(0.5, baseScale * 0.76), minQ: 0.30, maxQ: 0.68, grayscale: numPages >= 4, label: 'PDF को 500 KB में फिट किया जा रहा है...' },
    { scale: Math.max(0.42, baseScale * 0.56), minQ: 0.22, maxQ: 0.52, grayscale: true, label: 'अंतिम हाई-कंप्रेस पास...' },
    { scale: Math.max(0.32, baseScale * 0.40), minQ: 0.16, maxQ: 0.38, grayscale: true, label: 'आकार और छोटा किया जा रहा है...' },
  ];

  const perPageHeaderOverhead = 1200;
  const docHeaderOverhead = 2500;
  const pageBudget = Math.max(
    6 * 1024,
    Math.floor((targetBytes * 0.95 - docHeaderOverhead - numPages * perPageHeaderOverhead) / Math.max(1, numPages))
  );

  let bestBytes: Uint8Array | null = null;

  for (let pIdx = 0; pIdx < passes.length; pIdx++) {
    const pass = passes[pIdx];
    const outDoc = await PDFDocument.create();

    for (let pageNo = 1; pageNo <= numPages; pageNo++) {
      const pct = Math.min(96, Math.round(8 + ((pIdx * numPages + pageNo - 1) / (passes.length * numPages)) * 84));
      onProgress?.(pct, `${pass.label} (पेज ${pageNo}/${numPages})`);

      const page = await pdfJsDoc.getPage(pageNo);
      const baseViewport = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: pass.scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(120, Math.round(viewport.width));
      canvas.height = Math.max(120, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvas, canvasContext: ctx, viewport }).promise;

      if (pass.grayscale) {
        convertCanvasToGrayscale(ctx, canvas.width, canvas.height);
      } else if (canvas.width * canvas.height <= 3_500_000) {
        applySharpenFilter(ctx, canvas.width, canvas.height, 0.22);
      }

      // Binary search JPEG quality for this page to match pageBudget
      let chosenBlob = await canvasToBlobAsync(canvas, 'image/jpeg', pass.minQ);
      if (chosenBlob.size <= pageBudget) {
        let lo = pass.minQ;
        let hi = pass.maxQ;
        for (let iter = 0; iter < 5; iter++) {
          const mid = (lo + hi) / 2;
          const testBlob = await canvasToBlobAsync(canvas, 'image/jpeg', mid);
          if (testBlob.size <= pageBudget) {
            chosenBlob = testBlob;
            lo = mid;
          } else {
            hi = mid;
          }
        }
      }

      const jpgBytes = new Uint8Array(await chosenBlob.arrayBuffer());
      const embedded = await outDoc.embedJpg(jpgBytes);
      const outPage = outDoc.addPage([baseViewport.width, baseViewport.height]);
      outPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });

      // Release canvas memory promptly on mobile browsers
      canvas.width = 0;
      canvas.height = 0;
    }

    const saved = await outDoc.save({ useObjectStreams: true });
    if (!bestBytes || saved.byteLength < bestBytes.byteLength) {
      bestBytes = saved;
    }
    if (saved.byteLength <= targetBytes) {
      onProgress?.(100, 'कंप्रेस पूर्ण!');
      return {
        bytes: saved,
        dataUrl: `data:application/pdf;base64,${uint8ToBase64(saved)}`,
        sizeBytes: saved.byteLength,
        pages: numPages,
        wasCompressed: true,
      };
    }
  }

  const finalBytes = bestBytes ?? new Uint8Array(srcBuffer);
  onProgress?.(100, 'कंप्रेस पूर्ण!');
  return {
    bytes: finalBytes,
    dataUrl: `data:application/pdf;base64,${uint8ToBase64(finalBytes)}`,
    sizeBytes: finalBytes.byteLength,
    pages: numPages,
    wasCompressed: finalBytes.byteLength < file.size,
  };
}

export function parsePageRanges(spec: string, totalPages: number): number[] {
  const cleaned = spec.trim();
  if (!cleaned) return [];
  const result = new Set<number>();
  const parts = cleaned.split(',');
  for (const part of parts) {
    const seg = part.trim();
    if (!seg) continue;
    if (seg.includes('-')) {
      const [aRaw, bRaw] = seg.split('-').map((s) => parseInt(s.trim(), 10));
      if (!Number.isFinite(aRaw) || !Number.isFinite(bRaw)) continue;
      const start = Math.max(1, Math.min(aRaw, bRaw));
      const end = Math.min(totalPages, Math.max(aRaw, bRaw));
      for (let i = start; i <= end; i++) result.add(i);
    } else {
      const n = parseInt(seg, 10);
      if (Number.isFinite(n) && n >= 1 && n <= totalPages) {
        result.add(n);
      }
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

export interface PhotoEnhanceOptions {
  brightness: number; // -50 to 50
  contrast: number; // -50 to 50
  saturation: number; // -50 to 100
  warmth: number; // -40 to 40
  sharpness: number; // 0 to 100
}

export const DEFAULT_ENHANCE: PhotoEnhanceOptions = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  sharpness: 0,
};

/**
 * Automatic DSLR Studio Portrait enhancement preset applied right after cutout.
 * Neutral/slightly cool white-balance prevents yellow indoor cast and keeps skin natural.
 */
export const DSLR_STUDIO_ENHANCE: PhotoEnhanceOptions = {
  brightness: 6,
  contrast: 8,
  saturation: 2,
  warmth: -3,
  sharpness: 38,
};

/**
 * Soft edge color decontamination (defringe) so removed backgrounds leave zero halo on hair/shoulders.
 */
export function defringeCutoutEdges(
  imgData: ImageData,
  mask: Uint8ClampedArray
): void {
  const { width, height, data } = imgData;
  const srcCopy = new Uint8ClampedArray(data);
  const w4 = width * 4;

  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x;
      const a = mask[idx];
      if (a <= 8 || a >= 242) continue;

      // Average neighboring opaque foreground pixels (radius 2)
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let count = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        const nRow = ny * width;
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const nIdx = nRow + nx;
          if (mask[nIdx] >= 240) {
            const ni = nIdx * 4;
            sumR += srcCopy[ni];
            sumG += srcCopy[ni + 1];
            sumB += srcCopy[ni + 2];
            count++;
          }
        }
      }
      if (count > 0) {
        const i = y * w4 + x * 4;
        const blend = (242 - a) / 234;
        const factor = Math.min(0.85, blend * 0.9);
        data[i] = Math.round(srcCopy[i] * (1 - factor) + (sumR / count) * factor);
        data[i + 1] = Math.round(srcCopy[i + 1] * (1 - factor) + (sumG / count) * factor);
        data[i + 2] = Math.round(srcCopy[i + 2] * (1 - factor) + (sumB / count) * factor);
      }
    }
  }
}

export function renderEnhancedCanvas(
  sourceCanvas: HTMLCanvasElement,
  opts: PhotoEnhanceOptions
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = sourceCanvas.width;
  out.height = sourceCanvas.height;
  const ctx = out.getContext('2d');
  if (!ctx) return out;

  const isNeutral =
    opts.brightness === 0 &&
    opts.contrast === 0 &&
    opts.saturation === 0 &&
    opts.warmth === 0 &&
    opts.sharpness === 0;

  if (isNeutral) {
    ctx.drawImage(sourceCanvas, 0, 0);
    return out;
  }

  ctx.drawImage(sourceCanvas, 0, 0);
  const imgData = ctx.getImageData(0, 0, out.width, out.height);
  const d = imgData.data;

  const brightOffset = opts.brightness * 2.1;
  const cFactor = (259 * (opts.contrast * 1.9 + 255)) / (255 * (259 - opts.contrast * 1.9));
  const satFactor = 1 + opts.saturation / 100;
  const warmR = opts.warmth * 0.9;
  const warmB = -opts.warmth * 0.8;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    let r = d[i] + brightOffset + warmR;
    let g = d[i + 1] + brightOffset;
    let b = d[i + 2] + brightOffset + warmB;

    r = cFactor * (r - 128) + 128;
    g = cFactor * (g - 128) + 128;
    b = cFactor * (b - 128) + 128;

    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    r = luma + (r - luma) * satFactor;
    g = luma + (g - luma) * satFactor;
    b = luma + (b - luma) * satFactor;

    d[i] = r < 0 ? 0 : r > 255 ? 255 : r;
    d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
    d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
  }
  ctx.putImageData(imgData, 0, 0);

  if (opts.sharpness > 0) {
    applySharpenFilter(ctx, out.width, out.height, opts.sharpness / 100);
  }
  return out;
}

/**
 * Separable box blur on a 0..255 alpha mask for soft natural hair/edge feathering.
 */
export function featherAlphaMask(
  mask: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number
): Uint8ClampedArray {
  const r = Math.round(radius);
  if (r <= 0) return new Uint8ClampedArray(mask);

  const tmp = new Float32Array(mask.length);
  const out = new Uint8ClampedArray(mask.length);
  const win = r * 2 + 1;

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = 0;
    for (let x = -r; x <= r; x++) {
      const cx = Math.min(width - 1, Math.max(0, x));
      sum += mask[row + cx];
    }
    for (let x = 0; x < width; x++) {
      tmp[row + x] = sum / win;
      const removeX = Math.max(0, x - r);
      const addX = Math.min(width - 1, x + r + 1);
      sum += mask[row + addX] - mask[row + removeX];
    }
  }

  // Vertical pass
  for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) {
      const cy = Math.min(height - 1, Math.max(0, y));
      sum += tmp[cy * width + x];
    }
    for (let y = 0; y < height; y++) {
      const val = sum / win;
      out[y * width + x] = val < 0 ? 0 : val > 255 ? 255 : Math.round(val);
      const removeY = Math.max(0, y - r);
      const addY = Math.min(height - 1, y + r + 1);
      sum += tmp[addY * width + x] - tmp[removeY * width + x];
    }
  }
  return out;
}

/**
 * Flood-fill border color background removal (fast & crisp for studio portraits, logos, stamps, signatures).
 */
export function computeBorderBgMask(
  imgData: ImageData,
  tolerance: number
): Uint8ClampedArray {
  const { width, height, data } = imgData;
  const mask = new Uint8ClampedArray(width * height);
  mask.fill(255); // foreground by default

  const visited = new Uint8Array(width * height);
  const stack: number[] = [];

  // Sample average border background color from corners + edges
  const samples: [number, number, number][] = [];
  const stepX = Math.max(1, Math.floor(width / 12));
  const stepY = Math.max(1, Math.floor(height / 12));
  const pushSample = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    samples.push([data[i], data[i + 1], data[i + 2]]);
  };
  for (let x = 0; x < width; x += stepX) {
    pushSample(x, 0);
    pushSample(x, height - 1);
  }
  for (let y = 0; y < height; y += stepY) {
    pushSample(0, y);
    pushSample(width - 1, y);
  }

  // Color distance tolerance squared
  const tolSq = tolerance * tolerance * 3.1;

  const isMatch = (idx: number, refR: number, refG: number, refB: number) => {
    const i = idx * 4;
    const dr = data[i] - refR;
    const dg = data[i + 1] - refG;
    const db = data[i + 2] - refB;
    return dr * dr + dg * dg + db * db <= tolSq;
  };

  // Seed flood-fill from every edge pixel
  const seedEdge = (x: number, y: number) => {
    const idx = y * width + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    const i = idx * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    // Confirm it resembles at least one dominant border sample
    let nearBorder = false;
    for (let s = 0; s < samples.length; s++) {
      const [sr, sg, sb] = samples[s];
      const dr = r - sr;
      const dg = g - sg;
      const db = b - sb;
      if (dr * dr + dg * dg + db * db <= tolSq * 1.4) {
        nearBorder = true;
        break;
      }
    }
    if (nearBorder) {
      mask[idx] = 0;
      stack.push(idx);
    }
  };

  for (let x = 0; x < width; x++) {
    seedEdge(x, 0);
    seedEdge(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    seedEdge(0, y);
    seedEdge(width - 1, y);
  }

  // Adaptive flood fill using immediate neighbor similarity + border color check
  while (stack.length > 0) {
    const idx = stack.pop()!;
    const x = idx % width;
    const y = (idx - x) / width;
    const i = idx * 4;
    const cr = data[i];
    const cg = data[i + 1];
    const cb = data[i + 2];

    const neighbors: number[] = [];
    if (x > 0) neighbors.push(idx - 1);
    if (x < width - 1) neighbors.push(idx + 1);
    if (y > 0) neighbors.push(idx - width);
    if (y < height - 1) neighbors.push(idx + width);

    for (let n = 0; n < neighbors.length; n++) {
      const nIdx = neighbors[n];
      if (visited[nIdx]) continue;
      if (isMatch(nIdx, cr, cg, cb)) {
        // Also ensure it stays reasonably close to one border sample to prevent bleeding into skin/clothes
        const ni = nIdx * 4;
        const nr = data[ni];
        const ng = data[ni + 1];
        const nb = data[ni + 2];
        let ok = false;
        for (let s = 0; s < samples.length; s++) {
          const [sr, sg, sb] = samples[s];
          const dr = nr - sr;
          const dg = ng - sg;
          const db = nb - sb;
          if (dr * dr + dg * dg + db * db <= tolSq * 1.65) {
            ok = true;
            break;
          }
        }
        if (ok) {
          visited[nIdx] = 1;
          mask[nIdx] = 0;
          stack.push(nIdx);
        }
      }
    }
  }

  // Soft anti-aliased edge smoothing
  return featherAlphaMask(mask, width, height, 1);
}

/**
 * Magic-wand removal from a clicked pixel coordinate (contiguous flood-fill or global color).
 */
export function applyMagicWandToMask(
  imgData: ImageData,
  existingMask: Uint8ClampedArray,
  seedX: number,
  seedY: number,
  tolerance: number,
  contiguous: boolean
): Uint8ClampedArray {
  const { width, height, data } = imgData;
  const next = new Uint8ClampedArray(existingMask);
  const sx = Math.min(width - 1, Math.max(0, Math.round(seedX)));
  const sy = Math.min(height - 1, Math.max(0, Math.round(seedY)));
  const seedIdx = sy * width + sx;
  const si = seedIdx * 4;
  const refR = data[si];
  const refG = data[si + 1];
  const refB = data[si + 2];
  const tolSq = tolerance * tolerance * 3.2;

  if (!contiguous) {
    for (let idx = 0; idx < width * height; idx++) {
      const i = idx * 4;
      const dr = data[i] - refR;
      const dg = data[i + 1] - refG;
      const db = data[i + 2] - refB;
      const dSq = dr * dr + dg * dg + db * db;
      if (dSq <= tolSq) {
        next[idx] = 0;
      }
    }
    return next;
  }

  const visited = new Uint8Array(width * height);
  const stack: number[] = [seedIdx];
  visited[seedIdx] = 1;
  next[seedIdx] = 0;

  while (stack.length > 0) {
    const idx = stack.pop()!;
    const x = idx % width;
    const y = (idx - x) / width;

    const tryPush = (nIdx: number) => {
      if (visited[nIdx]) return;
      visited[nIdx] = 1;
      const i = nIdx * 4;
      const dr = data[i] - refR;
      const dg = data[i + 1] - refG;
      const db = data[i + 2] - refB;
      if (dr * dr + dg * dg + db * db <= tolSq) {
        next[nIdx] = 0;
        stack.push(nIdx);
      }
    };

    if (x > 0) tryPush(idx - 1);
    if (x < width - 1) tryPush(idx + 1);
    if (y > 0) tryPush(idx - width);
    if (y < height - 1) tryPush(idx + width);
  }
  return next;
}

// Lazy singleton for MediaPipe Selfie Segmenter
let segmenterPromise: Promise<import('@mediapipe/tasks-vision').ImageSegmenter> | null = null;

async function getPortraitSegmenter() {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const visionMod = await import('@mediapipe/tasks-vision');
      const wasmFiles = await visionMod.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm'
      );
      return visionMod.ImageSegmenter.createFromOptions(wasmFiles, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
          delegate: 'CPU',
        },
        runningMode: 'IMAGE',
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });
    })();
  }
  try {
    return await segmenterPromise;
  } catch (err) {
    segmenterPromise = null;
    throw err;
  }
}

/**
 * Runs real ML portrait background segmentation via MediaPipe ImageSegmenter.
 * Returns a smooth 0..255 foreground alpha mask sized exactly to (width x height).
 */
export async function computeAutoPortraitMask(
  sourceCanvas: HTMLCanvasElement
): Promise<Uint8ClampedArray> {
  const segmenter = await getPortraitSegmenter();
  const result = segmenter.segment(sourceCanvas);
  const masks = result.confidenceMasks;
  if (!masks || masks.length === 0) {
    result.close();
    throw new Error('इस फोटो में व्यक्ति/सब्जेक्ट की पहचान नहीं हो सकी।');
  }

  // Selfie segmenter outputs a single mask where higher value = foreground person (or 2 masks: [bg, fg])
  const fgMaskObj = masks.length >= 2 ? masks[1] : masks[0];
  const maskW = fgMaskObj.width;
  const maskH = fgMaskObj.height;
  const raw = fgMaskObj.getAsFloat32Array();
  const targetW = sourceCanvas.width;
  const targetH = sourceCanvas.height;

  // Upscale smoothly to targetW x targetH using bilinear interpolation
  const out = new Uint8ClampedArray(targetW * targetH);
  for (let y = 0; y < targetH; y++) {
    const sy = (y / Math.max(1, targetH - 1)) * (maskH - 1);
    const y0 = Math.floor(sy);
    const y1 = Math.min(maskH - 1, y0 + 1);
    const wy = sy - y0;
    for (let x = 0; x < targetW; x++) {
      const sx = (x / Math.max(1, targetW - 1)) * (maskW - 1);
      const x0 = Math.floor(sx);
      const x1 = Math.min(maskW - 1, x0 + 1);
      const wx = sx - x0;

      const v00 = raw[y0 * maskW + x0];
      const v10 = raw[y0 * maskW + x1];
      const v01 = raw[y1 * maskW + x0];
      const v11 = raw[y1 * maskW + x1];

      const top = v00 + (v10 - v00) * wx;
      const bot = v01 + (v11 - v01) * wx;
      let conf = top + (bot - top) * wy;

      // Crisp contrast curve around edge to remove faint background halo while preserving soft hair edges
      if (conf < 0.22) conf = 0;
      else if (conf > 0.78) conf = 1;
      else conf = (conf - 0.22) / (0.78 - 0.22);

      out[y * targetW + x] = Math.round(conf * 255);
    }
  }
  result.close();
  return out;
}
