import React, { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CheckSquare, ShieldCheck, Square } from 'lucide-react-native';

interface Props {
  visible: boolean;
  onAccept: () => void;
}

const APPLICABLE_LAWS = [
  'RA 10173 (Data Privacy Act of 2012) & NPC IRR — Governs lawful processing of your wallet balances, salary schedules, receipts, and transactions, and guarantees your rights to access, rectify, export (portability), object, and erase your data.',
  'RA 10175 (Cybercrime Prevention Act of 2012) — Safeguards the confidentiality, integrity, and availability of your stored financial records against unauthorized access or tampering.',
  'RA 8792 (Electronic Commerce Act of 2000) — Validates electronic consent, digital logs, and uploaded electronic statements (CSV/PDF/OCR).',
  'RA 11765 (Financial Consumer Protection Act) & RA 7394 (Consumer Act) — Ensures transparent disclosure that TrackMeUp is a personal analytics tool only and never holds, moves, or accesses your actual bank/e-wallet funds.',
];

export function PrivacyConsentModal({ visible, onAccept }: Props) {
  const [agreed, setAgreed] = useState(false);

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Image source={require('../../assets/tmu.png')} style={styles.logo} resizeMode="contain" />
            <View style={styles.badge}>
              <ShieldCheck size={13} color="#392F5A" />
              <Text style={styles.badgeText}>DATA PRIVACY & LEGAL NOTICE</Text>
            </View>
            <Text style={styles.title}>Your Financial Data Privacy</Text>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
            <Text style={styles.intro}>
              <Text style={styles.bold}>TrackMeUp</Text> is a personal finance analytics tool that helps you track your wallets, salary schedules, and transactions. The app{' '}
              <Text style={styles.bold}>does not hold, move, or access</Text> your actual bank/e-wallet funds.
            </Text>
            <Text style={styles.intro}>
              <Text style={styles.bold}>TrackMeUp</Text> processes only the wallet names, balances, salary schedules, and transaction records you voluntarily enter or import. Data stays on your device in Guest Mode unless you login into Cloud Sync.
            </Text>
            <Text style={styles.intro}>
              By <Text style={styles.bold}>clicking the checkbox</Text> and{' '}
              <Text style={styles.bold}>pressing "Agree and Continue"</Text>, you consent to the collection, storage, and processing of your financial entries in accordance with the applicable Philippine laws listed below.
            </Text>

            <Text style={styles.sectionLabel}>Governing Philippine Laws & Compliance</Text>
            {APPLICABLE_LAWS.map((law, i) => (
              <View key={i} style={styles.lawCard}>
                <Text style={styles.lawText}>{law}</Text>
              </View>
            ))}

            <Text style={styles.rightsNote}>
              You may withdraw consent, export your records, or delete all stored data at any time.
            </Text>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable onPress={() => setAgreed(!agreed)} style={styles.checkRow}>
              {agreed ? (
                <CheckSquare size={20} color="#FF8811" />
              ) : (
                <Square size={20} color="#392F5A" />
              )}
              <Text style={styles.checkText}>
                I have read the notice and freely give my informed consent to process my financial entries.
              </Text>
            </Pressable>

            <Pressable
              disabled={!agreed}
              onPress={onAccept}
              style={[styles.acceptBtn, !agreed && styles.acceptBtnDisabled]}
            >
              <Text style={styles.acceptText}>Agree & Continue</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bold: { fontWeight: '900', color: '#392F5A' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(22, 17, 40, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '90%',
    backgroundColor: '#FFF8F0',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#F4D06F',
  },
  header: {
    backgroundColor: '#392F5A',
    padding: 18,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: '#F4D06F',
  },
  logo: { width: 110, height: 64, marginBottom: 6 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#9DD9D2',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 6,
  },
  badgeText: { fontSize: 10, fontWeight: '900', color: '#392F5A', letterSpacing: 0.6 },
  title: { fontSize: 20, fontWeight: '900', color: '#FFF8F0', textAlign: 'center' },
  scroll: { maxHeight: 310 },
  body: { padding: 18, gap: 10 },
  intro: { fontSize: 12.5, color: '#392F5A', lineHeight: 18, fontWeight: '600' },
  sectionLabel: { fontSize: 12, fontWeight: '900', color: '#392F5A', marginTop: 4 },
  lawCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5DCCE',
    borderRadius: 12,
    padding: 10,
  },
  lawText: { fontSize: 11.5, color: '#392F5A', lineHeight: 16.5, fontWeight: '600' },
  rightsNote: { fontSize: 11, color: '#6E6485', fontStyle: 'italic', marginTop: 2 },
  footer: {
    padding: 16,
    borderTopWidth: 1.5,
    borderTopColor: '#E5DCCE',
    backgroundColor: '#FFFFFF',
    gap: 12,
  },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#392F5A', lineHeight: 17 },
  acceptBtn: {
    backgroundColor: '#FF8811',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#392F5A',
  },
  acceptBtnDisabled: { opacity: 0.45 },
  acceptText: { color: '#FFF8F0', fontSize: 14, fontWeight: '900' },
});