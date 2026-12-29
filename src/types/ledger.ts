export interface Expense {
  id: string;
  description: string;
  /** Stored as exact integer cents to eliminate floating-point rounding drift. */
  amountCents: number;
  paidBy: string;
  splitBetween: string[];
  createdAt: number;
}

export interface NetBalance {
  name: string;
  /** Positive = owed to this person, negative = this person owes. Exact integer cents. */
  balanceCents: number;
  paidCents: number;
  shareCents: number;
}

export interface SettlementTransfer {
  from: string;
  to: string;
  /** Strictly positive integer cents. */
  amountCents: number;
}

export interface LedgerSummary {
  totalSpendCents: number;
  perPersonAverageCents: number;
  balances: NetBalance[];
  transfers: SettlementTransfer[];
}
