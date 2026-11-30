import AsyncStorage from '@react-native-async-storage/async-storage';
import { SalarySchedule, Transaction, Wallet } from '../src/types/finance';

const STORAGE_KEY = 'trackmeup_local_v1';

export interface LocalStoreData {
  wallets: Wallet[];
  transactions: Transaction[];
  salarySchedule: SalarySchedule | null;
  privacyAccepted: boolean;
  onboardingDone: boolean;
}

export const DEFAULT_STORE_DATA: LocalStoreData = {
  wallets: [],
  transactions: [],
  salarySchedule: null,
  privacyAccepted: false,
  onboardingDone: false,
};

export async function loadLocalStore(): Promise<LocalStoreData> {
  if (typeof window === 'undefined') return DEFAULT_STORE_DATA;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_STORE_DATA, ...JSON.parse(raw) } : DEFAULT_STORE_DATA;
  } catch {
    return DEFAULT_STORE_DATA;
  }
}

export async function saveLocalStore(patch: Partial<LocalStoreData>): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const current = await loadLocalStore();
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...patch }));
  } catch {
    // Ignore storage quota errors gracefully
  }
}