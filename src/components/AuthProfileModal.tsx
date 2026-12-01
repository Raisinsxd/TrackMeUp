import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { User } from '@supabase/supabase-js';
import { Cloud, CloudOff, LogOut, RefreshCw, ShieldCheck, X } from 'lucide-react-native';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

WebBrowser.maybeCompleteAuthSession();

const OAUTH_COOLDOWN_MS = 3000;
const ALLOWED_PROTOCOLS = ['https:', 'http:', 'exp:', 'trackmeup:'];

function isSafeRedirectUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ALLOWED_PROTOCOLS.includes(parsed.protocol);
  } catch {
    return false;
  }
}

interface Props {
  visible: boolean;
  user: User | null;
  walletCount: number;
  txCount: number;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  onClose: () => void;
  onManualSync: () => Promise<void>;
  onSignedOut: () => void;
}

export function AuthProfileModal({
  visible,
  user,
  walletCount,
  txCount,
  isSyncing,
  lastSyncedAt,
  onClose,
  onManualSync,
  onSignedOut,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastAuthAttemptRef = useRef(0);
  const usedAuthCodesRef = useRef<Set<string>>(new Set());

  const completeOAuthFromUrl = useCallback(async (callbackUrl: string | null) => {
    if (!callbackUrl) return false;
    if (!callbackUrl.includes('code=') && !callbackUrl.includes('access_token=')) {
      return false;
    }

    try {
      const [baseAndQuery, hashPart = ''] = callbackUrl.split('#');
      const parsed = Linking.parse(baseAndQuery);
      const hashParams = new URLSearchParams(hashPart);

      const code =
        typeof parsed.queryParams?.code === 'string'
          ? parsed.queryParams.code
          : hashParams.get('code');

      if (code && !usedAuthCodesRef.current.has(code)) {
        usedAuthCodesRef.current.add(code);
        setLoading(true);
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) throw error;
        return true;
      }

      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token');
      if (accessToken && refreshToken) {
        setLoading(true);
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error) throw error;
        return true;
      }
    } catch (err: any) {
      setErrorMsg(err?.message ?? 'Could not finish sign-in from redirect URL.');
    } finally {
      setLoading(false);
    }
    return false;
  }, []);

  // Check initial URL, foreground resume URL, and live URL events for Expo Go
  useEffect(() => {
    if (Platform.OS === 'web') return;

    Linking.getInitialURL().then((initialUrl) => {
      completeOAuthFromUrl(initialUrl);
    });

    const urlSub = Linking.addEventListener('url', ({ url }) => {
      try {
        WebBrowser.dismissAuthSession();
      } catch {}
      completeOAuthFromUrl(url);
    });

    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        Linking.getInitialURL().then((activeUrl) => {
          completeOAuthFromUrl(activeUrl);
        });
      }
    });

    return () => {
      urlSub.remove();
      appSub.remove();
    };
  }, [completeOAuthFromUrl]);

  useEffect(() => {
    if (user) {
      setLoading(false);
      setErrorMsg(null);
    }
  }, [user]);

  const handleGoogleSignIn = async () => {
    if (loading) return;
    const now = Date.now();
    if (now - lastAuthAttemptRef.current < OAUTH_COOLDOWN_MS) {
      setErrorMsg('Please wait 3 seconds before trying again.');
      return;
    }
    if (!isSupabaseConfigured) {
      setErrorMsg('Supabase keys are missing in .env. Add EXPO_PUBLIC_SUPABASE_URL & ANON_KEY.');
      return;
    }

    lastAuthAttemptRef.current = now;
    setLoading(true);
    setErrorMsg(null);

    const safetyTimer = setTimeout(() => setLoading(false), 12000);

    try {
      const redirectTo =
        Platform.OS === 'web' && typeof window !== 'undefined'
          ? window.location.origin
          : Linking.createURL('auth/callback');

      if (!isSafeRedirectUrl(redirectTo)) {
        throw new Error(`Blocked untrusted redirect URL: ${redirectTo}`);
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: Platform.OS !== 'web',
        },
      });

      if (error) throw error;

      if (Platform.OS !== 'web' && data?.url) {
        if (Platform.OS === 'android') {
          await Linking.openURL(data.url);
        } else {
          const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
          if (res.type === 'success' && res.url) {
            await completeOAuthFromUrl(res.url);
          } else {
            setLoading(false);
          }
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message ?? 'Google sign-in failed. Please try again.');
      setLoading(false);
    } finally {
      clearTimeout(safetyTimer);
    }
  };

  const handleSignOut = async () => {
    if (loading) return;
    setLoading(true);
    await supabase.auth.signOut();
    usedAuthCodesRef.current.clear();
    setLoading(false);
    onSignedOut();
    onClose();
  };

  const avatarUrl = user?.user_metadata?.avatar_url;
  const fullName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'TrackMeUp User';
  const debugRedirect =
    Platform.OS === 'web' ? 'Web Origin' : Linking.createURL('auth/callback');

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              {user ? <Cloud size={18} color="#9DD9D2" /> : <CloudOff size={18} color="#F4D06F" />}
              <Text style={styles.title}>{user ? 'Account & Cloud Sync' : 'Cloud Sync Sign-In'}</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#FFF8F0" />
            </Pressable>
          </View>

          <View style={styles.body}>
            {user ? (
              <>
                <View style={styles.profileCard}>
                  {avatarUrl ? (
                    <Image source={{ uri: avatarUrl }} style={styles.avatar} />
                  ) : (
                    <View style={styles.avatarFallback}>
                      <Text style={styles.avatarLetter}>{fullName[0]?.toUpperCase() ?? 'U'}</Text>
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.profileName} numberOfLines={1}>{fullName}</Text>
                    <Text style={styles.profileEmail} numberOfLines={1}>{user.email}</Text>
                    <View style={styles.rlsBadge}>
                      <ShieldCheck size={12} color="#237A70" />
                      <Text style={styles.rlsBadgeText}>RLS Encrypted • Private Account</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.statsRow}>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{walletCount}</Text>
                    <Text style={styles.statLbl}>Synced Wallets</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{txCount}</Text>
                    <Text style={styles.statLbl}>Synced Logs</Text>
                  </View>
                </View>

                {lastSyncedAt && (
                  <Text style={styles.syncMeta}>Last synced: {lastSyncedAt}</Text>
                )}

                <Pressable
                  disabled={isSyncing}
                  onPress={onManualSync}
                  style={[styles.syncBtn, isSyncing && { opacity: 0.6 }]}
                >
                  <RefreshCw size={16} color="#392F5A" />
                  <Text style={styles.syncBtnText}>
                    {isSyncing ? 'Syncing with Cloud...' : 'Sync Now'}
                  </Text>
                </Pressable>

                <Pressable disabled={loading} onPress={handleSignOut} style={styles.signOutBtn}>
                  <LogOut size={16} color="#FFF8F0" />
                  <Text style={styles.signOutText}>Sign Out (Switch to Offline Guest)</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Image source={require('../../assets/tmudark.png')} style={styles.logo} resizeMode="contain" />
                <Text style={styles.guestTitle}>Back Up & Sync Across Devices</Text>
                <Text style={styles.guestDesc}>
                  Sign in with Google to securely sync your wallets, transactions, and auto-salary schedules between your phone and PC. Protected by Row-Level Security (RA 10173).
                </Text>

                {errorMsg && <Text style={styles.errorBox}>{errorMsg}</Text>}

                <Pressable
                  disabled={loading}
                  onPress={handleGoogleSignIn}
                  style={[styles.googleBtn, loading && { opacity: 0.65 }]}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFF8F0" />
                  ) : (
                    <Text style={styles.googleBtnText}>Continue with Google</Text>
                  )}
                </Pressable>
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(22, 17, 40, 0.78)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  card: { width: '100%', maxWidth: 420, backgroundColor: '#FFF8F0', borderRadius: 24, overflow: 'hidden', borderWidth: 1.5, borderColor: '#392F5A' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#392F5A', paddingHorizontal: 20, paddingVertical: 15 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 17, fontWeight: '800', color: '#FFF8F0' },
  closeBtn: { padding: 6, borderRadius: 999, backgroundColor: 'rgba(255, 248, 240, 0.16)' },
  body: { padding: 20, gap: 14 },
  logo: { width: 168, height: 96, alignSelf: 'center', marginVertical: 4 },
  guestTitle: { fontSize: 18, fontWeight: '900', color: '#392F5A', textAlign: 'center' },
  guestDesc: { fontSize: 12.5, color: '#392F5A', textAlign: 'center', lineHeight: 18, opacity: 0.85 },
  errorBox: { fontSize: 12, fontWeight: '700', color: '#FFF8F0', backgroundColor: '#E06D00', padding: 10, borderRadius: 10, textAlign: 'center' },
  googleBtn: { backgroundColor: '#FF8811', borderWidth: 1.5, borderColor: '#392F5A', paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  googleBtnText: { color: '#FFF8F0', fontSize: 15, fontWeight: '900' },
  redirectHint: { fontSize: 10.5, color: '#6E6485', textAlign: 'center' },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', padding: 14, borderRadius: 16, borderWidth: 1.5, borderColor: '#E5DCCE' },
  avatar: { width: 48, height: 48, borderRadius: 999, borderWidth: 1.5, borderColor: '#392F5A' },
  avatarFallback: { width: 48, height: 48, borderRadius: 999, backgroundColor: '#392F5A', alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { color: '#F4D06F', fontSize: 20, fontWeight: '900' },
  profileName: { fontSize: 16, fontWeight: '900', color: '#392F5A' },
  profileEmail: { fontSize: 12, color: '#6E6485', marginTop: 1 },
  rlsBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 },
  rlsBadgeText: { fontSize: 11, fontWeight: '800', color: '#237A70' },
  statsRow: { flexDirection: 'row', gap: 10 },
  statBox: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E5DCCE', borderRadius: 14, padding: 12, alignItems: 'center' },
  statVal: { fontSize: 20, fontWeight: '900', color: '#392F5A' },
  statLbl: { fontSize: 11, fontWeight: '700', color: '#6E6485', marginTop: 2 },
  syncMeta: { fontSize: 11.5, color: '#6E6485', textAlign: 'center', fontWeight: '600' },
  syncBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#9DD9D2', borderWidth: 1.5, borderColor: '#392F5A', paddingVertical: 12, borderRadius: 12 },
  syncBtnText: { fontSize: 13.5, fontWeight: '800', color: '#392F5A' },
  signOutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#392F5A', paddingVertical: 12, borderRadius: 12 },
  signOutText: { fontSize: 13, fontWeight: '800', color: '#FFF8F0' },
});