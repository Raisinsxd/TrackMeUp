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