import { motion } from 'framer-motion';
import { formatCents } from '../lib/settlement';
import type { Expense, LedgerSummary } from '../types/ledger';

interface HeroEditorialProps {
  expenses: Expense[];
  summary: LedgerSummary;
  onStartSplitting: () => void;
  onViewBreakdown: () => void;
  onViewFlow: () => void;
}

export function HeroEditorial({
  expenses,
  summary,
  onStartSplitting,
  onViewBreakdown,
  onViewFlow,
}: HeroEditorialProps) {
  const recentThree = expenses.slice(0, 3);
  const transferCount = summary.transfers.length;

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 min-h-[600px] lg:min-h-[660px] p-1.5 sm:p-2 gap-2">
      {/* Left: Golden-hour olive meadow panel with stacked floating ledger cards */}
      <div className="lg:col-span-6 relative rounded-xl overflow-hidden bg-[#5F7A52] min-h-[520px] lg:min-h-[644px] flex flex-col justify-between p-5 sm:p-7 order-2 lg:order-1">
        <img
          src="/images/meadow-hero.jpg"
          alt="Warm golden-hour olive meadow landscape"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/55"
        />

        {/* Subtle editorial film dust specks */}
        <svg
          className="pointer-events-none absolute left-0 top-0 h-auto w-full opacity-80"
          viewBox="0 0 100 26"
          preserveAspectRatio="xMidYMin meet"
          aria-hidden="true"
        >
          <circle cx="9.5" cy="1.5" r="0.14" fill="#ffffff" fillOpacity="0.5" />
          <circle cx="28.3" cy="2.6" r="0.2" fill="#ffffff" fillOpacity="0.5" />
          <circle cx="41.4" cy="3.0" r="0.15" fill="#ffffff" fillOpacity="0.3" />
          <circle cx="55.8" cy="4.7" r="0.2" fill="#ffffff" fillOpacity="0.32" />
          <circle cx="36.6" cy="7.5" r="0.4" fill="#f3dcc4" fillOpacity="0.9" />
          <circle cx="82.3" cy="15.3" r="0.18" fill="#ffffff" fillOpacity="0.65" />
          <circle cx="93.5" cy="20.7" r="0.2" fill="#ffffff" fillOpacity="0.3" />
        </svg>

        {/* Stacked Floating Card Cluster synced live with ledger state */}
        <div className="relative z-10 mx-auto my-auto w-full max-w-[408px] pt-3 pb-6">
          <div className="relative h-[440px] sm:h-[416px]">
            {/* Card 1: Coral Group Total Card */}
            <motion.article
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="absolute left-0 sm:left-4 top-0 z-10 flex h-[176px] sm:h-[184px] w-[212px] sm:w-[224px] flex-col justify-between rounded-xl bg-[#FE8A70] p-4 sm:p-5"
            >
              <span
                aria-hidden="true"
                className="absolute right-3.5 top-3.5 h-1.5 w-1.5 rounded-full bg-black"
              />
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-[#3A1F17]">
                  Group Total
                </p>
                <p className="mt-2 font-sans text-3xl sm:text-[34px] leading-none font-semibold tracking-tight text-[#1F110C] tabular-nums">
                  {formatCents(summary.totalSpendCents)}
                </p>
                <div className="mt-3 inline-flex items-center rounded-md bg-white px-2.5 py-1 text-xs font-medium text-[#242722] tabular-nums">
                  <span>{formatCents(summary.perPersonAverageCents)} / person</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onViewBreakdown}
                className="self-start border-b border-[#384224]/50 pb-0.5 pr-1 text-[10px] font-medium uppercase tracking-wide text-[#4A2419] transition-colors hover:border-[#384224] cursor-pointer"
              >
                View breakdown
              </button>
            </motion.article>

            {/* Card 2: Frosted Sage Glass Recent Splits Card */}
            <motion.article
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="glass-card absolute right-0 top-[186px] sm:top-32 z-30 w-[224px] sm:w-[244px] rounded-xl p-3.5"
            >
              <div className="divide-y divide-white/30">
                {recentThree.length === 0 ? (
                  <p className="py-3 text-xs text-[#262A20]">No expenses logged yet</p>
                ) : (
                  recentThree.map((exp, idx) => (
                    <div
                      key={exp.id}
                      className={`${idx > 0 ? 'pt-2' : ''} ${idx < recentThree.length - 1 ? 'pb-2' : ''} flex items-center justify-between gap-2`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium tracking-tight text-[#1B2013]">
                          {exp.description}
                        </p>
                        <p className="mt-0.5 text-[9px] font-medium uppercase tracking-wider text-[#3C4336]">
                          {exp.paidBy} · {exp.splitBetween.length} way
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md bg-[#EFF2E9] px-2 py-1 font-mono text-[10.5px] font-medium text-[#1B2013] tabular-nums">
                        {formatCents(exp.amountCents)}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-3 rounded-md bg-[#EFF2E9] px-3 py-2">
                <p className="truncate text-xs font-medium tracking-tight text-[#262A20]">
                  {transferCount === 0
                    ? 'Everyone is settled up'
                    : `${transferCount} ${transferCount === 1 ? 'transfer settles' : 'transfers settle'} everything`}
                </p>
                <button
                  type="button"
                  onClick={onViewFlow}
                  className="mt-1 inline-block border-b border-[#3B3E34]/60 pb-0.5 text-[9px] font-medium uppercase tracking-tight text-[#3B3E34] transition-colors hover:text-[#151615] cursor-pointer"
                >
                  See payment flow ↗
                </button>
              </div>
            </motion.article>

            {/* Card 3: Dark Olive Editorial Card */}
            <motion.article
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="absolute left-0 top-[308px] sm:top-64 z-20 flex h-[126px] sm:h-[132px] w-[176px] sm:w-[196px] flex-col justify-between rounded-xl bg-[#2C3426] p-3.5 text-[#F1F3ED]"
            >
              <div className="flex flex-col gap-0.5 text-[11px] leading-tight tracking-tight text-[#F1F3ED]/90">
                <span>Instant ledger</span>
                <span>Zero fees</span>
              </div>
              <div
                aria-hidden="true"
                className="select-none font-sans text-[42px] sm:text-[46px] leading-none font-medium tracking-tighter text-[#EBF4D5]"
              >
                split
              </div>
            </motion.article>
          </div>
        </div>

        {/* Bottom-Left Editorial Greeting */}
        <div className="relative z-10 mt-2 pl-2 sm:pl-3 pb-1">
          <h2 className="text-[40px] sm:text-[48px] leading-none font-semibold tracking-tighter text-white drop-shadow-sm">
            Hey,
            <em className="-mt-1 ml-0.5 block font-serif text-[48px] sm:text-[58px] italic font-normal tracking-tight">
              it&apos;s splitledger!
            </em>
          </h2>
        </div>
      </div>

      {/* Right: Centered Editorial Headline & Coral Pill CTA */}
      <div className="lg:col-span-6 relative flex flex-col justify-between px-4 sm:px-8 py-6 sm:py-8 order-1 lg:order-2">
        <div className="hidden lg:block h-2" aria-hidden="true" />

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto my-auto flex max-w-[390px] flex-col items-center py-8 lg:py-0 text-center"
        >
          <h1 className="text-[46px] sm:text-[58px] leading-[1.0] font-medium text-[#151615]">
            <span className="block tracking-tighter">Splitting bills</span>
            <span className="block tracking-tight">that feels</span>
            <em className="mt-0.5 block font-serif text-[54px] sm:text-[66px] italic font-normal leading-none tracking-tight text-[#151615]">
              effortless
            </em>
          </h1>

          <p className="mt-7 max-w-[270px] text-[13.5px] leading-snug font-normal tracking-tight text-[#5B5E56] text-balance">
            One shared ledger for group trips, dinners and bills. Add names, log expenses, settle in seconds.
          </p>

          <button
            type="button"
            onClick={onStartSplitting}
            className="cta-pill mt-7 inline-flex h-12 items-center justify-between gap-4 rounded-xl pl-4 pr-2.5 text-[13px] font-medium tracking-tight cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5F7A52]"
          >
            <span>Start splitting</span>
            <span
              aria-hidden="true"
              className="cta-arrow grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[#242424]"
            >
              <svg width="10" height="9" viewBox="0 0 9 8" fill="none" stroke="#E4E4E7" strokeWidth="1.2">
                <path d="M0 4h8M4.8 .8 8 4 4.8 7.2" />
              </svg>
            </span>
          </button>
        </motion.div>

        <div className="flex items-center justify-center gap-2.5 pb-1 text-xs text-[#5F635A]">
          <span>No sign-up required</span>
          <span aria-hidden="true">·</span>
          <span>Simplified transfers</span>
        </div>
      </div>
    </section>
  );
}
