import type { Expense } from '../types/ledger';

export const DEMO_PARTICIPANTS: string[] = ['Alex', 'Jordan', 'Sam'];

export function createDemoExpenses(): Expense[] {
  return [
    {
      id: 'demo-cabin-deposit',
      description: 'Weekend Cabin Deposit',
      amountCents: 24000,
      paidBy: 'Alex',
      splitBetween: ['Alex', 'Jordan', 'Sam'],
      createdAt: 1,
    },
    {
      id: 'demo-groceries-coffee',
      description: 'Groceries & Coffee',
      amountCents: 7500,
      paidBy: 'Jordan',
      splitBetween: ['Alex', 'Jordan', 'Sam'],
      createdAt: 2,
    },
  ];
}
