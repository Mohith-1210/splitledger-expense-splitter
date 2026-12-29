import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { useSplitLedger } from '../hooks/useSplitLedger';
import {
  buildSummaryText,
  formatCents,
  formatSignedCents,
} from '../lib/settlement';
import { InteractiveLedgerCard } from './InteractiveLedgerCard';

interface SplitterWorkspaceProps {
  ledger: ReturnType<typeof useSplitLedger>;
  focusTrigger: number;
}

export function SplitterWorkspace({ ledger, focusTrigger }: SplitterWorkspaceProps) {
  const {
    participants,
    expenses,
    summary,
    getExpenseCountForParticipant,
    addParticipant,
    removeParticipant,
    addExpense,
    deleteExpense,
    resetDemo,
    clearAll,
  } = ledger;

  const personInputRef = useRef<HTMLInputElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const [personName, setPersonName] = useState('');
  const [personError, setPersonError] = useState<string | null>(null);

  const [description, setDescription] = useState('');
  const [rawAmount, setRawAmount] = useState('');
  const [paidBy, setPaidBy] = useState<string>(() => participants[0] ?? '');
  const [selectedSplit, setSelectedSplit] = useState<string[]>(() => [...participants]);
  const [expenseError, setExpenseError] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);
  const [coinDrops, setCoinDrops] = useState<Array<{ id: number; amount: string }>>([]);
  const [metricPulseKey, setMetricPulseKey] = useState(0);
  const coinDropSeqRef = useRef(0);
  const coinCleanupTimersRef = useRef<number[]>([]);

  // Focus participant input when clicking "Start Splitting" in the header.
  useEffect(() => {
    if (focusTrigger === 0) return;
    const timer = window.setTimeout(() => {
      personInputRef.current?.focus({ preventScroll: true });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [focusTrigger]);

  // Cleanup clipboard & coin-drop timeouts on unmount.
  useEffect(() => {
    const timers = coinCleanupTimersRef.current;
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const allSelected =
    participants.length > 0 && selectedSplit.length === participants.length;

  const handleAddPerson = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = personName.trim().replace(/\s+/g, ' ');
    const result = addParticipant(personName);
    if (!result.ok) {
      setPersonError(result.error ?? 'Could not add participant.');
      return;
    }

    setPersonError(null);
    setPersonName('');
    setSelectedSplit((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    setPaidBy((prev) => (prev && participants.includes(prev) ? prev : trimmed));
  };

  const handleRemovePerson = (name: string) => {
    const result = removeParticipant(name);
    if (!result.ok) {
      setPersonError(result.error ?? 'Could not remove participant.');
      return;
    }

    setPersonError(null);
    const remaining = participants.filter((p) => p !== name);
    setSelectedSplit((prev) => prev.filter((p) => p !== name));
    if (paidBy === name) {
      setPaidBy(remaining[0] ?? '');
    }
  };

  const handleToggleSplitMember = (name: string) => {
    setExpenseError(null);
    setSelectedSplit((prev) =>
      prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]
    );
  };

  const handleToggleSelectAll = () => {
    setExpenseError(null);
    if (allSelected) {
      setSelectedSplit([]);
    } else {
      setSelectedSplit([...participants]);
    }
  };

  const handleAddExpense = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const activePaidBy = participants.includes(paidBy)
      ? paidBy
      : (participants[0] ?? '');

    const result = addExpense({
      description,
      rawAmount,
      paidBy: activePaidBy,
      splitBetween: selectedSplit,
    });

    if (!result.ok) {
      setExpenseError(result.error ?? 'Could not add expense.');
      return;
    }

    const addedAmountLabel = `+$${Number(rawAmount).toFixed(2)}`;
    setExpenseError(null);
    setPersonError(null);
    setDescription('');
    setRawAmount('');
    setSelectedSplit([...participants]);

    // Trigger subtle coin-drop micro-animation & total metric pulse.
    coinDropSeqRef.current += 1;
    const dropId = coinDropSeqRef.current;
    setCoinDrops((prev) => [...prev.slice(-2), { id: dropId, amount: addedAmountLabel }]);
    setMetricPulseKey((prev) => prev + 1);
    const cleanupTimer = window.setTimeout(() => {
      setCoinDrops((prev) => prev.filter((item) => item.id !== dropId));
    }, 950);
    coinCleanupTimersRef.current.push(cleanupTimer);
  };

  const handleResetDemo = () => {
    resetDemo();
    const demoPeople = ['Alex', 'Jordan', 'Sam'];
    setPaidBy(demoPeople[0]);
    setSelectedSplit(demoPeople);
    setPersonName('');
    setDescription('');
    setRawAmount('');
    setPersonError(null);
    setExpenseError(null);
  };

  const handleClearAll = () => {
    clearAll();
    setPaidBy('');
    setSelectedSplit([]);
    setPersonName('');
    setDescription('');
    setRawAmount('');
    setPersonError(null);
    setExpenseError(null);
  };

  const handleCopySummary = async () => {
    const text = buildSummaryText(summary);
    let success = false;

    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        success = true;
      } catch {
        success = false;
      }
    }

    if (!success) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        success = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        success = false;
      }
    }

    if (success) {
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <section
      id="splitter"
      className="relative z-10 mx-auto max-w-[1160px] scroll-mt-14 px-5 sm:px-6 py-14 sm:py-16"
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 'some' }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="mb-8 flex flex-col gap-2"
      >
        <h2 className="text-[28px] sm:text-[32px] leading-[1.18] font-semibold tracking-[-0.02em] text-[#FAFAFA]">
          Live Expense Splitter
        </h2>
        <p className="max-w-xl text-sm font-normal text-[#A1A1AA]">
          Add participants, log shared bills, and settle every balance in the fewest transfers.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Card: Group & Expenses */}
        <InteractiveLedgerCard
          delay={0.04}
          tiltStrength={1.2}
          className="lg:col-span-6 p-5 sm:p-6 flex flex-col gap-6"
        >
          <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-[#27272A] pb-4">
            <div className="min-w-0 flex flex-col gap-1">
              <h3 className="text-lg font-medium tracking-[-0.02em] text-[#FAFAFA]">
                Group &amp; Expenses
              </h3>
              <p className="text-sm font-normal text-[#A1A1AA]">
                Add people and shared bills.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#27272A] bg-transparent px-2.5 py-1.5 text-xs font-medium text-[#A1A1AA] transition-colors duration-150 hover:border-[#3F3F46] hover:bg-[#18181B] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                Reset Demo
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center rounded-md border border-[#27272A] bg-transparent px-2.5 py-1.5 text-xs font-medium text-[#A1A1AA] transition-colors duration-150 hover:border-[#3F3F46] hover:bg-[#18181B] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46] cursor-pointer whitespace-nowrap"
              >
                Clear All
              </button>
            </div>
          </header>

          {/* Participant Manager */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="person-name-input"
                className="text-xs font-medium text-[#A1A1AA]"
              >
                Participants
              </label>
              <span className="font-mono text-xs text-[#71717A] tabular-nums">
                {participants.length} {participants.length === 1 ? 'person' : 'people'}
              </span>
            </div>

            <form
              onSubmit={handleAddPerson}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
              noValidate
            >
              <input
                ref={personInputRef}
                id="person-name-input"
                type="text"
                value={personName}
                onChange={(e) => {
                  setPersonName(e.target.value);
                  if (personError) setPersonError(null);
                }}
                placeholder="Add name (e.g. Taylor)"
                autoComplete="off"
                className="min-w-0 flex-1 rounded-md border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm font-normal text-[#FAFAFA] placeholder:text-[#71717A] transition-colors duration-150 focus:border-[#3F3F46] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-[#27272A] bg-transparent px-3.5 py-2 text-sm font-medium text-[#FAFAFA] transition-colors duration-150 hover:border-[#3F3F46] hover:bg-[#18181B] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4 text-[#A1A1AA]" strokeWidth={1.5} aria-hidden="true" />
                Add Person
              </button>
            </form>

            {personError && (
              <p role="alert" className="text-xs font-normal text-[#F87171]">
                {personError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-0.5" aria-live="polite">
              {participants.length === 0 ? (
                <p className="text-xs font-normal text-[#71717A]">
                  No participants yet. Add at least one person to start logging expenses.
                </p>
              ) : (
                <AnimatePresence initial={false}>
                  {participants.map((person) => {
                    const linkedCount = getExpenseCountForParticipant(person);
                    return (
                      <motion.span
                        key={person}
                        layout
                        initial={{ opacity: 0, scale: 0.92 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#27272A] bg-[#18181B] pl-2.5 pr-1.5 py-1 text-xs font-medium text-[#FAFAFA]"
                      >
                        <span>{person}</span>
                        <button
                          type="button"
                          onClick={() => handleRemovePerson(person)}
                          aria-label={`Remove ${person}`}
                          title={
                            linkedCount > 0
                              ? `${person} is tied to ${linkedCount} ${
                                  linkedCount === 1 ? 'expense' : 'expenses'
                                }`
                              : `Remove ${person}`
                          }
                          className="inline-flex h-4 w-4 items-center justify-center rounded-sm text-[#A1A1AA] transition-colors duration-150 hover:bg-[#27272A] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46] cursor-pointer"
                        >
                          <X className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </motion.span>
                    );
                  })}
                </AnimatePresence>
              )}
            </div>
          </div>

          {/* Add Expense Form */}
          <form
            onSubmit={handleAddExpense}
            className="rounded-lg border border-[#27272A] bg-[#0E0E10] p-4 flex flex-col gap-4"
            noValidate
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-7 flex flex-col gap-1.5">
                <label
                  htmlFor="expense-description"
                  className="text-xs font-medium text-[#A1A1AA]"
                >
                  Description
                </label>
                <input
                  id="expense-description"
                  type="text"
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (expenseError) setExpenseError(null);
                  }}
                  placeholder="Dinner, hotel, fuel"
                  autoComplete="off"
                  className="w-full rounded-md border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm font-normal text-[#FAFAFA] placeholder:text-[#71717A] transition-colors duration-150 focus:border-[#3F3F46] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-5 flex flex-col gap-1.5">
                <label
                  htmlFor="expense-amount"
                  className="text-xs font-medium text-[#A1A1AA]"
                >
                  Amount ($)
                </label>
                <div className="relative flex items-center">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 font-mono text-sm text-[#71717A]"
                  >
                    $
                  </span>
                  <input
                    id="expense-amount"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    value={rawAmount}
                    onChange={(e) => {
                      setRawAmount(e.target.value);
                      if (expenseError) setExpenseError(null);
                    }}
                    placeholder="0.00"
                    className="w-full rounded-md border border-[#27272A] bg-[#09090B] pl-[26px] pr-3 py-2 font-mono text-sm font-normal text-[#FAFAFA] placeholder:text-[#71717A] tabular-nums transition-colors duration-150 focus:border-[#3F3F46] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-start">
              <div className="sm:col-span-4 flex flex-col gap-1.5">
                <label
                  htmlFor="expense-paid-by"
                  className="text-xs font-medium text-[#A1A1AA]"
                >
                  Paid By
                </label>
                <select
                  id="expense-paid-by"
                  value={participants.includes(paidBy) ? paidBy : (participants[0] ?? '')}
                  onChange={(e) => setPaidBy(e.target.value)}
                  disabled={participants.length === 0}
                  className="w-full rounded-md border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm font-normal text-[#FAFAFA] transition-colors duration-150 focus:border-[#3F3F46] focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {participants.length === 0 ? (
                    <option value="">No participants</option>
                  ) : (
                    participants.map((person) => (
                      <option key={person} value={person}>
                        {person}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="sm:col-span-8 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#A1A1AA]">
                    Split Between
                  </span>
                  {participants.length > 0 && (
                    <button
                      type="button"
                      onClick={handleToggleSelectAll}
                      className="text-xs font-medium text-[#A1A1AA] transition-colors duration-150 hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46] rounded-sm cursor-pointer"
                    >
                      {allSelected ? 'Deselect All' : 'Select All'}
                    </button>
                  )}
                </div>

                {participants.length === 0 ? (
                  <p className="py-2 text-xs text-[#71717A]">Add participants first.</p>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {participants.map((person) => {
                      const checked = selectedSplit.includes(person);
                      return (
                        <label
                          key={person}
                          className={`relative inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer select-none ${
                            checked
                              ? 'border-[#3F3F46] bg-[#18181B] text-[#FAFAFA]'
                              : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleSplitMember(person)}
                            className="peer sr-only"
                          />
                          <span
                            aria-hidden="true"
                            className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border transition-colors duration-150 peer-focus-visible:ring-1 peer-focus-visible:ring-[#FAFAFA]/60 ${
                              checked
                                ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]'
                                : 'border-[#3F3F46] bg-[#09090B] text-transparent'
                            }`}
                          >
                            <Check className="h-2.5 w-2.5" strokeWidth={2.75} />
                          </span>
                          <span>{person}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {expenseError && (
              <p role="alert" className="text-xs font-normal text-[#F87171]">
                {expenseError}
              </p>
            )}

            <div className="flex items-center justify-end pt-1">
              <div className="relative w-full sm:w-auto">
                <AnimatePresence>
                  {coinDrops.map((drop) => (
                    <motion.span
                      key={drop.id}
                      aria-hidden="true"
                      initial={{ opacity: 0, y: -32, scale: 0.72, rotate: -14 }}
                      animate={{
                        opacity: [0, 1, 1, 0],
                        y: [-32, -8, -4, -18],
                        scale: [0.72, 1.04, 0.98, 0.88],
                        rotate: [-14, 6, 0, 8],
                      }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                      className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full border border-[#10B981]/50 bg-[#0E0E10] px-2 py-0.5 font-mono text-[11px] font-medium text-[#4ADE80] tabular-nums whitespace-nowrap"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                      {drop.amount}
                    </motion.span>
                  ))}
                </AnimatePresence>

                <motion.button
                  type="submit"
                  disabled={participants.length === 0}
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.12 }}
                  className="inline-flex w-full sm:w-auto items-center justify-center rounded-md bg-[#FAFAFA] px-4 py-2 text-sm font-medium text-[#09090B] transition-colors duration-150 hover:bg-[#E4E4E7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFAFA]/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Add Expense
                </motion.button>
              </div>
            </div>
          </form>

          {/* Hairline-Divided Expense Log */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between border-b border-[#27272A] pb-2">
              <span className="text-xs font-medium text-[#A1A1AA]">
                Expense Log{' '}
                <span className="ml-1 font-mono text-[#71717A] tabular-nums">
                  ({expenses.length})
                </span>
              </span>
              <span className="text-xs font-medium text-[#A1A1AA]">Amount</span>
            </div>

            {expenses.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-normal text-[#71717A]">
                  No expenses logged yet.
                </p>
              </div>
            ) : (
              <ul className="ledger-scroll max-h-72 overflow-y-auto divide-y divide-[#27272A]">
                <AnimatePresence initial={false}>
                  {expenses.map((expense) => {
                    const isPartial = expense.splitBetween.length < participants.length;
                    return (
                      <motion.li
                        key={expense.id}
                        layout
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -12 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="flex items-center justify-between gap-4 py-3"
                      >
                        <div className="min-w-0 flex flex-col gap-0.5">
                          <span className="truncate text-sm font-medium text-[#FAFAFA]">
                            {expense.description}
                          </span>
                          <span
                            className="text-xs font-normal text-[#A1A1AA]"
                            title={expense.splitBetween.join(', ')}
                          >
                            Paid by {expense.paidBy} · Split {expense.splitBetween.length}{' '}
                            {expense.splitBetween.length === 1 ? 'way' : 'ways'}
                            {isPartial ? ` (${expense.splitBetween.join(', ')})` : ''}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-sm font-medium text-[#FAFAFA] tabular-nums">
                            {formatCents(expense.amountCents)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              deleteExpense(expense.id);
                              if (personError) setPersonError(null);
                            }}
                            aria-label={`Delete ${expense.description}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#71717A] transition-colors duration-150 hover:bg-[#18181B] hover:text-[#F87171] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                          </button>
                        </div>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            )}
          </div>
        </InteractiveLedgerCard>

        {/* Right Card: Who Owes Whom */}
        <InteractiveLedgerCard
          delay={0.1}
          tiltStrength={1.2}
          className="lg:col-span-6 p-5 sm:p-6 flex flex-col gap-6"
        >
          <header className="flex flex-col gap-1 border-b border-[#27272A] pb-4">
            <h3 className="text-lg font-medium tracking-[-0.02em] text-[#FAFAFA]">
              Who Owes Whom
            </h3>
            <p className="text-sm font-normal text-[#A1A1AA]">
              Live net balances and simplified settlement transfers.
            </p>
          </header>

          {/* Summary Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-lg border border-[#27272A] bg-[#0E0E10] p-4 flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#A1A1AA]">
                Total Group Spend
              </span>
              <motion.span
                key={metricPulseKey}
                data-testid="metric-total-spend"
                initial={metricPulseKey > 0 ? { scale: 1.05, color: '#4ADE80' } : false}
                animate={{ scale: 1, color: '#FAFAFA' }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="origin-left font-mono text-[26px] leading-[1.2] font-medium tracking-[-0.02em] text-[#FAFAFA] tabular-nums"
              >
                {formatCents(summary.totalSpendCents)}
              </motion.span>
            </div>

            <div className="rounded-lg border border-[#27272A] bg-[#0E0E10] p-4 flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#A1A1AA]">
                Per-Person Average
              </span>
              <span
                data-testid="metric-per-person"
                className="font-mono text-[26px] leading-[1.2] font-medium tracking-[-0.02em] text-[#FAFAFA] tabular-nums"
              >
                {formatCents(summary.perPersonAverageCents)}
              </span>
            </div>
          </div>

          {/* Individual Net Balances */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-[#A1A1AA]">
              Individual Net Balances
            </span>

            <div
              className="rounded-lg border border-[#27272A] bg-[#0E0E10] divide-y divide-[#27272A]"
              aria-live="polite"
            >
              {summary.balances.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-[#71717A]">
                  Add participants to see live balances.
                </div>
              ) : (
                summary.balances.map((entry) => {
                  const colorClass =
                    entry.balanceCents > 0
                      ? 'text-[#4ADE80]'
                      : entry.balanceCents < 0
                        ? 'text-[#F87171]'
                        : 'text-[#A1A1AA]';

                  const statusText =
                    entry.balanceCents > 0
                      ? 'Owed'
                      : entry.balanceCents < 0
                        ? 'Owes'
                        : 'Settled';

                  return (
                    <div
                      key={entry.name}
                      className="flex items-center justify-between gap-4 px-4 py-3"
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <span className="truncate text-sm font-medium text-[#FAFAFA]">
                          {entry.name}
                        </span>
                        <span className="text-xs font-normal text-[#71717A]">
                          {statusText}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 font-mono text-sm font-medium tabular-nums ${colorClass}`}
                      >
                        {formatSignedCents(entry.balanceCents)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Simplified Settlement Plan */}
          <div className="rounded-lg border border-[#27272A] bg-[#0E0E10] p-4 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-medium text-[#FAFAFA]">
                  Settlement Plan
                </h4>
                {summary.transfers.length > 0 && (
                  <span className="font-mono text-xs text-[#71717A] tabular-nums">
                    {summary.transfers.length}{' '}
                    {summary.transfers.length === 1 ? 'transfer' : 'transfers'}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleCopySummary()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-[#27272A] bg-transparent px-3 py-1.5 text-xs font-medium text-[#FAFAFA] transition-colors duration-150 hover:border-[#3F3F46] hover:bg-[#18181B] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46] cursor-pointer whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#4ADE80]" strokeWidth={1.75} aria-hidden="true" />
                    <span className="text-[#4ADE80]">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} aria-hidden="true" />
                    <span>Copy Settlement Summary</span>
                  </>
                )}
              </button>
            </div>

            {summary.transfers.length === 0 ? (
              <div className="flex items-center gap-2.5 border-t border-[#27272A] pt-3.5 text-sm text-[#A1A1AA]">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-[#4ADE80]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>All settled up</span>
              </div>
            ) : (
              <ul className="divide-y divide-[#27272A] border-t border-[#27272A]">
                {summary.transfers.map((transfer) => (
                  <li
                    key={`${transfer.from}-${transfer.to}`}
                    className="flex items-center justify-between gap-4 py-3"
                  >
                    <div className="min-w-0 flex items-center gap-2 text-sm text-[#FAFAFA]">
                      <span className="truncate font-medium">{transfer.from}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0 text-[#71717A]"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium">{transfer.to}</span>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-medium text-[#FAFAFA] tabular-nums">
                      {formatCents(transfer.amountCents)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </InteractiveLedgerCard>
      </div>
    </section>
  );
}
