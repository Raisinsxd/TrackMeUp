import React, { useMemo, useState } from 'react';
import { HelpCircle } from 'lucide-react-native'; // add to your lucide-react-native imports
import { TutorialModal } from './src/components/TutorialModal';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CloudOff,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Plus,
  ScanLine,
  Sparkles,
  TrendingUp,
  Wallet as WalletIcon,
} from 'lucide-react-native';
import { AddTransactionModal } from './src/components/AddTransactionModal';
import { AddWalletModal } from './src/components/AddWalletModal';
import { INITIAL_TRANSACTIONS, INITIAL_WALLETS } from './src/data/mockData';
import { Transaction, Wallet } from './src/types/finance';

function MainDashboard() {
  const [tutorialVisible, setTutorialVisible] = useState(false);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  const isDesktop = width >= 1024;

  const topSafePadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 0
  );

  const [wallets, setWallets] = useState<Wallet[]>(INITIAL_WALLETS);
  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_TRANSACTIONS);
  const [selectedWalletId, setSelectedWalletId] = useState<string>('ALL');
  const [hideBalances, setHideBalances] = useState(false);
  const [txModalVisible, setTxModalVisible] = useState(false);
  const [walletModalVisible, setWalletModalVisible] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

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

  // Analytics: Income, Expenses, and Net Cash Flow
  const analytics = useMemo(() => {
    let income = 0;
    let expense = 0;
    const categoryTotals: Record<string, number> = {};

    filteredTransactions.forEach((tx) => {
      if (tx.type === 'income') {
        income += tx.amount;
      } else {
        expense += tx.amount;
        categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + tx.amount;
      }
    });

    const topCategories = Object.entries(categoryTotals)
      .map(([name, amount]) => ({
        name,
        amount,
        pct: expense > 0 ? Math.round((amount / expense) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    return {
      income,
      expense,
      netFlow: income - expense,
      topCategories,
    };
  }, [filteredTransactions]);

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
    };

    setTransactions((prev) => [created, ...prev]);
    setWallets((prev) =>
      prev.map((w) => {
        if (w.id !== newTx.walletId) return w;
        if (newTx.type === 'income') {
          return { ...w, balance: w.balance + newTx.amount };
        }
        return { ...w, balance: Math.max(0, w.balance - newTx.amount) };
      })
    );
  };

  const handleAddWallet = (newWallet: Omit<Wallet, 'id'>) => {
    setWallets((prev) => [...prev, { ...newWallet, id: `w-${Date.now()}` }]);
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

      {/* Top Navigation Bar in Space Indigo */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: topSafePadding + 10,
            paddingLeft: Math.max(16, insets.left),
            paddingRight: Math.max(16, insets.right),
          },
        ]}
      >
        <View style={styles.topBarInner}>
          <View style={styles.brandRow}>
            <View style={styles.logoBadge}>
              <WalletIcon size={18} color="#392F5A" />
            </View>
            <View>
              <Text style={styles.brandName}>TrackMeUp</Text>
              <Text style={styles.brandSub}>Personal Transaction Analytics</Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={() =>
                setBannerNotice(
                  'Local-First Guest Mode: All analytics stay on-device until you enable Supabase Cloud Sync.'
                )
              }
              style={styles.statusPill}
            >
              <CloudOff size={14} color="#9DD9D2" />
              {isTablet && <Text style={styles.statusPillText}>Offline Guest Mode</Text>}
            </Pressable>

            <Pressable
              onPress={() => setTutorialVisible(true)}
              style={styles.statusPill}
            >
              <HelpCircle size={14} color="#F4D06F" />
              <Text style={styles.statusPillText}>Guide</Text>
            </Pressable>

            <Pressable style={styles.primaryHeaderBtn} onPress={() => setTxModalVisible(true)}>
              <Plus size={16} color="#FFF8F0" />
              <Text style={styles.primaryHeaderBtnText}>Log Entry</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: Math.max(48, insets.bottom + 24),
            paddingLeft: Math.max(16, insets.left),
            paddingRight: Math.max(16, insets.right),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {bannerNotice && (
            <Pressable onPress={() => setBannerNotice(null)} style={styles.noticeBanner}>
              <Sparkles size={16} color="#392F5A" />
              <Text style={styles.noticeText}>{bannerNotice}</Text>
            </Pressable>
          )}

          {/* Hero Section: Net Worth & Cash Flow Analytics + Smart Ingestion */}
          <View style={[styles.heroGrid, isDesktop && styles.heroGridDesktop]}>
            <View style={[styles.netWorthCard, isDesktop && { flex: 1.5 }]}>
              <View style={styles.netWorthTop}>
                <View style={styles.netWorthTag}>
                  <View style={styles.liveJasmineDot} />
                  <Text style={styles.netWorthLabel}>TOTAL COMBINED BALANCE</Text>
                </View>
                <Pressable
                  onPress={() => setHideBalances(!hideBalances)}
                  style={styles.eyeBtn}
                >
                  {hideBalances ? (
                    <EyeOff size={18} color="#FFF8F0" />
                  ) : (
                    <Eye size={18} color="#FFF8F0" />
                  )}
                </Pressable>
              </View>

              <Text style={styles.netWorthValue}>{formatPeso(totalNetWorth)}</Text>

              <View style={styles.netWorthFooter}>
                <View style={styles.metricBadge}>
                  <Text style={styles.metricLabel}>Total Inflow</Text>
                  <Text style={styles.metricValAqua}>+{formatPeso(analytics.income)}</Text>
                </View>
                <View style={styles.metricBadge}>
                  <Text style={styles.metricLabel}>Total Outflow</Text>
                  <Text style={styles.metricValJasmine}>-{formatPeso(analytics.expense)}</Text>
                </View>
              </View>
            </View>

            {/* Quick Smart Capture Card */}
            <View style={[styles.captureCard, isDesktop && { flex: 1 }]}>
              <View>
                <Text style={styles.captureTitle}>Import & Log Transactions</Text>
                <Text style={styles.captureDesc}>
                  Track spending across GCash, Maya, and banks via statement imports, receipt OCR, or manual entries.
                </Text>
              </View>

              <View style={styles.captureBtnRow}>
                <Pressable
                  style={styles.captureBtnPrimary}
                  onPress={() => setTxModalVisible(true)}
                >
                  <TrendingUp size={16} color="#FFF8F0" />
                  <Text style={styles.captureBtnPrimaryText}>Add Income / Expense</Text>
                </Pressable>

                <Pressable
                  style={styles.captureBtn}
                  onPress={() =>
                    setBannerNotice(
                      'Statement Parser (PDF/CSV) module ready to wire up for GCash, Maya & bank exports!'
                    )
                  }
                >
                  <FileSpreadsheet size={16} color="#FF8811" />
                  <Text style={styles.captureBtnText}>Import CSV/PDF</Text>
                </Pressable>

                <Pressable
                  style={styles.captureBtn}
                  onPress={() =>
                    setBannerNotice(
                      'Receipt Screenshot OCR auto-fills transaction amounts, merchants, and dates.'
                    )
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
              <Text style={styles.sectionSub}>Tap a card to filter analytics by account</Text>
            </View>

            <View style={styles.sectionActions}>
              {selectedWalletId !== 'ALL' && (
                <Pressable
                  onPress={() => setSelectedWalletId('ALL')}
                  style={styles.resetFilterBtn}
                >
                  <Text style={styles.resetFilterText}>Show All</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => setWalletModalVisible(true)}
                style={styles.addWalletBtn}
              >
                <Plus size={15} color="#392F5A" />
                <Text style={styles.addWalletText}>Add Wallet</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.walletGrid}>
            {wallets.map((w) => {
              const isSelected = selectedWalletId === w.id;
              const cardBasis = isDesktop ? '32%' : isTablet ? '48.5%' : '48%';
              return (
                <Pressable
                  key={w.id}
                  onPress={() => setSelectedWalletId(isSelected ? 'ALL' : w.id)}
                  style={[
                    styles.walletCard,
                    { width: cardBasis as any },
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
              );
            })}
          </View>

          {/* Bottom Split: Analytics Panels + Transaction Ledger */}
          <View style={[styles.bottomSplit, isDesktop && styles.bottomSplitDesktop]}>
            {/* Left Column: Asset Allocation + Spending Breakdown */}
            <View style={[styles.analyticsColumn, isDesktop && { flex: 1 }]}>
              {/* Asset Allocation */}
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

              {/* Spending by Category */}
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

            {/* Right Column: Recent Transactions */}
            <View style={[styles.panelCard, isDesktop && { flex: 1.5 }]}>
              <View style={styles.txHeader}>
                <View>
                  <Text style={styles.panelTitle}>
                    {selectedWalletId === 'ALL'
                      ? 'Transaction History'
                      : `${walletMap[selectedWalletId]?.name ?? ''} Activity`}
                  </Text>
                  <Text style={styles.panelSub}>
                    Net Cash Flow:{' '}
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
                <Text style={styles.emptyText}>No transactions recorded for this wallet yet.</Text>
              ) : (
                filteredTransactions.map((tx) => {
                  const source = walletMap[tx.walletId];
                  const isIncome = tx.type === 'income';

                  return (
                    <View key={tx.id} style={styles.txRow}>
                      <View
                        style={[
                          styles.txIconBox,
                          {
                            backgroundColor: isIncome ? '#9DD9D2' : '#FF8811',
                          },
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

      <AddTransactionModal
        visible={txModalVisible}
        wallets={wallets}
        onClose={() => setTxModalVisible(false)}
        onSubmit={handleAddTransaction}
      />

      <AddWalletModal
        visible={walletModalVisible}
        onClose={() => setWalletModalVisible(false)}
        onCreate={handleAddWallet}
      />
    </View>

    <TutorialModal
      visible={tutorialVisible}
      onClose={() => setTutorialVisible(false)}
      onQuickAction={(action) => {
        if (action === 'log_tx') setTxModalVisible(true);
        if (action === 'add_wallet') setWalletModalVisible(true);
      }}
    />
    
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainDashboard />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1, backgroundColor: '#FFF8F0' },
  topBar: {
    backgroundColor: '#392F5A',
    borderBottomWidth: 2,
    borderBottomColor: '#F4D06F',
    paddingBottom: 14,
    alignItems: 'center',
  },
  topBarInner: {
    width: '100%',
    maxWidth: 1160,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#F4D06F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontSize: 18, fontWeight: '900', color: '#FFF8F0', letterSpacing: -0.3 },
  brandSub: { fontSize: 11, color: '#9DD9D2', fontWeight: '600' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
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
    gap: 6,
    backgroundColor: '#FF8811',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  primaryHeaderBtnText: { color: '#FFF8F0', fontSize: 13, fontWeight: '800' },
  scrollContent: { paddingTop: 18, alignItems: 'center' },
  container: { width: '100%', maxWidth: 1160, gap: 20 },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F4D06F',
    borderColor: '#392F5A',
    borderWidth: 1.5,
    padding: 12,
    borderRadius: 14,
  },
  noticeText: { flex: 1, fontSize: 13, color: '#392F5A', fontWeight: '700' },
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
  netWorthValue: {
    fontSize: 34,
    fontWeight: '900',
    color: '#FFF8F0',
    marginVertical: 12,
  },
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
  bottomSplitDesktop: { flexDirection: 'row', alignItems: 'flex-start' },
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
  allocPct: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FF8811',
    width: 38,
    textAlign: 'right',
  },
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
  progressFill: {
    height: '100%',
    backgroundColor: '#FF8811',
    borderRadius: 999,
  },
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
  txIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txMiddle: { flex: 1 },
  txTitle: { fontSize: 14, fontWeight: '800', color: '#392F5A' },
  txMeta: { fontSize: 12, color: '#6E6485', marginTop: 2 },
  txRight: { alignItems: 'flex-end' },
  txAmount: { fontSize: 14, fontWeight: '900' },
});