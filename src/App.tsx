import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AmbientScrollParallax } from './components/AmbientScrollParallax';
import { Footer } from './components/Footer';
import { GroupAnalyticsView } from './components/GroupAnalyticsView';
import { HeroScrollStage } from './components/HeroScrollStage';
import { HowItWorks } from './components/HowItWorks';
import { NAV_TABS, Navbar } from './components/Navbar';
import type { AppScreen } from './components/Navbar';
import { PaymentFlowView, getTransferKey } from './components/PaymentFlowView';
import { SplitterWorkspace } from './components/SplitterWorkspace';
import { useSplitLedger } from './hooks/useSplitLedger';

const screenVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 20 : -20,
    y: 4,
  }),
  center: {
    opacity: 1,
    x: 0,
    y: 0,
    transition: {
      duration: 0.28,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -16 : 16,
    transition: {
      duration: 0.16,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  }),
};

export function App() {
  const ledger = useSplitLedger();

  const [activeScreen, setActiveScreen] = useState<AppScreen>('overview');
  const [direction, setDirection] = useState<number>(1);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [pendingScrollTarget, setPendingScrollTarget] = useState<'top' | 'splitter' | null>(null);
  const [settledTransferKeys, setSettledTransferKeys] = useState<Set<string>>(() => new Set());

  // Prune settled transfer checkboxes automatically if underlying ledger transfers change.
  useEffect(() => {
    const validKeys = new Set(ledger.summary.transfers.map(getTransferKey));
    setSettledTransferKeys((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set<string>();
      for (const key of prev) {
        if (validKeys.has(key)) next.add(key);
      }
      return next.size === prev.size ? prev : next;
    });
  }, [ledger.summary.transfers]);

  const handleToggleTransferSettled = useCallback((key: string) => {
    setSettledTransferKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const scrollToPending = useCallback((target: 'top' | 'splitter') => {
    if (target === 'top') {
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    const el = document.getElementById('splitter');
    if (el) {
      el.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  }, []);

  // Perform pending scroll right after AnimatePresence finishes exit and mounts the next screen.
  const handleExitComplete = useCallback(() => {
    if (!pendingScrollTarget) return;
    const target = pendingScrollTarget;
    setPendingScrollTarget(null);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => scrollToPending(target));
    });
  }, [pendingScrollTarget, scrollToPending]);

  const handleSelectScreen = useCallback(
    (nextScreen: AppScreen) => {
      if (nextScreen === activeScreen) {
        if (nextScreen === 'overview') {
          const el = document.getElementById('splitter');
          el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }

      const prevIndex = NAV_TABS.findIndex((t) => t.id === activeScreen);
      const nextIndex = NAV_TABS.findIndex((t) => t.id === nextScreen);
      setDirection(nextIndex >= prevIndex ? 1 : -1);
      setActiveScreen(nextScreen);

      if (nextScreen === 'overview') {
        // Jump straight to the workspace when returning from Flow/Analytics so editing stays fast.
        setPendingScrollTarget('splitter');
      } else {
        setPendingScrollTarget('top');
      }
    },
    [activeScreen]
  );

  const handleLogoClick = useCallback(() => {
    if (activeScreen !== 'overview') {
      setDirection(-1);
      setActiveScreen('overview');
      setPendingScrollTarget('top');
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeScreen]);

  const handleStartSplitting = useCallback(() => {
    if (activeScreen !== 'overview') {
      setDirection(-1);
      setActiveScreen('overview');
      setPendingScrollTarget('splitter');
    } else {
      const splitter = document.getElementById('splitter');
      splitter?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setFocusTrigger((prev) => prev + 1);
  }, [activeScreen]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen flex flex-col bg-[#09090B] text-[#FAFAFA] overflow-x-clip">
        <AmbientScrollParallax />

        <Navbar
          activeScreen={activeScreen}
          onSelectScreen={handleSelectScreen}
          onLogoClick={handleLogoClick}
          onStartSplitting={handleStartSplitting}
        />

        <main className="relative z-10 flex-1">
          <AnimatePresence
            mode="wait"
            custom={direction}
            initial={false}
            onExitComplete={handleExitComplete}
          >
            {activeScreen === 'overview' && (
              <motion.div
                key="overview"
                custom={direction}
                variants={screenVariants}
                initial="enter"
                animate="center"
                exit="exit"
              >
                <HeroScrollStage />
                <SplitterWorkspace ledger={ledger} focusTrigger={focusTrigger} />
                <HowItWorks />
              </motion.div>
            )}

            {activeScreen === 'flow' && (
              <motion.div
                key="flow"
                custom={direction}
                variants={screenVariants}
                initial="enter"
                animate="center"
                exit="exit"
              >
                <PaymentFlowView
                  participants={ledger.participants}
                  expenses={ledger.expenses}
                  summary={ledger.summary}
                  settledTransferKeys={settledTransferKeys}
                  onToggleTransferSettled={handleToggleTransferSettled}
                  onGoToSplitter={handleStartSplitting}
                />
              </motion.div>
            )}

            {activeScreen === 'analytics' && (
              <motion.div
                key="analytics"
                custom={direction}
                variants={screenVariants}
                initial="enter"
                animate="center"
                exit="exit"
              >
                <GroupAnalyticsView
                  participants={ledger.participants}
                  expenses={ledger.expenses}
                  summary={ledger.summary}
                  onGoToSplitter={handleStartSplitting}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <Footer />
      </div>
    </MotionConfig>
  );
}

export default App;
