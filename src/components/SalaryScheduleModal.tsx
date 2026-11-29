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
  Play,
  Trash2,
  X,
} from 'lucide-react-native';
import {
  SalaryFrequency,
  SalarySchedule,
  Wallet,
} from '../types/finance';

interface Props {
  visible: boolean;
  wallets: Wallet[];
  schedule: SalarySchedule | null;
  onClose: () => void;
  onSaveSchedule: (next: SalarySchedule) => void;
  onDisableSchedule: () => void;
  onTriggerNow: (schedule: SalarySchedule) => void;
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
  semiMonthlyPair: '15_30' | '5_20',
  anchorOrFromISO?: string,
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

  if (frequency === 'semi_monthly') {
    const [firstDay, secondDay] = semiMonthlyPair === '5_20' ? [5, 20] : [15, 30];
    const maxThisMonth = new Date(year, month + 1, 0).getDate();
    const d1 = Math.min(firstDay, maxThisMonth);
    const d2 = Math.min(secondDay, maxThisMonth);

    if (currentDay <= d1) return formatISO(new Date(year, month, d1));
    if (currentDay <= d2) return formatISO(new Date(year, month, d2));

    const maxNextMonth = new Date(year, month + 2, 0).getDate();
    return formatISO(new Date(year, month + 1, Math.min(firstDay, maxNextMonth)));
  }

  // Bi-weekly
  if (advancePastToday) {
    return addDaysISO(getTodayISO(), 14);
  }
  if (anchorOrFromISO && /^\d{4}-\d{2}-\d{2}$/.test(anchorOrFromISO)) {
    return anchorOrFromISO;
  }
  return addDaysISO(getTodayISO(), 14);
}

export function SalaryScheduleModal({
  visible,
  wallets,
  schedule,
  onClose,
  onSaveSchedule,
  onDisableSchedule,
  onTriggerNow,
}: Props) {
  const [amount, setAmount] = useState('');
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? '');
  const [frequency, setFrequency] = useState<SalaryFrequency>('semi_monthly');
  const [dayOfMonth, setDayOfMonth] = useState('30');
  const [semiMonthlyPair, setSemiMonthlyPair] = useState<'15_30' | '5_20'>('15_30');
  const [biWeeklyDate, setBiWeeklyDate] = useState(getTodayISO());
  const [employerNote, setEmployerNote] = useState('Monthly Salary');

  useEffect(() => {
    if (!visible) return;
    if (schedule) {
      setAmount(String(schedule.amount));
      setWalletId(schedule.walletId || wallets[0]?.id || '');
      setFrequency(schedule.frequency);
      setDayOfMonth(String(schedule.dayOfMonth || 30));
      setSemiMonthlyPair(schedule.semiMonthlyPair || '15_30');
      setBiWeeklyDate(schedule.nextPaydayISO || getTodayISO());
      setEmployerNote(schedule.employerNote || 'Salary Credit');
    } else {
      setWalletId(wallets[0]?.id ?? '');
      setBiWeeklyDate(getTodayISO());
    }
  }, [visible, schedule, wallets]);

  const parsedDay = Math.min(31, Math.max(1, parseInt(dayOfMonth, 10) || 30));

  const previewNextDate = computeNextPaydayISO(
    frequency,
    parsedDay,
    semiMonthlyPair,
    biWeeklyDate,
    false
  );

  const buildPayload = (): SalarySchedule | null => {
    const parsedAmount = parseFloat(amount);
    if (!parsedAmount || parsedAmount <= 0 || !walletId) return null;

    return {
      enabled: true,
      amount: parsedAmount,
      walletId,
      frequency,
      dayOfMonth: parsedDay,
      semiMonthlyPair,
      nextPaydayISO: previewNextDate,
      employerNote: employerNote.trim() || 'Auto-Salary Credit',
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
    // Advance nextPaydayISO past today so it doesn't double-credit immediately
    const futureNextISO = computeNextPaydayISO(
      payload.frequency,
      payload.dayOfMonth,
      payload.semiMonthlyPair,
      payload.nextPaydayISO,
      true
    );
    onSaveSchedule({ ...payload, nextPaydayISO: futureNextISO });
    onTriggerNow(payload);
    onClose();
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
            <Text style={styles.helperBanner}>
              Automatically adds your net salary as Income on your chosen payday schedule.
            </Text>

            <Text style={styles.label}>Net Pay Per Payout (PHP)</Text>
            <View style={styles.amountBox}>
              <Text style={styles.currencyPrefix}>₱</Text>
              <TextInput
                value={amount}
                onChangeText={setAmount}
                placeholder="0.00"
                placeholderTextColor="#8B839E"
                keyboardType="decimal-pad"
                style={styles.amountInput}
              />
            </View>

            <Text style={styles.label}>Deposit Into Wallet / Bank</Text>
            {wallets.length === 0 ? (
              <Text style={styles.warningText}>
                Add a wallet first before enabling auto-salary.
              </Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipScroll}
              >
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
              </ScrollView>
            )}

            <Text style={styles.label}>Pay Frequency</Text>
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
                onPress={() => setFrequency('semi_monthly')}
                style={[
                  styles.freqChip,
                  frequency === 'semi_monthly' && styles.freqChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.freqChipText,
                    frequency === 'semi_monthly' && styles.freqChipTextActive,
                  ]}
                >
                  15th & 30th
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setFrequency('bi_weekly')}
                style={[styles.freqChip, frequency === 'bi_weekly' && styles.freqChipActive]}
              >
                <Text
                  style={[
                    styles.freqChipText,
                    frequency === 'bi_weekly' && styles.freqChipTextActive,
                  ]}
                >
                  Bi-Weekly
                </Text>
              </Pressable>
            </View>

            {frequency === 'monthly' && (
              <>
                <Text style={styles.label}>Day of Month (1 – 31)</Text>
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

            {frequency === 'semi_monthly' && (
              <>
                <Text style={styles.label}>Twice-a-Month Schedule</Text>
                <View style={styles.freqRow}>
                  <Pressable
                    onPress={() => setSemiMonthlyPair('15_30')}
                    style={[
                      styles.dayPill,
                      { flex: 1 },
                      semiMonthlyPair === '15_30' && styles.dayPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayPillText,
                        semiMonthlyPair === '15_30' && styles.dayPillTextActive,
                      ]}
                    >
                      Every 15th & 30th
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setSemiMonthlyPair('5_20')}
                    style={[
                      styles.dayPill,
                      { flex: 1 },
                      semiMonthlyPair === '5_20' && styles.dayPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayPillText,
                        semiMonthlyPair === '5_20' && styles.dayPillTextActive,
                      ]}
                    >
                      Every 5th & 20th
                    </Text>
                  </Pressable>
                </View>
              </>
            )}

            {frequency === 'bi_weekly' && (
              <>
                <Text style={styles.label}>Next Payday Date (Every 14 Days • YYYY-MM-DD)</Text>
                <TextInput
                  value={biWeeklyDate}
                  onChangeText={setBiWeeklyDate}
                  placeholder="2026-12-04"
                  placeholderTextColor="#8B839E"
                  style={styles.input}
                />
              </>
            )}

            <Text style={styles.label}>Income Label</Text>
            <TextInput
              value={employerNote}
              onChangeText={setEmployerNote}
              placeholder="e.g., Company Payroll, Bi-Weekly Salary"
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
              disabled={wallets.length === 0}
              style={[styles.submitBtn, wallets.length === 0 && { opacity: 0.5 }]}
              onPress={handleSave}
            >
              <CheckCircle2 size={17} color="#FFF8F0" />
              <Text style={styles.submitText}>Save Auto-Salary Schedule</Text>
            </Pressable>

            {wallets.length > 0 && (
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
  warningText: { fontSize: 12, color: '#E06D00', fontWeight: '700' },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#392F5A',
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  currencyPrefix: { fontSize: 22, fontWeight: '900', color: '#FF8811', marginRight: 6 },
  amountInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: '900',
    color: '#392F5A',
    paddingVertical: 9,
    ...Platform.select({ web: { outlineStyle: 'none' } as any }),
  },
  chipScroll: { flexDirection: 'row', marginBottom: 2 },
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
  },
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