import { useEffect, useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';

interface InteractiveLedgerCardProps {
  children: ReactNode;
  className?: string;
  /** Entrance reveal mode: 'inView' for below-the-fold scroll cards, 'mount' for switched-screen cards. */
  reveal?: 'inView' | 'mount';
  delay?: number;
  tiltStrength?: number;
}

/**
 * Institutional obsidian card with GPU-accelerated entrance reveal, subtle pointer-driven
 * 3D tilt (desktop hover only), and a delicate hairline border sheen — zero neon glow.
 */
export function InteractiveLedgerCard({
  children,
  className = '',
  reveal = 'inView',
  delay = 0,
  tiltStrength = 1.8,
}: InteractiveLedgerCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const prefersReduced = useReducedMotion() ?? false;
  const [canHover, setCanHover] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const rotateXRaw = useMotionValue(0);
  const rotateYRaw = useMotionValue(0);
  const pointerX = useMotionValue(0.5);

  const rotateX = useSpring(rotateXRaw, { stiffness: 260, damping: 24, mass: 0.4 });
  const rotateY = useSpring(rotateYRaw, { stiffness: 260, damping: 24, mass: 0.4 });
  const sheenOffsetX = useTransform(pointerX, [0, 1], ['-35%', '35%']);

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => setCanHover(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    if (!canHover || prefersReduced || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    rotateYRaw.set((relX - 0.5) * 2 * tiltStrength);
    rotateXRaw.set(-(relY - 0.5) * 2 * tiltStrength);
    pointerX.set(relX);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    rotateXRaw.set(0);
    rotateYRaw.set(0);
  };

  const revealProps =
    reveal === 'inView'
      ? {
          initial: { opacity: 0, y: 16 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 'some' as const },
        }
      : {
          initial: { opacity: 0, y: 16 },
          animate: { opacity: 1, y: 0 },
        };

  return (
    <motion.article
      ref={cardRef}
      {...revealProps}
      transition={{ duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={() => {
        if (canHover && !prefersReduced) setIsHovered(true);
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        rotateX: canHover && !prefersReduced ? rotateX : 0,
        rotateY: canHover && !prefersReduced ? rotateY : 0,
        transformPerspective: 1000,
      }}
      className={`group/card relative overflow-hidden rounded-[10px] border bg-[#111113] transition-colors duration-200 ${
        isHovered ? 'border-[#3F3F46]' : 'border-[#27272A]'
      } ${className}`}
    >
      {/* Subtle monochrome top-edge hairline sheen gliding horizontally with the pointer */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px transition-opacity duration-300"
        style={{
          x: sheenOffsetX,
          opacity: isHovered ? 0.65 : 0,
          background:
            'linear-gradient(90deg, rgba(250,250,250,0) 0%, rgba(250,250,250,0.45) 45%, rgba(16,185,129,0.35) 55%, rgba(250,250,250,0) 100%)',
        }}
      />
      {children}
    </motion.article>
  );
}
