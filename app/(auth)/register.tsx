import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Link, Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Field, ScreenHeader } from '../../src/components/ui';
import { useApp } from '../../src/context/AppContext';
import { colors } from '../../src/theme/colors';
import { spacing } from '../../src/theme/tokens';

export default function RegisterScreen() {
  const { session, register } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  if (session) return <Redirect href="/(tabs)" />;

  const onRegister = async () => {
    try {
      setLoading(true);
      await register(name, email, password);
      router.replace('/(tabs)');
    } catch (e) {
      Alert.alert('Could not create account', e instanceof Error ? e.message : 'Try again');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ScreenHeader
            title="Create account"
            subtitle="Track meals, water, weight, and daily nutrient balance — stored on this device."
            onBack={() => router.replace('/(auth)/login')}
          />

          <Card>
            <Field
              label="Name"
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              icon="person-outline"
            />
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
              placeholder="At least 6 characters"
              icon="lock-closed-outline"
              hint="Local accounts are device-only. Use Google to sync to Sheets."
            />
            <View style={{ height: spacing.sm }} />
            <Button label="Create account" onPress={onRegister} loading={loading} />
          </Card>

          <Text style={styles.footer}>
            Already have an account?{' '}
            <Link href="/(auth)/login" style={styles.link}>
              Log in
            </Link>
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
  footer: {
    marginTop: spacing.xl,
    textAlign: 'center',
    fontSize: 13.5,
    fontWeight: '500',
    color: colors.inkMuted,
  },
  link: { color: colors.brandMid, fontWeight: '800' },
});
