import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import type { MotionValue } from 'framer-motion';

interface CoinConfig {
  id: string;
  left: string;
  top: string;
  size: number;
  opacity: number;
  driftY: number;
  driftX: number;
  rotateZ: number;
  rotateY: number;
  glint: 'emerald' | 'white';
  glyph: 'split' | 'dollar' | 'ring';
  desktopOnly?: boolean;
}

interface ReceiptConfig {
  id: string;
  left: string;
  top: string;
  width: number;
  height: number;
  opacity: number;
  driftY: number;
  driftX: number;
  rotateZ: number;
  rotateY: number;
  baseRotate: number;
  desktopOnly?: boolean;
}

// 12 minimalist metallic/monochrome SVG coins distributed along margins & open corridors.
const COINS: CoinConfig[] = [
  { id: 'c1', left: '4%', top: '8%', size: 42, opacity: 0.28, driftY: 280, driftX: 28, rotateZ: 190, rotateY: 360, glint: 'emerald', glyph: 'dollar' },
  { id: 'c2', left: '91%', top: '12%', size: 34, opacity: 0.26, driftY: 220, driftX: -24, rotateZ: -150, rotateY: 290, glint: 'white', glyph: 'split' },
  { id: 'c3', left: '11%', top: '34%', size: 28, opacity: 0.2, driftY: 360, driftX: 34, rotateZ: 240, rotateY: -420, glint: 'white', glyph: 'ring', desktopOnly: true },
  { id: 'c4', left: '84%', top: '30%', size: 48, opacity: 0.24, driftY: 320, driftX: -32, rotateZ: -210, rotateY: 380, glint: 'emerald', glyph: 'dollar' },
  { id: 'c5', left: '2%', top: '56%', size: 54, opacity: 0.22, driftY: 250, driftX: 22, rotateZ: 165, rotateY: 300, glint: 'emerald', glyph: 'split', desktopOnly: true },
  { id: 'c6', left: '94%', top: '52%', size: 30, opacity: 0.28, driftY: 380, driftX: -20, rotateZ: -260, rotateY: -360, glint: 'white', glyph: 'ring' },
  { id: 'c7', left: '18%', top: '18%', size: 24, opacity: 0.17, driftY: 410, driftX: 18, rotateZ: 280, rotateY: 460, glint: 'white', glyph: 'dollar', desktopOnly: true },
  { id: 'c8', left: '76%', top: '15%', size: 26, opacity: 0.18, driftY: 350, driftX: -28, rotateZ: -230, rotateY: -320, glint: 'emerald', glyph: 'ring', desktopOnly: true },
  { id: 'c9', left: '6%', top: '76%', size: 36, opacity: 0.27, driftY: 260, driftX: 30, rotateZ: 195, rotateY: 340, glint: 'white', glyph: 'split' },
  { id: 'c10', left: '88%', top: '72%', size: 44, opacity: 0.25, driftY: 300, driftX: -36, rotateZ: -175, rotateY: 390, glint: 'emerald', glyph: 'dollar' },
  { id: 'c11', left: '46%', top: '14%', size: 28, opacity: 0.16, driftY: 430, driftX: 16, rotateZ: 215, rotateY: 410, glint: 'emerald', glyph: 'split', desktopOnly: true },
  { id: 'c12', left: '52%', top: '68%', size: 32, opacity: 0.16, driftY: 290, driftX: -22, rotateZ: -185, rotateY: -310, glint: 'white', glyph: 'ring' },
];

// 5 translucent mini receipt / split-card silhouettes drifting quietly behind the main cards.
const RECEIPTS: ReceiptConfig[] = [
  { id: 'r1', left: '3%', top: '24%', width: 68, height: 88, opacity: 0.22, driftY: 190, driftX: 20, rotateZ: -16, rotateY: 28, baseRotate: -8 },
  { id: 'r2', left: '89%', top: '40%', width: 76, height: 50, opacity: 0.2, driftY: 240, driftX: -18, rotateZ: 18, rotateY: -30, baseRotate: 9 },
  { id: 'r3', left: '13%', top: '64%', width: 70, height: 46, opacity: 0.17, driftY: 280, driftX: 24, rotateZ: 14, rotateY: 26, baseRotate: 6, desktopOnly: true },
  { id: 'r4', left: '82%', top: '6%', width: 60, height: 78, opacity: 0.18, driftY: 210, driftX: -14, rotateZ: -20, rotateY: -24, baseRotate: 11, desktopOnly: true },
  { id: 'r5', left: '86%', top: '82%', width: 66, height: 84, opacity: 0.19, driftY: 170, driftX: -16, rotateZ: 12, rotateY: 22, baseRotate: -7 },
];

function ParallaxCoin({
  coin,
  progress,
  reduced,
}: {
  coin: CoinConfig;
  progress: MotionValue<number>;
  reduced: boolean;
}) {
  const y = useTransform(progress, [0, 1], reduced ? [0, 0] : [-coin.driftY * 0.35, coin.driftY * 0.65]);
  const x = useTransform(progress, [0, 1], reduced ? [0, 0] : [-coin.driftX * 0.4, coin.driftX * 0.6]);
  const rotateZ = useTransform(progress, [0, 1], reduced ? [0, 0] : [0, coin.rotateZ]);
  const rotateY = useTransform(progress, [0, 1], reduced ? [0, 0] : [0, coin.rotateY]);

  const glintColor = coin.glint === 'emerald' ? '#10B981' : '#FAFAFA';
  const rimStroke = coin.glint === 'emerald' ? '#3F3F46' : '#52525B';

  return (
    <motion.div
      className={`absolute will-change-transform ${coin.desktopOnly ? 'hidden sm:block' : ''}`}
      style={{
        left: coin.left,
        top: coin.top,
        width: coin.size,
        height: coin.size,
        opacity: coin.opacity,
        y,
        x,
        rotateZ,
        rotateY,
        transformStyle: 'preserve-3d',
      }}
    >
      <svg viewBox="0 0 48 48" fill="none" className="h-full w-full">
        {/* Outer metallic zinc rim */}
        <circle cx="24" cy="24" r="22" fill="#111113" fillOpacity="0.65" stroke={rimStroke} strokeWidth="1.25" />
        {/* Inner milled groove */}
        <circle cx="24" cy="24" r="17" stroke="#27272A" strokeWidth="1" strokeDasharray="3 2.5" />
        {/* Delicate specular inner arc glint */}
        <path
          d="M 11.5 14 A 16 16 0 0 1 32 9.5"
          stroke={glintColor}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeOpacity="0.7"
        />
        {coin.glyph === 'dollar' && (
          <path
            d="M24 14v20M28 18.5c0-1.9-1.8-3-4-3s-4 1.1-4 3 1.8 2.6 4 3 4 1.1 4 3-1.8 3-4 3-4-1.1-4-3"
            stroke={glintColor}
            strokeOpacity="0.75"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {coin.glyph === 'split' && (
          <>
            <rect x="14" y="18.5" width="13" height="3.2" rx="1" fill={glintColor} fillOpacity="0.68" />
            <rect x="21" y="26.3" width="13" height="3.2" rx="1" fill={glintColor} fillOpacity="0.45" />
          </>
        )}
        {coin.glyph === 'ring' && (
          <circle cx="24" cy="24" r="6" stroke={glintColor} strokeOpacity="0.58" strokeWidth="1.25" />
        )}
      </svg>
    </motion.div>
  );
}

function ParallaxReceipt({
  item,
  progress,
  reduced,
}: {
  item: ReceiptConfig;
  progress: MotionValue<number>;
  reduced: boolean;
}) {
  const y = useTransform(progress, [0, 1], reduced ? [0, 0] : [-item.driftY * 0.3, item.driftY * 0.7]);
  const x = useTransform(progress, [0, 1], reduced ? [0, 0] : [-item.driftX * 0.3, item.driftX * 0.7]);
  const rotateZ = useTransform(
    progress,
    [0, 1],
    reduced ? [item.baseRotate, item.baseRotate] : [item.baseRotate, item.baseRotate + item.rotateZ]
  );
  const rotateY = useTransform(progress, [0, 1], reduced ? [0, 0] : [0, item.rotateY]);

  const isCard = item.width > item.height;

  return (
    <motion.div
      className={`absolute will-change-transform ${item.desktopOnly ? 'hidden sm:block' : ''}`}
      style={{
        left: item.left,
        top: item.top,
        width: item.width,
        height: item.height,
        opacity: item.opacity,
        y,
        x,
        rotateZ,
        rotateY,
        transformStyle: 'preserve-3d',
      }}
    >
      {isCard ? (
        <svg viewBox="0 0 80 52" fill="none" className="h-full w-full">
          <rect x="1" y="1" width="78" height="50" rx="6" fill="#111113" fillOpacity="0.55" stroke="#3F3F46" strokeWidth="1" />
          <rect x="9" y="11" width="12" height="9" rx="2" stroke="#52525B" strokeWidth="1" />
          <path d="M9 31h28M9 38h18" stroke="#3F3F46" strokeWidth="1.25" strokeLinecap="round" />
          <path d="M54 13h16" stroke="#10B981" strokeOpacity="0.65" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="65" cy="36" r="4" stroke="#52525B" strokeWidth="1" />
        </svg>
      ) : (
        <svg viewBox="0 0 68 88" fill="none" className="h-full w-full">
          <path
            d="M4 6a4 4 0 0 1 4-4h52a4 4 0 0 1 4 4v77l-7.5-4.5L49 83l-7.5-4.5L34 83l-7.5-4.5L19 83l-7.5-4.5L4 83V6Z"
            fill="#111113"
            fillOpacity="0.55"
            stroke="#3F3F46"
            strokeWidth="1"
          />
          <rect x="14" y="14" width="24" height="3" rx="1.5" fill="#52525B" />
          <path d="M14 28h40M14 38h28M14 48h34" stroke="#27272A" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="14" y1="60" x2="54" y2="60" stroke="#3F3F46" strokeDasharray="3 3" strokeWidth="1" />
          <rect x="34" y="67" width="20" height="3.5" rx="1.5" fill="#10B981" fillOpacity="0.6" />
        </svg>
      )}
    </motion.div>
  );
}

/**
 * Fixed, non-interactive parallax layer rendering monochrome/emerald metallic coins
 * and translucent mini receipt/card silhouettes driven directly by vertical scroll progress.
 */
export function AmbientScrollParallax() {
  const prefersReduced = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    mass: 0.25,
    restDelta: 0.0005,
  });

  const progress = prefersReduced ? scrollYProgress : smoothProgress;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{ perspective: '960px' }}
    >
      {RECEIPTS.map((item) => (
        <ParallaxReceipt
          key={item.id}
          item={item}
          progress={progress}
          reduced={prefersReduced}
        />
      ))}
      {COINS.map((coin) => (
        <ParallaxCoin
          key={coin.id}
          coin={coin}
          progress={progress}
          reduced={prefersReduced}
        />
      ))}
    </div>
  );
}
