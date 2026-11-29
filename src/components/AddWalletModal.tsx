import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { X } from 'lucide-react-native';
import { Wallet, WalletCategory } from '../types/finance';

interface Props {
  visible: boolean;
  onClose: () => void;
  onCreate: (wallet: Omit<Wallet, 'id'>) => void;
}

const PRESET_COLORS = [
  { color: '#FF8811', accent: '#FFF0DF' }, // Princeton Orange
  { color: '#9DD9D2', accent: '#EAF7F5' }, // Pearl Aqua
  { color: '#F4D06F', accent: '#FDF6E2' }, // Jasmine
  { color: '#392F5A', accent: '#EDEAF4' }, // Space Indigo
];

const CATEGORIES: { key: WalletCategory; label: string }[] = [
  { key: 'ewallet', label: 'E-Wallet' },
  { key: 'digital_bank', label: 'Digital Bank' },
  { key: 'traditional_bank', label: 'Bank' },
  { key: 'cash', label: 'Cash' },
];

export function AddWalletModal({ visible, onClose, onCreate }: Props) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<WalletCategory>('ewallet');
  const [balance, setBalance] = useState('');
  const [hint, setHint] = useState('');
  const [selectedColor, setSelectedColor] = useState(PRESET_COLORS[0]);

  const handleCreate = () => {
    if (!name.trim()) return;
    onCreate({
      name: name.trim(),
      category,
      balance: parseFloat(balance) || 0,
      color: selectedColor.color,
      accent: selectedColor.accent,
      accountHint: hint.trim() || undefined,
    });
    setName('');
    setBalance('');
    setHint('');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Add Account / Wallet</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#FFF8F0" />
            </Pressable>
          </View>

          <View style={styles.body}>
            <Text style={styles.label}>Account Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g., CIMB, UnionBank, Coins.ph"
              placeholderTextColor="#8B839E"
              style={styles.input}
            />

            <Text style={styles.label}>Account Type</Text>
            <View style={styles.row}>
              {CATEGORIES.map((item) => (
                <Pressable
                  key={item.key}
                  onPress={() => setCategory(item.key)}
                  style={[styles.chip, category === item.key && styles.chipActive]}
                >
                  <Text style={[styles.chipText, category === item.key && styles.chipTextActive]}>
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Starting Balance (PHP)</Text>
            <TextInput
              value={balance}
              onChangeText={setBalance}
              placeholder="0.00"
              placeholderTextColor="#8B839E"
              keyboardType="decimal-pad"
              style={styles.input}
            />

            <Text style={styles.label}>Tag / Interest Note (Optional)</Text>
            <TextInput
              value={hint}
              onChangeText={setHint}
              placeholder="e.g., 5.0% p.a. or •••• 1234"
              placeholderTextColor="#8B839E"
              style={styles.input}
            />

            <Text style={styles.label}>Card Color</Text>
            <View style={styles.colorRow}>
              {PRESET_COLORS.map((c) => (
                <Pressable
                  key={c.color}
                  onPress={() => setSelectedColor(c)}
                  style={[
                    styles.colorDot,
                    { backgroundColor: c.color },
                    selectedColor.color === c.color && styles.colorDotSelected,
                  ]}
                />
              ))}
            </View>

            <Pressable style={styles.submitBtn} onPress={handleCreate}>
              <Text style={styles.submitText}>Create Wallet</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(57, 47, 90, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 440,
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
    paddingVertical: 16,
  },
  title: { fontSize: 18, fontWeight: '800', color: '#FFF8F0' },
  closeBtn: { padding: 6, borderRadius: 999, backgroundColor: 'rgba(255, 248, 240, 0.16)' },
  body: { padding: 22 },
  label: { fontSize: 12, fontWeight: '700', color: '#392F5A', marginTop: 10, marginBottom: 6 },
  input: {
    borderWidth: 1.5,
    borderColor: '#E5DCCE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#392F5A',
    backgroundColor: '#FFFFFF',
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F4ECE1',
    borderWidth: 1,
    borderColor: '#E5DCCE',
  },
  chipActive: { backgroundColor: '#9DD9D2', borderColor: '#392F5A' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#392F5A' },
  chipTextActive: { color: '#392F5A', fontWeight: '800' },
  colorRow: { flexDirection: 'row', gap: 14, marginTop: 4 },
  colorDot: { width: 34, height: 34, borderRadius: 999 },
  colorDotSelected: { borderWidth: 3, borderColor: '#392F5A', transform: [{ scale: 1.12 }] },
  submitBtn: {
    marginTop: 22,
    backgroundColor: '#FF8811',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  submitText: { color: '#FFF8F0', fontSize: 15, fontWeight: '800' },
});