import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pencil } from 'lucide-react-native'; // add Pencil to your existing lucide-react-native import
import { EditWalletModal } from './src/components/EditWalletModal';
import { EditTransactionModal } from './src/components/EditTransactionModal';
import {
  recalculateWalletsOnTxDelete,
  recalculateWalletsOnTxEdit,
} from './src/utils/ledgerMath';
import {
  syncDeleteTransaction,
  syncDeleteWallet,
} from './lib/cloudSync';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Poppins_700Bold, useFonts } from '@expo-google-fonts/poppins';
import { User } from '@supabase/supabase-js';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Briefcase,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  FileSpreadsheet,
  HelpCircle,
  Plus,
  ScanLine,
  Sparkles,
  TrendingUp,
  Wallet as WalletIcon,
} from 'lucide-react-native';
import { pullCloudSnapshot, pushCloudSnapshot } from './lib/cloudSync';
import { loadLocalStore, saveLocalStore } from './lib/storage';
import { supabase } from './lib/supabase';
import { AddTransactionModal } from './src/components/AddTransactionModal';
import { AddWalletModal } from './src/components/AddWalletModal';
import { AuthProfileModal } from './src/components/AuthProfileModal';
import {
  INTERACTIVE_TOUR_STEPS,
  InteractiveTourOverlay,
  SpotlightRect,
} from './src/components/InteractiveTourOverlay';
import { PrivacyConsentModal } from './src/components/PrivacyConsentModal';
import {
  computeNextPaydayISO,
  SalaryScheduleModal,
} from './src/components/SalaryScheduleModal';
import { WelcomePromptModal } from './src/components/WelcomePromptModal';
import { INITIAL_TRANSACTIONS, INITIAL_WALLETS } from './src/data/mockData';
import { SalarySchedule, Transaction, Wallet } from './src/types/finance';

const getTodayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

function MainDashboard() {
  const [fontsLoaded] = useFonts({ Poppins_700Bold });
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isCompactPhone = width < 400;
  const isTablet = width >= 768;
  const isDesktop = width >= 1024;
  const scrollRef = useRef<ScrollView>(null);

  const topSafePadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 0
  );

  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedWalletId, setSelectedWalletId] = useState<string>('ALL');
  const [hideBalances, setHideBalances] = useState(false);
  const [txModalVisible, setTxModalVisible] = useState(false);
  const [walletModalVisible, setWalletModalVisible] = useState(false);
  const [salaryModalVisible, setSalaryModalVisible] = useState(false);
  const [salarySchedule, setSalarySchedule] = useState<SalarySchedule | null>(null);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [analyticsSectionY, setAnalyticsSectionY] = useState(0);
  const [todayKey, setTodayKey] = useState(getTodayKey);

  // Auth & Cloud Sync State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Onboarding & Local Hydration State
  const [privacyVisible, setPrivacyVisible] = useState(false);
  const [welcomeVisible, setWelcomeVisible] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  // Interactive Focus Tour State
  const [tourActive, setTourActive] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [tourStepCompleted, setTourStepCompleted] = useState(false);
  const [targetRect, setTargetRect] = useState<SpotlightRect | null>(null);

  const modalHandledRef = useRef(false);
  const lastCreditedDateRef = useRef<string | null>(null);
  const latestDataRef = useRef({ wallets, transactions, salarySchedule });
  latestDataRef.current = { wallets, transactions, salarySchedule };

  // Spotlight Refs
  const eyeBtnRef = useRef<View>(null);
  const addWalletBtnRef = useRef<View>(null);
  const salaryBtnRef = useRef<View>(null);
  const logEntryBtnRef = useRef<View>(null);
  const firstWalletCardRef = useRef<View>(null);
  const analyticsFocusRef = useRef<View>(null);
  const showAllBtnRef = useRef<View>(null);

  const currentTourStep = tourActive ? INTERACTIVE_TOUR_STEPS[tourStepIndex] : null;
  const currentTourStepId = currentTourStep?.id ?? null;

  const isTarget = (stepId: string) => tourActive && currentTourStepId === stepId;
  const isDisabledByTour = (stepId: string) => tourActive && currentTourStepId !== stepId;

  // Auto-dismiss top alert toast within 3 seconds
  useEffect(() => {
    if (!bannerNotice) return;
    const t = setTimeout(() => setBannerNotice(null), 3000);
    return () => clearTimeout(t);
  }, [bannerNotice]);

  // Reset Today's Inflow & Outflow automatically at 12:00 AM
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const scheduleMidnightReset = () => {
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1
      );
      timer = setTimeout(() => {
        setTodayKey(getTodayKey());
        scheduleMidnightReset();
      }, nextMidnight.getTime() - now.getTime());
    };
    scheduleMidnightReset();
    return () => clearTimeout(timer);
  }, []);

  const creditSalaryEntry = useCallback((sched: SalarySchedule) => {
    const noteSuffix =
      sched.frequency === 'hourly' && sched.hourlyRate && sched.hoursWorked
        ? ` (${sched.hoursWorked}h @ ${sched.hourlyRate}/hr)`
        : ' (Auto)';

    const created: Transaction = {
      id: `tx-sal-${Date.now()}`,
      walletId: sched.walletId,
      type: 'income',
      amount: sched.amount,
      category: 'Salary / Freelance',
      note: `${sched.employerNote}${noteSuffix}`,
      transactedAt: 'Auto-Credited Today',
      createdAtISO: getTodayKey(),
    };

    setTransactions((prev) => [created, ...prev]);
    setWallets((prev) =>
      prev.map((w) =>
        w.id === sched.walletId ? { ...w, balance: w.balance + sched.amount } : w
      )
    );
  }, []);

  const syncWithCloud = useCallback(async (activeUser: User | null) => {
    if (!activeUser) return;
    setIsSyncing(true);
    try {
      const remote = await pullCloudSnapshot();
      const local = latestDataRef.current;

      if (
        remote &&
        (remote.wallets.length > 0 ||
          remote.transactions.length > 0 ||
          remote.salarySchedule !== null)
      ) {
        setWallets(remote.wallets);
        setTransactions(remote.transactions);
        setSalarySchedule(remote.salarySchedule);
        await saveLocalStore(remote);
      } else if (
        local.wallets.length > 0 ||
        local.transactions.length > 0 ||
        local.salarySchedule !== null
      ) {
        await pushCloudSnapshot(local);
      }

      setLastSyncedAt(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Hydrate saved offline state on mount, then verify Supabase session
  useEffect(() => {
    let mounted = true;
    loadLocalStore().then(async (saved) => {
      if (!mounted) return;
      setWallets(saved.wallets);
      setTransactions(saved.transactions);
      setSalarySchedule(saved.salarySchedule);
      latestDataRef.current = {
        wallets: saved.wallets,
        transactions: saved.transactions,
        salarySchedule: saved.salarySchedule,
      };
      setPrivacyVisible(true);
      setIsHydrated(true);

      const { data } = await supabase.auth.getSession();
      const u = data.session?.user ?? null;
      if (mounted && u) {
        setAuthUser(u);
        await syncWithCloud(u);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const u = session?.user ?? null;
      setAuthUser(u);
      if (u && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
        syncWithCloud(u);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [syncWithCloud]);

  // Persist user data on change (skip sandbox tour state)
  useEffect(() => {
    if (!isHydrated || tourActive) return;
    saveLocalStore({ wallets, transactions, salarySchedule });
  }, [wallets, transactions, salarySchedule, isHydrated, tourActive]);

  // Auto-push changes to Supabase when signed in (never push sandbox tutorial data)
  useEffect(() => {
    if (!isHydrated || tourActive || !authUser) return;
    const t = setTimeout(async () => {
      const ok = await pushCloudSnapshot({ wallets, transactions, salarySchedule });
      if (ok) {
        setLastSyncedAt(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
      }
    }, 600);
    return () => clearTimeout(t);
  }, [wallets, transactions, salarySchedule, isHydrated, tourActive, authUser]);

  // Check if a scheduled payday has arrived (fires at most once per date)
  useEffect(() => {
    if (!salarySchedule || !salarySchedule.enabled || tourActive || !isHydrated) return;

    const todayISO = getTodayKey();
    if (
      todayISO >= salarySchedule.nextPaydayISO &&
      lastCreditedDateRef.current !== todayISO
    ) {
      lastCreditedDateRef.current = todayISO;
      creditSalaryEntry(salarySchedule);

      const nextISO = computeNextPaydayISO(
        salarySchedule.frequency,
        salarySchedule.dayOfMonth,
        salarySchedule.nextPaydayISO,
        true
      );

      setSalarySchedule((prev) => (prev ? { ...prev, nextPaydayISO: nextISO } : null));
      setBannerNotice(
        `Payday! ₱${salarySchedule.amount.toLocaleString('en-PH')} was automatically added to your account.`
      );
    }
  }, [salarySchedule, tourActive, isHydrated, creditSalaryEntry]);

  const finishAndClearTour = async () => {
    setTourActive(false);
    setTourStepIndex(0);
    setTourStepCompleted(false);
    setTargetRect(null);
    modalHandledRef.current = false;
    setSelectedWalletId('ALL');
    setHideBalances(false);

    const saved = await loadLocalStore();
    setWallets(saved.wallets);
    setTransactions(saved.transactions);
    setSalarySchedule(saved.salarySchedule);
    await saveLocalStore({ onboardingDone: true });

    scrollRef.current?.scrollTo({ y: 0, animated: true });
    if (saved.wallets.length === 0) {
      setBannerNotice('Dashboard ready! Tap "+ Add Wallet" to add your first account.');
    }
  };

  const handleSkipTutorial = () => {
    setWelcomeVisible(false);
    saveLocalStore({ onboardingDone: true });
  };

  const startTour = () => {
    setWelcomeVisible(false);
    setWallets(INITIAL_WALLETS);
    setTransactions(INITIAL_TRANSACTIONS);
    setSalarySchedule(null);
    setSelectedWalletId('ALL');
    setHideBalances(false);
    setTourStepIndex(0);
    setTourStepCompleted(false);
    modalHandledRef.current = false;
    setTourActive(true);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const measureCurrentTarget = useCallback(() => {
    if (!tourActive || !currentTourStep || currentTourStep.isModalStep) {
      setTargetRect(null);
      return;
    }

    const refMap: Record<string, React.RefObject<View | null>> = {
      privacy_toggle: eyeBtnRef,
      open_add_wallet: addWalletBtnRef,
      open_salary_schedule: salaryBtnRef,
      open_log_entry: logEntryBtnRef,
      filter_wallet: firstWalletCardRef,
      inspect_analytics: analyticsFocusRef,
      reset_filter: showAllBtnRef,
    };

    const activeRef = currentTourStepId ? refMap[currentTourStepId] : null;
    if (activeRef?.current && typeof activeRef.current.measureInWindow === 'function') {
      activeRef.current.measureInWindow((x, y, w, h) => {
        if (w > 0 && h > 0) setTargetRect({ x, y, width: w, height: h });
      });
    }
  }, [tourActive, currentTourStep, currentTourStepId]);

  useEffect(() => {
    if (!tourActive) return;
    const delay =
      currentTourStepId === 'open_salary_schedule' ||
      currentTourStepId === 'open_log_entry' ||
      currentTourStepId === 'filter_wallet'
        ? 340
        : 120;
    const timer = setTimeout(measureCurrentTarget, delay);
    return () => clearTimeout(timer);
  }, [
    tourActive,
    tourStepIndex,
    width,
    height,
    selectedWalletId,
    walletModalVisible,
    salaryModalVisible,
    txModalVisible,
    currentTourStepId,
    measureCurrentTarget,
  ]);

  const advanceTourStep = () => {
    setTourStepCompleted(false);
    setTargetRect(null);

    if (tourStepIndex >= INTERACTIVE_TOUR_STEPS.length - 1) {
      finishAndClearTour();
      return;
    }

    const nextIdx = tourStepIndex + 1;
    const nextStep = INTERACTIVE_TOUR_STEPS[nextIdx];
    setTourStepIndex(nextIdx);

    if (nextStep?.id === 'open_add_wallet') {
      setHideBalances(false);
    } else if (nextStep?.id === 'inspect_analytics') {
      setTimeout(() => {
        scrollRef.current?.scrollTo({
          y: Math.max(0, analyticsSectionY - 24),
          animated: true,
        });
        setTimeout(measureCurrentTarget, 420);
      }, 80);
    } else if (nextStep?.id === 'reset_filter') {
      setTimeout(() => {
        scrollRef.current?.scrollTo({ y: 0, animated: true });
        setTimeout(measureCurrentTarget, 420);
      }, 80);
    }
  };

  const completeStepAndAdvance = (stepId: string, delayMs = 450) => {
    if (!tourActive || currentTourStepId !== stepId) return;
    setTourStepCompleted(true);
    setTimeout(advanceTourStep, delayMs);
  };

  const formatPeso = (val: number) => {
    if (hideBalances) return '₱ ••••••';
    return `₱${val.toLocaleString('en-PH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const totalNetWorth = useMemo(
    () => wallets.reduce((sum, w) => sum + w.balance, 0),
    [wallets]
  );

  const filteredTransactions = useMemo(() => {
    if (selectedWalletId === 'ALL') return transactions;
    return transactions.filter((tx) => tx.walletId === selectedWalletId);
  }, [transactions, selectedWalletId]);

  const analytics = useMemo(() => {
    let income = 0;
    let expense = 0;
    const categoryTotals: Record<string, number> = {};

    filteredTransactions.forEach((tx) => {
      const isToday = tourActive ? true : tx.createdAtISO === todayKey;
      if (isToday) {
        if (tx.type === 'income') income += tx.amount;
        else expense += tx.amount;
      }
      if (tx.type === 'expense') {
        categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + tx.amount;
      }
    });

    const totalCategoryExpense = Object.values(categoryTotals).reduce((s, v) => s + v, 0);
    const sorted = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
    const rawPcts = sorted.map(([, amt]) =>
      totalCategoryExpense > 0 ? (amt / totalCategoryExpense) * 100 : 0
    );
    const floored = rawPcts.map((p) => Math.floor(p));
    let remainder = totalCategoryExpense > 0 ? 100 - floored.reduce((s, v) => s + v, 0) : 0;
    rawPcts
      .map((p, idx) => ({ idx, frac: p - floored[idx] }))
      .sort((a, b) => b.frac - a.frac)
      .forEach(({ idx }) => {
        if (remainder > 0) {
          floored[idx] += 1;
          remainder -= 1;
        }
      });

    const topCategories = sorted.map(([name, amount], idx) => ({
      name,
      amount,
      pct: floored[idx] ?? 0,
    }));

    return { income, expense, netFlow: income - expense, topCategories };
  }, [filteredTransactions, todayKey, tourActive]);

  const allocation = useMemo(() => {
    const groups = [
      { key: 'ewallet', label: 'E-Wallets', color: '#FF8811', amount: 0 },
      { key: 'digital_bank', label: 'Digital Banks', color: '#F4D06F', amount: 0 },
      { key: 'traditional_bank', label: 'Traditional Banks', color: '#392F5A', amount: 0 },
      { key: 'cash', label: 'Cash', color: '#9DD9D2', amount: 0 },
    ];
    wallets.forEach((w) => {
      const target = groups.find((g) => g.key === w.category);
      if (target) target.amount += w.balance;
    });
    return groups.map((g) => ({
      ...g,
      pct: totalNetWorth > 0 ? Math.round((g.amount / totalNetWorth) * 100) : 0,
    }));
  }, [wallets, totalNetWorth]);

  const handleAddTransaction = (newTx: Omit<Transaction, 'id' | 'transactedAt'>) => {
    const created: Transaction = {
      ...newTx,
      id: `tx-${Date.now()}`,
      transactedAt: 'Just now',
      createdAtISO: getTodayKey(),
    };

    setTransactions((prev) => [created, ...prev]);
    setWallets((prev) =>
      prev.map((w) => {
        if (w.id !== newTx.walletId) return w;
        return newTx.type === 'income'
          ? { ...w, balance: w.balance + newTx.amount }
          : { ...w, balance: Math.max(0, w.balance - newTx.amount) };
      })
    );

    if (tourActive && currentTourStepId === 'complete_log_entry' && !modalHandledRef.current) {
      modalHandledRef.current = true;
      advanceTourStep();
    }
  };

  const handleAddWallet = (newWallet: Omit<Wallet, 'id'>) => {
    setWallets((prev) => [...prev, { ...newWallet, id: `w-${Date.now()}` }]);

    if (tourActive && currentTourStepId === 'complete_add_wallet' && !modalHandledRef.current) {
      modalHandledRef.current = true;
      advanceTourStep();
    }
  };

  const walletMap = useMemo(() => {
    const map: Record<string, Wallet> = {};
    wallets.forEach((w) => {
      map[w.id] = w;
    });
    return map;
  }, [wallets]);

  return (
    <View style={styles.screenRoot}>
      <StatusBar barStyle="light-content" backgroundColor="#392F5A" translucent />

      {/* Non-intrusive 3-second floating top alert */}
      {bannerNotice && !tourActive && (
        <View
          pointerEvents="box-none"
          style={[styles.floatingToastWrap, { top: topSafePadding + 10 }]}
        >
          <Pressable onPress={() => setBannerNotice(null)} style={styles.floatingToast}>
            <Sparkles size={15} color="#392F5A" />
            <Text style={styles.floatingToastText}>{bannerNotice}</Text>
          </Pressable>
        </View>
      )}

      {/* Top Navigation Bar */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: topSafePadding + 10,
            paddingLeft: Math.max(14, insets.left),
            paddingRight: Math.max(14, insets.right),
          },
        ]}
      >
        <View style={styles.topBarInner}>
          <View style={styles.brandRow}>
            <View style={styles.logoIconFrame}>
              <Image
                source={require('./assets/tmu.png')}
                style={styles.logoIconImage}
                resizeMode="contain"
                accessibilityLabel="TrackMeUp Logo"
              />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text
                style={[styles.brandWordmark, fontsLoaded && { fontFamily: 'Poppins_700Bold' }]}
                numberOfLines={1}
              >
                <Text style={{ color: '#FFF8F0' }}>track</Text>
                <Text style={{ color: '#9DD9D2' }}>me</Text>
                <Text style={{ color: '#FF8811' }}>up</Text>
              </Text>
              {isTablet && (
                <Text style={styles.brandSub} numberOfLines={1}>
                  Personal Transaction Analytics
                </Text>
              )}
            </View>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              disabled={tourActive}
              onPress={startTour}
              accessibilityLabel="Start Tutorial Tour"
              style={isTablet ? styles.statusPill : styles.iconOnlyPill}
            >
              <HelpCircle size={16} color="#F4D06F" />
              {isTablet && (
                <Text style={styles.statusPillText}>
                  {tourActive ? 'Focus Tour' : 'Start Tour'}
                </Text>
              )}
            </Pressable>

            <Pressable
              disabled={tourActive}
              onPress={() => setAuthModalVisible(true)}
              accessibilityLabel={authUser ? 'Profile & Cloud Sync' : 'Sign In with Google'}
              style={isTablet ? styles.statusPill : styles.iconOnlyPill}
            >
              {authUser ? (
                <Cloud size={16} color="#9DD9D2" />
              ) : (
                <CloudOff size={16} color="#9DD9D2" />
              )}
              {isTablet && (
                <Text style={styles.statusPillText}>
                  {authUser ? (authUser.email?.split('@')[0] ?? 'Synced') : 'Sign In'}
                </Text>
              )}
            </Pressable>

            <View ref={logEntryBtnRef} collapsable={false}>
              <Pressable
                disabled={isDisabledByTour('open_log_entry') || wallets.length === 0}
                style={[
                  styles.primaryHeaderBtn,
                  isCompactPhone && { paddingHorizontal: 10, paddingVertical: 8 },
                  wallets.length === 0 && !tourActive && { opacity: 0.55 },
                ]}
                onPress={() => {
                  if (wallets.length === 0) {
                    setBannerNotice('Add at least one wallet first before logging a transaction.');
                    return;
                  }
                  modalHandledRef.current = false;
                  setTxModalVisible(true);
                  if (tourActive && currentTourStepId === 'open_log_entry') advanceTourStep();
                }}
              >
                <Plus size={16} color="#FFF8F0" />
                <Text style={styles.primaryHeaderBtnText}>
                  {isCompactPhone ? 'Log' : 'Log Entry'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        scrollEnabled={!tourActive || currentTourStepId === 'inspect_analytics'}
        onScroll={measureCurrentTarget}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: tourActive ? 220 : Math.max(48, insets.bottom + 24),
            paddingLeft: Math.max(16, insets.left),
            paddingRight: Math.max(16, insets.right),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Hero Section */}
          <View style={[styles.heroGrid, isDesktop && styles.heroGridDesktop]}>
            <View style={[styles.netWorthCard, isDesktop && { flex: 1.5 }]}>
              <View style={styles.netWorthTop}>
                <View style={styles.netWorthTag}>
                  <View style={styles.liveJasmineDot} />
                  <Text style={styles.netWorthLabel}>
                    {tourActive ? 'SAMPLE TOUR BALANCE' : 'TOTAL COMBINED BALANCE'}
                  </Text>
                </View>

                <View ref={eyeBtnRef} collapsable={false}>
                  <Pressable
                    disabled={isDisabledByTour('privacy_toggle')}
                    onPress={() => {
                      setHideBalances(!hideBalances);
                      completeStepAndAdvance('privacy_toggle', 450);
                    }}
                    style={styles.eyeBtn}
                  >
                    {hideBalances ? (
                      <EyeOff size={18} color="#FFF8F0" />
                    ) : (
                      <Eye size={18} color="#FFF8F0" />
                    )}
                  </Pressable>
                </View>
              </View>

              <Text style={styles.netWorthValue}>{formatPeso(totalNetWorth)}</Text>

              {salarySchedule?.enabled && (
                <Pressable
                  disabled={tourActive}
                  onPress={() => setSalaryModalVisible(true)}
                  style={styles.activeSalaryPill}
                >
                  <Briefcase size={13} color="#392F5A" />
                  <Text style={styles.activeSalaryText}>
                    Auto-Salary: {formatPeso(salarySchedule.amount)} • Next{' '}
                    {salarySchedule.nextPaydayISO}
                  </Text>
                </Pressable>
              )}

              <View style={styles.netWorthFooter}>
                <View style={styles.metricBadge}>
                  <Text style={styles.metricLabel}>Today&apos;s Inflow</Text>
                  <Text style={styles.metricValAqua}>+{formatPeso(analytics.income)}</Text>
                </View>
                <View style={styles.metricBadge}>
                  <Text style={styles.metricLabel}>Today&apos;s Outflow</Text>
                  <Text style={styles.metricValJasmine}>-{formatPeso(analytics.expense)}</Text>
                </View>
              </View>
            </View>

            {/* Quick Capture & Auto-Salary Card */}
            <View style={[styles.captureCard, isDesktop && { flex: 1 }]}>
              <View>
                <Text style={styles.captureTitle}>Import & Log Transactions</Text>
                <Text style={styles.captureDesc}>
                  Log income/expenses, automate your employed salary schedule, or import statements.
                </Text>
              </View>

              <View style={styles.captureBtnRow}>
                <Pressable
                  disabled={tourActive}
                  style={styles.captureBtnPrimary}
                  onPress={() => {
                    if (wallets.length === 0) {
                      setBannerNotice('Tap "+ Add Wallet" below first to create an account.');
                      return;
                    }
                    setTxModalVisible(true);
                  }}
                >
                  <TrendingUp size={16} color="#FFF8F0" />
                  <Text style={styles.captureBtnPrimaryText}>Add Income / Expense</Text>
                </Pressable>

                <View ref={salaryBtnRef} collapsable={false}>
                  <Pressable
                    disabled={isDisabledByTour('open_salary_schedule')}
                    style={styles.captureBtnSalary}
                    onPress={() => {
                      if (wallets.length === 0) {
                        setBannerNotice('Add a payroll wallet first before setting up Auto-Salary.');
                        return;
                      }
                      modalHandledRef.current = false;
                      setSalaryModalVisible(true);
                      if (tourActive && currentTourStepId === 'open_salary_schedule') {
                        advanceTourStep();
                      }
                    }}
                  >
                    <Briefcase size={16} color="#392F5A" />
                    <Text style={styles.captureBtnText}>
                      {salarySchedule?.enabled ? 'Edit Auto-Salary' : 'Employed? Auto-Salary'}
                    </Text>
                  </Pressable>
                </View>

                <Pressable
                  disabled={tourActive}
                  style={styles.captureBtn}
                  onPress={() =>
                    setBannerNotice('Statement Parser (CSV/PDF) coming up in Step 5!')
                  }
                >
                  <FileSpreadsheet size={16} color="#FF8811" />
                  <Text style={styles.captureBtnText}>Import CSV/PDF</Text>
                </Pressable>

                <Pressable
                  disabled={tourActive}
                  style={styles.captureBtn}
                  onPress={() =>
                    setBannerNotice('Receipt Screenshot OCR coming up in Step 6!')
                  }
                >
                  <ScanLine size={16} color="#392F5A" />
                  <Text style={styles.captureBtnText}>Scan Receipt</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Wallets Section */}
          <View style={styles.sectionHeader}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.sectionTitle}>Your Wallets & Banks</Text>
              <Text style={styles.sectionSub}>
                {wallets.length === 0
                  ? 'No wallets added yet — add your first account to begin'
                  : 'Tap a card to filter analytics by account'}
              </Text>
            </View>

            <View style={styles.sectionActions}>
              {(selectedWalletId !== 'ALL' || isTarget('reset_filter')) && (
                <View ref={showAllBtnRef} collapsable={false}>
                  <Pressable
                    disabled={isDisabledByTour('reset_filter')}
                    onPress={() => {
                      setSelectedWalletId('ALL');
                      completeStepAndAdvance('reset_filter', 450);
                    }}
                    style={styles.resetFilterBtn}
                  >
                    <Text style={styles.resetFilterText}>Show All</Text>
                  </Pressable>
                </View>
              )}

              <View ref={addWalletBtnRef} collapsable={false}>
                <Pressable
                  disabled={isDisabledByTour('open_add_wallet')}
                  onPress={() => {
                    modalHandledRef.current = false;
                    setWalletModalVisible(true);
                    if (tourActive && currentTourStepId === 'open_add_wallet') advanceTourStep();
                  }}
                  style={styles.addWalletBtn}
                >
                  <Plus size={15} color="#392F5A" />
                  <Text style={styles.addWalletText}>Add Wallet</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {wallets.length === 0 ? (
            <View style={styles.emptyWalletCard}>
              <WalletIcon size={28} color="#392F5A" />
              <Text style={styles.emptyWalletTitle}>No Wallets or Banks Yet</Text>
              <Text style={styles.emptyWalletDesc}>
                Add GCash, Maya, SeaBank, GoTyme, or cash to start tracking your combined balance and expenses.
              </Text>
              <Pressable onPress={() => setWalletModalVisible(true)} style={styles.emptyWalletCta}>
                <Plus size={16} color="#FFF8F0" />
                <Text style={styles.emptyWalletCtaText}>Add Your First Wallet</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.walletGrid}>
              {wallets.map((w, idx) => {
                const isSelected = selectedWalletId === w.id;
                const cardBasis = isDesktop ? '32%' : isTablet ? '48.5%' : '48%';
                const isFirstCard = idx === 0;
                const cardDisabled = tourActive && !(isFirstCard && isTarget('filter_wallet'));

                return (
                  <View
                    key={w.id}
                    ref={isFirstCard ? firstWalletCardRef : undefined}
                    collapsable={false}
                    style={{ width: cardBasis as any }}
                  >
                    <Pressable
                      disabled={cardDisabled}
                      onPress={() => {
                        const nextId = isSelected ? 'ALL' : w.id;
                        setSelectedWalletId(nextId);
                        if (nextId !== 'ALL') {
                          if (tourActive && currentTourStepId === 'filter_wallet') {
                            completeStepAndAdvance('filter_wallet', 400);
                          } else if (!tourActive) {
                            scrollRef.current?.scrollTo({
                              y: Math.max(0, analyticsSectionY - 16),
                              animated: true,
                            });
                          }
                        }
                      }}
                      style={[
                        styles.walletCard,
                        isSelected && {
                          borderColor: '#392F5A',
                          borderWidth: 2,
                          backgroundColor: w.accent,
                        },
                      ]}
                    >
                      <View style={styles.walletCardTop}>
                        <View style={[styles.walletColorPill, { backgroundColor: w.color }]} />
                        <Text style={styles.walletTypeTag}>
                          {w.category.replace('_', ' ').toUpperCase()}
                        </Text>
                      </View>

                      <Text style={styles.walletName} numberOfLines={1}>
                        {w.name}
                      </Text>
                      <Text style={styles.walletBalance}>{formatPeso(w.balance)}</Text>
                      {w.accountHint && <Text style={styles.walletHint}>{w.accountHint}</Text>}
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}

          {/* Bottom Split: Analytics & History */}
          <View
            ref={analyticsFocusRef}
            collapsable={false}
            onLayout={(e) => setAnalyticsSectionY(e.nativeEvent.layout.y)}
            style={[styles.bottomSplit, isDesktop && styles.bottomSplitDesktop]}
          >
            <View style={[styles.analyticsColumn, isDesktop && { flex: 1 }]}>
              <View style={styles.panelCard}>
                <Text style={styles.panelTitle}>Asset Allocation</Text>
                <Text style={styles.panelSub}>Distribution across digital & cash accounts</Text>

                <View style={styles.stackedBar}>
                  {allocation.map((item) =>
                    item.pct > 0 ? (
                      <View
                        key={item.key}
                        style={{
                          width: `${item.pct}%`,
                          backgroundColor: item.color,
                          height: '100%',
                        }}
                      />
                    ) : null
                  )}
                </View>

                <View style={styles.allocList}>
                  {allocation.map((item) => (
                    <View key={item.key} style={styles.allocRow}>
                      <View style={styles.allocLeft}>
                        <View style={[styles.allocDot, { backgroundColor: item.color }]} />
                        <Text style={styles.allocLabel}>{item.label}</Text>
                      </View>
                      <View style={styles.allocRight}>
                        <Text style={styles.allocAmount}>{formatPeso(item.amount)}</Text>
                        <Text style={styles.allocPct}>{item.pct}%</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>

              <View style={styles.panelCard}>
                <Text style={styles.panelTitle}>Spending Breakdown</Text>
                <Text style={styles.panelSub}>
                  {selectedWalletId === 'ALL'
                    ? 'Top expense categories across all wallets'
                    : `Expenses for ${walletMap[selectedWalletId]?.name ?? ''}`}
                </Text>

                {analytics.topCategories.length === 0 ? (
                  <Text style={styles.emptyText}>No expenses logged yet.</Text>
                ) : (
                  <View style={styles.catBreakdownList}>
                    {analytics.topCategories.map((cat) => (
                      <View key={cat.name} style={styles.catBreakdownItem}>
                        <View style={styles.catBreakdownTop}>
                          <Text style={styles.allocLabel}>{cat.name}</Text>
                          <Text style={styles.allocAmount}>
                            {formatPeso(cat.amount)} ({cat.pct}%)
                          </Text>
                        </View>
                        <View style={styles.progressTrack}>
                          <View
                            style={[styles.progressFill, { width: `${Math.max(6, cat.pct)}%` }]}
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </View>

            <View style={[styles.panelCard, isDesktop && { flex: 1.5 }]}>
              <View style={styles.txHeader}>
                <View>
                  <Text style={styles.panelTitle}>
                    {selectedWalletId === 'ALL'
                      ? 'Transaction History'
                      : `${walletMap[selectedWalletId]?.name ?? ''} Activity`}
                  </Text>
                  <Text style={styles.panelSub}>
                    Today&apos;s Net Flow:{' '}
                    <Text
                      style={{
                        fontWeight: '800',
                        color: analytics.netFlow >= 0 ? '#237A70' : '#E06D00',
                      }}
                    >
                      {analytics.netFlow >= 0 ? '+' : '-'}
                      {formatPeso(Math.abs(analytics.netFlow))}
                    </Text>
                  </Text>
                </View>
              </View>

              {filteredTransactions.length === 0 ? (
                <Text style={styles.emptyText}>No transactions recorded yet.</Text>
              ) : (
                filteredTransactions.map((tx) => {
                  const source = walletMap[tx.walletId];
                  const isIncome = tx.type === 'income';

                  return (
                    <View key={tx.id} style={styles.txRow}>
                      <View
                        style={[
                          styles.txIconBox,
                          { backgroundColor: isIncome ? '#9DD9D2' : '#FF8811' },
                        ]}
                      >
                        {isIncome ? (
                          <ArrowDownLeft size={18} color="#392F5A" />
                        ) : (
                          <ArrowUpRight size={18} color="#FFF8F0" />
                        )}
                      </View>

                      <View style={styles.txMiddle}>
                        <Text style={styles.txTitle}>{tx.note}</Text>
                        <Text style={styles.txMeta}>
                          {source?.name ?? 'Wallet'} • {tx.category} • {tx.transactedAt}
                        </Text>
                      </View>

                      <View style={styles.txRight}>
                        <Text
                          style={[
                            styles.txAmount,
                            { color: isIncome ? '#237A70' : '#E06D00' },
                          ]}
                        >
                          {isIncome ? '+' : '-'}
                          {formatPeso(tx.amount)}
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Modals */}
      <PrivacyConsentModal
        visible={privacyVisible}
        onAccept={() => {
          setPrivacyVisible(false);
          saveLocalStore({ privacyAccepted: true });
          const hasLocalData =
            wallets.length > 0 || transactions.length > 0 || salarySchedule !== null;
          if (!hasLocalData) {
            setWelcomeVisible(true);
          }
        }}
      />

      <AuthProfileModal
        visible={authModalVisible}
        user={authUser}
        walletCount={wallets.length}
        txCount={transactions.length}
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        onClose={() => setAuthModalVisible(false)}
        onManualSync={() => syncWithCloud(authUser)}
        onSignedOut={async () => {
          setAuthUser(null);
          setLastSyncedAt(null);
          setWallets([]);
          setTransactions([]);
          setSalarySchedule(null);
          setSelectedWalletId('ALL');
          await saveLocalStore({ wallets: [], transactions: [], salarySchedule: null });
          setBannerNotice('Signed out. Local session cleared for privacy.');
        }}
      />

      <WelcomePromptModal
        visible={welcomeVisible}
        onSelectSkip={handleSkipTutorial}
        onSelectTutorial={startTour}
      />

      <AddTransactionModal
        visible={txModalVisible}
        wallets={wallets}
        tourActive={tourActive && currentTourStepId === 'complete_log_entry'}
        tourStepIndex={tourStepIndex}
        onExitTour={finishAndClearTour}
        onClose={() => {
          setTxModalVisible(false);
          if (tourActive && currentTourStepId === 'complete_log_entry' && !modalHandledRef.current) {
            modalHandledRef.current = true;
            advanceTourStep();
          }
        }}
        onSubmit={handleAddTransaction}
      />

      <AddWalletModal
        visible={walletModalVisible}
        tourActive={tourActive && currentTourStepId === 'complete_add_wallet'}
        tourStepIndex={tourStepIndex}
        onExitTour={finishAndClearTour}
        onClose={() => {
          setWalletModalVisible(false);
          if (tourActive && currentTourStepId === 'complete_add_wallet' && !modalHandledRef.current) {
            modalHandledRef.current = true;
            advanceTourStep();
          }
        }}
        onCreate={handleAddWallet}
      />

      <SalaryScheduleModal
        visible={salaryModalVisible}
        wallets={wallets}
        schedule={salarySchedule}
        tourActive={tourActive && currentTourStepId === 'complete_salary_schedule'}
        tourStepIndex={tourStepIndex}
        onExitTour={finishAndClearTour}
        onClose={() => {
          setSalaryModalVisible(false);
          if (
            tourActive &&
            currentTourStepId === 'complete_salary_schedule' &&
            !modalHandledRef.current
          ) {
            modalHandledRef.current = true;
            advanceTourStep();
          }
        }}
        onSaveSchedule={(next) => {
          lastCreditedDateRef.current = null;
          setSalarySchedule(next);
          if (
            tourActive &&
            currentTourStepId === 'complete_salary_schedule' &&
            !modalHandledRef.current
          ) {
            modalHandledRef.current = true;
            advanceTourStep();
          } else if (!tourActive) {
            setBannerNotice(
              `Auto-Salary saved! ₱${next.amount.toLocaleString('en-PH')} scheduled for ${next.nextPaydayISO}.`
            );
          }
        }}
        onDisableSchedule={() => {
          setSalarySchedule(null);
          setBannerNotice('Automatic salary schedule turned off.');
        }}
        onTriggerNow={(sched) => {
          creditSalaryEntry(sched);
          setBannerNotice(
            `Credited ₱${sched.amount.toLocaleString('en-PH')} salary to ${
              walletMap[sched.walletId]?.name ?? 'wallet'
            }!`
          );
        }}
      />

      <InteractiveTourOverlay
        active={tourActive}
        stepIndex={tourStepIndex}
        justCompleted={tourStepCompleted}
        targetRect={targetRect}
        onNext={advanceTourStep}
        onClose={finishAndClearTour}
      />
    </View>
  );
}

export default function App() {
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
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
  return (
    <SafeAreaProvider>
      <MainDashboard />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1, backgroundColor: '#FFF8F0' },
  floatingToastWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: 'center',
  },
  floatingToast: {
    maxWidth: 460,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F4D06F',
    borderColor: '#392F5A',
    borderWidth: 2,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  floatingToastText: { flex: 1, fontSize: 12.5, color: '#392F5A', fontWeight: '800' },
  topBar: {
    backgroundColor: '#392F5A',
    borderBottomWidth: 2,
    borderBottomColor: '#F4D06F',
    paddingBottom: 12,
    alignItems: 'center',
  },
  topBarInner: {
    width: '100%',
    maxWidth: 1160,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  logoIconFrame: {
    width: 48,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 248, 240, 0.08)',
    borderWidth: 1.5,
    borderColor: 'rgba(244, 208, 111, 0.45)',
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoIconImage: { width: '100%', height: '100%' },
  brandWordmark: { fontSize: 22, fontWeight: '700', letterSpacing: -0.6, lineHeight: 26 },
  brandSub: { fontSize: 11, color: '#9DD9D2', fontWeight: '600' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  iconOnlyPill: {
    width: 34,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 248, 240, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(157, 217, 210, 0.45)',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 248, 240, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(157, 217, 210, 0.45)',
  },
  statusPillText: { fontSize: 12, fontWeight: '600', color: '#FFF8F0' },
  primaryHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FF8811',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 11,
  },
  primaryHeaderBtnText: { color: '#FFF8F0', fontSize: 13, fontWeight: '800' },
  scrollContent: { paddingTop: 18, alignItems: 'center' },
  container: { width: '100%', maxWidth: 1160, gap: 20 },
  heroGrid: { gap: 16 },
  heroGridDesktop: { flexDirection: 'row', alignItems: 'stretch' },
  netWorthCard: {
    backgroundColor: '#392F5A',
    borderRadius: 24,
    padding: 22,
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: '#392F5A',
  },
  netWorthTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  netWorthTag: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveJasmineDot: { width: 8, height: 8, borderRadius: 999, backgroundColor: '#F4D06F' },
  netWorthLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: '#9DD9D2' },
  eyeBtn: { padding: 6, borderRadius: 999, backgroundColor: 'rgba(255, 248, 240, 0.14)' },
  netWorthValue: { fontSize: 34, fontWeight: '900', color: '#FFF8F0', marginVertical: 10 },
  activeSalaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#F4D06F',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 10,
  },
  activeSalaryText: { fontSize: 11, fontWeight: '800', color: '#392F5A' },
  netWorthFooter: { flexDirection: 'row', gap: 12, marginTop: 4 },
  metricBadge: {
    flex: 1,
    backgroundColor: 'rgba(255, 248, 240, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(157, 217, 210, 0.35)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  metricLabel: { fontSize: 11, color: '#FFF8F0', opacity: 0.8 },
  metricValAqua: { fontSize: 14, fontWeight: '800', color: '#9DD9D2', marginTop: 2 },
  metricValJasmine: { fontSize: 14, fontWeight: '800', color: '#F4D06F', marginTop: 2 },
  captureCard: {
    backgroundColor: '#9DD9D2',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#392F5A',
    justifyContent: 'space-between',
  },
  captureTitle: { fontSize: 16, fontWeight: '900', color: '#392F5A' },
  captureDesc: { fontSize: 13, color: '#392F5A', marginTop: 4, lineHeight: 19, opacity: 0.9 },
  captureBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  captureBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#392F5A',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  captureBtnPrimaryText: { fontSize: 12, fontWeight: '700', color: '#FFF8F0' },
  captureBtnSalary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F4D06F',
    borderWidth: 1.5,
    borderColor: '#392F5A',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  captureBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFF8F0',
    borderWidth: 1.5,
    borderColor: '#392F5A',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  captureBtnText: { fontSize: 12, fontWeight: '700', color: '#392F5A' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 18, fontWeight: '900', color: '#392F5A' },
  sectionSub: { fontSize: 12, color: '#6E6485', marginTop: 2 },
  sectionActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resetFilterBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#9DD9D2',
    borderWidth: 1.5,
    borderColor: '#392F5A',
  },
  resetFilterText: { fontSize: 12, fontWeight: '700', color: '#392F5A' },
  addWalletBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F4D06F',
    borderWidth: 1.5,
    borderColor: '#392F5A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addWalletText: { fontSize: 12, fontWeight: '800', color: '#392F5A' },
  emptyWalletCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 28,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#392F5A',
    alignItems: 'center',
    gap: 8,
  },
  emptyWalletTitle: { fontSize: 16, fontWeight: '900', color: '#392F5A', marginTop: 4 },
  emptyWalletDesc: {
    fontSize: 13,
    color: '#6E6485',
    textAlign: 'center',
    maxWidth: 420,
    lineHeight: 19,
  },
  emptyWalletCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FF8811',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 8,
  },
  emptyWalletCtaText: { fontSize: 13, fontWeight: '800', color: '#FFF8F0' },
  walletGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  walletCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#E5DCCE',
  },
  walletCardTop: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  walletColorPill: { width: 12, height: 12, borderRadius: 999 },
  walletTypeTag: { fontSize: 10, fontWeight: '700', color: '#6E6485', letterSpacing: 0.5 },
  walletName: { fontSize: 15, fontWeight: '800', color: '#392F5A' },
  walletBalance: { fontSize: 19, fontWeight: '900', color: '#392F5A', marginTop: 4 },
  walletHint: { fontSize: 11, color: '#6E6485', marginTop: 6, fontWeight: '600' },
  bottomSplit: { gap: 16 },
  bottomSplitDesktop: { flexDirection: 'row', alignItems: 'stretch' },
  analyticsColumn: { gap: 16 },
  panelCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#E5DCCE',
  },
  panelTitle: { fontSize: 16, fontWeight: '900', color: '#392F5A' },
  panelSub: { fontSize: 12, color: '#6E6485', marginTop: 2 },
  stackedBar: {
    height: 14,
    borderRadius: 999,
    backgroundColor: '#FFF8F0',
    flexDirection: 'row',
    overflow: 'hidden',
    marginVertical: 16,
    borderWidth: 1,
    borderColor: '#E5DCCE',
  },
  allocList: { gap: 12 },
  allocRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  allocLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  allocDot: { width: 11, height: 11, borderRadius: 999 },
  allocLabel: { fontSize: 13, fontWeight: '700', color: '#392F5A' },
  allocRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  allocAmount: { fontSize: 13, fontWeight: '700', color: '#392F5A' },
  allocPct: { fontSize: 12, fontWeight: '900', color: '#FF8811', width: 38, textAlign: 'right' },
  catBreakdownList: { gap: 12, marginTop: 16 },
  catBreakdownItem: { gap: 6 },
  catBreakdownTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#FFF8F0',
    borderWidth: 1,
    borderColor: '#E5DCCE',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#FF8811', borderRadius: 999 },
  txHeader: { marginBottom: 12 },
  emptyText: { fontSize: 13, color: '#8B839E', paddingVertical: 20, textAlign: 'center' },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F4ECE1',
    gap: 12,
  },
  txIconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  txMiddle: { flex: 1 },
  txTitle: { fontSize: 14, fontWeight: '800', color: '#392F5A' },
  txMeta: { fontSize: 12, color: '#6E6485', marginTop: 2 },
  txRight: { alignItems: 'flex-end' },
  txAmount: { fontSize: 14, fontWeight: '900' },
});