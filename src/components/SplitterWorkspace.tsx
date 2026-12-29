import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { DEMO_PARTICIPANTS } from '../data/demo';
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

  useEffect(() => {
    if (focusTrigger === 0) return;
    const timer = window.setTimeout(() => {
      personInputRef.current?.focus({ preventScroll: true });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [focusTrigger]);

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
    setPaidBy(DEMO_PARTICIPANTS[0]);
    setSelectedSplit([...DEMO_PARTICIPANTS]);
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
      className="scroll-mt-14 border-t border-[#EFECE6] bg-white px-4 sm:px-8 lg:px-10 py-10 sm:py-14"
    >
      <div className="mx-auto max-w-[1180px]">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="mb-8 flex flex-wrap items-end justify-between gap-4"
        >
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#5B5E56]">
              Interactive Workspace
            </p>
            <h2 className="mt-1 text-3xl sm:text-[38px] leading-tight font-medium tracking-tight text-[#151615]">
              Live{' '}
              <em className="font-serif text-4xl sm:text-[42px] italic font-normal">
                expense splitter
              </em>
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#EFF2E9] px-3.5 py-2 text-xs font-medium text-[#232921] transition-colors hover:bg-[#E4E9DC] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5F7A52]"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
              Reset sample
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center rounded-lg border border-[#E2E5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#5B5E56] transition-colors hover:bg-[#EFF2E9] hover:text-[#151615] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5F7A52]"
            >
              Clear all
            </button>
          </div>
        </motion.div>

        {/* Two-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT CARD: Group & Expenses */}
          <InteractiveLedgerCard
            surfaceClassName="bg-[#FAF9F5]"
            delay={0.04}
            tiltStrength={1.2}
            className="lg:col-span-6 p-5 sm:p-7 flex flex-col gap-6"
          >
            <header className="flex items-center justify-between gap-4 border-b border-[#E2E5DC] pb-4">
              <div className="min-w-0">
                <h3 className="text-xl font-medium tracking-tight text-[#151615] truncate">
                  Group &amp; Expenses
                </h3>
                <p className="mt-0.5 text-[13px] text-[#5B5E56]">
                  Add participants and log shared bills.
                </p>
              </div>
              <span className="shrink-0 rounded-md bg-[#EFF2E9] px-2.5 py-1 font-mono text-xs font-medium text-[#262A20] tabular-nums">
                {expenses.length} {expenses.length === 1 ? 'entry' : 'entries'}
              </span>
            </header>

            {/* Participants Input & Sage Chips */}
            <div className="flex flex-col gap-2.5">
              <label
                htmlFor="person-name-input"
                className="text-[11px] font-medium uppercase tracking-wider text-[#5B5E56]"
              >
                Participants
              </label>

              <form
                onSubmit={handleAddPerson}
                className="flex flex-wrap sm:flex-nowrap items-center gap-2"
                noValidate
              >
                <input
                  ref={personInputRef}
                  id="person-name-input"
                  type="text"
                  maxLength={32}
                  value={personName}
                  onChange={(e) => {
                    setPersonName(e.target.value);
                    if (personError) setPersonError(null);
                  }}
                  placeholder="Add a name (e.g. Maya)"
                  autoComplete="off"
                  className="min-w-0 flex-1 h-10 rounded-lg border border-[#D8DDD0] bg-white px-3.5 text-[13.5px] text-[#151615] placeholder:text-[#5F635A] focus:border-[#5F7A52] focus:outline-none focus:ring-1 focus:ring-[#5F7A52]"
                />
                <button
                  type="submit"
                  className="h-10 shrink-0 rounded-lg bg-[#242424] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#2C3426] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5F7A52]"
                >
                  Add person
                </button>
              </form>

              {personError && (
                <p role="alert" className="text-xs font-medium text-[#B93822]">
                  {personError}
                </p>
              )}

              <div className="flex flex-wrap gap-2 pt-1" aria-live="polite">
                {participants.length === 0 ? (
                  <p className="text-xs text-[#5F635A]">
                    No participants yet. Add at least one person to start splitting.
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
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E5DC] bg-[#EFF2E9] pl-3 pr-2 py-1 text-xs font-medium text-[#232921]"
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
                            className="grid h-4 w-4 place-items-center rounded text-[#5B5E56] transition-colors hover:bg-[#DCE2D2] hover:text-[#151615] cursor-pointer"
                          >
                            <X className="h-2.5 w-2.5" strokeWidth={2} aria-hidden="true" />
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
              className="flex flex-col gap-4 border-t border-[#E2E5DC] pt-5"
              noValidate
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-7 flex flex-col gap-1.5">
                  <label
                    htmlFor="expense-description"
                    className="text-[11px] font-medium uppercase tracking-wider text-[#5B5E56]"
                  >
                    Description
                  </label>
                  <input
                    id="expense-description"
                    type="text"
                    maxLength={48}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      if (expenseError) setExpenseError(null);
                    }}
                    placeholder="Villa stay, dinner, taxi..."
                    autoComplete="off"
                    className="h-10 rounded-lg border border-[#D8DDD0] bg-white px-3.5 text-[13.5px] text-[#151615] placeholder:text-[#5F635A] focus:border-[#5F7A52] focus:outline-none focus:ring-1 focus:ring-[#5F7A52]"
                  />
                </div>

                <div className="sm:col-span-5 flex flex-col gap-1.5">
                  <label
                    htmlFor="expense-amount"
                    className="text-[11px] font-medium uppercase tracking-wider text-[#5B5E56]"
                  >
                    Amount ($)
                  </label>
                  <div className="relative flex items-center">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 font-mono text-[13.5px] text-[#5F635A]"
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
                      className="h-10 w-full rounded-lg border border-[#D8DDD0] bg-white pl-7 pr-3.5 font-mono text-[13.5px] text-[#151615] placeholder:text-[#5F635A] tabular-nums focus:border-[#5F7A52] focus:outline-none focus:ring-1 focus:ring-[#5F7A52]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="expense-paid-by"
                  className="text-[11px] font-medium uppercase tracking-wider text-[#5B5E56]"
                >
                  Paid by
                </label>
                <select
                  id="expense-paid-by"
                  value={participants.includes(paidBy) ? paidBy : (participants[0] ?? '')}
                  onChange={(e) => setPaidBy(e.target.value)}
                  disabled={participants.length === 0}
                  className="h-10 rounded-lg border border-[#D8DDD0] bg-white px-3.5 text-[13.5px] text-[#151615] focus:border-[#5F7A52] focus:outline-none focus:ring-1 focus:ring-[#5F7A52] disabled:opacity-50"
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

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#5B5E56]">
                    Split between
                  </span>
                  {participants.length > 0 && (
                    <button
                      type="button"
                      onClick={handleToggleSelectAll}
                      className="text-xs font-medium text-[#5F7A52] hover:underline cursor-pointer"
                    >
                      {allSelected ? 'Deselect all' : 'Select all'}
                    </button>
                  )}
                </div>

                {participants.length === 0 ? (
                  <p className="text-xs text-[#5F635A]">Add participants first.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {participants.map((person) => {
                      const checked = selectedSplit.includes(person);
                      return (
                        <label
                          key={person}
                          className={`relative inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer select-none ${
                            checked
                              ? 'border-[#5F7A52] bg-[#EFF2E9] text-[#151615]'
                              : 'border-[#D8DDD0] bg-white text-[#5B5E56] hover:border-[#5F7A52]'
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
                            className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#5F7A52] ${
                              checked
                                ? 'border-[#2C3426] bg-[#2C3426] text-[#EBF4D5]'
                                : 'border-[#C8CFC0] bg-white text-transparent'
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

              {expenseError && (
                <p role="alert" className="text-xs font-medium text-[#B93822]">
                  {expenseError}
                </p>
              )}

              <div className="relative pt-1">
                <AnimatePresence>
                  {coinDrops.map((drop) => (
                    <motion.span
                      key={drop.id}
                      aria-hidden="true"
                      initial={{ opacity: 0, y: -28, scale: 0.72, rotate: -12 }}
                      animate={{
                        opacity: [0, 1, 1, 0],
                        y: [-28, -8, -4, -18],
                        scale: [0.72, 1.05, 0.98, 0.88],
                        rotate: [-12, 6, 0, 8],
                      }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                      className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full border border-[#5F7A52]/50 bg-[#2C3426] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#EBF4D5] tabular-nums whitespace-nowrap"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[#FE8A70]" />
                      {drop.amount}
                    </motion.span>
                  ))}
                </AnimatePresence>

                <motion.button
                  type="submit"
                  disabled={participants.length === 0}
                  whileTap={{ scale: 0.98 }}
                  transition={{ duration: 0.12 }}
                  className="cta-pill inline-flex h-11 w-full items-center justify-between rounded-xl px-4 text-[13px] font-medium tracking-tight disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span>Add expense to ledger</span>
                  <span
                    aria-hidden="true"
                    className="cta-arrow grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[#242424]"
                  >
                    <svg width="10" height="9" viewBox="0 0 9 8" fill="none" stroke="#E4E4E7" strokeWidth="1.2">
                      <path d="M0 4h8M4.8 .8 8 4 4.8 7.2" />
                    </svg>
                  </span>
                </motion.button>
              </div>
            </form>

            {/* Expense Log */}
            <div className="flex flex-col gap-3 border-t border-[#E2E5DC] pt-5">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-medium uppercase tracking-wider text-[#5B5E56]">
                  Expense Log
                </h4>
                <span className="text-[11px] text-[#5F635A]">Latest first</span>
              </div>

              {expenses.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-[#5F635A]">
                  No expenses logged yet. Add one above to get started.
                </p>
              ) : (
                <ul className="ledger-scroll max-h-[260px] overflow-y-auto divide-y divide-[#E2E5DC] pr-1">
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
                          className="flex items-center justify-between gap-3 py-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#151615]">
                              {expense.description}
                            </p>
                            <p
                              className="mt-0.5 text-xs text-[#5B5E56]"
                              title={expense.splitBetween.join(', ')}
                            >
                              Paid by{' '}
                              <span className="font-medium text-[#151615]">{expense.paidBy}</span> · Split{' '}
                              {expense.splitBetween.length} {expense.splitBetween.length === 1 ? 'way' : 'ways'}
                              {isPartial ? ` (${expense.splitBetween.join(', ')})` : ''}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-2.5">
                            <span className="rounded-md bg-[#EFF2E9] px-2.5 py-1 font-mono text-xs font-medium text-[#1B2013] tabular-nums">
                              {formatCents(expense.amountCents)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                deleteExpense(expense.id);
                                if (personError) setPersonError(null);
                              }}
                              aria-label={`Delete ${expense.description}`}
                              className="grid h-7 w-7 place-items-center rounded-lg text-[#5F635A] transition-colors hover:bg-[#EFF2E9] hover:text-[#B93822] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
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

          {/* RIGHT CARD: Who Owes Whom */}
          <InteractiveLedgerCard
            surfaceClassName="bg-[#FAF9F5]"
            delay={0.1}
            tiltStrength={1.2}
            className="lg:col-span-6 p-5 sm:p-7 flex flex-col gap-6"
          >
            <header className="flex items-center justify-between gap-4 border-b border-[#E2E5DC] pb-4">
              <div className="min-w-0">
                <h3 className="text-xl font-medium tracking-tight text-[#151615] truncate">
                  Who Owes Whom
                </h3>
                <p className="mt-0.5 text-[13px] text-[#5B5E56]">
                  Live net balances and simplified transfers.
                </p>
              </div>
              <span className="shrink-0 rounded-md bg-[#EFF2E9] px-2.5 py-1 font-mono text-xs font-medium text-[#262A20] tabular-nums">
                {participants.length} {participants.length === 1 ? 'person' : 'people'}
              </span>
            </header>

            {/* Summary Metrics: Coral Total + Sage Per-Person Share */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col justify-between rounded-xl bg-[#FE8A70] p-4">
                <span className="text-[10px] font-medium uppercase tracking-wider text-[#3A1F17]">
                  Total Group Spend
                </span>
                <motion.p
                  key={metricPulseKey}
                  data-testid="metric-total-spend"
                  initial={metricPulseKey > 0 ? { scale: 1.05 } : false}
                  animate={{ scale: 1 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-2 origin-left font-mono text-[28px] leading-none font-medium tracking-tight text-[#1F110C] tabular-nums"
                >
                  {formatCents(summary.totalSpendCents)}
                </motion.p>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-[#E2E5DC] bg-[#EFF2E9] p-4">
                <span className="text-[10px] font-medium uppercase tracking-wider text-[#5B5E56]">
                  Per-Person Average
                </span>
                <p
                  data-testid="metric-per-person"
                  className="mt-2 font-mono text-[28px] leading-none font-medium tracking-tight text-[#151615] tabular-nums"
                >
                  {formatCents(summary.perPersonAverageCents)}
                </p>
              </div>
            </div>

            {/* Individual Net Balances */}
            <div className="flex flex-col gap-2.5">
              <h4 className="text-[11px] font-medium uppercase tracking-wider text-[#5B5E56]">
                Individual Net Balances
              </h4>

              <div
                className="divide-y divide-[#E2E5DC] rounded-xl border border-[#E2E5DC] bg-white px-4"
                aria-live="polite"
              >
                {summary.balances.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[#5F635A]">
                    Add participants to see live balances.
                  </p>
                ) : (
                  summary.balances.map((entry) => {
                    const colorClass =
                      entry.balanceCents > 0
                        ? 'text-[#3F6212]'
                        : entry.balanceCents < 0
                          ? 'text-[#B93822]'
                          : 'text-[#5F635A]';

                    const labelText =
                      entry.balanceCents > 0
                        ? `${formatSignedCents(entry.balanceCents)} owed`
                        : entry.balanceCents < 0
                          ? `${formatSignedCents(entry.balanceCents)} owes`
                          : 'Settled';

                    return (
                      <div
                        key={entry.name}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <div>
                          <p className="text-[13.5px] font-medium text-[#151615]">
                            {entry.name}
                          </p>
                          <p className="font-mono text-xs text-[#5B5E56] tabular-nums">
                            Paid {formatCents(entry.paidCents)}
                          </p>
                        </div>
                        <span className={`font-mono text-[13px] font-medium tabular-nums ${colorClass}`}>
                          {labelText}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Signature Dark Olive Settlement Plan Card */}
            <div className="flex flex-col gap-4 rounded-xl bg-[#2C3426] p-5 text-[#F1F3ED]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-[15px] font-medium tracking-tight text-[#EBF4D5]">
                    Settlement Plan
                  </h4>
                  <p className="mt-0.5 text-xs text-[#D8DDD0]">
                    Minimum transfers to square everyone up.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopySummary()}
                  className="shrink-0 rounded-lg bg-[#EFF2E9] px-3 py-1.5 text-xs font-medium text-[#1B2013] transition-colors hover:bg-white cursor-pointer"
                >
                  {copied ? 'Copied!' : 'Copy summary'}
                </button>
              </div>

              {summary.transfers.length === 0 ? (
                <div className="flex items-center gap-2 rounded-lg bg-white/10 px-3.5 py-3 text-[13px] text-[#EBF4D5]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#EBF4D5]" strokeWidth={1.6} aria-hidden="true" />
                  <span>All settled up</span>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {summary.transfers.map((transfer) => (
                    <div
                      key={`${transfer.from}-${transfer.to}`}
                      className="flex items-center justify-between gap-3 rounded-lg bg-white/10 px-3.5 py-2.5"
                    >
                      <div className="text-[13px] text-[#F1F3ED]">
                        <span className="font-medium">{transfer.from}</span>
                        <span className="mx-1.5 text-[#D8DDD0]">pays</span>
                        <span className="font-medium">{transfer.to}</span>
                      </div>
                      <span className="shrink-0 font-mono text-[13px] font-medium text-[#FFB4A2] tabular-nums">
                        {formatCents(transfer.amountCents)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </InteractiveLedgerCard>
        </div>
      </div>
    </section>
  );
}
