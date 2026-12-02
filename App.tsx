import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFonts, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold, Poppins_900Black } from '@expo-google-fonts/poppins';
import { User } from '@supabase/supabase-js';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  HelpCircle,
  Pencil,
  Plus,
  Wallet as WalletIcon,
} from 'lucide-react-native';

import {
  fetchUserCloudData,
  syncDeleteTransaction,
  syncDeleteWallet,
  syncFullSnapshot,
  syncUpsertTransaction,
  syncUpsertWallet,
} from './lib/cloudSync';
import {
  clearLocalFinanceState,
  loadLocalFinanceState,
  saveLocalFinanceState,
} from './lib/storage';
import { supabase } from './lib/supabase';

import { AddTransactionModal } from './src/components/AddTransactionModal';
import { AddWalletModal } from './src/components/AddWalletModal';
import { AuthProfileModal } from './src/components/AuthProfileModal';
import { EditTransactionModal } from './src/components/EditTransactionModal';
import { EditWalletModal } from './src/components/EditWalletModal';
import { HorizontalChipScroller } from './src/components/HorizontalChipScroller';
import { InteractiveTourOverlay } from './src/components/InteractiveTourOverlay';
import { PrivacyConsentModal } from './src/components/PrivacyConsentModal';
import { SalaryScheduleModal } from './src/components/SalaryScheduleModal';
import { WelcomePromptModal } from './src/components/WelcomePromptModal';

import { INITIAL_TRANSACTIONS, INITIAL_WALLETS } from './src/data/mockData';
import { SalarySchedule, Transaction, Wallet } from './src/types/finance';
import {
  recalculateWalletsOnTxDelete,
  recalculateWalletsOnTxEdit,
} from './src/utils/ledgerMath';

function formatPHP(amount: number, hidden = false): string {
  if (hidden) return '₱ ••••••';
  const sign = amount < 0 ? '-' : '';
  return `${sign}₱${Math.abs(amount).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
    Poppins_900Black,
  });

  const [hydrated, setHydrated] = useState(false);
  const [wallets, setWallets] = useState<Wallet[]>(INITIAL_WALLETS);
  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_TRANSACTIONS);
  const [salarySchedule, setSalarySchedule] = useState<SalarySchedule | null>(null);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [welcomeSeen, setWelcomeSeen] = useState(false);
  const [tourVisible, setTourVisible] = useState(false);

  const [hideBalances, setHideBalances] = useState(false);
  const [selectedWalletFilter, setSelectedWalletFilter] = useState<string>('all');
  const [todayKey, setTodayKey] = useState(() => new Date().toISOString().slice(0, 10));

  // Modal states
  const [addWalletOpen, setAddWalletOpen] = useState(false);
  const [addTxOpen, setAddTxOpen] = useState(false);
  const [salaryModalOpen, setSalaryModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  // Cloud auth & sync states
  const [user, setUser] = useState<User | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Top floating toast
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'info' | 'warn' } | null>(null);
  const toastAnim = useRef(new Animated.Value(0)).current;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (text: string, tone: 'success' | 'info' | 'warn' = 'success') => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setToast({ text, tone });
      Animated.timing(toastAnim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
      toastTimer.current = setTimeout(() => {
        Animated.timing(toastAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() =>
          setToast(null)
        );
      }, 2800);
    },
    [toastAnim]
  );

  // 1. Hydrate local-first cache
  useEffect(() => {
    (async () => {
      const saved = await loadLocalFinanceState();
      if (saved) {
        if (Array.isArray(saved.wallets)) setWallets(saved.wallets);
        if (Array.isArray(saved.transactions)) setTransactions(saved.transactions);
        if (saved.salarySchedule) setSalarySchedule(saved.salarySchedule);
        if (saved.privacyAccepted) setPrivacyAccepted(true);
        if (saved.welcomeSeen) setWelcomeSeen(true);
      }
      setHydrated(true);
    })();
  }, []);

  // 2. Persist local changes automatically
  useEffect(() => {
    if (!hydrated) return;
    saveLocalFinanceState({
      wallets,
      transactions,
      salarySchedule,
      privacyAccepted,
      welcomeSeen,
    });
  }, [hydrated, wallets, transactions, salarySchedule, privacyAccepted, welcomeSeen]);

  // 3. Midnight rollover watcher for daily spent stats
  useEffect(() => {
    const interval = setInterval(() => {
      const currentDay = new Date().toISOString().slice(0, 10);
      setTodayKey((prev) => (prev !== currentDay ? currentDay : prev));
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // 4. Auto-salary scheduler check
  useEffect(() => {
    if (!hydrated || !salarySchedule || !salarySchedule.enabled || wallets.length === 0) return;
    const now = new Date();
    const dayOfMonth = now.getDate();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${dayOfMonth}`;

    const isPayday =
      salarySchedule.frequency === 'monthly'
        ? dayOfMonth === salarySchedule.payday1
        : dayOfMonth === salarySchedule.payday1 || dayOfMonth === salarySchedule.payday2;

    if (isPayday && salarySchedule.lastCreditedDate !== monthKey) {
      const targetWallet = wallets.find((w) => w.id === salarySchedule.walletId) || wallets[0];
      const salaryTx: Transaction = {
        id: `salary-${monthKey}-${targetWallet.id}`,
        walletId: targetWallet.id,
        type: 'income',
        amount: salarySchedule.amount,
        category: 'Salary',
        note: 'Auto-Salary Credit',
        date: now.toISOString(),
        idempotencyToken: `salary-${monthKey}-${targetWallet.id}`,
      };

      setWallets((prev) =>
        prev.map((w) =>
          w.id === targetWallet.id
            ? { ...w, balance: Math.round((w.balance + salarySchedule.amount) * 100) / 100 }
            : w
        )
      );
      setTransactions((prev) => [salaryTx, ...prev]);
      setSalarySchedule({ ...salarySchedule, lastCreditedDate: monthKey });
      showToast(`Auto-Salary ₱${salarySchedule.amount.toLocaleString()} credited!`, 'success');
    }
  }, [hydrated, salarySchedule, wallets, showToast]);

  // 5. Supabase Auth session + initial cloud pull
  const performCloudSync = useCallback(
    async (activeUser: User, localWallets: Wallet[], localTxs: Transaction[]) => {
      setIsSyncing(true);
      try {
        const cloud = await fetchUserCloudData(activeUser.id);
        if (cloud.wallets.length > 0 || cloud.transactions.length > 0) {
          setWallets(cloud.wallets);
          setTransactions(cloud.transactions);
        } else if (localWallets.length > 0 || localTxs.length > 0) {
          await syncFullSnapshot(activeUser.id, localWallets, localTxs);
        }
        setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      } catch (err: any) {
        showToast(err?.message ?? 'Cloud sync delayed; saved locally.', 'warn');
      } finally {
        setIsSyncing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser && hydrated) {
        performCloudSync(sessionUser, wallets, transactions);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        performCloudSync(nextUser, wallets, transactions);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, [hydrated]);

  // Create handlers
  const handleAddWallet = async (newWallet: Wallet) => {
    setWallets((prev) => [...prev, newWallet]);
    showToast(`Added "${newWallet.name}"`, 'success');
    if (user) {
      await syncUpsertWallet(user.id, newWallet).catch(() => {});
    }
  };

  const handleAddTransaction = async (newTx: Transaction) => {
    const delta = newTx.type === 'income' ? newTx.amount : -newTx.amount;
    const nextWallets = wallets.map((w) =>
      w.id === newTx.walletId
        ? { ...w, balance: Math.round((w.balance + delta) * 100) / 100 }
        : w
    );
    setWallets(nextWallets);
    setTransactions((prev) => [newTx, ...prev]);
    showToast(
      `${newTx.type === 'income' ? '+' : '-'}₱${newTx.amount.toLocaleString()} logged`,
      'success'
    );
    if (user) {
      await syncUpsertTransaction(user.id, newTx).catch(() => {});
      const updatedWallet = nextWallets.find((w) => w.id === newTx.walletId);
      if (updatedWallet) await syncUpsertWallet(user.id, updatedWallet).catch(() => {});
    }
  };

  // Step 4: Edit & Delete Wallets & Transactions + Balance Recalculation
  const handleUpdateWallet = async (updated: Wallet) => {
    setWallets((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
    showToast(`Updated "${updated.name}"`, 'success');
    if (user) {
      await syncUpsertWallet(user.id, updated).catch(() => {});
    }
  };

  const handleDeleteWallet = async (walletId: string) => {
    const target = wallets.find((w) => w.id === walletId);
    const removedTxIds = transactions.filter((t) => t.walletId === walletId).map((t) => t.id);
    setWallets((prev) => prev.filter((w) => w.id !== walletId));
    setTransactions((prev) => prev.filter((t) => t.walletId !== walletId));
    if (selectedWalletFilter === walletId) setSelectedWalletFilter('all');
    showToast(`Deleted "${target?.name ?? 'Wallet'}"`, 'info');
    if (user) {
      for (const txId of removedTxIds) {
        await syncDeleteTransaction(user.id, txId).catch(() => {});
      }
      await syncDeleteWallet(user.id, walletId).catch(() => {});
    }
  };

  const handleUpdateTransaction = async (updated: Transaction) => {
    const original = transactions.find((t) => t.id === updated.id);
    if (!original) return;
    const nextWallets = recalculateWalletsOnTxEdit(wallets, original, updated);
    setWallets(nextWallets);
    setTransactions((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    showToast('Transaction updated & balance recalculated', 'success');
    if (user) {
      await syncUpsertTransaction(user.id, updated).catch(() => {});
      for (const w of nextWallets) {
        await syncUpsertWallet(user.id, w).catch(() => {});
      }
    }
  };

  const handleDeleteTransaction = async (tx: Transaction) => {
    const nextWallets = recalculateWalletsOnTxDelete(wallets, tx);
    setWallets(nextWallets);
    setTransactions((prev) => prev.filter((t) => t.id !== tx.id));
    showToast('Transaction deleted & balance restored', 'info');
    if (user) {
      await syncDeleteTransaction(user.id, tx.id).catch(() => {});
      const affected = nextWallets.find((w) => w.id === tx.walletId);
      if (affected) await syncUpsertWallet(user.id, affected).catch(() => {});
    }
  };

  const handleSignedOut = async () => {
    await clearLocalFinanceState();
    setWallets([]);
    setTransactions([]);
    setSalarySchedule(null);
    setLastSyncedAt(null);
    showToast('Signed out & local cache cleared', 'info');
  };

  // Computed metrics
  const totalBalance = useMemo(
    () => wallets.reduce((sum, w) => sum + Number(w.balance || 0), 0),
    [wallets]
  );

  const todaySpent = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'expense' && t.date?.startsWith(todayKey))
        .reduce((sum, t) => sum + t.amount, 0),
    [transactions, todayKey]
  );

  const visibleTransactions = useMemo(
    () =>
      selectedWalletFilter === 'all'
        ? transactions
        : transactions.filter((t) => t.walletId === selectedWalletFilter),
    [transactions, selectedWalletFilter]
  );

  const walletMap = useMemo(() => {
    const map: Record<string, Wallet> = {};
    wallets.forEach((w) => {
      map[w.id] = w;
    });
    return map;
  }, [wallets]);

  const boldFont = fontsLoaded ? { fontFamily: 'Poppins_700Bold' } : undefined;
  const extraBoldFont = fontsLoaded ? { fontFamily: 'Poppins_800ExtraBold' } : undefined;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#392F5A" />

      {/* Top Floating Toast */}
      {toast && (
        <Animated.View
          style={[
            styles.toastBanner,
            {
              opacity: toastAnim,
              backgroundColor:
                toast.tone === 'warn' ? '#FF8811' : toast.tone === 'info' ? '#392F5A' : '#237A70',
            },
          ]}
        >
          <Text style={[styles.toastText, boldFont]}>{toast.text}</Text>
        </Animated.View>
      )}

      {/* Header */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Image source={require('./assets/tmu.png')} style={styles.brandLogo} resizeMode="contain" />
          <View>
            <Text style={[styles.brandName, extraBoldFont]}>TrackMeUp</Text>
            <Text style={styles.brandTag}>{user ? 'Cloud Synced' : 'Offline-First Ledger'}</Text>
          </View>
        </View>

        <View style={styles.topActions}>
          <Pressable onPress={() => setTourVisible(true)} style={styles.iconPill}>
            <HelpCircle size={17} color="#FFF8F0" />
          </Pressable>
          <Pressable onPress={() => setSalaryModalOpen(true)} style={styles.iconPill}>
            <CalendarClock size={17} color="#F4D06F" />
          </Pressable>
          <Pressable onPress={() => setAuthModalOpen(true)} style={styles.authPill}>
            {user ? <Cloud size={15} color="#392F5A" /> : <CloudOff size={15} color="#392F5A" />}
            <Text style={[styles.authPillText, boldFont]}>
              {user ? user.email?.split('@')[0] : 'Sign In'}
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
        {/* Total Balance Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <Text style={[styles.heroLabel, boldFont]}>TOTAL NET BALANCE</Text>
            <Pressable onPress={() => setHideBalances((v) => !v)} style={styles.eyeBtn}>
              {hideBalances ? <EyeOff size={16} color="#FFF8F0" /> : <Eye size={16} color="#FFF8F0" />}
            </Pressable>
          </View>

          <Text style={[styles.heroAmount, extraBoldFont]}>
            {formatPHP(totalBalance, hideBalances)}
          </Text>

          <View style={styles.heroFooter}>
            <View style={styles.todayBadge}>
              <Text style={styles.todayText}>
                Spent Today: {formatPHP(todaySpent, hideBalances)}
              </Text>
            </View>
            <Pressable onPress={() => setAddTxOpen(true)} style={styles.logCta}>
              <Plus size={16} color="#FFF8F0" />
              <Text style={[styles.logCtaText, boldFont]}>Log Entry</Text>
            </Pressable>
          </View>
        </View>

        {/* Wallets Section */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, extraBoldFont]}>My Wallets ({wallets.length})</Text>
          <Pressable onPress={() => setAddWalletOpen(true)} style={styles.addSmallBtn}>
            <Plus size={14} color="#392F5A" />
            <Text style={[styles.addSmallText, boldFont]}>Add Wallet</Text>
          </Pressable>
        </View>

        {wallets.length === 0 ? (
          <View style={styles.emptyCard}>
            <WalletIcon size={28} color="#392F5A" />
            <Text style={[styles.emptyTitle, boldFont]}>No Wallets Yet</Text>
            <Text style={styles.emptySub}>
              Tap "+ Add Wallet" to create GCash, Maya, SeaBank, or Cash accounts.
            </Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.walletStrip}
          >
            {wallets.map((w) => {
              const isLight = w.color === '#F4D06F' || w.color === '#9DD9D2';
              const fg = isLight ? '#392F5A' : '#FFF8F0';
              return (
                <Pressable
                  key={w.id}
                  onPress={() =>
                    setSelectedWalletFilter((prev) => (prev === w.id ? 'all' : w.id))
                  }
                  onLongPress={() => setEditingWallet(w)}
                  style={[
                    styles.walletCard,
                    { backgroundColor: w.color || '#392F5A' },
                    selectedWalletFilter === w.id && styles.walletCardSelected,
                  ]}
                >
                  <View style={styles.walletCardTop}>
                    <Text style={[styles.walletType, { color: fg }]}>{w.type.toUpperCase()}</Text>
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation?.();
                        setEditingWallet(w);
                      }}
                      hitSlop={8}
                      style={styles.editWalletBtn}
                    >
                      <Pencil size={13} color={fg} />
                    </Pressable>
                  </View>

                  <Text style={[styles.walletName, boldFont, { color: fg }]} numberOfLines={1}>
                    {w.name}
                  </Text>
                  <Text style={[styles.walletBal, extraBoldFont, { color: fg }]}>
                    {formatPHP(w.balance, hideBalances)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Filter Chips */}
        <HorizontalChipScroller
          items={[
            { id: 'all', label: `All (${transactions.length})` },
            ...wallets.map((w) => ({ id: w.id, label: w.name })),
          ]}
          selectedId={selectedWalletFilter}
          onSelect={setSelectedWalletFilter}
        />

        {/* Transactions List */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, extraBoldFont]}>Recent Activity</Text>
          <Text style={styles.tapHint}>Tap any entry to edit or delete</Text>
        </View>

        {visibleTransactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={[styles.emptyTitle, boldFont]}>No Transactions Recorded</Text>
            <Text style={styles.emptySub}>Tap "+ Log Entry" to record an expense or income.</Text>
          </View>
        ) : (
          <View style={styles.txList}>
            {visibleTransactions.map((tx) => {
              const isIncome = tx.type === 'income';
              const wName = walletMap[tx.walletId]?.name || 'Deleted Wallet';
              return (
                <Pressable
                  key={tx.id}
                  onPress={() => setEditingTx(tx)}
                  style={styles.txRow}
                >
                  <View
                    style={[
                      styles.txIconBox,
                      { backgroundColor: isIncome ? '#9DD9D2' : '#F4D06F' },
                    ]}
                  >
                    {isIncome ? (
                      <ArrowDownLeft size={18} color="#392F5A" />
                    ) : (
                      <ArrowUpRight size={18} color="#392F5A" />
                    )}
                  </View>

                  <View style={styles.txMid}>
                    <Text style={[styles.txCat, boldFont]} numberOfLines={1}>
                      {tx.category}
                    </Text>
                    <Text style={styles.txMeta} numberOfLines={1}>
                      {wName}
                      {tx.note ? ` • ${tx.note}` : ''} • {tx.date?.slice(0, 10)}
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.txAmt,
                      extraBoldFont,
                      { color: isIncome ? '#237A70' : '#E06D00' },
                    ]}
                  >
                    {isIncome ? '+' : '-'}
                    {formatPHP(tx.amount, hideBalances)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Modals */}
      <AddWalletModal
        visible={addWalletOpen}
        onClose={() => setAddWalletOpen(false)}
        onAdd={handleAddWallet}
      />

      <AddTransactionModal
        visible={addTxOpen}
        wallets={wallets}
        onClose={() => setAddTxOpen(false)}
        onAdd={handleAddTransaction}
      />

      <EditWalletModal
        visible={!!editingWallet}
        wallet={editingWallet}
        linkedTxCount={
          editingWallet ? transactions.filter((t) => t.walletId === editingWallet.id).length : 0
        }
        onClose={() => setEditingWallet(null)}
        onSave={handleUpdateWallet}
        onDelete={handleDeleteWallet}
      />

      <EditTransactionModal
        visible={!!editingTx}
        transaction={editingTx}
        wallets={wallets}
        onClose={() => setEditingTx(null)}
        onSave={handleUpdateTransaction}
        onDelete={handleDeleteTransaction}
      />

      <SalaryScheduleModal
        visible={salaryModalOpen}
        wallets={wallets}
        currentSchedule={salarySchedule}
        onClose={() => setSalaryModalOpen(false)}
        onSave={(sched) => {
          setSalarySchedule(sched);
          showToast('Auto-salary schedule saved', 'success');
        }}
      />

      <AuthProfileModal
        visible={authModalOpen}
        user={user}
        walletCount={wallets.length}
        txCount={transactions.length}
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        onClose={() => setAuthModalOpen(false)}
        onManualSync={async () => {
          if (user) await performCloudSync(user, wallets, transactions);
        }}
        onSignedOut={handleSignedOut}
      />

      <PrivacyConsentModal
        visible={hydrated && !privacyAccepted}
        onAccept={() => setPrivacyAccepted(true)}
      />

      <WelcomePromptModal
        visible={hydrated && privacyAccepted && !welcomeSeen}
        onStartTour={() => {
          setWelcomeSeen(true);
          setTourVisible(true);
        }}
        onSkip={() => setWelcomeSeen(true)}
      />

      <InteractiveTourOverlay visible={tourVisible} onClose={() => setTourVisible(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFF8F0',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  toastBanner: {
    position: 'absolute',
    top: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 10 : 54,
    alignSelf: 'center',
    zIndex: 99,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FFF8F0',
  },
  toastText: { color: '#FFF8F0', fontSize: 12.5 },
  topBar: {
    backgroundColor: '#392F5A',
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandLogo: { width: 34, height: 34 },
  brandName: { color: '#FFF8F0', fontSize: 18 },
  brandTag: { color: '#9DD9D2', fontSize: 11, fontWeight: '700' },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconPill: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,248,240,0.14)',
  },
  authPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#9DD9D2',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
  },
  authPillText: { color: '#392F5A', fontSize: 12 },
  scrollBody: { padding: 18, paddingBottom: 42, gap: 16 },
  heroCard: {
    backgroundColor: '#392F5A',
    borderRadius: 24,
    padding: 20,
    gap: 10,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroLabel: { color: '#9DD9D2', fontSize: 12, letterSpacing: 1 },
  eyeBtn: { padding: 6, borderRadius: 999, backgroundColor: 'rgba(255,248,240,0.14)' },
  heroAmount: { color: '#FFF8F0', fontSize: 30 },
  heroFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  todayBadge: {
    backgroundColor: 'rgba(244, 208, 111, 0.18)',
    borderWidth: 1,
    borderColor: '#F4D06F',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
  },
  todayText: { color: '#F4D06F', fontSize: 12, fontWeight: '800' },
  logCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FF8811',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 14,
  },
  logCtaText: { color: '#FFF8F0', fontSize: 13.5 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 16.5, color: '#392F5A' },
  tapHint: { fontSize: 11, color: '#6E6485', fontWeight: '700' },
  addSmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F4D06F',
    borderWidth: 1.5,
    borderColor: '#392F5A',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 11,
  },
  addSmallText: { fontSize: 12, color: '#392F5A' },
  walletStrip: { gap: 12, paddingVertical: 2 },
  walletCard: {
    width: 175,
    borderRadius: 20,
    padding: 15,
    borderWidth: 1.5,
    borderColor: '#392F5A',
    justifyContent: 'space-between',
    minHeight: 118,
  },
  walletCardSelected: { borderWidth: 3, borderColor: '#FF8811' },
  walletCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  walletType: { fontSize: 10, fontWeight: '800', opacity: 0.85 },
  editWalletBtn: {
    padding: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.14)',
  },
  walletName: { fontSize: 15, marginTop: 8 },
  walletBal: { fontSize: 17, marginTop: 2 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E5DCCE',
    padding: 22,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 15, color: '#392F5A' },
  emptySub: { fontSize: 12.5, color: '#6E6485', textAlign: 'center' },
  txList: { gap: 10 },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E5DCCE',
    padding: 13,
  },
  txIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
    borderColor: '#392F5A',
  },
  txMid: { flex: 1 },
  txCat: { fontSize: 14, color: '#392F5A' },
  txMeta: { fontSize: 11.5, color: '#6E6485', marginTop: 2 },
  txAmt: { fontSize: 14.5 },
});