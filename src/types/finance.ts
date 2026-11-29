export type WalletCategory =
  | 'ewallet'
  | 'digital_bank'
  | 'traditional_bank'
  | 'cash';

export interface Wallet {
  id: string;
  name: string;
  category: WalletCategory;
  balance: number;
  color: string;
  accent: string;
  accountHint?: string;
}

export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  walletId: string;
  type: TransactionType;
  amount: number;
  category: string;
  note: string;
  transactedAt: string;
}

export type SalaryFrequency = 'monthly' | 'semi_monthly' | 'bi_weekly';

export interface SalarySchedule {
  enabled: boolean;
  amount: number;
  walletId: string;
  frequency: SalaryFrequency;
  /** Used for 'monthly' (1..31) */
  dayOfMonth: number;
  /** Used for 'semi_monthly' ('15_30' or '5_20') */
  semiMonthlyPair: '15_30' | '5_20';
  /** ISO date string 'YYYY-MM-DD' for next scheduled payout */
  nextPaydayISO: string;
  employerNote: string;
}