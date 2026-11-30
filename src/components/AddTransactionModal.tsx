import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AlertCircle, ArrowDownLeft, ArrowUpRight, Sparkles, X } from 'lucide-react-native';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/mockData';
import { Transaction, TransactionType, Wallet } from '../types/finance';
import { onlyAlphaNumeric, onlyDecimal } from '../utils/validators';
import { HorizontalChipScroller } from './HorizontalChipScroller';
import { ModalTourBanner } from './InteractiveTourOverlay';

interface Props {
  visible: boolean;
  wallets: Wallet[];
  onClose: () => void;
  onSubmit: (tx: Omit<Transaction, 'id' | 'transactedAt'>) => void;
  tourActive?: boolean;
  tourStepIndex?: number;
  onExitTour?: () => void;
}

export function AddTransactionModal({
  visible,
  wallets,
  onClose,
  onSubmit,
  tourActive = false,
  tourStepIndex = 4,
  onExitTour,
}: Props) {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [walletId, setWalletId] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [note, setNote] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (visible && !walletId && wallets.length === 1) {
      setWalletId(wallets[0].id);
    }
  }, [visible, wallets, walletId]);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setCategory(nextType === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]);
  };

  const handleSave = () => {
    const parsedAmount = parseFloat(amount) || (tourActive ? 150 : 0);
    const resolvedWalletId = walletId || (tourActive ? wallets[0]?.id ?? '' : '');

    if (!parsedAmount || parsedAmount <= 0) {
      setToastMsg('Please input amount');
      return;
    }
    if (!resolvedWalletId) {
      setToastMsg('Please select your account/bank');
      return;
    }
    if (!category) {
      setToastMsg('Please select a category');
      return;
    }

    onSubmit({
      walletId: resolvedWalletId,
      type,
      amount: parsedAmount,
      category,
      note: note.trim() || (tourActive ? 'Iced Americano' : category),
    });
    setAmount('');
    setNote('');
    setToastMsg(null);
    onClose();
  };

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {toastMsg && (
          <View pointerEvents="box-none" style={styles.topToastWrap}>
            <Pressable onPress={() => setToastMsg(null)} style={styles.topToast}>
              <AlertCircle size={16} color="#FFF8F0" />
              <Text style={styles.topToastText}>{toastMsg}</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Log Transaction</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#FFF8F0" />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="always" showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {tourActive && (
              <>
                <ModalTourBanner stepIndex={tourStepIndex} onExitTour={onExitTour ?? onClose} />
                <Pressable
                  onPress={() => {
                    setType('expense');
                    setAmount('150');
                    setWalletId(wallets[0]?.id ?? '');
                    setCategory('Food & Coffee');
                    setNote('Iced Americano');
                  }}
                  style={styles.samplePill}
                >
                  <Sparkles size={14} color="#392F5A" />
                  <Text style={styles.samplePillText}>Tap to Auto-Fill Sample (₱150 Coffee • GCash)</Text>
                </Pressable>
              </>
            )}

            <View style={styles.typeRow}>
              <Pressable
                style={[styles.typeChip, type === 'expense' && styles.typeExpenseActive]}
                onPress={() => handleTypeChange('expense')}
              >
                <ArrowUpRight size={16} color={type === 'expense' ? '#FFF8F0' : '#FF8811'} />
                <Text style={[styles.typeText, type === 'expense' && { color: '#FFF8F0' }]}>Expense</Text>
              </Pressable>

              <Pressable
                style={[styles.typeChip, type === 'income' && styles.typeIncomeActive]}
                onPress={() => handleTypeChange('income')}
              >
                <ArrowDownLeft size={16} color="#392F5A" />
                <Text style={[styles.typeText, type === 'income' && { fontWeight: '800' }]}>Income</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Amount (Numbers Only)</Text>
            <View style={styles.amountBox}>
              <Text style={styles.currencyPrefix}>₱</Text>
              <TextInput
                value={amount}
                onChangeText={(t) => setAmount(onlyDecimal(t))}
                placeholder="0.00"
                placeholderTextColor="#8B839E"
                keyboardType="decimal-pad"
                inputMode="decimal"
                style={styles.amountInput}
              />
            </View>

            <Text style={styles.label}>Account / Wallet</Text>
            <HorizontalChipScroller>
              {wallets.map((w) => {
                const selected = w.id === walletId;
                return (
                  <Pressable
                    key={w.id}
                    onPress={() => setWalletId(w.id)}
                    style={[styles.walletChip, selected && { backgroundColor: '#392F5A', borderColor: '#392F5A' }]}
                  >
                    <Text style={[styles.walletChipText, selected && { color: '#FFF8F0' }]}>{w.name}</Text>
                  </Pressable>
                );
              })}
            </HorizontalChipScroller>

            <Text style={styles.label}>Category</Text>
            <View style={styles.catGrid}>
              {categories.map((cat) => {
                const active = category === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[styles.catChip, active && styles.catChipActive]}
                  >
                    <Text style={[styles.catText, active && styles.catTextActive]}>{cat}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Note (Optional • Letters & Numbers Only)</Text>
            <TextInput
              value={note}
              onChangeText={(t) => setNote(onlyAlphaNumeric(t))}
              placeholder="e.g., Grab ride, Shopee checkout, Freelance payout"
              placeholderTextColor="#8B839E"
              style={styles.noteInput}
            />

            <Pressable
              style={[styles.submitBtn, tourActive && styles.submitBtnTourHighlight]}
              onPress={handleSave}
            >
              <Text style={styles.submitText}>{tourActive ? 'Save Entry (Next Step →)' : 'Save Entry'}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const noOutline = Platform.select({ web: { outlineStyle: 'none', outlineWidth: 0, boxShadow: 'none' } as any });

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(22, 17, 40, 0.78)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  topToastWrap: { position: 'absolute', top: 20, left: 16, right: 16, zIndex: 9999, alignItems: 'center' },
  topToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#392F5A',
    borderWidth: 2,
    borderColor: '#FF8811',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    maxWidth: 420,
  },
  topToastText: { color: '#FFF8F0', fontSize: 13, fontWeight: '800' },
  card: { width: '100%', maxWidth: 480, maxHeight: '92%', backgroundColor: '#FFF8F0', borderRadius: 24, overflow: 'hidden', borderWidth: 1.5, borderColor: '#392F5A' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#392F5A', paddingHorizontal: 22, paddingVertical: 15 },
  title: { fontSize: 18, fontWeight: '800', color: '#FFF8F0' },
  closeBtn: { padding: 6, borderRadius: 999, backgroundColor: 'rgba(255, 248, 240, 0.16)' },
  body: { padding: 20 },
  samplePill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#F4D06F', borderWidth: 1.5, borderColor: '#392F5A', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, marginBottom: 8 },
  samplePillText: { fontSize: 12, fontWeight: '800', color: '#392F5A' },
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  typeChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E5DCCE' },
  typeExpenseActive: { backgroundColor: '#FF8811', borderColor: '#FF8811' },
  typeIncomeActive: { backgroundColor: '#9DD9D2', borderColor: '#392F5A' },
  typeText: { fontSize: 13, fontWeight: '700', color: '#392F5A' },
  label: { fontSize: 12, fontWeight: '700', color: '#392F5A', marginBottom: 6, marginTop: 10 },
  amountBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#FF8811', borderRadius: 14, paddingHorizontal: 14 },
  currencyPrefix: { fontSize: 24, fontWeight: '900', color: '#FF8811', marginRight: 6 },
  amountInput: { flex: 1, fontSize: 26, fontWeight: '900', color: '#392F5A', paddingVertical: 10, borderWidth: 0, backgroundColor: 'transparent', ...noOutline },
  walletChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: '#392F5A', backgroundColor: '#FFFFFF', marginRight: 8 },
  walletChipText: { fontSize: 13, fontWeight: '700', color: '#392F5A' },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: '#F4ECE1', borderWidth: 1, borderColor: '#E5DCCE' },
  catChipActive: { backgroundColor: '#F4D06F', borderColor: '#392F5A' },
  catText: { fontSize: 12, fontWeight: '600', color: '#392F5A' },
  catTextActive: { color: '#392F5A', fontWeight: '800' },
  noteInput: { borderWidth: 1.5, borderColor: '#E5DCCE', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#392F5A', backgroundColor: '#FFFFFF', ...noOutline },
  submitBtn: { marginTop: 20, backgroundColor: '#FF8811', paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  submitBtnTourHighlight: { borderWidth: 3, borderColor: '#392F5A' },
  submitText: { color: '#FFF8F0', fontSize: 15, fontWeight: '800' },
});