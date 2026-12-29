import type { Expense, LedgerSummary, NetBalance, SettlementTransfer } from '../types/ledger';

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats integer cents as unsigned USD (e.g., "$105.00"). */
export function formatCents(cents: number): string {
  const safe = Math.abs(Math.round(cents));
  return currencyFormatter.format(safe / 100);
}

/** Formats integer cents with explicit +/- sign (e.g., "+$135.00", "-$30.00", "$0.00"). */
export function formatSignedCents(cents: number): string {
  const rounded = Math.round(cents);
  if (rounded === 0) return '$0.00';
  const sign = rounded > 0 ? '+' : '-';
  return `${sign}${formatCents(rounded)}`;
}

/** Converts a user-entered dollar string into validated positive integer cents, or null. */
export function parseAmountToCents(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  const cents = Math.round(parsed * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 100_000_000_00) return null;
  return cents;
}

/**
 * Computes exact per-participant net balances and the minimal greedy settlement plan.
 * All arithmetic operates in integer cents so sum(balances) === 0 holds strictly.
 */
export function calculateLedgerSummary(
  participants: string[],
  expenses: Expense[]
): LedgerSummary {
  const paidMap = new Map<string, number>();
  const shareMap = new Map<string, number>();
  const participantSet = new Set(participants);

  for (const name of participants) {
    paidMap.set(name, 0);
    shareMap.set(name, 0);
  }

  let totalSpendCents = 0;

  for (const expense of expenses) {
    if (!participantSet.has(expense.paidBy)) continue;
    const validSplit = expense.splitBetween.filter((name) => participantSet.has(name));
    if (validSplit.length === 0 || expense.amountCents <= 0) continue;

    totalSpendCents += expense.amountCents;
    paidMap.set(expense.paidBy, (paidMap.get(expense.paidBy) ?? 0) + expense.amountCents);

    const baseShare = Math.floor(expense.amountCents / validSplit.length);
    const remainder = expense.amountCents - baseShare * validSplit.length;

    validSplit.forEach((name, idx) => {
      const extraCent = idx < remainder ? 1 : 0;
      shareMap.set(name, (shareMap.get(name) ?? 0) + baseShare + extraCent);
    });
  }

  const balances: NetBalance[] = participants.map((name) => {
    const paidCents = paidMap.get(name) ?? 0;
    const shareCents = shareMap.get(name) ?? 0;
    return {
      name,
      paidCents,
      shareCents,
      balanceCents: paidCents - shareCents,
    };
  });

  const perPersonAverageCents =
    participants.length > 0 ? Math.round(totalSpendCents / participants.length) : 0;

  const debtors: Array<{ name: string; amountCents: number }> = [];
  const creditors: Array<{ name: string; amountCents: number }> = [];

  for (const entry of balances) {
    if (entry.balanceCents < 0) {
      debtors.push({ name: entry.name, amountCents: -entry.balanceCents });
    } else if (entry.balanceCents > 0) {
      creditors.push({ name: entry.name, amountCents: entry.balanceCents });
    }
  }

  // Largest-first greedy matching minimizes transfer count while guaranteeing exact settlement.
  debtors.sort((a, b) => b.amountCents - a.amountCents || a.name.localeCompare(b.name));
  creditors.sort((a, b) => b.amountCents - a.amountCents || a.name.localeCompare(b.name));

  const transfers: SettlementTransfer[] = [];
  let debtorIdx = 0;
  let creditorIdx = 0;

  while (debtorIdx < debtors.length && creditorIdx < creditors.length) {
    const debtor = debtors[debtorIdx];
    const creditor = creditors[creditorIdx];
    const settledAmount = Math.min(debtor.amountCents, creditor.amountCents);

    if (settledAmount > 0) {
      transfers.push({
        from: debtor.name,
        to: creditor.name,
        amountCents: settledAmount,
      });
    }

    debtor.amountCents -= settledAmount;
    creditor.amountCents -= settledAmount;

    if (debtor.amountCents === 0) debtorIdx++;
    if (creditor.amountCents === 0) creditorIdx++;
  }

  return {
    totalSpendCents,
    perPersonAverageCents,
    balances,
    transfers,
  };
}

/** Formats the complete ledger state into clean plain text suitable for clipboard sharing. */
export function buildSummaryText(summary: LedgerSummary): string {
  const lines: string[] = [
    'SplitLedger Settlement Summary',
    `Total Group Spend: ${formatCents(summary.totalSpendCents)}`,
    `Per-Person Average: ${formatCents(summary.perPersonAverageCents)}`,
    '',
    'Net Balances:',
  ];

  if (summary.balances.length === 0) {
    lines.push('  (No participants)');
  } else {
    for (const row of summary.balances) {
      const status =
        row.balanceCents > 0 ? 'owed' : row.balanceCents < 0 ? 'owes' : 'settled';
      lines.push(`  ${row.name}: ${formatSignedCents(row.balanceCents)} (${status})`);
    }
  }

  lines.push('', 'Settlement Plan:');
  if (summary.transfers.length === 0) {
    lines.push('  All settled up');
  } else {
    for (const transfer of summary.transfers) {
      lines.push(`  ${transfer.from} → ${transfer.to} ${formatCents(transfer.amountCents)}`);
    }
  }

  return lines.join('\n');
}
