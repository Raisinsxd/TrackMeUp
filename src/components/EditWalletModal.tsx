import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check, Trash2, X } from 'lucide-react-native';
import { Wallet, WalletType } from '../types/finance';
import { sanitizeText } from '../utils/validators';

const WALLET_PALETTE = ['#392F5A', '#FF8811', '#9DD9D2', '#F4D06F', '#237A70'];
const WALLET_TYPES: { key: WalletType; label: string }[] = [
  { key: 'e-wallet', label: 'E-Wallet' },
  { key: 'bank', label: 'Bank' },
  { key: 'cash', label: 'Cash' },
  { key: 'savings', label: 'Savings' },
];

interface Props {
  visible: boolean;
  wallet: Wallet | null;
  linkedTxCount: number;
  onClose: () => void;
  onSave: (updated: Wallet) => void;
  onDelete: (walletId: string) => void;
}

export function EditWalletModal({
  visible,
  wallet,
  linkedTxCount,
  onClose,
  onSave,
  onDelete,
}: Props) {
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('e-wallet');
  const [color, setColor] = useState('#392F5A');
  const [balanceStr, setBalanceStr] = useState('0');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (wallet) {
      setName(wallet.name);
      setType(wallet.type);
      setColor(wallet.color || '#392F5A');
      setBalanceStr(String(wallet.balance));
      setConfirmDelete(false);
      setError(null);
    }
  }, [wallet]);

  if (!wallet) return null;

  const handleSave = () => {
    const cleanName = sanitizeText(name, 36);
    if (!cleanName) {
      setError('Please enter a valid wallet name.');
      return;
    }
    const parsedBal = Number(balanceStr.replace(/[^0-9.-]/g, ''));
    if (!Number.isFinite(parsedBal) || parsedBal < -99999999 || parsedBal > 999999999) {
      setError('Enter a valid balance amount.');
      return;
    }

    onSave({
      ...wallet,
      name: cleanName,
      type,
      color,
      balance: Math.round((parsedBal + Number.EPSILON) * 100) / 100,
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Edit Wallet</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#FFF8F0" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {error && <Text style={styles.errorBox}>{error}</Text>}

            <Text style={styles.label}>Wallet Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              maxLength={36}
              placeholder="e.g., GCash, SeaBank, Cash"
              placeholderTextColor="#8B82A0"
              style={styles.input}
            />

            <Text style={styles.label}>Account Type</Text>
            <View style={styles.chipRow}>
              {WALLET_TYPES.map((item) => {
                const active = type === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setType(item.key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Current Balance (PHP)</Text>
            <TextInput
              value={balanceStr}
              onChangeText={setBalanceStr}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor="#8B82A0"
              style={styles.input}
            />

            <Text style={styles.label}>Card Accent</Text>
            <View style={styles.colorRow}>
              {WALLET_PALETTE.map((hex) => (
                <Pressable
                  key={hex}
                  onPress={() => setColor(hex)}
                  style={[
                    styles.swatch,
                    { backgroundColor: hex },
                    color === hex && styles.swatchSelected,
                  ]}
                >
                  {color === hex && (
                    <Check
                      size={16}
                      color={hex === '#F4D06F' || hex === '#9DD9D2' ? '#392F5A' : '#FFF8F0'}
                    />
                  )}
                </Pressable>
              ))}
            </View>

            <Pressable onPress={handleSave} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Save Wallet Changes</Text>
            </Pressable>

            {!confirmDelete ? (
              <Pressable onPress={() => setConfirmDelete(true)} style={styles.deleteBtn}>
                <Trash2 size={16} color="#B42318" />
                <Text style={styles.deleteBtnText}>Delete Wallet</Text>
              </Pressable>
            ) : (
              <View style={styles.confirmBox}>
                <Text style={styles.confirmText}>
                  Delete "{wallet.name}"
                  {linkedTxCount > 0 ? ` and its ${linkedTxCount} transaction(s)` : ''}? This cannot be undone.
                </Text>
                <View style={styles.confirmRow}>
                  <Pressable onPress={() => setConfirmDelete(false)} style={styles.cancelConfirmBtn}>
                    <Text style={styles.cancelConfirmText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      onDelete(wallet.id);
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
  body: { padding: 20, gap: 12 },
  errorBox: { backgroundColor: '#FF8811', color: '#FFF8F0', fontSize: 12, fontWeight: '800', padding: 10, borderRadius: 10, textAlign: 'center' },
  label: { fontSize: 12, fontWeight: '800', color: '#392F5A', marginTop: 2 },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#392F5A', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14.5, fontWeight: '700', color: '#392F5A' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E5DCCE' },
  chipActive: { backgroundColor: '#392F5A', borderColor: '#392F5A' },
  chipText: { fontSize: 12.5, fontWeight: '800', color: '#392F5A' },
  chipTextActive: { color: '#FFF8F0' },
  colorRow: { flexDirection: 'row', gap: 12, marginVertical: 4 },
  swatch: { width: 38, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#392F5A' },
  swatchSelected: { transform: [{ scale: 1.1 }], borderWidth: 2.5 },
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