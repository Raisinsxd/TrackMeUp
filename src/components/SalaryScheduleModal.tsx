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
import {
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Globe,
  Play,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';
import {
  SalaryFrequency,
  SalarySchedule,
  Wallet,
} from '../types/finance';
import { HorizontalChipScroller } from './HorizontalChipScroller';
import { ModalTourBanner } from './InteractiveTourOverlay';

interface Props {
  visible: boolean;
  wallets: Wallet[];
  schedule: SalarySchedule | null;
  onClose: () => void;
  onSaveSchedule: (next: SalarySchedule) => void;
  onDisableSchedule: () => void;
  onTriggerNow: (schedule: SalarySchedule) => void;
  tourActive?: boolean;
  tourStepIndex?: number;
  onExitTour?: () => void;
}

export function getTodayISO(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function addDaysISO(baseISO: string, daysToAdd: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + daysToAdd);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function computeNextPaydayISO(
  frequency: SalaryFrequency,
  dayOfMonth: number,
  hourlyAnchorISO?: string,
  advancePastToday = false
): string {
  const now = new Date();
  const baseDate = advancePastToday
    ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    : now;

  const year = baseDate.getFullYear();
  const month = baseDate.getMonth();
  const currentDay = baseDate.getDate();

  const formatISO = (dt: Date) => {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  if (frequency === 'monthly') {
    const safeDay = Math.min(31, Math.max(1, dayOfMonth || 30));
    const maxThisMonth = new Date(year, month + 1, 0).getDate();
    const targetThisMonth = Math.min(safeDay, maxThisMonth);
    if (targetThisMonth >= currentDay) {
      return formatISO(new Date(year, month, targetThisMonth));
    }
    const maxNextMonth = new Date(year, month + 2, 0).getDate();
    return formatISO(new Date(year, month + 1, Math.min(safeDay, maxNextMonth)));
  }

  if (frequency === 'bi_monthly') {
    const maxThisMonth = new Date(year, month + 1, 0).getDate();
    const d1 = Math.min(15, maxThisMonth);
    const d2 = Math.min(30, maxThisMonth);

    if (currentDay <= d1) return formatISO(new Date(year, month, d1));
    if (currentDay <= d2) return formatISO(new Date(year, month, d2));

    const maxNextMonth = new Date(year, month + 2, 0).getDate();
    return formatISO(new Date(year, month + 1, Math.min(15, maxNextMonth)));
  }

  if (advancePastToday) {
    return addDaysISO(getTodayISO(), 14);
  }
  if (hourlyAnchorISO && /^\d{4}-\d{2}-\d{2}$/.test(hourlyAnchorISO)) {
    return hourlyAnchorISO;
  }
  return addDaysISO(getTodayISO(), 7);
}

export function SalaryScheduleModal({
  visible,
  wallets,
  schedule,
  onClose,
  onSaveSchedule,
  onDisableSchedule,
  onTriggerNow,
  tourActive = false,
  tourStepIndex = 4,
  onExitTour,
}: Props) {
  const [amount, setAmount] = useState('');
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? '');
  const [frequency, setFrequency] = useState<SalaryFrequency>('bi_monthly');
  const [dayOfMonth, setDayOfMonth] = useState('30');
  const [isAmountFocused, setIsAmountFocused] = useState(false);

  const [hourlyRate, setHourlyRate] = useState('');
  const [hoursWorked, setHoursWorked] = useState('40');
  const [exchangeRate, setExchangeRate] = useState('58.50');
  const [hourlyPayoutDate, setHourlyPayoutDate] = useState(getTodayISO());

  const [employerNote, setEmployerNote] = useState('Salary Credit');

  useEffect(() => {
    if (!visible) return;
    if (schedule) {
      setAmount(String(schedule.amount));
      setWalletId(schedule.walletId || wallets[0]?.id || '');
      setFrequency(schedule.frequency);
      setDayOfMonth(String(schedule.dayOfMonth || 30));
      setHourlyRate(schedule.hourlyRate ? String(schedule.hourlyRate) : '');
      setHoursWorked(schedule.hoursWorked ? String(schedule.hoursWorked) : '40');
      setExchangeRate(schedule.exchangeRateToPhp ? String(schedule.exchangeRateToPhp) : '58.50');
      setHourlyPayoutDate(schedule.nextPaydayISO || getTodayISO());
      setEmployerNote(schedule.employerNote || 'Salary Credit');
    } else {
      setWalletId(wallets[0]?.id ?? '');
      setHourlyPayoutDate(getTodayISO());
    }
  }, [visible, schedule, wallets]);

  const parsedDay = Math.min(31, Math.max(1, parseInt(dayOfMonth, 10) || 30));

  const computedHourlyPhp = (() => {
    const rate = parseFloat(hourlyRate) || 0;
    const hrs = parseFloat(hoursWorked) || 0;
    const fx = parseFloat(exchangeRate) || 1;
    return Math.round(rate * hrs * fx * 100) / 100;
  })();

  const effectivePhpAmount =
    frequency === 'hourly'
      ? computedHourlyPhp
      : parseFloat(amount) || (tourActive ? 15000 : 0);

  const previewNextDate = computeNextPaydayISO(
    frequency,
    parsedDay,
    hourlyPayoutDate,
    false
  );

  const buildPayload = (): SalarySchedule | null => {
    if (effectivePhpAmount <= 0 || !walletId) return null;

    return {
      enabled: true,
      amount: effectivePhpAmount,
      walletId,
      frequency,
      dayOfMonth: parsedDay,
      hourlyRate: frequency === 'hourly' ? parseFloat(hourlyRate) || 0 : undefined,
      hoursWorked: frequency === 'hourly' ? parseFloat(hoursWorked) || 0 : undefined,
      exchangeRateToPhp: frequency === 'hourly' ? parseFloat(exchangeRate) || 1 : undefined,
      nextPaydayISO: previewNextDate,
      employerNote:
        employerNote.trim() ||
        (frequency === 'hourly' ? 'International Hourly Payout' : 'Auto-Salary Credit'),
    };
  };

  const handleSave = () => {
    const payload = buildPayload();
    if (!payload) return;
    onSaveSchedule(payload);
    onClose();
  };

  const handleTestCredit = () => {
    const payload = buildPayload();
    if (!payload) return;
    const futureNextISO = computeNextPaydayISO(
      payload.frequency,
      payload.dayOfMonth,
      payload.nextPaydayISO,
      true
    );
    onSaveSchedule({ ...payload, nextPaydayISO: futureNextISO });
    onTriggerNow(payload);
    onClose();
  };

  const fillTourSample = () => {
    setFrequency('bi_monthly');
    setAmount('15000');
    setWalletId(wallets[0]?.id ?? '');
    setEmployerNote('Bi-Monthly Payroll');
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <Briefcase size={18} color="#F4D06F" />
              <Text style={styles.title}>Employed Auto-Salary</Text>
            </View>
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
                    Tap to Auto-Fill Sample (₱15,000 • 15th & 30th)
                  </Text>
                </Pressable>
              </>
            )}

            <Text style={styles.helperBanner}>
              Automatically logs your salary as Income on your selected payroll schedule.
            </Text>

            <Text style={styles.label}>Pay Schedule Type</Text>
            <View style={styles.freqRow}>
              <Pressable
                onPress={() => setFrequency('monthly')}
                style={[styles.freqChip, frequency === 'monthly' && styles.freqChipActive]}
              >
                <Text
                  style={[
                    styles.freqChipText,
                    frequency === 'monthly' && styles.freqChipTextActive,
                  ]}
                >
                  Monthly
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setFrequency('bi_monthly')}
                style={[
                  styles.freqChip,
                  frequency === 'bi_monthly' && styles.freqChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.freqChipText,
                    frequency === 'bi_monthly' && styles.freqChipTextActive,
                  ]}
                >
                  Bi-Monthly
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setFrequency('hourly')}
                style={[styles.freqChip, frequency === 'hourly' && styles.freqChipActive]}
              >
                <Text
                  style={[
                    styles.freqChipText,
                    frequency === 'hourly' && styles.freqChipTextActive,
                  ]}
                >
                  Per Hour
                </Text>
              </Pressable>
            </View>

            {frequency === 'hourly' ? (
              <View style={styles.hourlyBox}>
                <View style={styles.hourlyHeaderRow}>
                  <Globe size={15} color="#392F5A" />
                  <Text style={styles.hourlyHeaderTitle}>
                    International / Remote Hourly Rate
                  </Text>
                </View>

                <View style={styles.hourlyGrid}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.subLabel}>Hourly Rate</Text>
                    <TextInput
                      value={hourlyRate}
                      onChangeText={setHourlyRate}
                      placeholder="15.00"
                      placeholderTextColor="#8B839E"
                      keyboardType="decimal-pad"
                      style={styles.compactInput}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.subLabel}>Hours / Payout</Text>
                    <TextInput
                      value={hoursWorked}
                      onChangeText={setHoursWorked}
                      placeholder="40"
                      placeholderTextColor="#8B839E"
                      keyboardType="decimal-pad"
                      style={styles.compactInput}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.subLabel}>FX to PHP (1=PHP)</Text>
                    <TextInput
                      value={exchangeRate}
                      onChangeText={setExchangeRate}
                      placeholder="58.50"
                      placeholderTextColor="#8B839E"
                      keyboardType="decimal-pad"
                      style={styles.compactInput}
                    />
                  </View>
                </View>

                <View style={styles.computedPhpRow}>
                  <Text style={styles.computedPhpLabel}>Calculated Payout (PHP):</Text>
                  <Text style={styles.computedPhpVal}>
                    ₱{computedHourlyPhp.toLocaleString('en-PH', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </Text>
                </View>

                <Text style={styles.subLabel}>Next Payout Date (YYYY-MM-DD)</Text>
                <TextInput
                  value={hourlyPayoutDate}
                  onChangeText={setHourlyPayoutDate}
                  placeholder="2026-12-05"
                  placeholderTextColor="#8B839E"
                  style={styles.compactInput}
                />
              </View>
            ) : (
              <>
                <Text style={[styles.label, isAmountFocused && styles.labelFocused]}>
                  Net Pay Per Payout (PHP) {isAmountFocused ? '• Typing...' : ''}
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
              </>
            )}

            {frequency === 'monthly' && (
              <>
                <Text style={styles.label}>Payday Date Each Month (1 – 31)</Text>
                <View style={styles.presetRow}>
                  {['1', '15', '25', '30'].map((d) => (
                    <Pressable
                      key={d}
                      onPress={() => setDayOfMonth(d)}
                      style={[styles.dayPill, dayOfMonth === d && styles.dayPillActive]}
                    >
                      <Text
                        style={[
                          styles.dayPillText,
                          dayOfMonth === d && styles.dayPillTextActive,
                        ]}
                      >
                        {d}th
                      </Text>
                    </Pressable>
                  ))}
                  <TextInput
                    value={dayOfMonth}
                    onChangeText={(t) => setDayOfMonth(t.replace(/[^0-9]/g, '').slice(0, 2))}
                    keyboardType="number-pad"
                    placeholder="Day"
                    placeholderTextColor="#8B839E"
                    style={styles.dayInput}
                  />
                </View>
              </>
            )}

            {frequency === 'bi_monthly' && (
              <View style={styles.biMonthlyBadge}>
                <Text style={styles.biMonthlyText}>
                  Fixed Twice-a-Month Schedule: Every <Text style={{ fontWeight: '900' }}>15th & 30th</Text> of the month.
                </Text>
              </View>
            )}

            <Text style={styles.label}>Deposit Into Wallet / Bank</Text>
            {wallets.length === 0 ? (
              <Text style={styles.warningText}>
                Add a wallet first before enabling auto-salary.
              </Text>
            ) : (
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
            )}

            <Text style={styles.label}>Income Label</Text>
            <TextInput
              value={employerNote}
              onChangeText={setEmployerNote}
              placeholder="e.g., Company Payroll, Client Hourly Payout"
              placeholderTextColor="#8B839E"
              style={styles.input}
            />

            <View style={styles.previewBox}>
              <CalendarClock size={16} color="#392F5A" />
              <Text style={styles.previewText}>
                Next Auto-Credit Date: <Text style={{ fontWeight: '900' }}>{previewNextDate}</Text>
              </Text>
            </View>

            <Pressable
              disabled={wallets.length === 0 || effectivePhpAmount <= 0}
              style={[
                styles.submitBtn,
                tourActive && styles.submitBtnTourHighlight,
                (wallets.length === 0 || effectivePhpAmount <= 0) && { opacity: 0.5 },
              ]}
              onPress={handleSave}
            >
              <CheckCircle2 size={17} color="#FFF8F0" />
              <Text style={styles.submitText}>
                {tourActive
                  ? 'Save Auto-Salary Schedule (Next Step →)'
                  : 'Save Auto-Salary Schedule'}
              </Text>
            </Pressable>

            {!tourActive && wallets.length > 0 && effectivePhpAmount > 0 && (
              <View style={styles.secondaryActionsRow}>
                <Pressable style={styles.creditNowBtn} onPress={handleTestCredit}>
                  <Play size={14} color="#392F5A" />
                  <Text style={styles.creditNowText}>Credit Payday Now</Text>
                </Pressable>

                {schedule?.enabled && (
                  <Pressable
                    style={styles.disableBtn}
                    onPress={() => {
                      onDisableSchedule();
                      onClose();
                    }}
                  >
                    <Trash2 size={14} color="#FFF8F0" />
                    <Text style={styles.disableText}>Turn Off</Text>
                  </Pressable>
                )}
              </View>
            )}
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
    maxWidth: 460,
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
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 17, fontWeight: '800', color: '#FFF8F0' },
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
  helperBanner: {
    fontSize: 12,
    color: '#392F5A',
    backgroundColor: '#EAF7F5',
    borderWidth: 1,
    borderColor: '#9DD9D2',
    borderRadius: 12,
    padding: 10,
    lineHeight: 17,
    fontWeight: '600',
  },
  label: { fontSize: 12, fontWeight: '700', color: '#392F5A', marginTop: 12, marginBottom: 6 },
  labelFocused: { color: '#E06D00' },
  subLabel: { fontSize: 11, fontWeight: '700', color: '#392F5A', marginBottom: 4, marginTop: 6 },
  warningText: { fontSize: 12, color: '#E06D00', fontWeight: '700' },
  freqRow: { flexDirection: 'row', gap: 8 },
  freqChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5DCCE',
    alignItems: 'center',
  },
  freqChipActive: { backgroundColor: '#9DD9D2', borderColor: '#392F5A' },
  freqChipText: { fontSize: 12, fontWeight: '700', color: '#392F5A' },
  freqChipTextActive: { fontWeight: '900', color: '#392F5A' },
  hourlyBox: {
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#392F5A',
    gap: 6,
  },
  hourlyHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hourlyHeaderTitle: { fontSize: 13, fontWeight: '900', color: '#392F5A' },
  hourlyGrid: { flexDirection: 'row', gap: 8 },
  compactInput: {
    borderWidth: 1.5,
    borderColor: '#E5DCCE',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '700',
    color: '#392F5A',
    backgroundColor: '#FFF8F0',
    ...Platform.select({ web: { outlineStyle: 'none', outlineWidth: 0 } as any }),
  },
  computedPhpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EAF7F5',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    marginTop: 4,
  },
  computedPhpLabel: { fontSize: 12, fontWeight: '700', color: '#392F5A' },
  computedPhpVal: { fontSize: 14, fontWeight: '900', color: '#237A70' },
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
  currencyPrefix: { fontSize: 22, fontWeight: '900', color: '#FF8811', marginRight: 6 },
  amountInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: '900',
    color: '#392F5A',
    paddingVertical: 9,
    borderWidth: 0,
    backgroundColor: 'transparent',
    ...Platform.select({
      web: { outlineStyle: 'none', outlineWidth: 0, boxShadow: 'none' } as any,
    }),
  },
  presetRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dayPill: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#F4ECE1',
    borderWidth: 1,
    borderColor: '#E5DCCE',
    alignItems: 'center',
  },
  dayPillActive: { backgroundColor: '#F4D06F', borderColor: '#392F5A', borderWidth: 1.5 },
  dayPillText: { fontSize: 12, fontWeight: '700', color: '#392F5A' },
  dayPillTextActive: { fontWeight: '900', color: '#392F5A' },
  dayInput: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#E5DCCE',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '800',
    color: '#392F5A',
    backgroundColor: '#FFFFFF',
    textAlign: 'center',
    ...Platform.select({ web: { outlineStyle: 'none', outlineWidth: 0 } as any }),
  },
  biMonthlyBadge: {
    marginTop: 10,
    backgroundColor: '#F4ECE1',
    borderWidth: 1,
    borderColor: '#E5DCCE',
    borderRadius: 12,
    padding: 10,
  },
  biMonthlyText: { fontSize: 12, color: '#392F5A' },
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
  input: {
    borderWidth: 1.5,
    borderColor: '#E5DCCE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#392F5A',
    backgroundColor: '#FFFFFF',
    ...Platform.select({ web: { outlineStyle: 'none', outlineWidth: 0 } as any }),
  },
  previewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FDF6E2',
    borderWidth: 1.5,
    borderColor: '#F4D06F',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 14,
  },
  previewText: { fontSize: 12, color: '#392F5A', fontWeight: '600' },
  submitBtn: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FF8811',
    paddingVertical: 14,
    borderRadius: 14,
  },
  submitBtnTourHighlight: {
    borderWidth: 3,
    borderColor: '#392F5A',
  },
  submitText: { color: '#FFF8F0', fontSize: 14, fontWeight: '800' },
  secondaryActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  creditNowBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#9DD9D2',
    borderWidth: 1.5,
    borderColor: '#392F5A',
    paddingVertical: 11,
    borderRadius: 12,
  },
  creditNowText: { fontSize: 12, fontWeight: '800', color: '#392F5A' },
  disableBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#392F5A',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  disableText: { fontSize: 12, fontWeight: '800', color: '#FFF8F0' },
});