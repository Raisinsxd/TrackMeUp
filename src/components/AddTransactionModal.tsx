import React, { useState } from 'react';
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
import { ArrowDownLeft, ArrowUpRight, Sparkles, X } from 'lucide-react-native';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/mockData';
import { Transaction, TransactionType, Wallet } from '../types/finance';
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
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? '');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [note, setNote] = useState('');
  const [isAmountFocused, setIsAmountFocused] = useState(false);
  const [isNoteFocused, setIsNoteFocused] = useState(false);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setCategory(nextType === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]);
  };

  const handleSave = () => {
    const parsedAmount = parseFloat(amount) || (tourActive ? 150 : 0);
    if (!parsedAmount || parsedAmount <= 0 || !walletId) return;

    onSubmit({
      walletId,
      type,
      amount: parsedAmount,
      category,
      note: note.trim() || (tourActive ? 'Iced Americano' : category),
    });

    setAmount('');
    setNote('');
    onClose();
  };

  const fillTourSample = () => {
    setType('expense');
    setAmount('150');
    setWalletId(wallets[0]?.id ?? '');
    setCategory('Food & Coffee');
    setNote('Iced Americano');
  };

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Log Transaction</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#FFF8F0" />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {tourActive && (
              <>
                <ModalTourBanner
                  stepIndex={tourStepIndex}
                  onExitTour={onExitTour ?? onClose}
                />
                <Pressable onPress={fillTourSample} style={styles.samplePill}>
                  <Sparkles size={14} color="#392F5A" />
                  <Text style={styles.samplePillText}>
                    Tap to Auto-Fill Sample (₱150 Coffee • GCash)
                  </Text>
                </Pressable>
              </>
            )}

            {/* Expense vs Income Switcher */}
            <View style={styles.typeRow}>
              <Pressable
                style={[styles.typeChip, type === 'expense' && styles.typeExpenseActive]}
                onPress={() => handleTypeChange('expense')}
              >
                <ArrowUpRight size={16} color={type === 'expense' ? '#FFF8F0' : '#FF8811'} />
                <Text style={[styles.typeText, type === 'expense' && { color: '#FFF8F0' }]}>
                  Expense
                </Text>
              </Pressable>

              <Pressable
                style={[styles.typeChip, type === 'income' && styles.typeIncomeActive]}
                onPress={() => handleTypeChange('income')}
              >
                <ArrowDownLeft size={16} color="#392F5A" />
                <Text style={[styles.typeText, type === 'income' && { fontWeight: '800' }]}>
                  Income
                </Text>
              </Pressable>
            </View>

            {/* Amount Input with Unified Outer Focus Glow (No Inner Box Outline) */}
            <Text style={[styles.label, isAmountFocused && styles.labelFocused]}>
              Amount (PHP) {isAmountFocused ? '• Typing...' : ''}
            </Text>
            <View
              style={[
                styles.amountBox,
                isAmountFocused && styles.amountBoxFocused,
              ]}
            >
              <Text style={styles.currencyPrefix}>₱</Text>
              <TextInput
                value={amount}
                onChangeText={setAmount}
                onFocus={() => setIsAmountFocused(true)}
                onBlur={() => setIsAmountFocused(false)}
                placeholder="0.00"
                placeholderTextColor="#8B839E"
                keyboardType="decimal-pad"
                style={styles.amountInput}
              />
            </View>

            {/* Account / Wallet Selector */}
            <Text style={styles.label}>Account / Wallet</Text>
            <HorizontalChipScroller>
              {wallets.map((w) => {
                const selected = w.id === walletId;
                return (
                  <Pressable
                    key={w.id}
                    onPress={() => setWalletId(w.id)}
                    style={[
                      styles.walletChip,
                      selected && { backgroundColor: '#392F5A', borderColor: '#392F5A' },
                    ]}
                  >
                    <Text style={[styles.walletChipText, selected && { color: '#FFF8F0' }]}>
                      {w.name}
                    </Text>
                  </Pressable>
                );
              })}
            </HorizontalChipScroller>

            {/* Category */}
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

            {/* Note */}
            <Text style={[styles.label, isNoteFocused && styles.labelFocused]}>
              Note (Optional)
            </Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              onFocus={() => setIsNoteFocused(true)}
              onBlur={() => setIsNoteFocused(false)}
              placeholder="e.g., Grab ride, Shopee checkout, Freelance payout..."
              placeholderTextColor="#8B839E"
              style={[styles.noteInput, isNoteFocused && styles.noteInputFocused]}
            />

            <Pressable
              style={[styles.submitBtn, tourActive && styles.submitBtnTourHighlight]}
              onPress={handleSave}
            >
              <Text style={styles.submitText}>
                {tourActive ? 'Save Entry (Next Step →)' : 'Save Entry'}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(22, 17, 40, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '92%',
    backgroundColor: '#FFF8F0',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#392F5A',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#392F5A',
    paddingHorizontal: 22,
    paddingVertical: 15,
  },
  title: { fontSize: 18, fontWeight: '800', color: '#FFF8F0' },
  closeBtn: { padding: 6, borderRadius: 999, backgroundColor: 'rgba(255, 248, 240, 0.16)' },
  body: { padding: 20 },
  samplePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F4D06F',
    borderWidth: 1.5,
    borderColor: '#392F5A',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 8,
  },
  samplePillText: { fontSize: 12, fontWeight: '800', color: '#392F5A' },
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  typeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5DCCE',
  },
  typeExpenseActive: { backgroundColor: '#FF8811', borderColor: '#FF8811' },
  typeIncomeActive: { backgroundColor: '#9DD9D2', borderColor: '#392F5A' },
  typeText: { fontSize: 13, fontWeight: '700', color: '#392F5A' },
  label: { fontSize: 12, fontWeight: '700', color: '#392F5A', marginBottom: 6, marginTop: 10 },
  labelFocused: { color: '#E06D00' },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#392F5A',
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  amountBoxFocused: {
    borderColor: '#FF8811',
    backgroundColor: '#FFFDF9',
    ...Platform.select({
      ios: {
        shadowColor: '#FF8811',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: { elevation: 3 },
      web: { boxShadow: '0 0 0 3px rgba(255, 136, 17, 0.25)' } as any,
    }),
  },
  currencyPrefix: { fontSize: 24, fontWeight: '900', color: '#FF8811', marginRight: 6 },
  amountInput: {
    flex: 1,
    fontSize: 26,
    fontWeight: '900',
    color: '#392F5A',
    paddingVertical: 10,
    borderWidth: 0,
    backgroundColor: 'transparent',
    ...Platform.select({
      web: {
        outlineStyle: 'none',
        outlineWidth: 0,
        boxShadow: 'none',
      } as any,
    }),
  },
  walletChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#392F5A',
    backgroundColor: '#FFFFFF',
    marginRight: 8,
  },
  walletChipText: { fontSize: 13, fontWeight: '700', color: '#392F5A' },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F4ECE1',
    borderWidth: 1,
    borderColor: '#E5DCCE',
  },
  catChipActive: { backgroundColor: '#F4D06F', borderColor: '#392F5A' },
  catText: { fontSize: 12, fontWeight: '600', color: '#392F5A' },
  catTextActive: { color: '#392F5A', fontWeight: '800' },
  noteInput: {
    borderWidth: 1.5,
    borderColor: '#E5DCCE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#392F5A',
    backgroundColor: '#FFFFFF',
    ...Platform.select({
      web: {
        outlineStyle: 'none',
        outlineWidth: 0,
      } as any,
    }),
  },
  noteInputFocused: {
    borderColor: '#FF8811',
    backgroundColor: '#FFFDF9',
    ...Platform.select({
      web: { boxShadow: '0 0 0 3px rgba(255, 136, 17, 0.22)' } as any,
    }),
  },
  submitBtn: {
    marginTop: 20,
    backgroundColor: '#FF8811',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  submitBtnTourHighlight: {
    borderWidth: 3,
    borderColor: '#392F5A',
  },
  submitText: { color: '#FFF8F0', fontSize: 15, fontWeight: '800' },
});