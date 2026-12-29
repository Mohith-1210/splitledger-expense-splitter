import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

// Dynamically discover all frames inside `frames/` and exclude the 12 leftover dark tail frames (229–240)
// from the previous sequence so the warm linen/coral/olive animation plays cleanly end-to-end.
const frameModules = import.meta.glob(
  [
    '../../frames/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}',
    '!../../frames/ezgif-frame-229.jpg',
    '!../../frames/ezgif-frame-230.jpg',
    '!../../frames/ezgif-frame-231.jpg',
    '!../../frames/ezgif-frame-232.jpg',
    '!../../frames/ezgif-frame-233.jpg',
    '!../../frames/ezgif-frame-234.jpg',
    '!../../frames/ezgif-frame-235.jpg',
    '!../../frames/ezgif-frame-236.jpg',
    '!../../frames/ezgif-frame-237.jpg',
    '!../../frames/ezgif-frame-238.jpg',
    '!../../frames/ezgif-frame-239.jpg',
    '!../../frames/ezgif-frame-240.jpg',
  ],
  {
    eager: true,
    query: '?url',
    import: 'default',
  }
) as Record<string, string>;

const FRAME_URLS: string[] = Object.entries(frameModules)
  .sort(([pathA], [pathB]) => pathA.localeCompare(pathB, undefined, { numeric: true }))
  .map(([, url]) => url);

// Exact measured warm linen corner color sampled from frames/ezgif-frame-001..228.jpg.
const FRAME_BG_HEX = '#C6BEAB';
const PRELOAD_CONCURRENCY = 8;

interface ScrollBeat {
  id: string;
  eyebrow?: string;
  lead: string;
  accent: string;
  sub?: string;
  fadeInStart: number;
  fullStart: number;
  fullEnd: number;
  fadeOutEnd: number;
  isHero?: boolean;
  showCta?: boolean;
}

const SCROLL_BEATS: ScrollBeat[] = [
  {
    id: 'beat-hero',
    lead: 'SplitLedger',
    accent: 'Fair splits. Zero friction.',
    fadeInStart: 0,
    fullStart: 0,
    fullEnd: 0.14,
    fadeOutEnd: 0.24,
    isHero: true,
  },
  {
    id: 'beat-clarity',
    eyebrow: 'Shared clarity',
    lead: 'Every bill logged once.',
    accent: 'Every share balanced automatically.',
    fadeInStart: 0.25,
    fullStart: 0.31,
    fullEnd: 0.43,
    fadeOutEnd: 0.5,
  },
  {
    id: 'beat-precision',
    eyebrow: 'Exact precision',
    lead: 'Zero rounding drift.',
    accent: 'Calculated to the exact cent.',
    fadeInStart: 0.52,
    fullStart: 0.58,
    fullEnd: 0.7,
    fadeOutEnd: 0.76,
  },
  {
    id: 'beat-settle',
    eyebrow: 'Fewer transfers',
    lead: 'Less back-and-forth.',
    accent: 'One clear plan to settle up.',
    fadeInStart: 0.78,
    fullStart: 0.84,
    fullEnd: 0.94,
    fadeOutEnd: 1.02,
    showCta: true,
  },
];

type DecodedFrame = ImageBitmap | HTMLImageElement;

// Module-level cache keeps decoded bitmaps pinned across tab switches (0ms instant return, zero eviction flicker).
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
      if (window.innerWidth < 768) {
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
    if (decoded) cachedFrames[index] = decoded;
    preloadLoadedCount += 1;
    if (preloadLoadedCount === totalFrames) preloadComplete = true;
    if (
      preloadLoadedCount === 1 ||
      preloadLoadedCount === totalFrames ||
      preloadLoadedCount % 4 === 0
    ) {
      notifyPreloadListeners();
    }
  };

  void (async () => {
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

function computeBeatOpacity(progress: number, beat: ScrollBeat): { opacity: number; offsetY: number } {
  if (beat.isHero) {
    if (progress <= beat.fullEnd) return { opacity: 1, offsetY: 0 };
    if (progress >= beat.fadeOutEnd) return { opacity: 0, offsetY: -22 };
    const t = (progress - beat.fullEnd) / (beat.fadeOutEnd - beat.fullEnd);
    return { opacity: 1 - t, offsetY: -22 * t };
  }

  if (progress <= beat.fadeInStart) return { opacity: 0, offsetY: 18 };
  if (progress < beat.fullStart) {
    const t = (progress - beat.fadeInStart) / (beat.fullStart - beat.fadeInStart);
    return { opacity: t, offsetY: (1 - t) * 18 };
  }
  if (progress <= beat.fullEnd) return { opacity: 1, offsetY: 0 };
  if (progress < beat.fadeOutEnd) {
    const t = (progress - beat.fullEnd) / (beat.fadeOutEnd - beat.fullEnd);
    return { opacity: 1 - t, offsetY: -18 * t };
  }
  return { opacity: 0, offsetY: -18 };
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
  // True full-bleed object-fit: cover preserving 100% original warm linen/coral/olive frame colors.
  const scale = Math.max(cssWidth / iw, cssHeight / ih);
  const drawWidth = iw * scale;
  const drawHeight = ih * scale;
  const anchorY = cssWidth > cssHeight * 1.1 ? 0.455 : 0.49;

  return {
    dx: (cssWidth - drawWidth) * 0.5,
    dy: (cssHeight - drawHeight) * anchorY,
    drawWidth,
    drawHeight,
  };
}

interface HeroScrollStageProps {
  onStartSplitting: () => void;
}

export function HeroScrollStage({ onStartSplitting }: HeroScrollStageProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const beatRefs = useRef<Array<HTMLDivElement | null>>([]);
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
      if (!geometry || cachedSourceDims.iw !== iw || cachedSourceDims.ih !== ih) {
        cachedSourceDims = { iw, ih };
        geometry = computeDrawGeometry(iw, ih, cssWidth, cssHeight);
      }
      return geometry;
    };

    const getScrollProgress = (): number => {
      const rect = container.getBoundingClientRect();
      const stickyTop = window.innerWidth < 768 ? 106 : 56;
      const stageHeight = Math.max(1, window.innerHeight - stickyTop);
      const scrollable = rect.height - stageHeight;
      if (scrollable <= 0) return 0;
      return clamp((stickyTop - rect.top) / scrollable, 0, 1);
    };

    const renderFrame = (progress: number, isMoving: boolean, force = false) => {
      // Update all scroll-synced editorial statements directly (zero React re-renders per frame).
      SCROLL_BEATS.forEach((beat, idx) => {
        const el = beatRefs.current[idx];
        if (!el) return;
        const { opacity, offsetY } = computeBeatOpacity(progress, beat);
        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(0, ${offsetY.toFixed(2)}px, 0)`;
        el.style.pointerEvents = opacity > 0.25 && beat.showCta ? 'auto' : 'none';
      });

      if (cueRef.current) {
        const cueOpacity = clamp(1 - progress / 0.14, 0, 1);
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
        const smoothing = 1 - Math.pow(1 - 0.085, dt / 16.667);
        currentProgress += (targetProgress - currentProgress) * smoothing;
      }

      const remaining = Math.abs(targetProgress - currentProgress);
      const isMoving = remaining >= 0.00025;
      if (!isMoving) currentProgress = targetProgress;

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
      className="relative z-20 h-[460vh] w-full"
      style={{ backgroundColor: FRAME_BG_HEX }}
    >
      <div
        className="sticky top-[106px] md:top-14 h-[calc(100vh-106px)] md:h-[calc(100vh-3.5rem)] w-full overflow-hidden"
        style={{ backgroundColor: FRAME_BG_HEX }}
      >
        {/* Pure untouched warm linen / coral / olive frame sequence canvas */}
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* Clean vertical bottom fade blending seamlessly into the white editorial shell */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[16vh]"
          style={{
            background:
              'linear-gradient(to bottom, rgba(198, 190, 171, 0) 0%, rgba(255, 255, 255, 0.72) 64%, #FFFFFF 100%)',
          }}
        />

        {/* Scroll-Synced Professional Editorial Statements */}
        {SCROLL_BEATS.map((beat, idx) => (
          <div
            key={beat.id}
            ref={(el) => {
              beatRefs.current[idx] = el;
            }}
            style={{ opacity: beat.isHero ? 1 : 0 }}
            className={`pointer-events-none absolute inset-x-0 flex flex-col items-center px-4 text-center will-change-[opacity,transform] ${
              beat.isHero ? 'top-10 sm:top-14' : 'top-4 sm:top-6'
            }`}
          >
            {beat.isHero ? (
              <>
                <h1 className="text-[46px] sm:text-[64px] leading-[1.02] font-semibold tracking-tighter text-[#151615]">
                  {beat.lead}
                </h1>
                <p className="mt-2 font-serif text-[26px] sm:text-[34px] italic font-normal leading-tight text-[#2C3426]">
                  {beat.accent}
                </p>
              </>
            ) : (
              <div className="inline-flex max-w-xl flex-col items-center rounded-2xl border border-[#2C3426]/10 bg-[#FAF9F5]/84 px-5 py-3 sm:px-7 sm:py-4 shadow-[0_6px_24px_rgba(21,22,21,0.06)] backdrop-blur-md">
                {beat.eyebrow && (
                  <span className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5F7A52]">
                    {beat.eyebrow}
                  </span>
                )}
                <p className="text-[22px] sm:text-[32px] leading-[1.12] font-medium tracking-tight text-[#151615]">
                  <span className="block">{beat.lead}</span>
                  <em className="block font-serif text-[27px] sm:text-[40px] italic font-normal text-[#2C3426]">
                    {beat.accent}
                  </em>
                </p>

                {beat.showCta && (
                  <button
                    type="button"
                    onClick={onStartSplitting}
                    className="cta-pill mt-4 inline-flex h-10 items-center justify-between gap-3 rounded-xl pl-4 pr-2 text-xs font-medium tracking-tight cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5F7A52]"
                  >
                    <span>Open live splitter</span>
                    <span
                      aria-hidden="true"
                      className="cta-arrow grid h-6 w-6 place-items-center rounded-md bg-[#242424]"
                    >
                      <svg width="9" height="8" viewBox="0 0 9 8" fill="none" stroke="#E4E4E7" strokeWidth="1.2">
                        <path d="M0 4h8M4.8 .8 8 4 4.8 7.2" />
                      </svg>
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        ))}

        {/* Bottom scroll cue & subtle preload progress indicator */}
        <div
          ref={cueRef}
          className="pointer-events-none absolute inset-x-0 bottom-8 sm:bottom-10 flex flex-col items-center gap-3 px-6"
        >
          <div className="flex flex-col items-center gap-1 text-[#3B3E34]">
            <span className="text-xs font-medium tracking-[0.02em]">Scroll to explore</span>
            <ChevronDown className="h-4 w-4 text-[#5B5E56]" strokeWidth={1.6} aria-hidden="true" />
          </div>

          <div
            aria-hidden={isReady}
            className="flex flex-col items-center gap-1.5 transition-opacity duration-300"
            style={{ opacity: isReady ? 0 : 1 }}
          >
            <div className="h-[2px] w-28 overflow-hidden rounded-full bg-[#2C3426]/15">
              <div
                className="h-full origin-left bg-[#2C3426] transition-transform duration-150 ease-out"
                style={{ transform: `scaleX(${loadProgress})` }}
              />
            </div>
            <span className="font-mono text-[11px] font-medium text-[#3B3E34] tabular-nums">
              Loading {progressPercent}%
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
