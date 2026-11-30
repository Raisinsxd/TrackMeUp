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

export type SalaryFrequency = 'monthly' | 'bi_monthly' | 'hourly';

export interface SalarySchedule {
  enabled: boolean;
  /** Final PHP amount credited per payout */
  amount: number;
  walletId: string;
  frequency: SalaryFrequency;
  /** Used for 'monthly' (1..31) */
  dayOfMonth: number;
  /** Used for 'hourly' international/remote tracking */
  hourlyRate?: number;
  hoursWorked?: number;
  exchangeRateToPhp?: number;
  /** ISO date string 'YYYY-MM-DD' for next scheduled payout */
  nextPaydayISO: string;
  employerNote: string;
}

export interface Transaction {
  id: string;
  walletId: string;
  type: TransactionType;
  amount: number;
  category: string;
  note: string;
  transactedAt: string;
  createdAtISO?: string;
}