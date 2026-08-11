import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Link, Redirect, router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, Field } from '../../src/components/ui';
import { isGoogleConfigured } from '../../src/config/google';
import { useApp } from '../../src/context/AppContext';
import { assertGoogleReady, useGoogleAuthRequest } from '../../src/services/googleAuth';
import { colors, gradients } from '../../src/theme/colors';
import { radius, shadows, spacing } from '../../src/theme/tokens';

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const { session, login, loginWithGoogle } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const [request, response, promptAsync] = useGoogleAuthRequest();

  useEffect(() => {
    const run = async () => {
      if (response?.type !== 'success') return;
      const accessToken =
        response.authentication?.accessToken ||
        (response as { params?: { access_token?: string } }).params?.access_token;
      if (!accessToken) {
        Alert.alert('Google Sign-In', 'No access token returned. Check OAuth client IDs.');
        return;
      }
      try {
        setGoogleLoading(true);
        await loginWithGoogle(
          accessToken,
          response.authentication?.refreshToken,
          response.authentication?.expiresIn
        );
        router.replace('/(tabs)');
      } catch (e) {
        Alert.alert('Google Sign-In failed', e instanceof Error ? e.message : 'Try again');
      } finally {
        setGoogleLoading(false);
      }
    };
    run();
  }, [loginWithGoogle, response]);

  if (session) return <Redirect href="/(tabs)" />;

  const onLogin = async () => {
    try {
      setLoading(true);
      await login(email, password);
      router.replace('/(tabs)');
    } catch (e) {
      Alert.alert('Login failed', e instanceof Error ? e.message : 'Try again');
    } finally {
      setLoading(false);
    }
  };

  const onGoogle = async () => {
    try {
      assertGoogleReady();
      setGoogleLoading(true);
      await promptAsync();
    } catch (e) {
      Alert.alert(
        'Google not ready',
        e instanceof Error ? e.message : 'Configure Google client IDs first.'
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <LinearGradient
            colors={gradients.brand as unknown as [string, string, ...string[]]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            <View style={styles.logo}>
              <Ionicons name="nutrition" size={24} color="#FFFFFF" />
            </View>
            <Text style={styles.brand}>VitalTrack</Text>
            <Text style={styles.tagline}>
              Calories, macros, water, sleep, and weight — one calm daily view.
            </Text>
            <View style={styles.heroPills}>
              <HeroPill icon="camera-outline" label="AI photo" />
              <HeroPill icon="barcode-outline" label="Barcode" />
              <HeroPill icon="cloud-outline" label="Sheets sync" />
            </View>
          </LinearGradient>

          <View style={styles.card}>
            <Text style={styles.heading}>Welcome back</Text>
            <Text style={styles.sub}>Sign in to pick up where you left off.</Text>

            <View style={{ height: spacing.xl }} />
            <Button
              label={isGoogleConfigured() ? 'Continue with Google' : 'Add Google client ID first'}
              icon="logo-google"
              onPress={onGoogle}
              loading={googleLoading}
              disabled={!request && isGoogleConfigured()}
            />

            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.or}>or use email</Text>
              <View style={styles.orLine} />
            </View>

            <Field
              label="Email"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              placeholder="you@email.com"
              icon="mail-outline"
            />
            <Field
              label="Password"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              icon="lock-closed-outline"
            />
            <Button label="Log in" onPress={onLogin} loading={loading} variant="secondary" />

            <Text style={styles.footer}>
              New here?{' '}
              <Link href="/(auth)/register" style={styles.link}>
                Create a local account
              </Link>
            </Text>
            <Text style={styles.hint}>
              Google login creates and syncs a “VitalTrack DB” spreadsheet in your Drive.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function HeroPill({ icon, label }: { icon: keyof typeof Ionicons.glyphMap; label: string }) {
  return (
    <View style={styles.heroPill}>
      <Ionicons name={icon} size={12} color="#FFFFFF" />
      <Text style={styles.heroPillText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingBottom: spacing.xxxl },
  hero: {
    paddingTop: 76,
    paddingBottom: spacing.xxxl,
    paddingHorizontal: spacing.xl + 4,
    borderBottomLeftRadius: 38,
    borderBottomRightRadius: 38,
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  brand: { fontSize: 36, fontWeight: '800', color: '#FFFFFF', letterSpacing: -1 },
  tagline: {
    marginTop: spacing.sm,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.85)',
    maxWidth: 300,
  },
  heroPills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xl },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  heroPillText: { fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' },

  card: {
    marginTop: -spacing.xxl,
    marginHorizontal: spacing.lg,
    backgroundColor: colors.bgElevated,
    borderRadius: radius.xxl,
    padding: spacing.xl + 2,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.md,
  },
  heading: { fontSize: 23, fontWeight: '800', color: colors.ink, letterSpacing: -0.5 },
  sub: { marginTop: 4, fontSize: 13.5, fontWeight: '500', color: colors.inkMuted },

  orRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.xl },
  orLine: { flex: 1, height: 1, backgroundColor: colors.border },
  or: { fontSize: 12, fontWeight: '700', color: colors.inkSoft },

  footer: {
    marginTop: spacing.xl,
    textAlign: 'center',
    fontSize: 13.5,
    fontWeight: '500',
    color: colors.inkMuted,
  },
  link: { color: colors.brandMid, fontWeight: '800' },
  hint: {
    marginTop: spacing.md,
    textAlign: 'center',
    color: colors.inkSoft,
    fontSize: 11.5,
    lineHeight: 17,
    fontWeight: '600',
  },
});
