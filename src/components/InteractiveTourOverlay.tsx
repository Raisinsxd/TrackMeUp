import React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CheckCircle2,
  ChevronRight,
  Hand,
  Sparkles,
  X,
} from 'lucide-react-native';

export interface SpotlightRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TourStepConfig {
  id: string;
  stepNumber: string;
  targetLabel: string;
  title: string;
  instructionMobile: string;
  instructionWeb: string;
  completedFeedback: string;
  isModalStep?: boolean;
  hasContinueButton?: boolean;
}

export const INTERACTIVE_TOUR_STEPS: TourStepConfig[] = [
  {
    id: 'privacy_toggle',
    stepNumber: '01',
    targetLabel: 'Eye Icon',
    title: 'Hide or Reveal Balances',
    instructionMobile:
      'Tap the spotlighted Eye icon to mask your peso totals in public.',
    instructionWeb:
      'Click the spotlighted Eye icon to mask your peso totals.',
    completedFeedback: 'Privacy toggle tested!',
  },
  {
    id: 'open_add_wallet',
    stepNumber: '02',
    targetLabel: '+ Add Wallet',
    title: 'Open the Wallet Creator',
    instructionMobile:
      'Tap the spotlighted "+ Add Wallet" button to create a new bank or e-wallet.',
    instructionWeb:
      'Click the spotlighted "+ Add Wallet" button to create a new bank or e-wallet.',
    completedFeedback: 'Opening wallet form...',
  },
  {
    id: 'complete_add_wallet',
    stepNumber: '03',
    targetLabel: 'Custom Color Wheel & Create Wallet',
    title: 'Customize Card Color & Create Wallet',
    instructionMobile:
      'Enter an Account Name, try the 5th Pipette Color Wheel or #HEX picker, then tap "Create Wallet".',
    instructionWeb:
      'Enter an Account Name, test the 5th Pipette Color Wheel or #HEX picker, and click "Create Wallet".',
    completedFeedback: 'Custom wallet created!',
    isModalStep: true,
  },
  {
    id: 'open_salary_schedule',
    stepNumber: '04',
    targetLabel: 'Employed? Auto-Salary',
    title: 'Automate Employed Salary Income',
    instructionMobile:
      'Tap the spotlighted "Employed? Auto-Salary" button to schedule automatic Monthly, Bi-Monthly, or Hourly payouts.',
    instructionWeb:
      'Click the spotlighted "Employed? Auto-Salary" button to schedule Monthly, Bi-Monthly, or Hourly payouts.',
    completedFeedback: 'Opening salary scheduler...',
  },
  {
    id: 'complete_salary_schedule',
    stepNumber: '05',
    targetLabel: 'Save Auto-Salary Schedule',
    title: 'Set Monthly, Bi-Monthly, or Hourly Pay',
    instructionMobile:
      'Choose Monthly, Bi-Monthly (15th & 30th), or Per Hour (International), enter your pay, and tap "Save Auto-Salary Schedule".',
    instructionWeb:
      'Choose Monthly, Bi-Monthly (15th & 30th), or Per Hour (International), enter your pay, and click "Save Auto-Salary Schedule".',
    completedFeedback: 'Auto-Salary schedule configured!',
    isModalStep: true,
  },
  {
    id: 'open_log_entry',
    stepNumber: '06',
    targetLabel: '+ Log Entry',
    title: 'Open the Transaction Logger',
    instructionMobile:
      'Tap the spotlighted "+ Log Entry" button in the top bar to record a manual expense or income.',
    instructionWeb:
      'Click the spotlighted "+ Log Entry" button in the top bar to record a manual expense or income.',
    completedFeedback: 'Opening transaction form...',
  },
  {
    id: 'complete_log_entry',
    stepNumber: '07',
    targetLabel: 'Save Entry Button',
    title: 'Log a Manual Transaction',
    instructionMobile:
      'Choose Expense or Income, enter an Amount, select a Wallet, and tap "Save Entry".',
    instructionWeb:
      'Choose Expense or Income, enter an Amount, pick a Wallet, and click "Save Entry".',
    completedFeedback: 'Transaction saved!',
    isModalStep: true,
  },
  {
    id: 'filter_wallet',
    stepNumber: '08',
    targetLabel: 'GCash Wallet Card',
    title: 'Filter Analytics by Account',
    instructionMobile:
      'Tap the spotlighted GCash card to filter Cash Flow and Spending Breakdown below.',
    instructionWeb:
      'Click the spotlighted GCash card to filter Cash Flow and Spending Breakdown below.',
    completedFeedback: 'Scrolling to GCash analytics...',
  },
  {
    id: 'inspect_analytics',
    stepNumber: '09',
    targetLabel: 'Filtered Analytics Below',
    title: 'View Filtered Cash Flow & Breakdown',
    instructionMobile:
      'Notice how Spending Breakdown and Transaction History now show only GCash activity. Tap "Next" to reset.',
    instructionWeb:
      'Notice how Spending Breakdown and Transaction History now show only GCash activity. Click "Next" to reset.',
    completedFeedback: 'Analytics reviewed!',
    hasContinueButton: true,
  },
  {
    id: 'reset_filter',
    stepNumber: '10',
    targetLabel: 'Show All Button',
    title: 'Reset to Full Portfolio View',
    instructionMobile:
      'Tap the spotlighted "Show All" button to finish the tour and start on your clean empty dashboard.',
    instructionWeb:
      'Click the spotlighted "Show All" button to finish the tour and start on your clean empty dashboard.',
    completedFeedback: 'Tour complete!',
  },
];

interface OverlayProps {
  active: boolean;
  stepIndex: number;
  justCompleted: boolean;
  targetRect: SpotlightRect | null;
  onNext: () => void;
  onClose: () => void;
}

export function InteractiveTourOverlay({
  active,
  stepIndex,
  justCompleted,
  targetRect,
  onNext,
  onClose,
}: OverlayProps) {
  const insets = useSafeAreaInsets();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const isDesktop = screenW >= 768;

  if (!active) return null;

  const step = INTERACTIVE_TOUR_STEPS[stepIndex] ?? INTERACTIVE_TOUR_STEPS[0];
  if (step.isModalStep) return null;

  const pad = 6;
  const hole = targetRect
    ? {
        x: Math.max(0, targetRect.x - pad),
        y: Math.max(0, targetRect.y - pad),
        width: targetRect.width + pad * 2,
        height: targetRect.height + pad * 2,
      }
    : null;

  const placeCardAtBottom = !hole || hole.y < screenH * 0.48;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {hole ? (
        <>
          <View
            style={[
              styles.dimPanel,
              { top: 0, left: 0, right: 0, height: hole.y },
            ]}
          />
          <View
            style={[
              styles.dimPanel,
              {
                top: hole.y + hole.height,
                left: 0,
                right: 0,
                bottom: 0,
              },
            ]}
          />
          <View
            style={[
              styles.dimPanel,
              {
                top: hole.y,
                left: 0,
                width: hole.x,
                height: hole.height,
              },
            ]}
          />
          <View
            style={[
              styles.dimPanel,
              {
                top: hole.y,
                left: hole.x + hole.width,
                right: 0,
                height: hole.height,
              },
            ]}
          />

          <View
            pointerEvents="none"
            style={[
              styles.focusCutoutBorder,
              {
                top: hole.y,
                left: hole.x,
                width: hole.width,
                height: hole.height,
              },
            ]}
          />
        </>
      ) : null}

      <View
        pointerEvents="box-none"
        style={[
          styles.coachPositioner,
          placeCardAtBottom
            ? { bottom: Math.max(16, insets.bottom + 14) }
            : { top: Math.max(24, insets.top + 16) },
          {
            paddingLeft: Math.max(16, insets.left),
            paddingRight: Math.max(16, insets.right),
          },
        ]}
      >
        <View style={styles.coachCard}>
          <View style={styles.progressRow}>
            {INTERACTIVE_TOUR_STEPS.map((s, idx) => (
              <View
                key={s.id}
                style={[
                  styles.progressDot,
                  idx < stepIndex && { backgroundColor: '#9DD9D2' },
                  idx === stepIndex && { backgroundColor: '#FF8811', flex: 2 },
                ]}
              />
            ))}
          </View>

          <View style={styles.headerRow}>
            <View style={styles.badge}>
              <Sparkles size={13} color="#392F5A" />
              <Text style={styles.badgeText}>
                STEP {step.stepNumber} OF {String(INTERACTIVE_TOUR_STEPS.length).padStart(2, '0')} • FOCUS MODE
              </Text>
            </View>

            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={16} color="#FFF8F0" />
            </Pressable>
          </View>

          <Text style={styles.title}>{step.title}</Text>
          <Text style={styles.instruction}>
            {isDesktop ? step.instructionWeb : step.instructionMobile}
          </Text>

          <View style={styles.footerRow}>
            <View style={styles.targetPill}>
              {justCompleted ? (
                <>
                  <CheckCircle2 size={15} color="#9DD9D2" />
                  <Text style={[styles.targetText, { color: '#9DD9D2' }]}>
                    {step.completedFeedback}
                  </Text>
                </>
              ) : (
                <>
                  <Hand size={15} color="#F4D06F" />
                  <Text style={styles.targetText}>
                    {step.hasContinueButton
                      ? 'Reviewing: ' + step.targetLabel
                      : 'Press highlighted: ' + step.targetLabel}
                  </Text>
                </>
              )}
            </View>

            <View style={styles.btnGroup}>
              <Pressable onPress={onClose} style={styles.exitBtn}>
                <Text style={styles.exitText}>Exit</Text>
              </Pressable>

              {step.hasContinueButton && (
                <Pressable onPress={onNext} style={styles.nextBtn}>
                  <Text style={styles.nextText}>Next</Text>
                  <ChevronRight size={15} color="#FFF8F0" />
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

interface ModalBannerProps {
  stepIndex: number;
  onExitTour: () => void;
}

export function ModalTourBanner({ stepIndex, onExitTour }: ModalBannerProps) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const step = INTERACTIVE_TOUR_STEPS[stepIndex] ?? INTERACTIVE_TOUR_STEPS[0];

  return (
    <View style={styles.modalBanner}>
      <View style={styles.modalBannerTop}>
        <View style={styles.badge}>
          <Sparkles size={12} color="#392F5A" />
          <Text style={styles.badgeText}>
            STEP {step.stepNumber} OF {String(INTERACTIVE_TOUR_STEPS.length).padStart(2, '0')} • CONTINUE HERE
          </Text>
        </View>
        <Pressable onPress={onExitTour} style={styles.modalExitPill}>
          <Text style={styles.modalExitText}>Exit Tour</Text>
        </Pressable>
      </View>

      <Text style={styles.modalBannerTitle}>{step.title}</Text>
      <Text style={styles.modalBannerDesc}>
        {isDesktop ? step.instructionWeb : step.instructionMobile}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dimPanel: {
    position: 'absolute',
    backgroundColor: 'rgba(22, 17, 40, 0.82)',
    zIndex: 900,
  },
  focusCutoutBorder: {
    position: 'absolute',
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#FF8811',
    zIndex: 910,
    ...Platform.select({
      ios: {
        shadowColor: '#FF8811',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.9,
        shadowRadius: 12,
      },
      web: { boxShadow: '0 0 0 4px rgba(255, 136, 17, 0.45)' } as any,
    }),
  },
  coachPositioner: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 950,
  },
  coachCard: {
    width: '100%',
    maxWidth: 560,
    backgroundColor: '#392F5A',
    borderRadius: 22,
    padding: 18,
    borderWidth: 2,
    borderColor: '#F4D06F',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 16,
      },
      android: { elevation: 14 },
      web: { boxShadow: '0 14px 36px rgba(0, 0, 0, 0.5)' } as any,
    }),
  },
  progressRow: {
    flexDirection: 'row',
    gap: 5,
    marginBottom: 12,
  },
  progressDot: {
    flex: 1,
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 248, 240, 0.2)',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F4D06F',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#392F5A',
    letterSpacing: 0.6,
  },
  closeBtn: {
    padding: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 248, 240, 0.15)',
  },
  title: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FFF8F0',
    marginTop: 2,
  },
  instruction: {
    fontSize: 13,
    color: '#FFF8F0',
    opacity: 0.94,
    lineHeight: 19,
    marginTop: 4,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 248, 240, 0.15)',
  },
  targetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  targetText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#F4D06F',
  },
  btnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exitBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 248, 240, 0.14)',
  },
  exitText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFF8F0',
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#FF8811',
  },
  nextText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFF8F0',
  },
  modalBanner: {
    backgroundColor: '#392F5A',
    padding: 14,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FF8811',
    marginBottom: 12,
  },
  modalBannerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  modalExitPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 248, 240, 0.15)',
  },
  modalExitText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFF8F0',
  },
  modalBannerTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFF8F0',
  },
  modalBannerDesc: {
    fontSize: 12,
    color: '#FFF8F0',
    opacity: 0.92,
    marginTop: 3,
    lineHeight: 17,
  },
});