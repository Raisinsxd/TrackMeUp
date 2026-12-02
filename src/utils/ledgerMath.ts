import { Transaction, Wallet } from '../types/finance';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function signedDelta(tx: Pick<Transaction, 'type' | 'amount'>): number {
  return tx.type === 'income' ? tx.amount : -tx.amount;
}

export function recalculateWalletsOnTxEdit(
  wallets: Wallet[],
  oldTx: Transaction,
  updatedTx: Transaction
): Wallet[] {
  const oldEffect = signedDelta(oldTx);
  const newEffect = signedDelta(updatedTx);

  return wallets.map((w) => {
    let nextBalance = w.balance;
    if (w.id === oldTx.walletId) {
      nextBalance = round2(nextBalance - oldEffect);
    }
    if (w.id === updatedTx.walletId) {
      nextBalance = round2(nextBalance + newEffect);
    }
    return nextBalance !== w.balance ? { ...w, balance: nextBalance } : w;
  });
}

export function recalculateWalletsOnTxDelete(
  wallets: Wallet[],
  deletedTx: Transaction
): Wallet[] {
  const effect = signedDelta(deletedTx);
  return wallets.map((w) =>
    w.id === deletedTx.walletId
      ? { ...w, balance: round2(w.balance - effect) }
      : w
  );
}