import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  FileSpreadsheet,
  Filter,
  PieChart,
  PlusCircle,
  Wallet,
  X,
} from 'lucide-react-native';

interface Props {
  visible: boolean;
  onClose: () => void;
  onQuickAction?: (action: 'log_tx' | 'add_wallet') => void;
}

interface TutorialStep {
  stepNumber: string;
  badge: string;
  title: string;
  description: string;
  mobileTip: string;
  webTip: string;
  accentColor: string;
  icon: React.ReactNode;
  ctaLabel?: string;
  ctaAction?: 'log_tx' | 'add_wallet';
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    stepNumber: '01',
    badge: 'WELCOME TO TRACKMEUP',
    title: 'All Your Wallets & Banks in One View',
    description:
      'TrackMeUp gives you a single dashboard to monitor your combined balance across GCash, Maya, SeaBank, GoTyme, traditional banks, and physical cash—with zero bank credentials required.',
    mobileTip: 'Tap the eye icon on the Space Indigo balance card to hide your peso totals in public.',
    webTip: 'Your dashboard automatically expands into a multi-column layout on desktop browsers.',
    accentColor: '#F4D06F',
    icon: <Wallet size={24} color="#392F5A" />,
  },
  {
    stepNumber: '02',
    badge: 'ACCOUNT SETUP',
    title: 'Add or Customize Your Accounts',
    description:
      'Start with the pre-loaded Philippine e-wallets and digital banks, or tap "+ Add Wallet" to create custom accounts with your starting balance and interest rate notes.',
    mobileTip: 'Cards arrange in a 2-column grid so you can scan every balance with one thumb.',
    webTip: 'Desktop displays 3 cards per row for a complete portfolio overview at a glance.',
    accentColor: '#9DD9D2',
    icon: <PlusCircle size={24} color="#392F5A" />,
    ctaLabel: 'Try Adding a Wallet',
    ctaAction: 'add_wallet',
  },
  {
    stepNumber: '03',
    badge: 'FAST CAPTURE',
    title: 'Log Income & Expenses in Seconds',
    description:
      'Tap "Log Entry" in the top bar to record new spending or earnings. Choose Expense or Income, enter the PHP amount, pick the wallet, and tag a category.',
    mobileTip: 'Use the numeric keypad to enter amounts quickly right after paying at a store.',
    webTip: 'You can also import exported CSV/PDF statements or scan e-wallet receipt screenshots.',
    accentColor: '#FF8811',
    icon: <FileSpreadsheet size={24} color="#FFF8F0" />,
    ctaLabel: 'Try Logging an Entry',
    ctaAction: 'log_tx',
  },
  {
    stepNumber: '04',
    badge: 'INTERACTIVE ANALYTICS',
    title: 'Filter Activity & Track Cash Flow',
    description:
      'Tap any wallet card on the dashboard to filter your Net Cash Flow, Spending Breakdown bars, and Transaction History strictly for that account. Tap it again—or press "Show All"—to reset.',
    mobileTip: 'Scroll down below your wallet cards to view Asset Allocation and Category bars.',
    webTip: 'Analytics panels sit side-by-side next to your Transaction History on wide screens.',
    accentColor: '#9DD9D2',
    icon: <Filter size={24} color="#392F5A" />,
  },
  {
    stepNumber: '05',
    badge: 'PRIVACY & SYNC',
    title: 'Offline-First Guest Mode',
    description:
      'Your financial records stay private on your device by default. When you are ready for multi-device backup across phone and web, connect your account via Supabase Cloud Sync.',
    mobileTip: 'Works completely offline—log expenses even without mobile data or Wi-Fi.',
    webTip: 'Export or back up your records anytime from the top status pill.',
    accentColor: '#F4D06F',
    icon: <CloudOff size={24} color="#392F5A" />,
  },
];

export function TutorialModal({ visible, onClose, onQuickAction }: Props) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const [currentIndex, setCurrentIndex] = useState(0);

  const step = TUTORIAL_STEPS[currentIndex];
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === TUTORIAL_STEPS.length - 1;

  const handleNext = () => {
    if (isLast) {
      setCurrentIndex(0);
      onClose();
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (!isFirst) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const handleTriggerAction = () => {
    if (!step.ctaAction || !onQuickAction) return;
    const action = step.ctaAction;
    setCurrentIndex(0);
    onClose();
    onQuickAction(action);
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {/* Space Indigo Modal Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <BookOpen size={18} color="#F4D06F" />
              <Text style={styles.headerTitle}>How to Use TrackMeUp</Text>
            </View>
            <Pressable
              onPress={() => {
                setCurrentIndex(0);
                onClose();
              }}
              style={styles.closeBtn}
            >
              <X size={20} color="#FFF8F0" />
            </Pressable>
          </View>

          {/* Step Progress Pills */}
          <View style={styles.progressBarRow}>
            {TUTORIAL_STEPS.map((item, idx) => {
              const active = idx === currentIndex;
              const completed = idx < currentIndex;
              return (
                <Pressable
                  key={item.stepNumber}
                  onPress={() => setCurrentIndex(idx)}
                  style={[
                    styles.progressSegment,
                    completed && { backgroundColor: '#9DD9D2' },
                    active && { backgroundColor: '#FF8811' },
                  ]}
                />
              );
            })}
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            {/* Step Icon & Badge */}
            <View style={styles.stepTopRow}>
              <View style={[styles.iconCircle, { backgroundColor: step.accentColor }]}>
                {step.icon}
              </View>
              <View>
                <Text style={styles.stepBadge}>
                  STEP {step.stepNumber} • {step.badge}
                </Text>
                <Text style={styles.stepCounter}>
                  {currentIndex + 1} of {TUTORIAL_STEPS.length}
                </Text>
              </View>
            </View>

            <Text style={styles.title}>{step.title}</Text>
            <Text style={styles.description}>{step.description}</Text>

            {/* Platform-Specific Tips (Mobile & Web) */}
            <View style={[styles.tipsContainer, isDesktop && styles.tipsContainerDesktop]}>
              <View style={styles.tipBox}>
                <Text style={styles.tipLabel}>📱 ON MOBILE</Text>
                <Text style={styles.tipText}>{step.mobileTip}</Text>
              </View>

              <View style={styles.tipBoxAqua}>
                <Text style={styles.tipLabel}>💻 ON WEB / DESKTOP</Text>
                <Text style={styles.tipText}>{step.webTip}</Text>
              </View>
            </View>

            {/* Optional Interactive Try-It Button */}
            {step.ctaLabel && step.ctaAction && (
              <Pressable style={styles.tryItBtn} onPress={handleTriggerAction}>
                <PieChart size={16} color="#392F5A" />
                <Text style={styles.tryItText}>{step.ctaLabel}</Text>
              </Pressable>
            )}
          </ScrollView>

          {/* Footer Navigation Controls */}
          <View style={styles.footer}>
            <Pressable
              onPress={handlePrev}
              disabled={isFirst}
              style={[styles.navBtnSecondary, isFirst && { opacity: 0.4 }]}
            >
              <ChevronLeft size={16} color="#392F5A" />
              <Text style={styles.navBtnSecondaryText}>Previous</Text>
            </Pressable>

            <Pressable onPress={handleNext} style={styles.navBtnPrimary}>
              <Text style={styles.navBtnPrimaryText}>
                {isLast ? 'Finish Guide' : 'Next Step'}
              </Text>
              {!isLast && <ChevronRight size={16} color="#FFF8F0" />}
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
    backgroundColor: 'rgba(57, 47, 90, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 540,
    maxHeight: '90%',
    backgroundColor: '#FFF8F0',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#392F5A',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#392F5A',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { fontSize: 17, fontWeight: '900', color: '#FFF8F0' },
  closeBtn: {
    padding: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 248, 240, 0.16)',
  },
  progressBarRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  progressSegment: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    backgroundColor: '#E5DCCE',
  },
  body: { padding: 20, gap: 14 },
  stepTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#392F5A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FF8811',
    letterSpacing: 0.6,
  },
  stepCounter: { fontSize: 12, fontWeight: '700', color: '#6E6485', marginTop: 2 },
  title: { fontSize: 21, fontWeight: '900', color: '#392F5A', lineHeight: 27 },
  description: { fontSize: 14, color: '#392F5A', lineHeight: 21, opacity: 0.9 },
  tipsContainer: { gap: 10, marginTop: 4 },
  tipsContainerDesktop: { flexDirection: 'row' },
  tipBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#E5DCCE',
  },
  tipBoxAqua: {
    flex: 1,
    backgroundColor: '#EAF7F5',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#9DD9D2',
  },
  tipLabel: { fontSize: 11, fontWeight: '900', color: '#392F5A', marginBottom: 4 },
  tipText: { fontSize: 12, color: '#392F5A', lineHeight: 18 },
  tryItBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F4D06F',
    borderWidth: 1.5,
    borderColor: '#392F5A',
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 4,
  },
  tryItText: { fontSize: 13, fontWeight: '800', color: '#392F5A' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1.5,
    borderTopColor: '#E5DCCE',
    backgroundColor: '#FFFFFF',
  },
  navBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F4ECE1',
    borderWidth: 1,
    borderColor: '#E5DCCE',
  },
  navBtnSecondaryText: { fontSize: 13, fontWeight: '700', color: '#392F5A' },
  navBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#FF8811',
  },
  navBtnPrimaryText: { fontSize: 13, fontWeight: '800', color: '#FFF8F0' },
});