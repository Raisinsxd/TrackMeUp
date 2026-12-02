import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Trash2, X } from 'lucide-react-native';
import { Transaction, TransactionType, Wallet } from '../types/finance';
import { sanitizeText } from '../utils/validators';

const CATEGORIES = [
  'Food & Dining',
  'Transport',
  'Bills & Utilities',
  'Shopping',
  'Salary',
  'Freelance',
  'Transfer',
  'Health',
  'Entertainment',
  'Other',
];

interface Props {
  visible: boolean;
  transaction: Transaction | null;
  wallets: Wallet[];
  onClose: () => void;
  onSave: (updated: Transaction) => void;
  onDelete: (tx: Transaction) => void;
}

export function EditTransactionModal({
  visible,
  transaction,
  wallets,
  onClose,
  onSave,
  onDelete,
}: Props) {
  const [type, setType] = useState<TransactionType>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState('Food & Dining');
  const [walletId, setWalletId] = useState('');
  const [note, setNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (transaction) {
      setType(transaction.type);
      setAmountStr(String(transaction.amount));
      setCategory(transaction.category);
      setWalletId(transaction.walletId);
      setNote(transaction.note || '');
      setConfirmDelete(false);
      setError(null);
    }
  }, [transaction]);

  if (!transaction) return null;

  const handleSave = () => {
    const parsed = Number(amountStr.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 99999999) {
      setError('Enter an amount greater than ₱0.');
      return;
    }
    if (!walletId) {
      setError('Select a wallet.');
      return;
    }

    onSave({
      ...transaction,
      type,
      amount: Math.round((parsed + Number.EPSILON) * 100) / 100,
      category,
      walletId,
      note: sanitizeText(note, 120),
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Edit Transaction</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#FFF8F0" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {error && <Text style={styles.errorBox}>{error}</Text>}

            <View style={styles.typeRow}>
              <Pressable
                onPress={() => setType('expense')}
                style={[styles.typeBtn, type === 'expense' && styles.expenseActive]}
              >
                <Text style={[styles.typeText, type === 'expense' && styles.typeTextActive]}>
                  Expense (-)
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setType('income')}
                style={[styles.typeBtn, type === 'income' && styles.incomeActive]}
              >
                <Text style={[styles.typeText, type === 'income' && styles.typeTextActive]}>
                  Income (+)
                </Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Amount (PHP)</Text>
            <TextInput
              value={amountStr}
              onChangeText={setAmountStr}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor="#8B82A0"
              style={styles.amountInput}
            />

            <Text style={styles.label}>Wallet</Text>
            <View style={styles.chipRow}>
              {wallets.map((w) => {
                const active = w.id === walletId;
                return (
                  <Pressable
                    key={w.id}
                    onPress={() => setWalletId(w.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{w.name}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Category</Text>
            <View style={styles.chipRow}>
              {CATEGORIES.map((cat) => {
                const active = cat === category;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Note</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              maxLength={120}
              placeholder="Optional description"
              placeholderTextColor="#8B82A0"
              style={styles.input}
            />

            <Pressable onPress={handleSave} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Save & Recalculate Balance</Text>
            </Pressable>

            {!confirmDelete ? (
              <Pressable onPress={() => setConfirmDelete(true)} style={styles.deleteBtn}>
                <Trash2 size={16} color="#B42318" />
                <Text style={styles.deleteBtnText}>Delete Transaction</Text>
              </Pressable>
            ) : (
              <View style={styles.confirmBox}>
                <Text style={styles.confirmText}>
                  Delete this ₱{transaction.amount.toLocaleString()} {transaction.type}? Wallet balance will automatically adjust.
                </Text>
                <View style={styles.confirmRow}>
                  <Pressable onPress={() => setConfirmDelete(false)} style={styles.cancelConfirmBtn}>
                    <Text style={styles.cancelConfirmText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      onDelete(transaction);
                      onClose();
                    }}
                    style={styles.finalDeleteBtn}
                  >
                    <Text style={styles.finalDeleteText}>Yes, Delete</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(22, 17, 40, 0.78)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  card: { width: '100%', maxWidth: 420, maxHeight: '88%', backgroundColor: '#FFF8F0', borderRadius: 24, borderWidth: 1.5, borderColor: '#392F5A', overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#392F5A', paddingHorizontal: 20, paddingVertical: 15 },
  title: { fontSize: 17, fontWeight: '900', color: '#FFF8F0' },
  closeBtn: { padding: 6, borderRadius: 999, backgroundColor: 'rgba(255, 248, 240, 0.16)' },
  body: { padding: 20, gap: 11 },
  errorBox: { backgroundColor: '#FF8811', color: '#FFF8F0', fontSize: 12, fontWeight: '800', padding: 10, borderRadius: 10, textAlign: 'center' },
  typeRow: { flexDirection: 'row', gap: 10 },
  typeBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, borderWidth: 1.5, borderColor: '#392F5A', backgroundColor: '#FFFFFF', alignItems: 'center' },
  expenseActive: { backgroundColor: '#FF8811' },
  incomeActive: { backgroundColor: '#9DD9D2' },
  typeText: { fontSize: 13.5, fontWeight: '900', color: '#392F5A' },
  typeTextActive: { color: '#392F5A' },
  label: { fontSize: 12, fontWeight: '800', color: '#392F5A', marginTop: 2 },
  amountInput: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#392F5A', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 20, fontWeight: '900', color: '#392F5A' },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#392F5A', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, fontWeight: '600', color: '#392F5A' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E5DCCE' },
  chipActive: { backgroundColor: '#392F5A', borderColor: '#392F5A' },
  chipText: { fontSize: 12, fontWeight: '800', color: '#392F5A' },
  chipTextActive: { color: '#FFF8F0' },
  saveBtn: { backgroundColor: '#FF8811', borderWidth: 1.5, borderColor: '#392F5A', paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginTop: 6 },
  saveBtnText: { color: '#FFF8F0', fontSize: 14.5, fontWeight: '900' },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 12, borderWidth: 1.5, borderColor: '#F3B4AF', backgroundColor: '#FFF0EF' },
  deleteBtnText: { color: '#B42318', fontSize: 13, fontWeight: '800' },
  confirmBox: { backgroundColor: '#FFF0EF', borderWidth: 1.5, borderColor: '#B42318', borderRadius: 14, padding: 12, gap: 10 },
  confirmText: { fontSize: 12.5, fontWeight: '700', color: '#7A1C15', lineHeight: 18 },
  confirmRow: { flexDirection: 'row', gap: 8 },
  cancelConfirmBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#392F5A', alignItems: 'center' },
  cancelConfirmText: { fontSize: 12.5, fontWeight: '800', color: '#392F5A' },
  finalDeleteBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: '#B42318', alignItems: 'center' },
  finalDeleteText: { fontSize: 12.5, fontWeight: '900', color: '#FFF8F0' },
});