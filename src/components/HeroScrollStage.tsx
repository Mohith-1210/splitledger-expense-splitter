import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

// Dynamically discover all sequential frames in the workspace `frames/` folder and sort numerically.
const frameModules = import.meta.glob('../../frames/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const FRAME_URLS: string[] = Object.entries(frameModules)
  .sort(([pathA], [pathB]) => pathA.localeCompare(pathB, undefined, { numeric: true }))
  .map(([, url]) => url);

// Exact corner background color sampled from frames/ezgif-frame-*.jpg (no color shift or tint).
const FRAME_BG_HEX = '#050E13';
const PRELOAD_CONCURRENCY = 8;
const TEXT_FADE_END_PROGRESS = 0.3;

type DecodedFrame = ImageBitmap | HTMLImageElement;

// Module-level cache keeps decoded bitmaps pinned across tab switches (0ms instant return, no eviction flicker).
const cachedFrames: Array<DecodedFrame | null> = new Array(FRAME_URLS.length).fill(null);
let preloadStarted = false;
let preloadLoadedCount = 0;
let preloadComplete = FRAME_URLS.length === 0;
const preloadListeners = new Set<(loaded: number, total: number, done: boolean) => void>();

function notifyPreloadListeners() {
  for (const listener of preloadListeners) {
    listener(preloadLoadedCount, FRAME_URLS.length, preloadComplete);
  }
}

async function decodeFrameUrl(url: string): Promise<DecodedFrame | null> {
  if (typeof window !== 'undefined' && typeof window.createImageBitmap === 'function') {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      // Keep native 720px on desktop; scale gently on narrow phones to stay safe on mobile RAM.
      const isNarrowMobile = window.innerWidth < 768;
      if (isNarrowMobile) {
        return await window.createImageBitmap(blob, {
          resizeWidth: 540,
          resizeQuality: 'high',
        });
      }
      return await window.createImageBitmap(blob);
    } catch {
      // Fall through to HTMLImageElement loader below.
    }
  }

  return new Promise<DecodedFrame | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(() => resolve(img), () => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => resolve(null);
  });
}

function startGlobalPreload() {
  if (preloadStarted || FRAME_URLS.length === 0) return;
  preloadStarted = true;

  const totalFrames = FRAME_URLS.length;
  const priorityIndices: number[] = [];
  const seen = new Set<number>();

  const pushIndex = (idx: number) => {
    if (idx >= 0 && idx < totalFrames && !seen.has(idx)) {
      seen.add(idx);
      priorityIndices.push(idx);
    }
  };

  pushIndex(0);
  pushIndex(totalFrames - 1);
  const stride = Math.max(1, Math.floor(totalFrames / 24));
  for (let i = stride; i < totalFrames - 1; i += stride) {
    pushIndex(i);
  }

  const remainingIndices: number[] = [];
  for (let i = 0; i < totalFrames; i++) {
    if (!seen.has(i)) remainingIndices.push(i);
  }

  const loadOrder = [...priorityIndices, ...remainingIndices];

  const loadOne = async (index: number) => {
    const decoded = await decodeFrameUrl(FRAME_URLS[index]);
    if (decoded) {
      cachedFrames[index] = decoded;
    }
    preloadLoadedCount += 1;
    if (preloadLoadedCount === totalFrames) {
      preloadComplete = true;
    }
    if (
      preloadLoadedCount === 1 ||
      preloadLoadedCount === totalFrames ||
      preloadLoadedCount % 4 === 0
    ) {
      notifyPreloadListeners();
    }
  };

  void (async () => {
    // Load frame 0 first so the opening frame paints immediately.
    await loadOne(loadOrder[0]);

    let cursor = 1;
    const workerCount = Math.min(PRELOAD_CONCURRENCY, Math.max(0, loadOrder.length - 1));
    const workers = Array.from({ length: workerCount }, async () => {
      while (true) {
        const pos = cursor;
        cursor += 1;
        if (pos >= loadOrder.length) break;
        await loadOne(loadOrder[pos]);
      }
    });

    await Promise.all(workers);
  })();
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function getFrameDimensions(frame: DecodedFrame): { iw: number; ih: number } {
  if ('naturalWidth' in frame) {
    return { iw: frame.naturalWidth, ih: frame.naturalHeight };
  }
  return { iw: frame.width, ih: frame.height };
}

function findNearestLoadedIndex(targetIndex: number): number {
  if (cachedFrames[targetIndex]) return targetIndex;

  for (let offset = 1; offset < cachedFrames.length; offset++) {
    const prev = targetIndex - offset;
    if (prev >= 0 && cachedFrames[prev]) return prev;
    const next = targetIndex + offset;
    if (next < cachedFrames.length && cachedFrames[next]) return next;
  }
  return -1;
}

interface DrawGeometry {
  dx: number;
  dy: number;
  drawWidth: number;
  drawHeight: number;
}

function computeDrawGeometry(
  iw: number,
  ih: number,
  cssWidth: number,
  cssHeight: number
): DrawGeometry {
  // True full-bleed object-fit: cover so the original frame colors span edge-to-edge with zero side bars or seams.
  const scale = Math.max(cssWidth / iw, cssHeight / ih);
  const drawWidth = iw * scale;
  const drawHeight = ih * scale;
  const anchorY = cssWidth > cssHeight * 1.1 ? 0.455 : 0.485;

  const dx = (cssWidth - drawWidth) * 0.5;
  const dy = (cssHeight - drawHeight) * anchorY;

  return { dx, dy, drawWidth, drawHeight };
}

export function HeroScrollStage() {
  const containerRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const cueRef = useRef<HTMLDivElement | null>(null);

  const [loadProgress, setLoadProgress] = useState(
    FRAME_URLS.length === 0 ? 1 : preloadLoadedCount / FRAME_URLS.length
  );
  const [isReady, setIsReady] = useState(preloadComplete);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const totalFrames = FRAME_URLS.length;
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    let cancelled = false;
    let cssWidth = 0;
    let cssHeight = 0;
    let geometry: DrawGeometry | null = null;
    let cachedSourceDims = { iw: 0, ih: 0 };

    let targetProgress = 0;
    let currentProgress = 0;
    let lastDrawKey = '';
    let rafId: number | null = null;
    let lastTimestamp = 0;

    const measureCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      cssWidth = Math.max(1, rect.width);
      cssHeight = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextWidth = Math.round(cssWidth * dpr);
      const nextHeight = Math.round(cssHeight * dpr);

      if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
        canvas.width = nextWidth;
        canvas.height = nextHeight;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      geometry = null;
      lastDrawKey = '';
    };

    const ensureGeometry = (frame: DecodedFrame): DrawGeometry => {
      const { iw, ih } = getFrameDimensions(frame);
      if (
        !geometry ||
        cachedSourceDims.iw !== iw ||
        cachedSourceDims.ih !== ih
      ) {
        cachedSourceDims = { iw, ih };
        geometry = computeDrawGeometry(iw, ih, cssWidth, cssHeight);
      }
      return geometry;
    };

    const getScrollProgress = (): number => {
      const rect = container.getBoundingClientRect();
      const scrollable = rect.height - window.innerHeight;
      if (scrollable <= 0) return 0;
      return clamp(-rect.top / scrollable, 0, 1);
    };

    const renderFrame = (progress: number, isMoving: boolean, force = false) => {
      const fadeProgress = clamp(progress / TEXT_FADE_END_PROGRESS, 0, 1);
      const textOpacity = 1 - fadeProgress;
      const translateY = fadeProgress * -24;

      if (overlayRef.current) {
        overlayRef.current.style.opacity = textOpacity.toFixed(3);
        overlayRef.current.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0)`;
        overlayRef.current.style.pointerEvents = textOpacity < 0.05 ? 'none' : 'auto';
      }

      if (cueRef.current) {
        const cueOpacity = clamp(1 - progress / 0.16, 0, 1);
        cueRef.current.style.opacity = cueOpacity.toFixed(3);
      }

      if (totalFrames === 0) return;

      const exactFrame = clamp(progress * (totalFrames - 1), 0, totalFrames - 1);
      const baseIndex = findNearestLoadedIndex(Math.floor(exactFrame));
      if (baseIndex < 0) {
        ctx.fillStyle = FRAME_BG_HEX;
        ctx.fillRect(0, 0, cssWidth, cssHeight);
        return;
      }

      const baseFrame = cachedFrames[baseIndex];
      if (!baseFrame) return;

      // Crossfade gently to the next pre-decoded frame ONLY while actively scrubbing for optical smoothness;
      // when settled, render the single exact nearest frame at 100% sharpness.
      const nextRawIndex = Math.min(totalFrames - 1, Math.floor(exactFrame) + 1);
      const nextFrame = cachedFrames[nextRawIndex];
      const frac = exactFrame - Math.floor(exactFrame);
      const canBlend =
        isMoving &&
        !reducedMotionQuery.matches &&
        nextFrame !== null &&
        nextRawIndex !== baseIndex &&
        frac > 0.02 &&
        frac < 0.98;

      const drawKey = canBlend
        ? `${baseIndex}:${nextRawIndex}:${frac.toFixed(2)}`
        : `${Math.round(exactFrame)}:${baseIndex}`;

      if (!force && drawKey === lastDrawKey) return;
      lastDrawKey = drawKey;

      const primaryIndex = !isMoving ? findNearestLoadedIndex(Math.round(exactFrame)) : baseIndex;
      const primaryFrame = cachedFrames[primaryIndex] ?? baseFrame;
      const geom = ensureGeometry(primaryFrame);

      ctx.globalAlpha = 1;
      ctx.fillStyle = FRAME_BG_HEX;
      ctx.fillRect(0, 0, cssWidth, cssHeight);

      if (canBlend && nextFrame) {
        ctx.drawImage(baseFrame, geom.dx, geom.dy, geom.drawWidth, geom.drawHeight);
        ctx.globalAlpha = frac;
        ctx.drawImage(nextFrame, geom.dx, geom.dy, geom.drawWidth, geom.drawHeight);
        ctx.globalAlpha = 1;
      } else {
        ctx.drawImage(primaryFrame, geom.dx, geom.dy, geom.drawWidth, geom.drawHeight);
      }
    };

    const tick = (timestamp: number) => {
      rafId = null;
      if (cancelled) return;

      const dt = lastTimestamp ? Math.min(timestamp - lastTimestamp, 50) : 16.667;
      lastTimestamp = timestamp;

      if (reducedMotionQuery.matches) {
        currentProgress = targetProgress;
      } else {
        // Silky frame-rate-independent lerp easing for fluid forward and backward scrubbing.
        const smoothing = 1 - Math.pow(1 - 0.085, dt / 16.667);
        currentProgress += (targetProgress - currentProgress) * smoothing;
      }

      const remaining = Math.abs(targetProgress - currentProgress);
      const isMoving = remaining >= 0.00025;
      if (!isMoving) {
        currentProgress = targetProgress;
      }

      renderFrame(currentProgress, isMoving);

      if (isMoving) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        lastTimestamp = 0;
      }
    };

    const scheduleTick = () => {
      if (rafId === null && !cancelled) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleScroll = () => {
      targetProgress = getScrollProgress();
      scheduleTick();
    };

    const handlePreloadProgress = (loaded: number, total: number, done: boolean) => {
      if (cancelled) return;
      setLoadProgress(total > 0 ? loaded / total : 1);
      setIsReady(done);
      if (rafId === null) {
        renderFrame(currentProgress, false, true);
      }
    };

    preloadListeners.add(handlePreloadProgress);
    startGlobalPreload();

    measureCanvas();
    targetProgress = getScrollProgress();
    currentProgress = targetProgress;
    renderFrame(currentProgress, false, true);

    const resizeObserver = new ResizeObserver(() => {
      measureCanvas();
      targetProgress = getScrollProgress();
      renderFrame(currentProgress, false, true);
      scheduleTick();
    });
    resizeObserver.observe(canvas);

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });

    return () => {
      cancelled = true;
      preloadListeners.delete(handlePreloadProgress);
      resizeObserver.disconnect();
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const progressPercent = Math.round(loadProgress * 100);

  return (
    <section
      id="top"
      ref={containerRef}
      aria-label="SplitLedger scroll showcase"
      className="relative z-20 h-[450vh] w-full"
      style={{ backgroundColor: FRAME_BG_HEX }}
    >
      <div
        className="sticky top-0 h-screen w-full overflow-hidden"
        style={{ backgroundColor: FRAME_BG_HEX }}
      >
        {/* True original-color sequence canvas — full-bleed cover, zero filter, zero overlay tint */}
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* Subtle bottom transition edge into the #09090B workspace below */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[12vh]"
          style={{
            background:
              'linear-gradient(to bottom, rgba(5, 14, 19, 0) 0%, rgba(9, 9, 11, 0.72) 65%, #09090B 100%)',
          }}
        />

        {/* Minimal centered hero copy — fades out smoothly by 30% scroll */}
        <div
          ref={overlayRef}
          className="absolute inset-x-0 top-14 sm:top-20 flex flex-col items-center px-6 text-center"
        >
          <h1 className="text-[44px] sm:text-[60px] leading-[1.06] font-semibold tracking-[-0.02em] text-[#FAFAFA]">
            SplitLedger
          </h1>
          <p className="mt-3 text-base sm:text-lg font-normal tracking-[-0.01em] text-[#A1A1AA]">
            Fair splits. Zero friction.
          </p>
        </div>

        {/* Bottom scroll cue & minimal preload bar */}
        <div
          ref={cueRef}
          className="pointer-events-none absolute inset-x-0 bottom-10 sm:bottom-12 flex flex-col items-center gap-3 px-6"
        >
          <div className="flex flex-col items-center gap-1.5 text-[#A1A1AA]">
            <span className="text-xs font-normal tracking-[0.02em]">Scroll to explore</span>
            <ChevronDown className="h-4 w-4 text-[#71717A]" strokeWidth={1.5} aria-hidden="true" />
          </div>

          <div
            aria-hidden={isReady}
            className="flex flex-col items-center gap-1.5 transition-opacity duration-300"
            style={{ opacity: isReady ? 0 : 1 }}
          >
            <div className="h-[1px] w-28 overflow-hidden bg-[#27272A]">
              <div
                className="h-full bg-[#FAFAFA] transition-transform duration-150 ease-out origin-left"
                style={{ transform: `scaleX(${loadProgress})` }}
              />
            </div>
            <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
              Loading {progressPercent}%
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
