/**
 * Client-side HTML5 Canvas studio background removal & subject centering helper
 * for Miles TECH product images.
 *
 * 1. Routes known no-CORS retailer CDNs (e.g. StarTech BD, Lazada, Gadget & Gear)
 *    directly through our concurrency-throttled, allowlisted `/api/image-proxy`
 *    (avoiding burst throttling & wasted CORS preflight failures), while loading
 *    CORS-enabled hosts (Shopify CDN, ImgBB, Cloudinary, local `/assets/...`) directly
 *    with automatic proxy fallback if needed.
 * 2. Uses gradient-aware edge-connected BFS flood-fill + adaptive tolerance thresholding
 *    to remove pure-white, off-white, and soft-grey studio gradient backdrops while
 *    strictly preserving dark, metallic, silver, and interior white product details.
 * 3. Performs 2-pass anti-aliased edge feathering + fringe color decontamination so
 *    dark earbuds/cases/gadgets blend smoothly into `#111216` / `#181A20` without white
 *    halos or jagged cutouts.
 * 4. Re-centers tight-cropped subjects inside a balanced square transparent canvas
 *    with uniform breathing margin.
 * 5. Caches successful results in memory without permanently caching transient network failures.
 */

export type TransparentImageStatus = 'transparent' | 'fallback';

export interface TransparentImageResult {
  src: string;
  originalSrc: string;
  status: TransparentImageStatus;
  processed: boolean;
}

const MAX_PROCESS_DIMENSION = 900;
const SUBJECT_INSET_MARGIN_RATIO = 0.07; // 7% clean breathing margin on all 4 sides
const MAX_CONCURRENT_PROXY_LOADS = 4;

const KNOWN_NO_CORS_HOST_RE =
  /^https:\/\/(?:www\.)?(?:startech\.com\.bd|assets\.gadgetandgear\.com|img\.drz\.lazcdn\.com|techlandbd\.com|ryans\.com|applegadgetsbd\.com|sumashtech\.com|dazzle\.com\.bd|motionview\.com\.bd|pickaboo\.com|kieslect\.com|mibrofit\.com|ugreen\.com|i0\d\.appmifile\.com|consumer\.huawei\.com|i\d*\.wp\.com|vibegaming\.com\.bd|kryinternational\.com|salextra\.com\.bd|gearupbd\.com|m\.media-amazon\.com|images-na\.ssl-images-amazon\.com|img\.alicdn\.com|ae01\.alicdn\.com|down-bd\.img\.susercontent\.com|daraz\.com\.bd)\//i;

const processedCache = new Map<string, TransparentImageResult>();
const inFlightCache = new Map<string, Promise<TransparentImageResult>>();

// Lightweight concurrency semaphore so 16+ simultaneous card loads don't burst-throttle retailer CDNs
let activeProxyLoads = 0;
const proxyWaitQueue: (() => void)[] = [];

function acquireProxySlot(): Promise<void> {
  if (activeProxyLoads < MAX_CONCURRENT_PROXY_LOADS) {
    activeProxyLoads++;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    proxyWaitQueue.push(() => {
      activeProxyLoads++;
      resolve();
    });
  });
}

function releaseProxySlot(): void {
  activeProxyLoads = Math.max(0, activeProxyLoads - 1);
  const next = proxyWaitQueue.shift();
  if (next) next();
}

function isLightNeutralPixel(
  r: number,
  g: number,
  b: number,
  minChannel = 186,
  maxChroma = 34
): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return min >= minChannel && max - min <= maxChroma;
}

/**
 * Pure RGBA pixel processor (unit-testable without DOM).
 * 1. Profiles border pixels (flat solid white vs. soft-grey studio gradient) so flat `#FFFFFF`
 *    studio photos use razor-tight neutral tolerances that NEVER erode pastel/lavender/pink/gold/white
 *    straps or earbuds, while studio gradient backdrops still remove cleanly end-to-end.
 * 2. Removes enclosed pure-backdrop interior holes (e.g. inside closed watch strap loops and
 *    power bank lanyard cable loops) validated by area bounds + sharp foreground perimeter contrast,
 *    protecting white watch dials, logos, LEDs, and white earbud reflections.
 * 3. Applies exact single-pass alpha-matting color decontamination on neutral boundary fringes.
 */
export function removeLightStudioBackgroundFromPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number
): { changed: boolean; alreadyTransparent: boolean; removedRatio: number } {
  const totalPixels = width * height;
  if (totalPixels < 16 || data.length < totalPixels * 4) {
    return { changed: false, alreadyTransparent: false, removedRatio: 0 };
  }

  // 1. Sample outer border pixels finely to profile existing alpha & studio backdrop characteristics
  const borderIndices: number[] = [];
  const stepX = Math.max(1, Math.floor(width / 96));
  const stepY = Math.max(1, Math.floor(height / 96));

  for (let x = 0; x < width; x += stepX) {
    borderIndices.push(x);
    borderIndices.push((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y += stepY) {
    borderIndices.push(y * width);
    borderIndices.push(y * width + (width - 1));
  }

  let transparentBorderCount = 0;
  const lightBorderR: number[] = [];
  const lightBorderG: number[] = [];
  const lightBorderB: number[] = [];
  const lightBorderLum: number[] = [];
  const lightBorderChroma: number[] = [];

  for (let i = 0; i < borderIndices.length; i++) {
    const p = borderIndices[i] * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const a = data[p + 3];

    if (a < 24) {
      transparentBorderCount++;
    } else if (isLightNeutralPixel(r, g, b, 180, 32)) {
      lightBorderR.push(r);
      lightBorderG.push(g);
      lightBorderB.push(b);
      lightBorderLum.push(0.299 * r + 0.587 * g + 0.114 * b);
      lightBorderChroma.push(Math.max(r, g, b) - Math.min(r, g, b));
    }
  }

  const borderTotal = borderIndices.length;
  // Already transparent PNG/WebP — leave pixels untouched (caller may still center tight edges)
  if (transparentBorderCount / borderTotal >= 0.35) {
    return { changed: false, alreadyTransparent: true, removedRatio: 0 };
  }

  const lightNeutralCount = lightBorderLum.length;
  // Not a light/off-white studio background (e.g. dark studio or lifestyle photo) — protect untouched
  if (lightNeutralCount === 0 || lightNeutralCount / borderTotal < 0.32) {
    return { changed: false, alreadyTransparent: false, removedRatio: 0 };
  }

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (let i = 0; i < lightNeutralCount; i++) {
    sumR += lightBorderR[i];
    sumG += lightBorderG[i];
    sumB += lightBorderB[i];
  }

  const bgR = sumR / lightNeutralCount;
  const bgG = sumG / lightNeutralCount;
  const bgB = sumB / lightNeutralCount;
  const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;

  const borderDists: number[] = [];
  for (let i = 0; i < lightNeutralCount; i++) {
    borderDists.push(
      Math.max(
        Math.abs(lightBorderR[i] - bgR),
        Math.abs(lightBorderG[i] - bgG),
        Math.abs(lightBorderB[i] - bgB)
      )
    );
  }
  borderDists.sort((a, b) => a - b);
  lightBorderLum.sort((a, b) => a - b);
  lightBorderChroma.sort((a, b) => a - b);

  const p90Dist = borderDists[Math.floor((borderDists.length - 1) * 0.9)] ?? 0;
  const p90Chroma =
    lightBorderChroma[Math.floor((lightBorderChroma.length - 1) * 0.9)] ?? 0;
  const p10Lum =
    lightBorderLum[Math.floor((lightBorderLum.length - 1) * 0.1)] ?? bgLum;

  // Regime A: Flat solid white studio backdrop (e.g. StarTech / Shopify `#FFFFFF`)
  // Uses strict neutral chroma so pastel/colored hardware never erodes, while gently dissolving soft grey studio shadows.
  // Regime B: Soft-grey / off-white studio gradient backdrop (e.g. `#FFFFFF` -> `#D2D5DA`)
  const isFlatWhiteBackdrop =
    bgLum >= 246 && p90Dist <= 6 && p90Chroma <= 6;

  const maxDist = isFlatWhiteBackdrop
    ? 16
    : Math.min(34, Math.max(16, Math.round(p90Dist + 10)));
  const minLum = isFlatWhiteBackdrop
    ? 224
    : Math.max(182, Math.round(p10Lum - 12));
  const maxChroma = isFlatWhiteBackdrop
    ? 10
    : Math.min(18, Math.max(11, Math.round(p90Chroma + 5)));
  const maxGradientStep = isFlatWhiteBackdrop ? 6 : 9;
  const maxGradientGlobalDist = isFlatWhiteBackdrop ? 32 : maxDist + 24;

  const isSeedBgPixel = (pixelIndex: number): boolean => {
    const o = pixelIndex * 4;
    const a = data[o + 3];
    if (a < 24) return true;

    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max - min > maxChroma) return false;

    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum < minLum) return false;

    const dist = Math.max(
      Math.abs(r - bgR),
      Math.abs(g - bgG),
      Math.abs(b - bgB)
    );
    return dist <= maxDist;
  };

  const canFloodFromParent = (
    neighborIndex: number,
    parentR: number,
    parentG: number,
    parentB: number
  ): boolean => {
    const o = neighborIndex * 4;
    const a = data[o + 3];
    if (a < 24) return true;

    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max - min > maxChroma) return false;

    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum < minLum) return false;

    const globalDist = Math.max(
      Math.abs(r - bgR),
      Math.abs(g - bgG),
      Math.abs(b - bgB)
    );
    if (globalDist <= maxDist) return true;

    const localStep = Math.max(
      Math.abs(r - parentR),
      Math.abs(g - parentG),
      Math.abs(b - parentB)
    );
    return localStep <= maxGradientStep && globalDist <= maxGradientGlobalDist;
  };

  // 2. Edge-connected 4-neighbor BFS flood-fill for outer studio backdrop
  const bgMask = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const trySeed = (idx: number) => {
    if (bgMask[idx] === 0 && isSeedBgPixel(idx)) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x);
    trySeed((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(y * width);
    trySeed(y * width + (width - 1));
  }

  let removedCount = 0;
  while (head < tail) {
    const idx = queue[head++];
    removedCount++;

    const po = idx * 4;
    const pr = data[po];
    const pg = data[po + 1];
    const pb = data[po + 2];

    const x = idx % width;
    const y = (idx - x) / width;

    const tryNeighbor = (nIdx: number) => {
      if (bgMask[nIdx] === 0 && canFloodFromParent(nIdx, pr, pg, pb)) {
        bgMask[nIdx] = 1;
        queue[tail++] = nIdx;
      }
    };

    if (x > 0) tryNeighbor(idx - 1);
    if (x + 1 < width) tryNeighbor(idx + 1);
    if (y > 0) tryNeighbor(idx - width);
    if (y + 1 < height) tryNeighbor(idx + width);
  }

  // 2.5. Surgical interior studio-hole removal (inside closed watch straps, lanyard cables, glasses frames)
  // Only removes pure studio-backdrop pockets that are large enough not to be highlights/LEDs/clock digits
  // and are sharply bordered by foreground pixels (>= 65% contrast perimeter).
  if (removedCount / totalPixels >= 0.03 && bgLum >= 236) {
    const holeVisited = new Uint8Array(totalPixels);
    const holeQueue = new Int32Array(totalPixels);
    const minHolePixels = Math.max(24, Math.floor(totalPixels * 0.0012));
    const maxHolePixels = Math.floor(totalPixels * 0.30);
    const holeMinLum = Math.max(230, Math.round(bgLum - 20));

    const isPureStudioHolePixel = (idx: number): boolean => {
      if (bgMask[idx] === 1) return false;
      const o = idx * 4;
      const a = data[o + 3];
      if (a < 24) return false;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (max - min > 10) return false;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum < holeMinLum) return false;
      const dist = Math.max(
        Math.abs(r - bgR),
        Math.abs(g - bgG),
        Math.abs(b - bgB)
      );
      return dist <= 18;
    };

    for (let y = 1; y < height - 1; y++) {
      const rowOffset = y * width;
      for (let x = 1; x < width - 1; x++) {
        const startIdx = rowOffset + x;
        if (holeVisited[startIdx] === 1 || !isPureStudioHolePixel(startIdx)) {
          continue;
        }

        let hHead = 0;
        let hTail = 0;
        holeVisited[startIdx] = 1;
        holeQueue[hTail++] = startIdx;

        let perimeterTotal = 0;
        let perimeterStrongContrast = 0;

        while (hHead < hTail) {
          const cur = holeQueue[hHead++];
          const cx = cur % width;
          const cy = (cur - cx) / width;

          const neighbors = [
            cx > 0 ? cur - 1 : -1,
            cx + 1 < width ? cur + 1 : -1,
            cy > 0 ? cur - width : -1,
            cy + 1 < height ? cur + width : -1,
          ];

          for (let n = 0; n < 4; n++) {
            const nIdx = neighbors[n];
            if (nIdx < 0) continue;
            if (holeVisited[nIdx] === 1) continue;
            if (isPureStudioHolePixel(nIdx)) {
              holeVisited[nIdx] = 1;
              holeQueue[hTail++] = nIdx;
            } else if (bgMask[nIdx] === 0) {
              perimeterTotal++;
              const no = nIdx * 4;
              const nr = data[no];
              const ng = data[no + 1];
              const nb = data[no + 2];
              const nLum = 0.299 * nr + 0.587 * ng + 0.114 * nb;
              const nChroma = Math.max(nr, ng, nb) - Math.min(nr, ng, nb);
              // Strong foreground edge: darker than white OR chromatic (e.g. lavender/gold/blue strap)
              if (nLum <= 232 || nChroma >= 14) {
                perimeterStrongContrast++;
              }
            }
          }
        }

        if (
          hTail >= minHolePixels &&
          hTail <= maxHolePixels &&
          perimeterTotal > 0 &&
          perimeterStrongContrast / perimeterTotal >= 0.65
        ) {
          for (let k = 0; k < hTail; k++) {
            const hIdx = holeQueue[k];
            bgMask[hIdx] = 1;
            removedCount++;
          }
        }
      }
    }
  }

  const removedRatio = removedCount / totalPixels;
  // Safety guard: never erase almost the entire image or bother if barely anything changed
  if (removedRatio < 0.03 || removedRatio > 0.95) {
    return { changed: false, alreadyTransparent: false, removedRatio };
  }

  // 3. Apply alpha = 0 to exterior & interior studio backdrop pixels
  for (let i = 0; i < totalPixels; i++) {
    if (bgMask[i] === 1) {
      data[i * 4 + 3] = 0;
    }
  }

  // 4. Single-pass exact alpha-matting anti-aliased fringe decontamination (neutral edge pixels ONLY)
  // Smoothly eliminates white halos on dark `#111216`–`#181A20` cards without touching pastel/colored edges!
  const fringeChromaLimit = Math.min(13, maxChroma + 3);
  const fringeLumFloor = Math.max(204, minLum - 28);
  const fringeDenom = Math.max(24, bgLum - (fringeLumFloor - 8));

  const nextAlpha = new Uint8Array(totalPixels);
  const nextR = new Uint8Array(totalPixels);
  const nextG = new Uint8Array(totalPixels);
  const nextB = new Uint8Array(totalPixels);
  const touched = new Uint8Array(totalPixels);

  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOffset + x;
      const o = idx * 4;
      const a = data[o + 3];
      if (a === 0) continue;

      const touchesTransparent =
        bgMask[idx - 1] === 1 ||
        bgMask[idx + 1] === 1 ||
        bgMask[idx - width] === 1 ||
        bgMask[idx + width] === 1;

      if (!touchesTransparent) continue;

      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const chroma = max - min;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      if (chroma <= fringeChromaLimit && lum >= fringeLumFloor) {
        const t = Math.max(0.08, Math.min(1, (bgLum - lum) / fringeDenom));
        const fadedAlpha = Math.round(a * t);

        // Solve exact anti-aliasing matting equation: C = t * fg + (1 - t) * bg
        const invT = 1 - t;
        nextR[idx] = Math.max(0, Math.min(255, Math.round((r - invT * bgR) / t)));
        nextG[idx] = Math.max(0, Math.min(255, Math.round((g - invT * bgG) / t)));
        nextB[idx] = Math.max(0, Math.min(255, Math.round((b - invT * bgB) / t)));
        nextAlpha[idx] = fadedAlpha;
        touched[idx] = 1;
      }
    }
  }

  for (let i = 0; i < totalPixels; i++) {
    if (touched[i] === 1) {
      const o = i * 4;
      data[o] = nextR[i];
      data[o + 1] = nextG[i];
      data[o + 2] = nextB[i];
      data[o + 3] = nextAlpha[i];
    }
  }

  return { changed: true, alreadyTransparent: false, removedRatio };
}

/**
 * Computes the tight bounding box of opaque subject pixels (`alpha >= 24`).
 */
export function findOpaqueSubjectBounds(
  data: Uint8ClampedArray,
  width: number,
  height: number
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      if (data[(rowOffset + x) * 4 + 3] >= 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return { minX, minY, maxX, maxY };
}

export function getCachedTransparentImage(
  src?: string | null
): TransparentImageResult | undefined {
  const clean = src?.trim();
  if (!clean) return undefined;
  return processedCache.get(clean);
}

function loadImageForCanvas(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image with CORS: ${url}`));
    img.src = url;
  });
}

async function loadImageViaProxyThrottled(src: string): Promise<HTMLImageElement> {
  const proxyUrl = `/api/image-proxy?url=${encodeURIComponent(src)}`;
  await acquireProxySlot();
  try {
    try {
      return await loadImageForCanvas(proxyUrl);
    } catch {
      // Single brief retry for transient upstream CDN hiccups
      await new Promise((r) => setTimeout(r, 350));
      return await loadImageForCanvas(proxyUrl);
    }
  } finally {
    releaseProxySlot();
  }
}

async function loadImageWithCorsOrProxy(src: string): Promise<HTMLImageElement> {
  // Known no-CORS retailer hosts go directly to throttled same-origin proxy (zero wasted CORS errors)
  if (KNOWN_NO_CORS_HOST_RE.test(src) && typeof window !== 'undefined') {
    return await loadImageViaProxyThrottled(src);
  }

  try {
    return await loadImageForCanvas(src);
  } catch (directErr) {
    if (/^https:\/\//i.test(src) && typeof window !== 'undefined') {
      return await loadImageViaProxyThrottled(src);
    }
    throw directErr;
  }
}

function canvasToTransparentUrl(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(URL.createObjectURL(blob));
          } else {
            resolve(canvas.toDataURL('image/png'));
          }
        },
        'image/png'
      );
    } else {
      resolve(canvas.toDataURL('image/png'));
    }
  });
}

function buildCenteredSquareCanvas(
  sourceCanvas: HTMLCanvasElement,
  bounds: { minX: number; minY: number; maxX: number; maxY: number }
): HTMLCanvasElement {
  const cropW = bounds.maxX - bounds.minX + 1;
  const cropH = bounds.maxY - bounds.minY + 1;
  const maxCrop = Math.max(cropW, cropH);
  const outSize = Math.min(
    MAX_PROCESS_DIMENSION,
    Math.max(240, Math.round(maxCrop / (1 - SUBJECT_INSET_MARGIN_RATIO * 2)))
  );
  const innerMax = outSize * (1 - SUBJECT_INSET_MARGIN_RATIO * 2);
  const drawScale = innerMax / maxCrop;
  const drawW = cropW * drawScale;
  const drawH = cropH * drawScale;
  const drawX = (outSize - drawW) / 2;
  const drawY = (outSize - drawH) / 2;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outSize;
  outCanvas.height = outSize;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return sourceCanvas;

  outCtx.clearRect(0, 0, outSize, outSize);
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(
    sourceCanvas,
    bounds.minX,
    bounds.minY,
    cropW,
    cropH,
    drawX,
    drawY,
    drawW,
    drawH
  );
  return outCanvas;
}

/**
 * Converts a product image with a white, off-white, or soft-grey studio backdrop into a
 * centered transparent PNG via HTML5 Canvas with throttled proxy + CORS handling and
 * in-memory caching.
 */
export async function processTransparentProductImage(
  rawSrc?: string | null
): Promise<TransparentImageResult> {
  const src = rawSrc?.trim() ?? '';
  if (!src) {
    return {
      src: '/assets/placeholder.png',
      originalSrc: '',
      status: 'fallback',
      processed: false,
    };
  }

  const cached = processedCache.get(src);
  if (cached) return cached;

  if (src.startsWith('blob:') || src.endsWith('.svg')) {
    const passthrough: TransparentImageResult = {
      src,
      originalSrc: src,
      status: 'transparent',
      processed: false,
    };
    processedCache.set(src, passthrough);
    return passthrough;
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      src,
      originalSrc: src,
      status: 'fallback',
      processed: false,
    };
  }

  const inFlight = inFlightCache.get(src);
  if (inFlight) return inFlight;

  const task = (async (): Promise<TransparentImageResult> => {
    try {
      const img = await loadImageWithCorsOrProxy(src);
      const naturalW = img.naturalWidth || img.width;
      const naturalH = img.naturalHeight || img.height;
      if (naturalW < 8 || naturalH < 8) {
        const res: TransparentImageResult = {
          src,
          originalSrc: src,
          status: 'fallback',
          processed: false,
        };
        processedCache.set(src, res);
        return res;
      }

      const scale = Math.min(
        1,
        MAX_PROCESS_DIMENSION / Math.max(naturalW, naturalH)
      );
      const width = Math.max(1, Math.round(naturalW * scale));
      const height = Math.max(1, Math.round(naturalH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        return {
          src,
          originalSrc: src,
          status: 'fallback',
          processed: false,
        };
      }

      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      const imageData = ctx.getImageData(0, 0, width, height);
      const outcome = removeLightStudioBackgroundFromPixels(
        imageData.data,
        width,
        height
      );

      if (outcome.alreadyTransparent) {
        const bounds = findOpaqueSubjectBounds(imageData.data, width, height);
        const touchesEdge =
          bounds != null &&
          (bounds.minX < width * 0.04 ||
            bounds.maxX > width * 0.96 ||
            bounds.minY < height * 0.04 ||
            bounds.maxY > height * 0.96);

        if (bounds && touchesEdge) {
          const centeredCanvas = buildCenteredSquareCanvas(canvas, bounds);
          const blobUrl = await canvasToTransparentUrl(centeredCanvas);
          const res: TransparentImageResult = {
            src: blobUrl,
            originalSrc: src,
            status: 'transparent',
            processed: true,
          };
          processedCache.set(src, res);
          return res;
        }

        const res: TransparentImageResult = {
          src,
          originalSrc: src,
          status: 'transparent',
          processed: false,
        };
        processedCache.set(src, res);
        return res;
      }

      if (!outcome.changed) {
        const res: TransparentImageResult = {
          src,
          originalSrc: src,
          status: 'fallback',
          processed: false,
        };
        processedCache.set(src, res);
        return res;
      }

      ctx.putImageData(imageData, 0, 0);
      const bounds = findOpaqueSubjectBounds(imageData.data, width, height);
      const finalCanvas = bounds
        ? buildCenteredSquareCanvas(canvas, bounds)
        : canvas;

      const blobUrl = await canvasToTransparentUrl(finalCanvas);
      const res: TransparentImageResult = {
        src: blobUrl,
        originalSrc: src,
        status: 'transparent',
        processed: true,
      };
      processedCache.set(src, res);
      return res;
    } catch {
      // Do NOT permanently cache transient network/proxy failures so later renders can succeed cleanly
      return {
        src,
        originalSrc: src,
        status: 'fallback',
        processed: false,
      };
    } finally {
      inFlightCache.delete(src);
    }
  })();

  inFlightCache.set(src, task);
  return task;
}
