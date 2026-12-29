import type { Expense } from '../types/ledger';

export const DEMO_PARTICIPANTS: string[] = ['Alex', 'Jordan', 'Sam', 'Taylor'];

export function createDemoExpenses(): Expense[] {
  return [
    {
      id: 'demo-airport-taxi',
      description: 'Airport Taxi',
      amountCents: 5400,
      paidBy: 'Taylor',
      splitBetween: ['Alex', 'Sam', 'Taylor'],
      createdAt: 3,
    },
    {
      id: 'demo-groceries-drinks',
      description: 'Groceries & Drinks',
      amountCents: 9600,
      paidBy: 'Jordan',
      splitBetween: ['Alex', 'Jordan', 'Sam', 'Taylor'],
      createdAt: 2,
    },
    {
      id: 'demo-villa-stay',
      description: 'Villa Stay',
      amountCents: 36000,
      paidBy: 'Alex',
      splitBetween: ['Alex', 'Jordan', 'Sam', 'Taylor'],
      createdAt: 1,
    },
  ];
}
