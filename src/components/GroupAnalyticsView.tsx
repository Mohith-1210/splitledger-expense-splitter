import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart3 } from 'lucide-react';
import { formatCents, formatSignedCents } from '../lib/settlement';
import type { Expense, LedgerSummary } from '../types/ledger';
import { InteractiveLedgerCard } from './InteractiveLedgerCard';

interface GroupAnalyticsViewProps {
  participants: string[];
  expenses: Expense[];
  summary: LedgerSummary;
  onGoToSplitter: () => void;
}

const DONUT_RAMP = ['#FAFAFA', '#A1A1AA', '#71717A', '#52525B', '#3F3F46', '#27272A'];

export function GroupAnalyticsView({
  participants,
  expenses,
  summary,
  onGoToSplitter,
}: GroupAnalyticsViewProps) {
  const [selectedPerson, setSelectedPerson] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'largest' | 'recent'>('largest');
  const [hoveredSlice, setHoveredSlice] = useState<string | null>(null);

  const activeFilter =
    selectedPerson === 'All' || participants.includes(selectedPerson)
      ? selectedPerson
      : 'All';

  const maxBalanceBar = useMemo(() => {
    let maxVal = 1;
    for (const row of summary.balances) {
      maxVal = Math.max(maxVal, row.paidCents, row.shareCents);
    }
    return maxVal;
  }, [summary.balances]);

  const sortedBalances = useMemo(
    () =>
      [...summary.balances].sort(
        (a, b) => b.paidCents - a.paidCents || a.name.localeCompare(b.name)
      ),
    [summary.balances]
  );

  const largestExpense = useMemo(() => {
    if (expenses.length === 0) return null;
    return expenses.reduce((best, item) =>
      item.amountCents > best.amountCents ? item : best
    );
  }, [expenses]);

  const topContributor = useMemo(() => {
    if (sortedBalances.length === 0 || sortedBalances[0].paidCents === 0) return null;
    return sortedBalances[0];
  }, [sortedBalances]);

  // Monochrome stepped donut segments by amount paid
  const donutData = useMemo(() => {
    const contributors = sortedBalances.filter((row) => row.paidCents > 0);
    const total = summary.totalSpendCents;
    const radius = 72;
    const circumference = 2 * Math.PI * radius;

    let offset = 0;
    const segments = contributors.map((row, idx) => {
      const fraction = total > 0 ? row.paidCents / total : 0;
      const arcLength = Math.max(0, fraction * circumference - (contributors.length > 1 ? 2 : 0));
      const segment = {
        name: row.name,
        paidCents: row.paidCents,
        percent: fraction * 100,
        color: DONUT_RAMP[idx % DONUT_RAMP.length],
        dasharray: `${arcLength} ${circumference - arcLength}`,
        dashoffset: -offset,
      };
      offset += fraction * circumference;
      return segment;
    });

    return { radius, circumference, segments };
  }, [sortedBalances, summary.totalSpendCents]);

  const activeDonutFocus = useMemo(() => {
    if (!hoveredSlice) return null;
    return donutData.segments.find((s) => s.name === hoveredSlice) ?? null;
  }, [hoveredSlice, donutData.segments]);

  const filteredExpenses = useMemo(() => {
    const base =
      activeFilter === 'All'
        ? expenses
        : expenses.filter(
            (exp) =>
              exp.paidBy === activeFilter || exp.splitBetween.includes(activeFilter)
          );

    return [...base].sort((a, b) =>
      sortBy === 'largest'
        ? b.amountCents - a.amountCents || b.createdAt - a.createdAt
        : b.createdAt - a.createdAt
    );
  }, [expenses, activeFilter, sortBy]);

  return (
    <section className="mx-auto max-w-[1160px] px-5 sm:px-6 py-10 sm:py-14 flex flex-col gap-8">
      {/* Header + Participant Filter */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[28px] sm:text-[32px] leading-[1.16] font-semibold tracking-[-0.02em] text-[#FAFAFA]">
            Group Analytics
          </h1>
          <p className="max-w-2xl text-sm font-normal text-[#A1A1AA]">
            Compare contributions against fair shares and inspect every shared cost.
          </p>
        </div>

        {participants.length > 0 && (
          <div
            role="tablist"
            aria-label="Filter expenses by participant"
            className="flex flex-wrap items-center gap-1 rounded-lg border border-[#27272A] bg-[#111113] p-1"
          >
            {['All', ...participants].map((option) => {
              const isSelected = activeFilter === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedPerson(option)}
                  className={`relative rounded-md px-3 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46] cursor-pointer whitespace-nowrap ${
                    isSelected ? 'text-[#FAFAFA]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="analyticsFilterPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }}
                      className="absolute inset-0 rounded-md border border-[#3F3F46]/90 bg-[#18181B]"
                    />
                  )}
                  <span className="relative z-10">{option}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Empty State */}
      {expenses.length === 0 ? (
        <div className="rounded-[10px] border border-[#27272A] bg-[#111113] px-6 py-16 flex flex-col items-center text-center gap-4">
          <BarChart3 className="h-6 w-6 text-[#71717A]" strokeWidth={1.5} aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-medium text-[#FAFAFA]">No expense data yet</h2>
            <p className="max-w-sm text-sm text-[#A1A1AA]">
              Log an expense in Overview &amp; Splitter to unlock contribution comparisons and spend breakdowns.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToSplitter}
            className="mt-1 inline-flex items-center justify-center rounded-md bg-[#FAFAFA] px-4 py-2 text-xs font-medium text-[#09090B] transition-colors duration-150 hover:bg-[#E4E4E7] cursor-pointer"
          >
            Go to Splitter
          </button>
        </div>
      ) : (
        <>
          {/* 4-Card KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <InteractiveLedgerCard reveal="mount" delay={0.02} tiltStrength={2} className="p-5 flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#A1A1AA]">Total Group Spend</span>
              <span className="font-mono text-2xl font-medium tracking-[-0.02em] text-[#FAFAFA] tabular-nums">
                {formatCents(summary.totalSpendCents)}
              </span>
              <span className="text-xs text-[#71717A]">
                {expenses.length} {expenses.length === 1 ? 'entry' : 'entries'}
              </span>
            </InteractiveLedgerCard>

            <InteractiveLedgerCard reveal="mount" delay={0.06} tiltStrength={2} className="p-5 flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#A1A1AA]">Per-Person Average</span>
              <span className="font-mono text-2xl font-medium tracking-[-0.02em] text-[#FAFAFA] tabular-nums">
                {formatCents(summary.perPersonAverageCents)}
              </span>
              <span className="text-xs text-[#71717A]">
                Across {participants.length} {participants.length === 1 ? 'person' : 'people'}
              </span>
            </InteractiveLedgerCard>

            <InteractiveLedgerCard reveal="mount" delay={0.1} tiltStrength={2} className="p-5 flex flex-col gap-1.5 min-w-0">
              <span className="text-xs font-medium text-[#A1A1AA]">Largest Expense</span>
              <span className="font-mono text-2xl font-medium tracking-[-0.02em] text-[#FAFAFA] tabular-nums">
                {largestExpense ? formatCents(largestExpense.amountCents) : '$0.00'}
              </span>
              <span className="truncate text-xs text-[#71717A]">
                {largestExpense?.description ?? '—'}
              </span>
            </InteractiveLedgerCard>

            <InteractiveLedgerCard reveal="mount" delay={0.14} tiltStrength={2} className="p-5 flex flex-col gap-1.5 min-w-0">
              <span className="text-xs font-medium text-[#A1A1AA]">Top Contributor</span>
              <span className="truncate text-2xl leading-[1.2] font-medium tracking-[-0.02em] text-[#FAFAFA]">
                {topContributor?.name ?? '—'}
              </span>
              <span className="font-mono text-xs text-[#71717A] tabular-nums">
                {topContributor ? `${formatCents(topContributor.paidCents)} paid` : '$0.00 paid'}
              </span>
            </InteractiveLedgerCard>
          </div>

          {/* Main Chart Row: Paired Paid vs Share Bars (7 cols) + Contribution Donut (5 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <article className="lg:col-span-7 rounded-[10px] border border-[#27272A] bg-[#111113] p-5 sm:p-6 flex flex-col gap-6">
              <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-[#27272A] pb-4">
                <div className="flex flex-col gap-0.5">
                  <h2 className="text-base font-medium tracking-[-0.01em] text-[#FAFAFA]">
                    Paid vs. Fair Share
                  </h2>
                  <p className="text-xs text-[#A1A1AA]">
                    Out-of-pocket contributions vs. equalized share.
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-4 pt-0.5 text-xs text-[#A1A1AA]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-[2px] bg-[#FAFAFA]" aria-hidden="true" />
                    Paid
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-[2px] bg-[#52525B]" aria-hidden="true" />
                    Fair share
                  </span>
                </div>
              </header>

              <div className="flex flex-col gap-5">
                {sortedBalances.map((row, idx) => {
                  const isDimmed = activeFilter !== 'All' && activeFilter !== row.name;
                  const netColor =
                    row.balanceCents > 0
                      ? 'text-[#4ADE80]'
                      : row.balanceCents < 0
                        ? 'text-[#F87171]'
                        : 'text-[#A1A1AA]';

                  return (
                    <div
                      key={row.name}
                      onMouseEnter={() => setHoveredSlice(row.name)}
                      onMouseLeave={() => setHoveredSlice(null)}
                      className={`flex flex-col gap-2 transition-opacity duration-150 ${
                        isDimmed ? 'opacity-30' : 'opacity-100'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-sm font-medium text-[#FAFAFA] truncate">
                          {row.name}
                        </span>
                        <span className={`font-mono text-xs font-medium tabular-nums ${netColor}`}>
                          {formatSignedCents(row.balanceCents)}
                        </span>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-3">
                          <div className="h-2.5 flex-1 overflow-hidden rounded-sm bg-[#18181B]">
                            <motion.div
                              className="h-full origin-left rounded-sm bg-[#FAFAFA]"
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: row.paidCents / maxBalanceBar }}
                              transition={{
                                duration: 0.45,
                                delay: idx * 0.05,
                                ease: [0.22, 1, 0.36, 1],
                              }}
                            />
                          </div>
                          <span className="w-[78px] shrink-0 text-right font-mono text-xs text-[#FAFAFA] tabular-nums">
                            {formatCents(row.paidCents)}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="h-2.5 flex-1 overflow-hidden rounded-sm bg-[#18181B]">
                            <motion.div
                              className="h-full origin-left rounded-sm bg-[#52525B]"
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: row.shareCents / maxBalanceBar }}
                              transition={{
                                duration: 0.45,
                                delay: idx * 0.05 + 0.04,
                                ease: [0.22, 1, 0.36, 1],
                              }}
                            />
                          </div>
                          <span className="w-[78px] shrink-0 text-right font-mono text-xs text-[#A1A1AA] tabular-nums">
                            {formatCents(row.shareCents)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>

            {/* Contribution Share Donut */}
            <article className="lg:col-span-5 rounded-[10px] border border-[#27272A] bg-[#111113] p-5 sm:p-6 flex flex-col gap-6">
              <header className="flex flex-col gap-0.5 border-b border-[#27272A] pb-4">
                <h2 className="text-base font-medium tracking-[-0.01em] text-[#FAFAFA]">
                  Contribution Share
                </h2>
                <p className="text-xs text-[#A1A1AA]">
                  Percentage of total group spend funded by each person.
                </p>
              </header>

              <div className="flex flex-1 flex-col items-center justify-center gap-6">
                <div className="relative h-[184px] w-[184px]">
                  <svg
                    viewBox="0 0 184 184"
                    className="h-full w-full -rotate-90"
                    role="img"
                    aria-label="Contribution share donut chart"
                  >
                    <circle
                      cx="92"
                      cy="92"
                      r={donutData.radius}
                      fill="none"
                      stroke="#18181B"
                      strokeWidth="16"
                    />
                    {donutData.segments.map((segment, idx) => {
                      const dimmed =
                        hoveredSlice !== null && hoveredSlice !== segment.name;
                      return (
                        <motion.circle
                          key={segment.name}
                          cx="92"
                          cy="92"
                          r={donutData.radius}
                          fill="none"
                          stroke={segment.color}
                          strokeWidth="16"
                          strokeDasharray={segment.dasharray}
                          strokeDashoffset={segment.dashoffset}
                          onMouseEnter={() => setHoveredSlice(segment.name)}
                          onMouseLeave={() => setHoveredSlice(null)}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: dimmed ? 0.25 : 1 }}
                          transition={{
                            opacity: { duration: 0.2, delay: hoveredSlice ? 0 : idx * 0.06 },
                          }}
                          className="cursor-pointer"
                        />
                      );
                    })}
                  </svg>

                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                    <span className="text-[11px] font-medium text-[#A1A1AA] truncate max-w-[110px]">
                      {activeDonutFocus ? activeDonutFocus.name : 'Total Spend'}
                    </span>
                    <span className="mt-0.5 font-mono text-lg font-medium tracking-[-0.02em] text-[#FAFAFA] tabular-nums">
                      {activeDonutFocus
                        ? formatCents(activeDonutFocus.paidCents)
                        : formatCents(summary.totalSpendCents)}
                    </span>
                    {activeDonutFocus && (
                      <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                        {activeDonutFocus.percent.toFixed(1)}%
                      </span>
                    )}
                  </div>
                </div>

                <ul className="w-full divide-y divide-[#27272A]">
                  {donutData.segments.map((segment) => {
                    const dimmed =
                      hoveredSlice !== null && hoveredSlice !== segment.name;
                    return (
                      <li
                        key={segment.name}
                        onMouseEnter={() => setHoveredSlice(segment.name)}
                        onMouseLeave={() => setHoveredSlice(null)}
                        className={`flex items-center justify-between gap-3 py-2 transition-opacity duration-150 cursor-pointer ${
                          dimmed ? 'opacity-35' : 'opacity-100'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                            style={{ backgroundColor: segment.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate text-xs font-medium text-[#FAFAFA]">
                            {segment.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 font-mono text-xs tabular-nums">
                          <span className="text-[#71717A]">
                            {segment.percent.toFixed(1)}%
                          </span>
                          <span className="w-[70px] text-right text-[#FAFAFA]">
                            {formatCents(segment.paidCents)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </article>
          </div>

          {/* Expense Breakdown Table */}
          <article className="rounded-[10px] border border-[#27272A] bg-[#111113] p-5 sm:p-6 flex flex-col gap-4">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#27272A] pb-4">
              <div className="flex flex-col gap-0.5">
                <h2 className="text-base font-medium tracking-[-0.01em] text-[#FAFAFA]">
                  Expense Distribution
                </h2>
                <p className="text-xs text-[#A1A1AA]">
                  {activeFilter === 'All'
                    ? 'All logged expenses ranked by share of group spend.'
                    : `Showing expenses involving ${activeFilter}.`}
                </p>
              </div>

              <div className="inline-flex items-center rounded-md border border-[#27272A] bg-[#0E0E10] p-0.5">
                {(['largest', 'recent'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setSortBy(option)}
                    className={`rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                      sortBy === option
                        ? 'bg-[#18181B] text-[#FAFAFA]'
                        : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                    }`}
                  >
                    {option === 'largest' ? 'Largest' : 'Recent'}
                  </button>
                ))}
              </div>
            </header>

            {filteredExpenses.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#71717A]">
                No expenses involving {activeFilter}.
              </p>
            ) : (
              <ul className="divide-y divide-[#27272A]">
                {filteredExpenses.map((expense, idx) => {
                  const pct =
                    summary.totalSpendCents > 0
                      ? (expense.amountCents / summary.totalSpendCents) * 100
                      : 0;
                  return (
                    <li
                      key={expense.id}
                      className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4 py-3.5"
                    >
                      <div className="sm:col-span-5 min-w-0 flex flex-col gap-0.5">
                        <span className="truncate text-sm font-medium text-[#FAFAFA]">
                          {expense.description}
                        </span>
                        <span className="text-xs text-[#A1A1AA]">
                          Paid by {expense.paidBy} · Split {expense.splitBetween.length}{' '}
                          {expense.splitBetween.length === 1 ? 'way' : 'ways'}
                        </span>
                      </div>

                      <div className="sm:col-span-4 flex items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#27272A]">
                          <motion.div
                            className="h-full origin-left rounded-full bg-[#FAFAFA]"
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: pct / 100 }}
                            transition={{
                              duration: 0.4,
                              delay: idx * 0.04,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                          />
                        </div>
                        <span className="w-[46px] shrink-0 text-right font-mono text-xs text-[#71717A] tabular-nums">
                          {pct.toFixed(1)}%
                        </span>
                      </div>

                      <div className="sm:col-span-3 sm:text-right font-mono text-sm font-medium text-[#FAFAFA] tabular-nums">
                        {formatCents(expense.amountCents)}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </article>
        </>
      )}
    </section>
  );
}
