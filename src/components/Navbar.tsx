import { motion } from 'framer-motion';
import { SplitLedgerLogo } from './SplitLedgerLogo';

export type AppScreen = 'overview' | 'flow' | 'analytics';

export interface NavTab {
  id: AppScreen;
  label: string;
}

export const NAV_TABS: NavTab[] = [
  { id: 'overview', label: 'Overview & Splitter' },
  { id: 'flow', label: 'Payment Flow' },
  { id: 'analytics', label: 'Group Analytics' },
];

interface NavbarProps {
  activeScreen: AppScreen;
  onSelectScreen: (screen: AppScreen) => void;
  onLogoClick: () => void;
  onStartSplitting: () => void;
}

export function Navbar({
  activeScreen,
  onSelectScreen,
  onLogoClick,
  onStartSplitting,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-50 bg-[#09090B]/85 backdrop-blur-md border-b border-[#27272A]">
      <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-4 px-4 sm:px-6">
        <button
          type="button"
          onClick={onLogoClick}
          className="inline-flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46] cursor-pointer"
        >
          <SplitLedgerLogo className="h-5 w-5 shrink-0" />
          <span className="text-[15px] font-medium tracking-[-0.02em] text-[#FAFAFA]">
            SplitLedger
          </span>
        </button>

        {/* Desktop segmented tab switcher with Framer Motion layoutId pill */}
        <nav
          aria-label="Primary views"
          className="hidden md:flex items-center rounded-lg border border-[#27272A] bg-[#111113] p-1"
        >
          {NAV_TABS.map((tab) => {
            const isActive = activeScreen === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectScreen(tab.id)}
                className={`relative rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46] cursor-pointer whitespace-nowrap ${
                  isActive ? 'text-[#FAFAFA]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeNavTabDesktop"
                    transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }}
                    className="absolute inset-0 rounded-md border border-[#3F3F46]/90 bg-[#18181B]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onStartSplitting}
          className="inline-flex shrink-0 items-center justify-center rounded-md bg-[#FAFAFA] px-3.5 py-1.5 text-xs font-medium text-[#09090B] transition-colors duration-150 hover:bg-[#E4E4E7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFAFA]/40 cursor-pointer whitespace-nowrap"
        >
          Start Splitting
        </button>
      </div>

      {/* Mobile segmented tab switcher bar */}
      <nav
        aria-label="Primary views mobile"
        className="flex md:hidden border-t border-[#27272A] bg-[#09090B]/95 px-3 py-2"
      >
        <div className="grid w-full grid-cols-3 gap-1 rounded-lg border border-[#27272A] bg-[#111113] p-1">
          {NAV_TABS.map((tab) => {
            const isActive = activeScreen === tab.id;
            const shortLabel =
              tab.id === 'overview'
                ? 'Splitter'
                : tab.id === 'flow'
                  ? 'Flow'
                  : 'Analytics';
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectScreen(tab.id)}
                className={`relative rounded-md px-2 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46] cursor-pointer whitespace-nowrap ${
                  isActive ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeNavTabMobile"
                    transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }}
                    className="absolute inset-0 rounded-md border border-[#3F3F46]/90 bg-[#18181B]"
                  />
                )}
                <span className="relative z-10">{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
