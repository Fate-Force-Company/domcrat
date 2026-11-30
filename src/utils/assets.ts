/**
 * Проект: Интерактивный 3D-веб-сайт «Гидравлический бутылочный домкрат»
 * Главный автор проекта и исходного кода: Фатеев Александр Алексеевич
 */

export const CDN_BASE_URL =
  'https://cdn.jsdelivr.net/gh/Fate-Force-Company/domkrat@main/';
export const RAW_BASE_URL =
  'https://raw.githubusercontent.com/Fate-Force-Company/domkrat/main/';
export const GITHUB_REPO_URL = 'https://github.com/Fate-Force-Company/domcrat';

export const MODEL_FILENAME = 'domkrat.glb';
export const PROTOCOL_FILENAME = 'Protocol.pdf';
export const ANIMATION_SCREENSHOT_COUNT = 23;

/**
 * Returns an ordered fallback chain for a repository asset:
 * 1. jsDelivr CDN (fast, CORS-enabled)
 * 2. raw.githubusercontent.com (direct raw GitHub fallback)
 * 3. Root-relative path (local repo fallback when offline)
 */
export function getAssetUrls(filename: string): string[] {
  const clean = filename.replace(/^\/+/, '');
  return [
    `${CDN_BASE_URL}${clean}`,
    `${RAW_BASE_URL}${clean}`,
    `/${clean}`,
  ];
}

/**
 * Strictly numeric sort for filenames like 1.png, 2.png, ..., 23.png
 * (prevents lexicographical 1, 10, 11... ordering).
 */
export function sortNumericAssetNames(filenames: string[]): string[] {
  return [...filenames].sort((a, b) => {
    const numA = parseInt(a.match(/\d+/)?.[0] ?? '0', 10);
    const numB = parseInt(b.match(/\d+/)?.[0] ?? '0', 10);
    if (numA !== numB) return numA - numB;
    return a.localeCompare(b);
  });
}

export function generateAnimationFilenames(
  count: number = ANIMATION_SCREENSHOT_COUNT,
): string[] {
  return Array.from({ length: count }, (_, idx) => `${idx + 1}.png`);
}

export function clampStep(step: number, total: number): number {
  if (total <= 0) return 1;
  return Math.max(1, Math.min(total, Math.round(step)));
}

export function clampZoom(zoom: number, min = 0.6, max = 2.2): number {
  return Math.round(Math.max(min, Math.min(max, zoom)) * 100) / 100;
}

/**
 * Computes the effective PDF.js scale so that at zoom = 1.0 the rendered page
 * fits cleanly inside the real available container width (never overflowing
 * horizontally on narrow 320-390px viewports) and caps comfortably on desktop.
 */
export function computePdfEffectiveScale(
  availableInnerWidth: number,
  pageBaseWidth: number,
  zoom: number,
  maxDesktopWidth = 920,
): number {
  const safeAvailable = Math.max(180, availableInnerWidth);
  const safePageWidth = Math.max(1, pageBaseWidth);
  const targetWidth = Math.min(safeAvailable, maxDesktopWidth);
  const fitScale = targetWidth / safePageWidth;
  return fitScale * clampZoom(zoom);
}

export const VIEWER_ZOOM_MIN = 60;
export const VIEWER_ZOOM_MAX = 200;
export const VIEWER_ZOOM_DEFAULT = 100;
export const VIEWER_ZOOM_STEP = 10;

export function clampViewerZoomPercent(percent: number): number {
  return Math.round(
    Math.max(VIEWER_ZOOM_MIN, Math.min(VIEWER_ZOOM_MAX, percent)),
  );
}

/**
 * Maps a zoom percentage (60%–200%, default 100%) to a camera distance along
 * the current orbit ray: higher percentage moves camera closer to the model.
 */
export function zoomPercentToDistance(
  baseDistance: number,
  zoomPercent: number,
): number {
  const clamped = clampViewerZoomPercent(zoomPercent);
  return baseDistance * (100 / clamped);
}

export interface BoundingMetrics {
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  minY: number;
}

export interface ModelTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  scaledHeight: number;
}

/**
 * Computes uniform scale and translation so a loaded 3D model fits a target
 * studio height, is horizontally centered at (0, z=0), and rests flush on y = 0.
 */
export function computeModelFit(
  bounds: BoundingMetrics,
  targetHeight = 2.2,
): ModelTransform {
  const maxDim = Math.max(bounds.sizeX, bounds.sizeY, bounds.sizeZ, 0.0001);
  const scale = targetHeight / maxDim;
  return {
    scale,
    offsetX: -bounds.centerX * scale,
    offsetY: -bounds.minY * scale,
    offsetZ: -bounds.centerZ * scale,
    scaledHeight: bounds.sizeY * scale,
  };
}

/**
 * Fetches binary data (GLB or PDF) across the fallback URL list with streaming progress.
 */
export async function fetchArrayBufferWithFallback(
  filename: string,
  options?: {
    signal?: AbortSignal;
    onProgress?: (percent: number) => void;
  },
): Promise<{ buffer: ArrayBuffer; url: string }> {
  const urls = getAssetUrls(filename);
  let lastError: unknown = null;

  for (const url of urls) {
    try {
      const response = await fetch(url, {
        signal: options?.signal,
        mode: 'cors',
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} для ${url}`);
      }

      const contentLength = Number(response.headers.get('content-length') || 0);
      if (!response.body || contentLength === 0) {
        const buffer = await response.arrayBuffer();
        options?.onProgress?.(100);
        return { buffer, url };
      }

      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.length;
          const pct = Math.min(99, Math.round((received / contentLength) * 100));
          options?.onProgress?.(pct);
        }
      }

      const combined = new Uint8Array(received);
      let position = 0;
      for (const chunk of chunks) {
        combined.set(chunk, position);
        position += chunk.length;
      }

      options?.onProgress?.(100);
      return { buffer: combined.buffer, url };
    } catch (err) {
      if (options?.signal?.aborted) {
        throw err;
      }
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`Не удалось загрузить файл ${filename}`);
}
