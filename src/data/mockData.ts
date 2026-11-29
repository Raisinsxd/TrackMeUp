import { Transaction, Wallet } from '../types/finance';

export const INITIAL_WALLETS: Wallet[] = [
  {
    id: 'w-gcash',
    name: 'GCash',
    category: 'ewallet',
    balance: 4850.5,
    color: '#FF8811', // Princeton Orange
    accent: '#FFF0DF',
    accountHint: '•••• 4821',
  },
  {
    id: 'w-maya',
    name: 'Maya',
    category: 'ewallet',
    balance: 12400.0,
    color: '#9DD9D2', // Pearl Aqua
    accent: '#EAF7F5',
    accountHint: 'Savings + Wallet',
  },
  {
    id: 'w-seabank',
    name: 'SeaBank',
    category: 'digital_bank',
    balance: 38750.25,
    color: '#F4D06F', // Jasmine
    accent: '#FDF6E2',
    accountHint: '4.5% p.a.',
  },
  {
    id: 'w-gotyme',
    name: 'GoTyme Bank',
    category: 'digital_bank',
    balance: 19200.0,
    color: '#392F5A', // Space Indigo
    accent: '#EDEAF4',
    accountHint: 'Go Save',
  },
  {
    id: 'w-bpi',
    name: 'BPI Savings',
    category: 'traditional_bank',
    balance: 25600.0,
    color: '#FF8811', // Princeton Orange
    accent: '#FFF0DF',
    accountHint: 'Payroll / Debit',
  },
  {
    id: 'w-cash',
    name: 'Cash on Hand',
    category: 'cash',
    balance: 2150.0,
    color: '#9DD9D2', // Pearl Aqua
    accent: '#EAF7F5',
    accountHint: 'Physical Wallet',
  },
];

export const INITIAL_TRANSACTIONS: Transaction[] = [
  {
    id: 'tx-1',
    walletId: 'w-seabank',
    type: 'income',
    amount: 145.8,
    category: 'Interest Earned',
    note: 'Daily interest credit (4.5% p.a.)',
    transactedAt: 'Today, 8:00 AM',
  },
  {
    id: 'tx-2',
    walletId: 'w-gcash',
    type: 'expense',
    amount: 245,
    category: 'Food & Coffee',
    note: 'Lunch & iced latte',
    transactedAt: 'Today, 12:30 PM',
  },
  {
    id: 'tx-3',
    walletId: 'w-bpi',
    type: 'income',
    amount: 18500,
    category: 'Salary / Freelance',
    note: 'Client milestone payout',
    transactedAt: 'Nov 26, 2026',
  },
  {
    id: 'tx-4',
    walletId: 'w-maya',
    type: 'expense',
    amount: 1499,
    category: 'Bills & Utilities',
    note: 'Fiber internet monthly bill',
    transactedAt: 'Nov 25, 2026',
  },
  {
    id: 'tx-5',
    walletId: 'w-gotyme',
    type: 'expense',
    amount: 680,
    category: 'Transport',
    note: 'Grab & commute reload',
    transactedAt: 'Nov 24, 2026',
  },
];

export const EXPENSE_CATEGORIES = [
  'Food & Coffee',
  'Bills & Utilities',
  'Transport',
  'Shopping',
  'Subscriptions',
  'Health',
];

export const INCOME_CATEGORIES = [
  'Salary / Freelance',
  'Interest Earned',
  'Cashback / Rebate',
  'Gift / Allowance',
];