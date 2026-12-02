import { Transaction, Wallet } from '../src/types/finance';
import { isSupabaseConfigured, supabase } from './supabase';

export interface CloudSnapshot {
  wallets: Wallet[];
  transactions: Transaction[];
}

export async function fetchUserCloudData(userId: string): Promise<CloudSnapshot> {
  if (!isSupabaseConfigured || !userId) {
    return { wallets: [], transactions: [] };
  }

  const [{ data: walletRows, error: wErr }, { data: txRows, error: tErr }] = await Promise.all([
    supabase
      .from('wallets')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .limit(1000),
  ]);

  if (wErr) throw wErr;
  if (tErr) throw tErr;

  const wallets: Wallet[] = (walletRows ?? []).map((row: any) => ({
    id: row.id,
    name: row.name,
    type: row.type,
    balance: Number(row.balance ?? 0),
    color: row.color || '#392F5A',
    icon: row.icon || 'wallet',
  }));

  const transactions: Transaction[] = (txRows ?? []).map((row: any) => ({
    id: row.id,
    walletId: row.wallet_id,
    type: row.type,
    amount: Number(row.amount ?? 0),
    category: row.category || 'Other',
    note: row.note || '',
    date: row.date,
    idempotencyToken: row.idempotency_token,
  }));

  return { wallets, transactions };
}

export async function syncUpsertWallet(userId: string, wallet: Wallet): Promise<void> {
  if (!isSupabaseConfigured || !userId) return;

  const { error } = await supabase.from('wallets').upsert(
    {
      id: wallet.id,
      user_id: userId,
      name: wallet.name,
      type: wallet.type,
      balance: wallet.balance,
      color: wallet.color,
    },
    { onConflict: 'id' }
  );

  if (error) throw error;
}

export async function syncUpsertTransaction(userId: string, tx: Transaction): Promise<void> {
  if (!isSupabaseConfigured || !userId) return;

  const { error } = await supabase.from('transactions').upsert(
    {
      id: tx.id,
      user_id: userId,
      wallet_id: tx.walletId,
      type: tx.type,
      amount: tx.amount,
      category: tx.category,
      note: tx.note || '',
      date: tx.date,
      idempotency_token: tx.idempotencyToken || tx.id,
    },
    { onConflict: 'id' }
  );

  if (error) throw error;
}

export async function syncFullSnapshot(
  userId: string,
  wallets: Wallet[],
  transactions: Transaction[]
): Promise<void> {
  if (!isSupabaseConfigured || !userId) return;

  if (wallets.length > 0) {
    const walletPayload = wallets.map((w) => ({
      id: w.id,
      user_id: userId,
      name: w.name,
      type: w.type,
      balance: w.balance,
      color: w.color,
    }));
    const { error: wErr } = await supabase
      .from('wallets')
      .upsert(walletPayload, { onConflict: 'id' });
    if (wErr) throw wErr;
  }

  if (transactions.length > 0) {
    const txPayload = transactions.slice(0, 500).map((t) => ({
      id: t.id,
      user_id: userId,
      wallet_id: t.walletId,
      type: t.type,
      amount: t.amount,
      category: t.category,
      note: t.note || '',
      date: t.date,
      idempotency_token: t.idempotencyToken || t.id,
    }));
    const { error: tErr } = await supabase
      .from('transactions')
      .upsert(txPayload, { onConflict: 'id' });
    if (tErr) throw tErr;
  }
}

export async function syncDeleteWallet(userId: string, walletId: string): Promise<void> {
  if (!isSupabaseConfigured || !userId) return;
  const { error } = await supabase
    .from('wallets')
    .delete()
    .eq('id', walletId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function syncDeleteTransaction(userId: string, transactionId: string): Promise<void> {
  if (!isSupabaseConfigured || !userId) return;
  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', transactionId)
    .eq('user_id', userId);
  if (error) throw error;
}