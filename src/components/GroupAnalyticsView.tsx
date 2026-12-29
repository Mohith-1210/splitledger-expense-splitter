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

const DONUT_RAMP = ['#2C3426', '#FE8A70', '#5F7A52', '#9BA892', '#C8CFC0', '#D8DDD0'];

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

  const donutData = useMemo(() => {
    const contributors = sortedBalances.filter((row) => row.paidCents > 0);
    const total = summary.totalSpendCents;
    const radius = 72;
    const circumference = 2 * Math.PI * radius;

    let offset = 0;
    const segments = contributors.map((row, idx) => {
      const fraction = total > 0 ? row.paidCents / total : 0;
      const arcLength = Math.max(
        0,
        fraction * circumference - (contributors.length > 1 ? 2 : 0)
      );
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
    <section className="mx-auto max-w-[1180px] px-4 sm:px-8 lg:px-10 py-10 sm:py-14 flex flex-col gap-8">
      {/* Header + Participant Filter */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#5B5E56]">
            Spend Insights
          </p>
          <h1 className="mt-1 text-3xl sm:text-[38px] leading-tight font-medium tracking-tight text-[#151615]">
            Group{' '}
            <em className="font-serif text-4xl sm:text-[42px] italic font-normal">
              analytics
            </em>
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13.5px] text-[#5B5E56]">
            Compare out-of-pocket contributions against fair shares across every logged bill.
          </p>
        </div>

        {participants.length > 0 && (
          <div
            role="tablist"
            aria-label="Filter expenses by participant"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E5DC] bg-[#EFF2E9] p-1"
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
                  className={`relative rounded-lg px-3 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected ? 'text-[#151615]' : 'text-[#5B5E56] hover:text-[#151615]'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="analyticsFilterPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }}
                      className="absolute inset-0 rounded-lg border border-[#E2E5DC] bg-white shadow-[0_1px_2px_rgba(21,22,21,0.06)]"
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
        <div className="flex flex-col items-center rounded-2xl border border-[#E2E5DC] bg-[#FAF9F5] px-6 py-16 text-center gap-4">
          <BarChart3 className="h-7 w-7 text-[#5F7A52]" strokeWidth={1.6} aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-medium text-[#151615]">No expense data yet</h2>
            <p className="max-w-sm text-sm text-[#5B5E56]">
              Log an expense in Overview &amp; Splitter to unlock spend breakdowns.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToSplitter}
            className="cta-pill mt-1 inline-flex h-10 items-center justify-center rounded-xl px-4 text-xs font-medium cursor-pointer"
          >
            Go to splitter
          </button>
        </div>
      ) : (
        <>
          {/* 4-Card KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <InteractiveLedgerCard
              reveal="mount"
              delay={0.02}
              tiltStrength={2}
              surfaceClassName="bg-[#FE8A70] border-[#FE8A70]"
              className="p-5 flex flex-col gap-1.5"
            >
              <span className="text-[10.5px] font-medium uppercase tracking-wider text-[#3A1F17]">
                Total Group Spend
              </span>
              <span className="font-mono text-2xl font-medium tracking-tight text-[#1F110C] tabular-nums">
                {formatCents(summary.totalSpendCents)}
              </span>
              <span className="text-xs text-[#4A2419]">
                {expenses.length} {expenses.length === 1 ? 'entry' : 'entries'}
              </span>
            </InteractiveLedgerCard>

            <InteractiveLedgerCard
              reveal="mount"
              delay={0.06}
              tiltStrength={2}
              surfaceClassName="bg-[#EFF2E9]"
              className="p-5 flex flex-col gap-1.5"
            >
              <span className="text-[10.5px] font-medium uppercase tracking-wider text-[#5B5E56]">
                Per-Person Average
              </span>
              <span className="font-mono text-2xl font-medium tracking-tight text-[#151615] tabular-nums">
                {formatCents(summary.perPersonAverageCents)}
              </span>
              <span className="text-xs text-[#5B5E56]">
                Across {participants.length} {participants.length === 1 ? 'person' : 'people'}
              </span>
            </InteractiveLedgerCard>

            <InteractiveLedgerCard
              reveal="mount"
              delay={0.1}
              tiltStrength={2}
              surfaceClassName="bg-[#FAF9F5]"
              className="p-5 flex flex-col gap-1.5 min-w-0"
            >
              <span className="text-[10.5px] font-medium uppercase tracking-wider text-[#5B5E56]">
                Largest Expense
              </span>
              <span className="font-mono text-2xl font-medium tracking-tight text-[#151615] tabular-nums">
                {largestExpense ? formatCents(largestExpense.amountCents) : '$0.00'}
              </span>
              <span className="truncate text-xs text-[#5B5E56]">
                {largestExpense?.description ?? '—'}
              </span>
            </InteractiveLedgerCard>

            <InteractiveLedgerCard
              reveal="mount"
              delay={0.14}
              tiltStrength={2}
              surfaceClassName="bg-[#2C3426] border-[#2C3426]"
              className="p-5 flex flex-col gap-1.5 min-w-0"
            >
              <span className="text-[10.5px] font-medium uppercase tracking-wider text-[#D8DDD0]">
                Top Contributor
              </span>
              <span className="truncate text-2xl leading-[1.2] font-medium tracking-tight text-[#EBF4D5]">
                {topContributor?.name ?? '—'}
              </span>
              <span className="font-mono text-xs text-[#FFB4A2] tabular-nums">
                {topContributor ? `${formatCents(topContributor.paidCents)} paid` : '$0.00 paid'}
              </span>
            </InteractiveLedgerCard>
          </div>

          {/* Main Chart Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <article className="lg:col-span-7 flex flex-col gap-6 rounded-2xl border border-[#E2E5DC] bg-[#FAF9F5] p-5 sm:p-6">
              <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-[#E2E5DC] pb-4">
                <div>
                  <h2 className="text-base font-medium tracking-tight text-[#151615]">
                    Paid vs. Fair Share
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5B5E56]">
                    Out-of-pocket contributions vs. equalized share.
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-4 pt-0.5 text-xs text-[#5B5E56]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-[2px] bg-[#2C3426]" aria-hidden="true" />
                    Paid
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-[2px] bg-[#FE8A70]" aria-hidden="true" />
                    Fair share
                  </span>
                </div>
              </header>

              <div className="flex flex-col gap-5">
                {sortedBalances.map((row, idx) => {
                  const isDimmed = activeFilter !== 'All' && activeFilter !== row.name;
                  const netColor =
                    row.balanceCents > 0
                      ? 'text-[#3F6212]'
                      : row.balanceCents < 0
                        ? 'text-[#B93822]'
                        : 'text-[#5F635A]';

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
                        <span className="truncate text-sm font-medium text-[#151615]">
                          {row.name}
                        </span>
                        <span className={`font-mono text-xs font-medium tabular-nums ${netColor}`}>
                          {formatSignedCents(row.balanceCents)}
                        </span>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-3">
                          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#E2E5DC]">
                            <motion.div
                              className="h-full origin-left rounded-full bg-[#2C3426]"
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: row.paidCents / maxBalanceBar }}
                              transition={{ duration: 0.45, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                            />
                          </div>
                          <span className="w-[78px] shrink-0 text-right font-mono text-xs text-[#151615] tabular-nums">
                            {formatCents(row.paidCents)}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#E2E5DC]">
                            <motion.div
                              className="h-full origin-left rounded-full bg-[#FE8A70]"
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: row.shareCents / maxBalanceBar }}
                              transition={{ duration: 0.45, delay: idx * 0.05 + 0.04, ease: [0.22, 1, 0.36, 1] }}
                            />
                          </div>
                          <span className="w-[78px] shrink-0 text-right font-mono text-xs text-[#5B5E56] tabular-nums">
                            {formatCents(row.shareCents)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>

            {/* Warm Editorial Contribution Donut */}
            <article className="lg:col-span-5 flex flex-col gap-6 rounded-2xl border border-[#E2E5DC] bg-[#FAF9F5] p-5 sm:p-6">
              <header className="border-b border-[#E2E5DC] pb-4">
                <h2 className="text-base font-medium tracking-tight text-[#151615]">
                  Contribution Share
                </h2>
                <p className="mt-0.5 text-xs text-[#5B5E56]">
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
                    <circle cx="92" cy="92" r={donutData.radius} fill="none" stroke="#E2E5DC" strokeWidth="16" />
                    {donutData.segments.map((segment, idx) => {
                      const dimmed = hoveredSlice !== null && hoveredSlice !== segment.name;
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
                          transition={{ opacity: { duration: 0.2, delay: hoveredSlice ? 0 : idx * 0.06 } }}
                          className="cursor-pointer"
                        />
                      );
                    })}
                  </svg>

                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                    <span className="max-w-[110px] truncate text-[11px] font-medium text-[#5B5E56]">
                      {activeDonutFocus ? activeDonutFocus.name : 'Total Spend'}
                    </span>
                    <span className="mt-0.5 font-mono text-lg font-medium tracking-tight text-[#151615] tabular-nums">
                      {activeDonutFocus
                        ? formatCents(activeDonutFocus.paidCents)
                        : formatCents(summary.totalSpendCents)}
                    </span>
                    {activeDonutFocus && (
                      <span className="font-mono text-[11px] text-[#5B5E56] tabular-nums">
                        {activeDonutFocus.percent.toFixed(1)}%
                      </span>
                    )}
                  </div>
                </div>

                <ul className="w-full divide-y divide-[#E2E5DC]">
                  {donutData.segments.map((segment) => {
                    const dimmed = hoveredSlice !== null && hoveredSlice !== segment.name;
                    return (
                      <li
                        key={segment.name}
                        onMouseEnter={() => setHoveredSlice(segment.name)}
                        onMouseLeave={() => setHoveredSlice(null)}
                        className={`flex items-center justify-between gap-3 py-2 transition-opacity duration-150 cursor-pointer ${
                          dimmed ? 'opacity-35' : 'opacity-100'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                            style={{ backgroundColor: segment.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate text-xs font-medium text-[#151615]">
                            {segment.name}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 font-mono text-xs tabular-nums">
                          <span className="text-[#5B5E56]">{segment.percent.toFixed(1)}%</span>
                          <span className="w-[70px] text-right text-[#151615]">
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
          <article className="flex flex-col gap-4 rounded-2xl border border-[#E2E5DC] bg-[#FAF9F5] p-5 sm:p-6">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E5DC] pb-4">
              <div>
                <h2 className="text-base font-medium tracking-tight text-[#151615]">
                  Expense Distribution
                </h2>
                <p className="mt-0.5 text-xs text-[#5B5E56]">
                  {activeFilter === 'All'
                    ? 'All logged expenses ranked by share of group spend.'
                    : `Showing expenses involving ${activeFilter}.`}
                </p>
              </div>

              <div className="inline-flex items-center rounded-lg border border-[#E2E5DC] bg-[#EFF2E9] p-0.5">
                {(['largest', 'recent'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setSortBy(option)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      sortBy === option
                        ? 'bg-white text-[#151615] shadow-[0_1px_2px_rgba(21,22,21,0.06)]'
                        : 'text-[#5B5E56] hover:text-[#151615]'
                    }`}
                  >
                    {option === 'largest' ? 'Largest' : 'Recent'}
                  </button>
                ))}
              </div>
            </header>

            {filteredExpenses.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#5F635A]">
                No expenses involving {activeFilter}.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E5DC]">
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
                      <div className="sm:col-span-5 min-w-0">
                        <p className="truncate text-sm font-medium text-[#151615]">
                          {expense.description}
                        </p>
                        <p className="text-xs text-[#5B5E56]">
                          Paid by {expense.paidBy} · Split {expense.splitBetween.length}{' '}
                          {expense.splitBetween.length === 1 ? 'way' : 'ways'}
                        </p>
                      </div>

                      <div className="sm:col-span-4 flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E2E5DC]">
                          <motion.div
                            className="h-full origin-left rounded-full bg-[#5F7A52]"
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: pct / 100 }}
                            transition={{ duration: 0.4, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </div>
                        <span className="w-[46px] shrink-0 text-right font-mono text-xs text-[#5B5E56] tabular-nums">
                          {pct.toFixed(1)}%
                        </span>
                      </div>

                      <div className="sm:col-span-3 sm:text-right font-mono text-sm font-medium text-[#151615] tabular-nums">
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
