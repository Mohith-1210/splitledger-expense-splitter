import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

// Dynamically discover all warm linen/coral/olive frames (001–228), excluding leftover dark tail frames (229–240).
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

// Exact warm linen edge color sampled from frames/ezgif-frame-001..228.jpg.
const FRAME_BG_HEX = '#C6BEAB';
const PRELOAD_CONCURRENCY = 8;

interface SideBeat {
  id: string;
  side: 'left' | 'right';
  eyebrow: string;
  lead: string;
  accent: string;
  body: string;
  fadeInStart: number;
  fullStart: number;
  fullEnd: number;
  fadeOutEnd: number;
  showCta?: boolean;
}

const SIDE_BEATS: SideBeat[] = [
  {
    id: 'beat-fair-splits',
    side: 'left',
    eyebrow: 'SplitLedger',
    lead: 'Fair splits.',
    accent: 'Zero friction.',
    body: 'One shared ledger for group trips, dinners, and everyday bills.',
    fadeInStart: 0.21,
    fullStart: 0.27,
    fullEnd: 0.36,
    fadeOutEnd: 0.41,
  },
  {
    id: 'beat-fewer-transfers',
    side: 'right',
    eyebrow: 'Fewer transfers',
    lead: 'Less back-and-forth.',
    accent: 'One clear plan to settle up.',
    body: 'Overlapping IOUs collapse into the minimum list of payouts automatically.',
    fadeInStart: 0.42,
    fullStart: 0.48,
    fullEnd: 0.56,
    fadeOutEnd: 0.61,
  },
  {
    id: 'beat-exact-precision',
    side: 'left',
    eyebrow: 'Exact precision',
    lead: 'Zero rounding drift.',
    accent: 'Calculated to the exact cent.',
    body: 'Integer-cent arithmetic distributes remainders fairly so every balance nets to zero.',
    fadeInStart: 0.62,
    fullStart: 0.68,
    fullEnd: 0.76,
    fadeOutEnd: 0.81,
  },
  {
    id: 'beat-shared-clarity',
    side: 'right',
    eyebrow: 'Shared clarity',
    lead: 'Every bill logged once.',
    accent: 'Every share balanced live.',
    body: 'Inspect net balances, trace payout paths, and compare contributions across three views.',
    fadeInStart: 0.82,
    fullStart: 0.88,
    fullEnd: 0.96,
    fadeOutEnd: 1.04,
    showCta: true,
  },
];

// Card horizontal shift stops (desktop viewport %) — always opposite the active side headline.
const SHIFT_KEYFRAMES: Array<[number, number]> = [
  [0, 0],
  [0.19, 0],
  [0.27, 19],
  [0.36, 19],
  [0.47, -19],
  [0.56, -19],
  [0.67, 19],
  [0.76, 19],
  [0.87, -19],
  [1, -19],
];

type DecodedFrame = ImageBitmap | HTMLImageElement;

// Module-level cache keeps decoded bitmaps pinned across tab switches (0ms return, zero eviction flicker).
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

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function sampleShiftX(progress: number): number {
  for (let i = 0; i < SHIFT_KEYFRAMES.length - 1; i++) {
    const [p0, v0] = SHIFT_KEYFRAMES[i];
    const [p1, v1] = SHIFT_KEYFRAMES[i + 1];
    if (progress <= p1) {
      const span = p1 - p0;
      const t = span > 0 ? smoothstep((progress - p0) / span) : 0;
      return v0 + (v1 - v0) * t;
    }
  }
  return SHIFT_KEYFRAMES[SHIFT_KEYFRAMES.length - 1][1];
}

function computeSideBeatState(
  progress: number,
  beat: SideBeat
): { opacity: number; offsetY: number } {
  if (progress <= beat.fadeInStart) return { opacity: 0, offsetY: 20 };
  if (progress < beat.fullStart) {
    const t = smoothstep((progress - beat.fadeInStart) / (beat.fullStart - beat.fadeInStart));
    return { opacity: t, offsetY: (1 - t) * 20 };
  }
  if (progress <= beat.fullEnd) return { opacity: 1, offsetY: 0 };
  if (progress < beat.fadeOutEnd) {
    const t = smoothstep((progress - beat.fullEnd) / (beat.fadeOutEnd - beat.fullEnd));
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

function computeScaledCardGeometry(
  iw: number,
  ih: number,
  cssWidth: number,
  cssHeight: number
): DrawGeometry {
  // Keep the translucent card & orbiting elements around 52–60% of the viewport with calm linen breathing room.
  const isDesktop = cssWidth >= 1024;
  const maxWidth = isDesktop ? Math.min(cssWidth * 0.5, 720) : cssWidth * 0.96;
  const maxHeight = isDesktop ? cssHeight * 1.18 : cssHeight * 0.86;
  const scale = Math.min(maxWidth / iw, maxHeight / ih);

  const drawWidth = iw * scale;
  const drawHeight = ih * scale;
  const dx = (cssWidth - drawWidth) * 0.5;
  const dy = (cssHeight - drawHeight) * (isDesktop ? 0.45 : 0.43);

  return { dx, dy, drawWidth, drawHeight };
}

interface HeroScrollStageProps {
  onStartSplitting: () => void;
}

export function HeroScrollStage({ onStartSplitting }: HeroScrollStageProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wordmarkRef = useRef<HTMLDivElement | null>(null);
  const cueRef = useRef<HTMLDivElement | null>(null);
  const beatRefs = useRef<Array<HTMLDivElement | null>>([]);

  const [loadProgress, setLoadProgress] = useState(
    FRAME_URLS.length === 0 ? 1 : preloadLoadedCount / FRAME_URLS.length
  );
  const [isReady, setIsReady] = useState(preloadComplete);

  useEffect(() => {
    const container = containerRef.current;
    const canvasWrap = canvasWrapRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvasWrap || !canvas) return;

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
      // Use untransformed layout dimensions so wrapper reveal scale(0.92) never skews geometry or breakpoints.
      cssWidth = Math.max(1, canvas.clientWidth);
      cssHeight = Math.max(1, canvas.clientHeight);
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

      // Rely on canvas-side edge feathering matched precisely to the drawn frame bounds (zero box seams, vivid coins).
      canvasWrap.style.maskImage = 'none';
      canvasWrap.style.webkitMaskImage = 'none';
    };

    const ensureGeometry = (frame: DecodedFrame): DrawGeometry => {
      const { iw, ih } = getFrameDimensions(frame);
      if (!geometry || cachedSourceDims.iw !== iw || cachedSourceDims.ih !== ih) {
        cachedSourceDims = { iw, ih };
        geometry = computeScaledCardGeometry(iw, ih, cssWidth, cssHeight);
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
      const isDesktop = window.innerWidth >= 1024;

      // 1. Opening full-screen "SplitLedger" wordmark (0.00 -> 0.19)
      if (wordmarkRef.current) {
        const exitT = smoothstep((progress - 0.06) / 0.12);
        const wordmarkOpacity = 1 - exitT;
        const wordmarkScale = 1 - exitT * 0.08;
        wordmarkRef.current.style.opacity = wordmarkOpacity.toFixed(3);
        wordmarkRef.current.style.transform = `translate3d(0, ${(-exitT * 24).toFixed(2)}px, 0) scale(${wordmarkScale.toFixed(3)})`;
      }

      // 2. Scroll cue fades quickly as user begins scrolling
      if (cueRef.current) {
        cueRef.current.style.opacity = clamp(1 - progress / 0.08, 0, 1).toFixed(3);
      }

      // 3. Scaled-down card canvas enters cleanly after opening wordmark and shifts opposite active text
      const revealT = smoothstep((progress - 0.11) / 0.1);
      const shiftXPercent = isDesktop ? sampleShiftX(progress) : 0;
      const shiftYPercent = isDesktop ? 0 : revealT * 14;
      const cardScale = 0.92 + revealT * 0.08;

      canvasWrap.style.opacity = revealT.toFixed(3);
      canvasWrap.style.transform = `translate3d(${shiftXPercent.toFixed(2)}%, ${shiftYPercent.toFixed(2)}%, 0) scale(${cardScale.toFixed(3)})`;

      // 4. Alternating left / right side editorial headlines
      SIDE_BEATS.forEach((beat, idx) => {
        const el = beatRefs.current[idx];
        if (!el) return;
        const { opacity, offsetY } = computeSideBeatState(progress, beat);
        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(0, ${offsetY.toFixed(2)}px, 0)`;
        el.style.pointerEvents = opacity > 0.25 && beat.showCta ? 'auto' : 'none';
      });

      if (totalFrames === 0) return;

      // Map card frames smoothly across scroll progress 0.12 -> 0.96 so the card unfolds on entry.
      const frameProgress = clamp((progress - 0.12) / 0.84, 0, 1);
      const exactFrame = frameProgress * (totalFrames - 1);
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

      // Feather strictly inside the drawn frame bounds into exact linen #C6BEAB so portrait frame borders vanish seamlessly.
      const edgeX = geom.drawWidth * (isDesktop ? 0.14 : 0.08);
      const edgeTop = Math.max(0, -geom.dy);
      const drawY = Math.max(0, geom.dy);
      const drawH = Math.min(cssHeight, geom.dy + geom.drawHeight) - drawY;

      if (edgeX > 1 && drawH > 0) {
        const leftGrad = ctx.createLinearGradient(geom.dx, 0, geom.dx + edgeX, 0);
        leftGrad.addColorStop(0, 'rgba(198, 190, 171, 1)');
        leftGrad.addColorStop(0.28, 'rgba(198, 190, 171, 0.72)');
        leftGrad.addColorStop(0.62, 'rgba(198, 190, 171, 0.24)');
        leftGrad.addColorStop(1, 'rgba(198, 190, 171, 0)');
        ctx.fillStyle = leftGrad;
        ctx.fillRect(geom.dx - 1, drawY, edgeX + 2, drawH);

        const rightStart = geom.dx + geom.drawWidth;
        const rightGrad = ctx.createLinearGradient(rightStart, 0, rightStart - edgeX, 0);
        rightGrad.addColorStop(0, 'rgba(198, 190, 171, 1)');
        rightGrad.addColorStop(0.28, 'rgba(198, 190, 171, 0.72)');
        rightGrad.addColorStop(0.62, 'rgba(198, 190, 171, 0.24)');
        rightGrad.addColorStop(1, 'rgba(198, 190, 171, 0)');
        ctx.fillStyle = rightGrad;
        ctx.fillRect(rightStart - edgeX - 1, drawY, edgeX + 2, drawH);
      }

      // Guard top/bottom borders on ultra-tall viewports where the frame sits fully inside the canvas height.
      if (geom.dy > -1) {
        const edgeY = geom.drawHeight * 0.1;
        const topGrad = ctx.createLinearGradient(0, geom.dy, 0, geom.dy + edgeY);
        topGrad.addColorStop(0, 'rgba(198, 190, 171, 1)');
        topGrad.addColorStop(0.45, 'rgba(198, 190, 171, 0.42)');
        topGrad.addColorStop(1, 'rgba(198, 190, 171, 0)');
        ctx.fillStyle = topGrad;
        ctx.fillRect(geom.dx - 1, geom.dy - 1, geom.drawWidth + 2, edgeY + 2);
      }
      const bottomEdge = geom.dy + geom.drawHeight;
      if (bottomEdge < cssHeight + 1 && edgeTop >= 0) {
        const edgeY = geom.drawHeight * 0.1;
        const botGrad = ctx.createLinearGradient(0, bottomEdge, 0, bottomEdge - edgeY);
        botGrad.addColorStop(0, 'rgba(198, 190, 171, 1)');
        botGrad.addColorStop(0.45, 'rgba(198, 190, 171, 0.42)');
        botGrad.addColorStop(1, 'rgba(198, 190, 171, 0)');
        ctx.fillStyle = botGrad;
        ctx.fillRect(geom.dx - 1, bottomEdge - edgeY - 1, geom.drawWidth + 2, edgeY + 2);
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
      className="relative z-20 h-[560vh] w-full"
      style={{ backgroundColor: FRAME_BG_HEX }}
    >
      <div
        className="sticky top-[106px] md:top-14 h-[calc(100vh-106px)] md:h-[calc(100vh-3.5rem)] w-full overflow-hidden"
        style={{ backgroundColor: FRAME_BG_HEX }}
      >
        {/* Scaled-down 3D Card Canvas with responsive soft radial mask matching the studio lighting */}
        <div
          ref={canvasWrapRef}
          style={{ opacity: 0 }}
          className="absolute inset-0 z-0 will-change-[transform,opacity]"
        >
          <canvas ref={canvasRef} className="block h-full w-full" />
        </div>

        {/* Clean vertical bottom fade blending into the #FFFFFF editorial shell below (behind text!) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[10vh]"
          style={{
            background:
              'linear-gradient(to bottom, rgba(198, 190, 171, 0) 0%, rgba(255, 255, 255, 0.72) 68%, #FFFFFF 100%)',
          }}
        />

        {/* Opening Full-Screen Bold Italic Serif "SplitLedger" Wordmark & Signature — zero card clutter behind it */}
        <div
          ref={wordmarkRef}
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center will-change-[transform,opacity]"
        >
          <h1 className="select-none pr-[0.06em] font-signature italic font-bold text-[clamp(3.3rem,14vw,12.5rem)] leading-[0.98] tracking-[-0.02em] text-[#151615]">
            SplitLedger
          </h1>
          <p className="mt-4 sm:mt-6 select-none font-signature italic font-bold text-[clamp(1.1rem,2.3vw,1.85rem)] tracking-[0.01em] text-[#2C3426]">
            Fair splits. Zero friction.
          </p>
        </div>

        {/* Alternating Left / Right Dedicated Side Headline Columns (vertically centered on desktop) */}
        {SIDE_BEATS.map((beat, idx) => {
          const isLeft = beat.side === 'left';
          return (
            <div
              key={beat.id}
              ref={(el) => {
                beatRefs.current[idx] = el;
              }}
              style={{ opacity: 0 }}
              className={`pointer-events-none absolute inset-x-0 top-6 z-20 flex flex-col px-6 will-change-[transform,opacity] lg:top-0 lg:bottom-0 lg:w-[42%] lg:justify-center lg:px-10 xl:px-14 ${
                isLeft
                  ? 'items-center text-center lg:left-0 lg:right-auto lg:items-start lg:text-left'
                  : 'items-center text-center lg:left-auto lg:right-0 lg:items-start lg:text-left'
              }`}
            >
              <div className="max-w-[360px] lg:max-w-[440px]">
                <span className="mb-2.5 inline-block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C6441]">
                  {beat.eyebrow}
                </span>
                <h2 className="text-[28px] sm:text-[34px] lg:text-[40px] leading-[1.06] font-medium tracking-tight text-[#151615]">
                  <span className="block">{beat.lead}</span>
                  <em className="mt-1 block font-serif text-[32px] sm:text-[40px] lg:text-[46px] xl:text-[48px] italic font-normal leading-[1.02] text-[#2C3426]">
                    {beat.accent}
                  </em>
                </h2>
                <p className="mt-3 sm:mt-4 text-[13.5px] sm:text-[15px] leading-relaxed text-[#464941]">
                  {beat.body}
                </p>

                {beat.showCta && (
                  <button
                    type="button"
                    onClick={onStartSplitting}
                    className="cta-pill mt-5 inline-flex h-11 items-center justify-between gap-3 rounded-xl pl-4 pr-2 text-xs font-medium tracking-tight cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5F7A52]"
                  >
                    <span>Open live splitter</span>
                    <span
                      aria-hidden="true"
                      className="cta-arrow grid h-7 w-7 place-items-center rounded-md bg-[#242424]"
                    >
                      <svg width="10" height="9" viewBox="0 0 9 8" fill="none" stroke="#E4E4E7" strokeWidth="1.2">
                        <path d="M0 4h8M4.8 .8 8 4 4.8 7.2" />
                      </svg>
                    </span>
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {/* Minimal bottom scroll cue & subtle preload bar */}
        <div
          ref={cueRef}
          className="pointer-events-none absolute inset-x-0 bottom-8 sm:bottom-10 z-20 flex flex-col items-center gap-3 px-6"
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
