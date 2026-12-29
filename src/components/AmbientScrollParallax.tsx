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
  tone: 'olive' | 'coral';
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

const COINS: CoinConfig[] = [
  { id: 'c1', left: '1.5%', top: '12%', size: 38, opacity: 0.34, driftY: 260, driftX: 16, rotateZ: 180, rotateY: 320, tone: 'olive', glyph: 'dollar' },
  { id: 'c2', left: '95%', top: '18%', size: 32, opacity: 0.34, driftY: 220, driftX: -18, rotateZ: -140, rotateY: 260, tone: 'coral', glyph: 'split' },
  { id: 'c3', left: '0.8%', top: '48%', size: 42, opacity: 0.28, driftY: 310, driftX: 18, rotateZ: 210, rotateY: -360, tone: 'coral', glyph: 'ring', desktopOnly: true },
  { id: 'c4', left: '96%', top: '52%', size: 36, opacity: 0.3, driftY: 280, driftX: -14, rotateZ: -190, rotateY: 300, tone: 'olive', glyph: 'dollar', desktopOnly: true },
  { id: 'c5', left: '2%', top: '80%', size: 30, opacity: 0.32, driftY: 200, driftX: 20, rotateZ: 160, rotateY: 280, tone: 'olive', glyph: 'split' },
  { id: 'c6', left: '94.5%', top: '82%', size: 34, opacity: 0.3, driftY: 240, driftX: -16, rotateZ: -175, rotateY: -280, tone: 'coral', glyph: 'ring' },
];

const RECEIPTS: ReceiptConfig[] = [
  { id: 'r1', left: '0.5%', top: '30%', width: 48, height: 64, opacity: 0.28, driftY: 180, driftX: 14, rotateZ: -12, rotateY: 20, baseRotate: -7, desktopOnly: true },
  { id: 'r2', left: '95.5%', top: '34%', width: 52, height: 34, opacity: 0.28, driftY: 210, driftX: -12, rotateZ: 14, rotateY: -22, baseRotate: 8, desktopOnly: true },
  { id: 'r3', left: '1%', top: '66%', width: 50, height: 34, opacity: 0.25, driftY: 220, driftX: 14, rotateZ: 10, rotateY: 18, baseRotate: 6, desktopOnly: true },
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
  const y = useTransform(progress, [0, 1], reduced ? [0, 0] : [-coin.driftY * 0.3, coin.driftY * 0.7]);
  const x = useTransform(progress, [0, 1], reduced ? [0, 0] : [-coin.driftX * 0.3, coin.driftX * 0.7]);
  const rotateZ = useTransform(progress, [0, 1], reduced ? [0, 0] : [0, coin.rotateZ]);
  const rotateY = useTransform(progress, [0, 1], reduced ? [0, 0] : [0, coin.rotateY]);

  const accent = coin.tone === 'coral' ? '#FA7F62' : '#5F7A52';
  const fill = coin.tone === 'coral' ? '#FFE2DA' : '#EFF2E9';

  return (
    <motion.div
      className={`absolute will-change-transform ${coin.desktopOnly ? 'hidden xl:block' : ''}`}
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
        <circle cx="24" cy="24" r="22" fill={fill} stroke={accent} strokeWidth="1.25" />
        <circle cx="24" cy="24" r="17" stroke={accent} strokeOpacity="0.45" strokeWidth="1" strokeDasharray="3 2.5" />
        {coin.glyph === 'dollar' && (
          <path
            d="M24 14v20M28 18.5c0-1.9-1.8-3-4-3s-4 1.1-4 3 1.8 2.6 4 3 4 1.1 4 3-1.8 3-4 3-4-1.1-4-3"
            stroke={accent}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {coin.glyph === 'split' && (
          <>
            <rect x="14" y="18.5" width="13" height="3.2" rx="1" fill={accent} />
            <rect x="21" y="26.3" width="13" height="3.2" rx="1" fill={accent} fillOpacity="0.55" />
          </>
        )}
        {coin.glyph === 'ring' && (
          <circle cx="24" cy="24" r="6" stroke={accent} strokeWidth="1.4" />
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
      className={`absolute will-change-transform ${item.desktopOnly ? 'hidden xl:block' : ''}`}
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
          <rect x="1" y="1" width="78" height="50" rx="7" fill="#EFF2E9" stroke="#C8CFC0" strokeWidth="1.2" />
          <rect x="9" y="11" width="12" height="9" rx="2" fill="#FA7F62" fillOpacity="0.6" />
          <path d="M9 31h28M9 38h18" stroke="#5F7A52" strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 68 88" fill="none" className="h-full w-full">
          <path
            d="M4 6a4 4 0 0 1 4-4h52a4 4 0 0 1 4 4v77l-7.5-4.5L49 83l-7.5-4.5L34 83l-7.5-4.5L19 83l-7.5-4.5L4 83V6Z"
            fill="#FAF9F5"
            stroke="#C8CFC0"
            strokeWidth="1.2"
          />
          <rect x="14" y="14" width="24" height="3.5" rx="1.5" fill="#5F7A52" fillOpacity="0.55" />
          <path d="M14 28h40M14 38h28M14 48h34" stroke="#D8DDD0" strokeWidth="1.75" strokeLinecap="round" />
          <rect x="34" y="66" width="20" height="4" rx="1.5" fill="#FA7F62" fillOpacity="0.7" />
        </svg>
      )}
    </motion.div>
  );
}

/**
 * Fixed parallax layer of warm olive & coral coins and mini receipts floating quietly
 * in the outer blush #F8E6DD margins behind the white editorial shell.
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
