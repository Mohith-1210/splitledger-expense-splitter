import { useCallback, useMemo, useState } from 'react';
import { createDemoExpenses, DEMO_PARTICIPANTS } from '../data/demo';
import { calculateLedgerSummary, parseAmountToCents } from '../lib/settlement';
import type { Expense } from '../types/ledger';

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export function useSplitLedger() {
  const [participants, setParticipants] = useState<string[]>(() => [...DEMO_PARTICIPANTS]);
  const [expenses, setExpenses] = useState<Expense[]>(() => createDemoExpenses());
  const [sequence, setSequence] = useState<number>(3);

  const summary = useMemo(
    () => calculateLedgerSummary(participants, expenses),
    [participants, expenses]
  );

  const getExpenseCountForParticipant = useCallback(
    (name: string) =>
      expenses.filter((exp) => exp.paidBy === name || exp.splitBetween.includes(name)).length,
    [expenses]
  );

  const addParticipant = useCallback(
    (rawName: string): ActionResult => {
      const name = rawName.trim().replace(/\s+/g, ' ');
      if (!name) {
        return { ok: false, error: 'Enter a participant name.' };
      }
      if (name.length > 32) {
        return { ok: false, error: 'Names must be 32 characters or fewer.' };
      }
      const duplicate = participants.some((p) => p.toLowerCase() === name.toLowerCase());
      if (duplicate) {
        return { ok: false, error: `${name} is already in the group.` };
      }
      setParticipants((prev) => [...prev, name]);
      return { ok: true };
    },
    [participants]
  );

  const removeParticipant = useCallback(
    (name: string): ActionResult => {
      const usageCount = expenses.filter(
        (exp) => exp.paidBy === name || exp.splitBetween.includes(name)
      ).length;

      if (usageCount > 0) {
        return {
          ok: false,
          error: `Cannot remove ${name} while tied to ${usageCount} ${
            usageCount === 1 ? 'expense' : 'expenses'
          }. Delete those entries first.`,
        };
      }

      setParticipants((prev) => prev.filter((p) => p !== name));
      return { ok: true };
    },
    [expenses]
  );

  const addExpense = useCallback(
    (input: {
      description: string;
      rawAmount: string;
      paidBy: string;
      splitBetween: string[];
    }): ActionResult => {
      const description = input.description.trim();
      if (!description) {
        return { ok: false, error: 'Enter an expense description.' };
      }

      const amountCents = parseAmountToCents(input.rawAmount);
      if (amountCents === null) {
        return { ok: false, error: 'Enter a valid amount greater than $0.00 (up to 2 decimals).' };
      }

      if (!participants.includes(input.paidBy)) {
        return { ok: false, error: 'Select who paid for this expense.' };
      }

      const validSplit = input.splitBetween.filter((p) => participants.includes(p));
      if (validSplit.length === 0) {
        return { ok: false, error: 'Select at least one person to split this expense between.' };
      }

      const newExpense: Expense = {
        id: `exp-${Date.now()}-${sequence}`,
        description,
        amountCents,
        paidBy: input.paidBy,
        splitBetween: validSplit,
        createdAt: sequence,
      };

      setSequence((prev) => prev + 1);
      setExpenses((prev) => [newExpense, ...prev]);
      return { ok: true };
    },
    [participants, sequence]
  );

  const deleteExpense = useCallback((id: string) => {
    setExpenses((prev) => prev.filter((exp) => exp.id !== id));
  }, []);

  const resetDemo = useCallback(() => {
    setParticipants([...DEMO_PARTICIPANTS]);
    setExpenses(createDemoExpenses());
    setSequence(3);
  }, []);

  const clearAll = useCallback(() => {
    setExpenses([]);
    setParticipants([]);
  }, []);

  return {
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
  };
}
