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

const PRELOAD_CONCURRENCY = 8;
const TEXT_FADE_END_PROGRESS = 0.3;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function findNearestLoadedFrame(
  frames: Array<HTMLImageElement | null>,
  targetIndex: number
): HTMLImageElement | null {
  const exact = frames[targetIndex];
  if (exact) return exact;

  for (let offset = 1; offset < frames.length; offset++) {
    const prev = targetIndex - offset;
    if (prev >= 0 && frames[prev]) return frames[prev];
    const next = targetIndex + offset;
    if (next < frames.length && frames[next]) return frames[next];
  }
  return null;
}

function drawStageFrame(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  cssWidth: number,
  cssHeight: number
) {
  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  const iw = image.naturalWidth;
  const ih = image.naturalHeight;
  if (!iw || !ih) return;

  const isLandscape = cssWidth > cssHeight * 1.1;
  const coverScale = Math.max(cssWidth / iw, cssHeight / ih);

  // On landscape viewports, portrait 9:16 frames would crop floating coins at full cover zoom.
  // Scale to fit the active 3D sculpture comfortably and feather the frame edges into #09090B.
  const scale = isLandscape
    ? Math.min(coverScale, Math.max(cssHeight / (ih * 0.56), (cssWidth * 0.62) / iw))
    : coverScale;

  const drawWidth = iw * scale;
  const drawHeight = ih * scale;

  const anchorY = isLandscape ? 0.455 : 0.49;
  const dx = (cssWidth - drawWidth) * 0.5;
  const dy = (cssHeight - drawHeight) * anchorY;

  ctx.drawImage(image, dx, dy, drawWidth, drawHeight);

  // Feather the left/right edges when the portrait frame sits narrower than the viewport
  // so there is never a hard seam against the matte obsidian #09090B canvas.
  if (dx > 0) {
    const featherX = Math.max(48, drawWidth * 0.16);
    const leftFade = ctx.createLinearGradient(dx, 0, dx + featherX, 0);
    leftFade.addColorStop(0, '#09090B');
    leftFade.addColorStop(0.55, 'rgba(9, 9, 11, 0.45)');
    leftFade.addColorStop(1, 'rgba(9, 9, 11, 0)');
    ctx.fillStyle = leftFade;
    ctx.fillRect(dx - 2, 0, featherX + 2, cssHeight);

    const rightStart = dx + drawWidth;
    const rightFade = ctx.createLinearGradient(rightStart, 0, rightStart - featherX, 0);
    rightFade.addColorStop(0, '#09090B');
    rightFade.addColorStop(0.55, 'rgba(9, 9, 11, 0.45)');
    rightFade.addColorStop(1, 'rgba(9, 9, 11, 0)');
    ctx.fillStyle = rightFade;
    ctx.fillRect(rightStart - featherX, 0, featherX + 2, cssHeight);
  }
}

export function HeroScrollStage() {
  const containerRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const cueRef = useRef<HTMLDivElement | null>(null);

  const [loadProgress, setLoadProgress] = useState(FRAME_URLS.length === 0 ? 1 : 0);
  const [isReady, setIsReady] = useState(FRAME_URLS.length === 0);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const totalFrames = FRAME_URLS.length;
    const images: Array<HTMLImageElement | null> = new Array(totalFrames).fill(null);
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    let cancelled = false;
    let cssWidth = 0;
    let cssHeight = 0;
    let targetProgress = 0;
    let currentProgress = 0;
    let lastDrawnFrame: HTMLImageElement | null = null;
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
    };

    const getScrollProgress = (): number => {
      const rect = container.getBoundingClientRect();
      const scrollable = rect.height - window.innerHeight;
      if (scrollable <= 0) return 0;
      return clamp(-rect.top / scrollable, 0, 1);
    };

    const renderAtProgress = (progress: number, force = false) => {
      // Smoothly fade the hero headline and scroll cue to opacity 0 by 30% scroll.
      const fadeProgress = clamp(progress / TEXT_FADE_END_PROGRESS, 0, 1);
      const textOpacity = 1 - fadeProgress;
      const translateY = fadeProgress * -28;

      if (overlayRef.current) {
        overlayRef.current.style.opacity = textOpacity.toFixed(3);
        overlayRef.current.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0)`;
        overlayRef.current.style.pointerEvents = textOpacity < 0.05 ? 'none' : 'auto';
      }

      if (cueRef.current) {
        const cueOpacity = clamp(1 - progress / 0.18, 0, 1);
        cueRef.current.style.opacity = cueOpacity.toFixed(3);
      }

      if (totalFrames === 0) return;

      const targetIndex = clamp(Math.round(progress * (totalFrames - 1)), 0, totalFrames - 1);
      const frame = findNearestLoadedFrame(images, targetIndex);
      if (frame && (force || frame !== lastDrawnFrame)) {
        drawStageFrame(ctx, frame, cssWidth, cssHeight);
        lastDrawnFrame = frame;
      }
    };

    const tick = (timestamp: number) => {
      rafId = null;
      if (cancelled) return;

      const dt = lastTimestamp ? Math.min(timestamp - lastTimestamp, 64) : 16.667;
      lastTimestamp = timestamp;

      if (reducedMotionQuery.matches) {
        currentProgress = targetProgress;
      } else {
        // Frame-rate independent exponential smoothing toward scroll target for silky 240-frame scrubbing.
        const smoothing = 1 - Math.pow(1 - 0.1, dt / 16.667);
        currentProgress += (targetProgress - currentProgress) * smoothing;
      }

      const remaining = Math.abs(targetProgress - currentProgress);
      if (remaining < 0.0004) {
        currentProgress = targetProgress;
      }

      renderAtProgress(currentProgress);

      if (remaining >= 0.0004) {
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

    measureCanvas();
    targetProgress = getScrollProgress();
    currentProgress = targetProgress;
    renderAtProgress(currentProgress, true);

    const resizeObserver = new ResizeObserver(() => {
      measureCanvas();
      targetProgress = getScrollProgress();
      renderAtProgress(currentProgress, true);
      scheduleTick();
    });
    resizeObserver.observe(canvas);

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });

    // Preload all frames: keyframe stride first for immediate responsiveness, then remainder in parallel batches.
    if (totalFrames > 0) {
      let loadedCount = 0;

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
      const stride = Math.max(1, Math.floor(totalFrames / 20));
      for (let i = stride; i < totalFrames - 1; i += stride) {
        pushIndex(i);
      }

      const remainingIndices: number[] = [];
      for (let i = 0; i < totalFrames; i++) {
        if (!seen.has(i)) remainingIndices.push(i);
      }

      const loadOrder = [...priorityIndices, ...remainingIndices];

      const loadSingleFrame = (index: number): Promise<void> =>
        new Promise((resolve) => {
          const img = new Image();
          img.decoding = 'async';
          img.src = FRAME_URLS[index];

          const finalize = (success: boolean) => {
            if (cancelled) {
              resolve();
              return;
            }
            if (success) {
              images[index] = img;
              const targetIndex = clamp(
                Math.round(currentProgress * (totalFrames - 1)),
                0,
                totalFrames - 1
              );
              if (
                index === 0 ||
                !lastDrawnFrame ||
                Math.abs(index - targetIndex) < 2
              ) {
                renderAtProgress(currentProgress, true);
              }
            }
            loadedCount += 1;
            if (
              loadedCount === 1 ||
              loadedCount === totalFrames ||
              loadedCount % 6 === 0
            ) {
              setLoadProgress(loadedCount / totalFrames);
            }
            if (loadedCount === totalFrames) {
              setIsReady(true);
              renderAtProgress(currentProgress, true);
            }
            resolve();
          };

          img.onload = () => {
            if (typeof img.decode === 'function') {
              img.decode().then(() => finalize(true), () => finalize(true));
            } else {
              finalize(true);
            }
          };
          img.onerror = () => finalize(false);
        });

      const runPreloadPool = async () => {
        // Ensure frame 0 completes immediately before fanning out to the rest.
        await loadSingleFrame(loadOrder[0]);
        let cursor = 1;

        const workers = Array.from(
          { length: Math.min(PRELOAD_CONCURRENCY, Math.max(0, loadOrder.length - 1)) },
          async () => {
            while (!cancelled) {
              const nextPos = cursor;
              cursor += 1;
              if (nextPos >= loadOrder.length) break;
              await loadSingleFrame(loadOrder[nextPos]);
            }
          }
        );

        await Promise.all(workers);
      };

      void runPreloadPool();
    }

    return () => {
      cancelled = true;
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
      className="relative h-[300vh] w-full bg-[#09090B]"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden bg-[#09090B]">
        {/* Sequence Canvas — desaturated slightly so the metallic card & coins harmonize with obsidian carbon */}
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          style={{
            filter: 'saturate(0.16) contrast(1.08) brightness(0.84)',
          }}
        />

        {/* Top scrim so the navigation bar and centered headline retain crisp readability on every frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[44vh]"
          style={{
            background:
              'linear-gradient(to bottom, rgba(9, 9, 11, 0.84) 0%, rgba(9, 9, 11, 0.42) 44%, rgba(9, 9, 11, 0) 100%)',
          }}
        />

        {/* Subtle radial edge vignette to melt cool frame edges into matte #09090B */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 78% 72% at 50% 48%, rgba(9, 9, 11, 0) 42%, rgba(9, 9, 11, 0.62) 82%, rgba(9, 9, 11, 0.96) 100%)',
          }}
        />

        {/* Seamless vertical bottom blend into the #09090B Live Splitter workspace */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[36vh]"
          style={{
            background:
              'linear-gradient(to bottom, rgba(9, 9, 11, 0) 0%, rgba(9, 9, 11, 0.72) 48%, #09090B 82%, #09090B 100%)',
          }}
        />

        {/* Minimal centered hero copy — fades out smoothly by 30% scroll */}
        <div
          ref={overlayRef}
          className="absolute inset-x-0 top-14 sm:top-20 flex flex-col items-center px-6 text-center will-change-[opacity,transform]"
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
          className="pointer-events-none absolute inset-x-0 bottom-10 sm:bottom-12 flex flex-col items-center gap-3 px-6 will-change-opacity"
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
