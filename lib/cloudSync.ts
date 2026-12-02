import { SalarySchedule, Transaction, Wallet } from '../src/types/finance';
import { onlyAlphaNumeric, onlyIsoDate, onlyText } from '../src/utils/validators';
import { isSupabaseConfigured, supabase } from './supabase';

export interface CloudSnapshot {
  wallets: Wallet[];
  transactions: Transaction[];
  salarySchedule: SalarySchedule | null;
}

const MAX_WALLETS = 30;
const MAX_TX_BATCH = 250;
const MIN_PUSH_INTERVAL_MS = 2000;

let isPushing = false;
let lastPushTimestamp = 0;

// Deterministic 1-Transaction = 1-Token fingerprint (prevents duplicate/replay flooding)
const buildDeterministicToken = (userId: string, tx: Transaction): string => {
  const raw = `${userId}|${tx.id}|${tx.walletId}|${tx.type}|${Number(tx.amount).toFixed(2)}|${tx.category}|${tx.createdAtISO ?? ''}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x1b873593;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b);
  }
  const sig = `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
  return `tmu_${tx.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)}_${sig}`.slice(0, 120);
};

async function getVerifiedUserId(): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.id) return null;
  return data.user.id;
}

export async function pullCloudSnapshot(): Promise<CloudSnapshot | null> {
  const userId = await getVerifiedUserId();
  if (!userId) return null;

  const [wRes, tRes, sRes] = await Promise.all([
    supabase.from('wallets').select('*').eq('user_id', userId).limit(MAX_WALLETS),
    supabase
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1000),
    supabase.from('salary_schedules').select('*').eq('user_id', userId).maybeSingle(),
  ]);

  if (wRes.error || tRes.error || sRes.error) return null;

  const wallets: Wallet[] = (wRes.data ?? []).map((r: any) => ({
    id: String(r.id),
    name: String(r.name),
    category: r.category,
    balance: Number(r.balance) || 0,
    color: String(r.color),
    accent: String(r.accent),
    accountHint: r.account_hint ? String(r.account_hint) : undefined,
  }));

  const transactions: Transaction[] = (tRes.data ?? []).map((r: any) => ({
    id: String(r.id),
    walletId: String(r.wallet_id),
    type: r.type,
    amount: Number(r.amount) || 0,
    category: String(r.category),
    note: String(r.note),
    transactedAt: String(r.transacted_at),
    createdAtISO: r.created_at_iso ? String(r.created_at_iso) : undefined,
  }));

  const s = sRes.data;
  const salarySchedule: SalarySchedule | null = s
    ? {
        enabled: Boolean(s.enabled),
        amount: Number(s.amount) || 0,
        walletId: String(s.wallet_id),
        frequency: s.frequency,
        dayOfMonth: Number(s.day_of_month) || 30,
        hourlyRate: s.hourly_rate != null ? Number(s.hourly_rate) : undefined,
        hoursWorked: s.hours_worked != null ? Number(s.hours_worked) : undefined,
        exchangeRateToPhp: s.exchange_rate_to_php != null ? Number(s.exchange_rate_to_php) : undefined,
        nextPaydayISO: String(s.next_payday_iso),
        employerNote: String(s.employer_note),
      }
    : null;

  return { wallets, transactions, salarySchedule };
}

export async function pushCloudSnapshot(snapshot: CloudSnapshot): Promise<boolean> {
  const now = Date.now();
  if (isPushing || now - lastPushTimestamp < MIN_PUSH_INTERVAL_MS) return false;

  const userId = await getVerifiedUserId();
  if (!userId) return false;

  isPushing = true;
  lastPushTimestamp = now;

  try {
    if (snapshot.wallets.length > 0) {
      const walletRows = snapshot.wallets.slice(0, MAX_WALLETS).map((w) => ({
        id: w.id.slice(0, 64),
        user_id: userId,
        name: onlyText(w.name).trim().slice(0, 60) || 'Wallet',
        category: w.category,
        balance: Math.max(0, Number(w.balance) || 0),
        color: /^#[0-9A-Fa-f]{6}$/.test(w.color) ? w.color : '#392F5A',
        accent: /^#[0-9A-Fa-f]{6}$/.test(w.accent) ? w.accent : '#FFF8F0',
        account_hint: w.accountHint ? onlyAlphaNumeric(w.accountHint).slice(0, 40) : null,
        updated_at: new Date().toISOString(),
      }));
      const { error } = await supabase.from('wallets').upsert(walletRows, { onConflict: 'id' });
      if (error) return false;
    }

    if (snapshot.transactions.length > 0) {
      // 1 Transaction = 1 Deterministic Token; ignoreDuplicates blocks replay flooding
      const txRows = snapshot.transactions.slice(0, MAX_TX_BATCH).map((tx) => ({
        id: tx.id.slice(0, 64),
        user_id: userId,
        wallet_id: tx.walletId.slice(0, 64),
        idempotency_token: buildDeterministicToken(userId, tx),
        type: tx.type,
        amount: Math.max(0.01, Number(tx.amount) || 0),
        category: onlyAlphaNumeric(tx.category).slice(0, 50) || 'Other',
        note: onlyAlphaNumeric(tx.note).slice(0, 160),
        transacted_at: onlyAlphaNumeric(tx.transactedAt).slice(0, 40) || 'Synced',
        created_at_iso:
          tx.createdAtISO && /^\d{4}-\d{2}-\d{2}$/.test(tx.createdAtISO)
            ? onlyIsoDate(tx.createdAtISO)
            : null,
      }));
      const { error } = await supabase
        .from('transactions')
        .upsert(txRows, { onConflict: 'id', ignoreDuplicates: true });
      if (error) return false;
    }

    if (snapshot.salarySchedule) {
      const s = snapshot.salarySchedule;
      const { error } = await supabase.from('salary_schedules').upsert(
        {
          user_id: userId,
          enabled: s.enabled,
          amount: Math.max(0.01, Number(s.amount) || 0),
          wallet_id: s.walletId.slice(0, 64),
          frequency: s.frequency,
          day_of_month: Math.min(31, Math.max(1, s.dayOfMonth || 30)),
          hourly_rate: s.hourlyRate ?? null,
          hours_worked: s.hoursWorked ?? null,
          exchange_rate_to_php: s.exchangeRateToPhp ?? null,
          next_payday_iso: onlyIsoDate(s.nextPaydayISO),
          employer_note: onlyAlphaNumeric(s.employerNote).slice(0, 120) || 'Salary Credit',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
      if (error) return false;
    } else {
      await supabase.from('salary_schedules').delete().eq('user_id', userId);
    }

    return true;
  } finally {
    isPushing = false;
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