import { motion } from 'framer-motion';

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
    <header className="sticky top-0 z-50 rounded-t-2xl border-b border-[#EFECE6] bg-white/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Sage menu chip + clean wordmark */}
        <button
          type="button"
          onClick={onLogoClick}
          className="inline-flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5F7A52] cursor-pointer"
        >
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#EFF2E9] text-[#2C3426] transition-transform duration-150 hover:-translate-y-0.5">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="2" y="5.5" width="13.5" height="4.25" rx="1.25" fill="#2C3426" />
              <rect x="8.5" y="14.25" width="13.5" height="4.25" rx="1.25" fill="#FE8A70" />
            </svg>
          </span>
          <span className="text-[20px] font-semibold tracking-tighter text-[#232921] leading-none">
            splitledger
          </span>
        </button>

        {/* Center: Warm sage segmented tab switcher with Framer Motion layoutId pill */}
        <nav
          aria-label="Primary views"
          className="hidden md:flex items-center rounded-xl border border-[#E2E5DC] bg-[#EFF2E9] p-1"
        >
          {NAV_TABS.map((tab) => {
            const isActive = activeScreen === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectScreen(tab.id)}
                className={`relative rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5F7A52] cursor-pointer whitespace-nowrap ${
                  isActive ? 'text-[#151615]' : 'text-[#5B5E56] hover:text-[#151615]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeNavTabDesktop"
                    transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }}
                    className="absolute inset-0 rounded-lg border border-[#E2E5DC] bg-white shadow-[0_1px_2px_rgba(21,22,21,0.06)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Compact coral pill CTA with charcoal arrow tile */}
        <button
          type="button"
          onClick={onStartSplitting}
          className="cta-pill inline-flex h-9 shrink-0 items-center justify-between gap-2.5 rounded-lg pl-3 pr-1.5 text-xs font-medium tracking-tight cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5F7A52]"
        >
          <span>Start splitting</span>
          <span
            aria-hidden="true"
            className="cta-arrow grid h-6 w-6 shrink-0 place-items-center rounded-[5px] bg-[#242424]"
          >
            <svg width="9" height="8" viewBox="0 0 9 8" fill="none" stroke="#E4E4E7" strokeWidth="1.25">
              <path d="M0 4h8M4.8 .8 8 4 4.8 7.2" />
            </svg>
          </span>
        </button>
      </div>

      {/* Mobile segmented tab switcher bar */}
      <nav
        aria-label="Primary views mobile"
        className="flex md:hidden border-t border-[#EFECE6] bg-white px-3 py-2"
      >
        <div className="grid w-full grid-cols-3 gap-1 rounded-xl border border-[#E2E5DC] bg-[#EFF2E9] p-1">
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
                className={`relative rounded-lg px-2 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  isActive ? 'text-[#151615]' : 'text-[#5B5E56]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeNavTabMobile"
                    transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }}
                    className="absolute inset-0 rounded-lg border border-[#E2E5DC] bg-white shadow-[0_1px_2px_rgba(21,22,21,0.06)]"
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
