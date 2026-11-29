import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Compass, Wallet } from 'lucide-react-native';

interface Props {
  visible: boolean;
  onSelectSkip: () => void;
  onSelectTutorial: () => void;
}

export function WelcomePromptModal({
  visible,
  onSelectSkip,
  onSelectTutorial,
}: Props) {
  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {/* Space Indigo Top Banner */}
          <View style={styles.topHeader}>
            <View style={styles.logoCircle}>
              <Wallet size={28} color="#392F5A" />
            </View>
            <Text style={styles.brandBadge}>WELCOME TO TRACKMEUP</Text>
            <Text style={styles.questionTitle}>
              Do you know how to use the app already?
            </Text>
          </View>

          {/* Floral White Body */}
          <View style={styles.body}>
            <Text style={styles.subtitle}>
              Take a quick interactive walkthrough with sample GCash, Maya, and bank data, or jump straight into your empty dashboard.
            </Text>

            <Pressable style={styles.primaryBtn} onPress={onSelectTutorial}>
              <Compass size={18} color="#FFF8F0" />
              <View style={styles.btnTextGroup}>
                <Text style={styles.primaryBtnTitle}>No, enter tutorial</Text>
                <Text style={styles.primaryBtnSub}>
                  Interactive step-by-step guide, then start fresh
                </Text>
              </View>
              <ArrowRight size={18} color="#FFF8F0" />
            </Pressable>

            <Pressable style={styles.secondaryBtn} onPress={onSelectSkip}>
              <View style={styles.btnTextGroup}>
                <Text style={styles.secondaryBtnTitle}>Yes, skip the tutorial</Text>
                <Text style={styles.secondaryBtnSub}>
                  Go straight to my empty dashboard
                </Text>
              </View>
              <ArrowRight size={18} color="#392F5A" />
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
    backgroundColor: 'rgba(22, 17, 40, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#FFF8F0',
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#F4D06F',
  },
  topHeader: {
    backgroundColor: '#392F5A',
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 24,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: '#F4D06F',
  },
  logoCircle: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: '#F4D06F',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  brandBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: '#9DD9D2',
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  questionTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFF8F0',
    textAlign: 'center',
    lineHeight: 28,
  },
  body: {
    padding: 22,
    gap: 12,
  },
  subtitle: {
    fontSize: 13,
    color: '#392F5A',
    opacity: 0.85,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 6,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FF8811',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#392F5A',
  },
  btnTextGroup: {
    flex: 1,
  },
  primaryBtnTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFF8F0',
  },
  primaryBtnSub: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFF8F0',
    opacity: 0.9,
    marginTop: 2,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#9DD9D2',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#392F5A',
  },
  secondaryBtnTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#392F5A',
  },
  secondaryBtnSub: {
    fontSize: 11,
    fontWeight: '600',
    color: '#392F5A',
    opacity: 0.85,
    marginTop: 2,
  },
});