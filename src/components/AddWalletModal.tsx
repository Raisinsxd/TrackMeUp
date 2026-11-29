import React, { useMemo, useRef, useState } from 'react';
import {
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { Pipette, Sparkles, X } from 'lucide-react-native';
import { Wallet, WalletCategory } from '../types/finance';
import { ModalTourBanner } from './InteractiveTourOverlay';

interface Props {
  visible: boolean;
  onClose: () => void;
  onCreate: (wallet: Omit<Wallet, 'id'>) => void;
  tourActive?: boolean;
  tourStepIndex?: number;
  onExitTour?: () => void;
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

const WHEEL_SIZE = 164;
const WHEEL_RADIUS = WHEEL_SIZE / 2;
const WHEEL_SEGMENTS = 72; // 5-degree wedges for a smooth full-spectrum wheel

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  if (h >= 0 && h < 60) {
    r = c;
    g = x;
  } else if (h >= 60 && h < 120) {
    r = x;
    g = c;
  } else if (h >= 120 && h < 180) {
    g = c;
    b = x;
  } else if (h >= 180 && h < 240) {
    g = x;
    b = c;
  } else if (h >= 240 && h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function normalizeHex(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9A-Fa-f]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  if (/^[0-9A-Fa-f]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  return null;
}

/** Builds SVG wedge path for each hue slice around the color wheel */
function createWedgePath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const startRad = (startDeg * Math.PI) / 180;
  const endRad = (endDeg * Math.PI) / 180;
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

export function AddWalletModal({
  visible,
  onClose,
  onCreate,
  tourActive = false,
  tourStepIndex = 2,
  onExitTour,
}: Props) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<WalletCategory>('digital_bank');
  const [balance, setBalance] = useState('');
  const [hint, setHint] = useState('');

  // Preset index 0..3 or 'custom' for the 5th swatch
  const [selectedPresetIdx, setSelectedPresetIdx] = useState<number | 'custom'>(1);
  const [customHue, setCustomHue] = useState(212);
  const [customSat, setCustomSat] = useState(90);
  const [customLightness, setCustomLightness] = useState(50);
  const [customHexInput, setCustomHexInput] = useState('#0B79F4');

  // Keep latest values in refs so PanResponders never read stale state
  const hueRef = useRef(customHue);
  const satRef = useRef(customSat);
  const lightRef = useRef(customLightness);
  hueRef.current = customHue;
  satRef.current = customSat;
  lightRef.current = customLightness;

  const brightnessBarWidthRef = useRef(260);

  const resolvedColor = useMemo(() => {
    if (selectedPresetIdx !== 'custom') {
      return PRESET_COLORS[selectedPresetIdx];
    }
    const validHex =
      normalizeHex(customHexInput) ?? hslToHex(customHue, customSat, customLightness);
    return {
      color: validHex,
      accent: `${validHex}1F`,
    };
  }, [selectedPresetIdx, customHexInput, customHue, customSat, customLightness]);

  const updateWheelFromTouch = (locationX: number, locationY: number) => {
    const dx = locationX - WHEEL_RADIUS;
    const dy = locationY - WHEEL_RADIUS;
    const distance = Math.min(WHEEL_RADIUS, Math.sqrt(dx * dx + dy * dy));

    let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angleDeg < 0) angleDeg += 360;

    const nextHue = Math.round(angleDeg) % 360;
    const nextSat = Math.round((distance / WHEEL_RADIUS) * 100);

    setCustomHue(nextHue);
    setCustomSat(nextSat);
    setCustomHexInput(hslToHex(nextHue, nextSat, lightRef.current));
  };

  const wheelPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          updateWheelFromTouch(evt.nativeEvent.locationX, evt.nativeEvent.locationY);
        },
        onPanResponderMove: (evt) => {
          updateWheelFromTouch(evt.nativeEvent.locationX, evt.nativeEvent.locationY);
        },
      }),
    []
  );

  const updateBrightnessFromTouch = (locationX: number) => {
    const barW = Math.max(1, brightnessBarWidthRef.current);
    const ratio = Math.max(0, Math.min(1, locationX / barW));
    // Map 0..1 across lightness range 20% (deep) to 85% (pastel/bright)
    const nextLight = Math.round(20 + ratio * 65);
    setCustomLightness(nextLight);
    setCustomHexInput(hslToHex(hueRef.current, satRef.current, nextLight));
  };

  const brightnessPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          updateBrightnessFromTouch(evt.nativeEvent.locationX);
        },
        onPanResponderMove: (evt) => {
          updateBrightnessFromTouch(evt.nativeEvent.locationX);
        },
      }),
    []
  );

  const handleHexTextChange = (text: string) => {
    const formatted = text.startsWith('#') ? text : `#${text}`;
    setCustomHexInput(formatted.slice(0, 7).toUpperCase());
  };

  const handleCreate = () => {
    const finalName = name.trim() || (tourActive ? 'CIMB Bank' : '');
    if (!finalName) return;

    onCreate({
      name: finalName,
      category,
      balance: parseFloat(balance) || (tourActive ? 5000 : 0),
      color: resolvedColor.color,
      accent: resolvedColor.accent,
      accountHint: hint.trim() || (tourActive ? '5.0% p.a.' : undefined),
    });

    setName('');
    setBalance('');
    setHint('');
    onClose();
  };

  const fillTourSample = () => {
    setName('CIMB Bank');
    setCategory('digital_bank');
    setBalance('5000');
    setHint('5.0% p.a.');
  };

  // Precompute the 72 wheel wedges once
  const wheelWedges = useMemo(() => {
    const step = 360 / WHEEL_SEGMENTS;
    return Array.from({ length: WHEEL_SEGMENTS }, (_, i) => {
      const startDeg = i * step;
      // Slight 0.6deg overlap prevents sub-pixel hairline seams between wedges
      const endDeg = startDeg + step + 0.6;
      return {
        key: i,
        d: createWedgePath(WHEEL_RADIUS, WHEEL_RADIUS, WHEEL_RADIUS, startDeg, endDeg),
        fill: hslToHex(startDeg, 95, 52),
      };
    });
  }, []);

  // Compute reticle thumb X/Y position on the wheel
  const thumbPos = useMemo(() => {
    const rad = (customHue * Math.PI) / 180;
    const r = (customSat / 100) * (WHEEL_RADIUS - 10);
    return {
      left: WHEEL_RADIUS + r * Math.cos(rad) - 10,
      top: WHEEL_RADIUS + r * Math.sin(rad) - 10,
    };
  }, [customHue, customSat]);

  const brightnessPercent = Math.max(0, Math.min(100, ((customLightness - 20) / 65) * 100));
  const isCustomActive = selectedPresetIdx === 'custom';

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
                    Tap to Auto-Fill Sample (CIMB • ₱5,000)
                  </Text>
                </Pressable>
              </>
            )}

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
              {PRESET_COLORS.map((c, idx) => (
                <Pressable
                  key={c.color}
                  onPress={() => setSelectedPresetIdx(idx)}
                  style={[
                    styles.colorDot,
                    { backgroundColor: c.color },
                    selectedPresetIdx === idx && styles.colorDotSelected,
                  ]}
                />
              ))}

              {/* 5th Option: Custom Color Wheel Trigger */}
              <Pressable
                onPress={() => setSelectedPresetIdx('custom')}
                style={[
                  styles.customTriggerDot,
                  {
                    backgroundColor: isCustomActive ? resolvedColor.color : '#FFFFFF',
                  },
                  isCustomActive && styles.colorDotSelected,
                ]}
              >
                <Pipette
                  size={16}
                  color={isCustomActive ? '#FFFFFF' : '#392F5A'}
                />
              </Pressable>
            </View>

            {/* Expandable Touch Color Wheel Drawer (Mobile & Web) */}
            {isCustomActive && (
              <View style={styles.pickerBox}>
                <View style={styles.pickerTopRow}>
                  <View style={styles.previewBadge}>
                    <View
                      style={[
                        styles.previewSwatch,
                        { backgroundColor: resolvedColor.color },
                      ]}
                    />
                    <Text style={styles.pickerTitle}>Color Wheel</Text>
                  </View>

                  <View style={styles.hexInputGroup}>
                    {Platform.OS === 'web' && (
                      <View
                        style={[
                          styles.webNativePickerWrap,
                          { backgroundColor: resolvedColor.color },
                        ]}
                      >
                        {/* @ts-ignore - HTML input supported on react-native-web */}
                        <input
                          type="color"
                          title="Click to open OS color picker"
                          value={resolvedColor.color}
                          onChange={(e: any) =>
                            setCustomHexInput(e.target.value.toUpperCase())
                          }
                          style={{
                            width: 32,
                            height: 32,
                            border: 'none',
                            padding: 0,
                            opacity: 0,
                            cursor: 'pointer',
                          }}
                        />
                      </View>
                    )}

                    <TextInput
                      value={customHexInput}
                      onChangeText={handleHexTextChange}
                      placeholder="#0B79F4"
                      placeholderTextColor="#8B839E"
                      autoCapitalize="characters"
                      maxLength={7}
                      style={styles.hexInput}
                    />
                  </View>
                </View>

                <Text style={styles.pickerHint}>
                  {Platform.OS === 'web'
                    ? 'Drag on the wheel below, click the square swatch for the OS picker, or type any #HEX code.'
                    : 'Drag your finger anywhere on the color wheel below, or type any #HEX code.'}
                </Text>

                {/* Interactive Circular HSL Color Wheel */}
                <View style={styles.wheelCenterWrap}>
                  <View
                    {...wheelPanResponder.panHandlers}
                    style={styles.wheelTouchArea}
                  >
                    <Svg width={WHEEL_SIZE} height={WHEEL_SIZE}>
                      <Defs>
                        <RadialGradient id="satFade" cx="50%" cy="50%" r="50%">
                          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                        </RadialGradient>
                      </Defs>

                      {wheelWedges.map((w) => (
                        <Path key={w.key} d={w.d} fill={w.fill} />
                      ))}

                      {/* Radial white saturation fade toward center */}
                      <Circle
                        cx={WHEEL_RADIUS}
                        cy={WHEEL_RADIUS}
                        r={WHEEL_RADIUS}
                        fill="url(#satFade)"
                      />
                    </Svg>

                    {/* Draggable Selection Reticle */}
                    <View
                      pointerEvents="none"
                      style={[
                        styles.wheelThumb,
                        {
                          left: thumbPos.left,
                          top: thumbPos.top,
                          backgroundColor: resolvedColor.color,
                        },
                      ]}
                    />
                  </View>
                </View>

                {/* Draggable Brightness / Shade Bar */}
                <View style={styles.brightnessHeader}>
                  <Text style={styles.pickerSubLabel}>Brightness / Shade</Text>
                  <Text style={styles.pickerSubValue}>{customLightness}%</Text>
                </View>

                <View
                  onLayout={(e) => {
                    brightnessBarWidthRef.current = e.nativeEvent.layout.width;
                  }}
                  {...brightnessPanResponder.panHandlers}
                  style={styles.brightnessTrack}
                >
                  {[22, 34, 46, 56, 68, 80].map((lStop) => (
                    <View
                      key={lStop}
                      style={{
                        flex: 1,
                        height: '100%',
                        backgroundColor: hslToHex(customHue, customSat, lStop),
                      }}
                    />
                  ))}

                  <View
                    pointerEvents="none"
                    style={[
                      styles.brightnessThumb,
                      {
                        left: `${brightnessPercent}%`,
                        backgroundColor: resolvedColor.color,
                      },
                    ]}
                  />
                </View>
              </View>
            )}

            <Pressable
              style={[styles.submitBtn, tourActive && styles.submitBtnTourHighlight]}
              onPress={handleCreate}
            >
              <Text style={styles.submitText}>
                {tourActive ? 'Create Wallet (Next Step →)' : 'Create Wallet'}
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
    marginBottom: 6,
  },
  samplePillText: { fontSize: 12, fontWeight: '800', color: '#392F5A' },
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
  colorRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  colorDot: { width: 34, height: 34, borderRadius: 999 },
  customTriggerDot: {
    width: 34,
    height: 34,
    borderRadius: 999,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#392F5A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorDotSelected: {
    borderWidth: 3,
    borderStyle: 'solid',
    borderColor: '#392F5A',
    transform: [{ scale: 1.12 }],
  },
  pickerBox: {
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#392F5A',
    gap: 10,
  },
  pickerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewSwatch: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#392F5A',
  },
  pickerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#392F5A',
  },
  hexInputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  webNativePickerWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#392F5A',
  },
  hexInput: {
    width: 86,
    borderWidth: 1.5,
    borderColor: '#E5DCCE',
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 12,
    fontWeight: '800',
    color: '#392F5A',
    backgroundColor: '#FFF8F0',
    textAlign: 'center',
    ...Platform.select({
      web: { outlineStyle: 'none' } as any,
    }),
  },
  pickerHint: {
    fontSize: 11,
    color: '#6E6485',
    backgroundColor: '#FFF8F0',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5DCCE',
    lineHeight: 16,
  },
  wheelCenterWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  wheelTouchArea: {
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    borderRadius: WHEEL_RADIUS,
    borderWidth: 2,
    borderColor: '#392F5A',
    overflow: 'hidden',
    position: 'relative',
  },
  wheelThumb: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.45,
        shadowRadius: 3,
      },
      android: { elevation: 4 },
      web: { boxShadow: '0 0 0 1.5px #392F5A, 0 2px 6px rgba(0,0,0,0.4)' } as any,
    }),
  },
  brightnessHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pickerSubLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6E6485',
  },
  pickerSubValue: {
    fontSize: 11,
    fontWeight: '800',
    color: '#392F5A',
  },
  brightnessTrack: {
    height: 22,
    borderRadius: 999,
    flexDirection: 'row',
    overflow: 'visible',
    borderWidth: 1.5,
    borderColor: '#392F5A',
    position: 'relative',
    justifyContent: 'center',
  },
  brightnessThumb: {
    position: 'absolute',
    top: -3,
    marginLeft: -12,
    width: 24,
    height: 24,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.4,
        shadowRadius: 3,
      },
      android: { elevation: 4 },
      web: { boxShadow: '0 0 0 1.5px #392F5A' } as any,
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