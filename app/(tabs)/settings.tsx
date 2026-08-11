import React, { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  ListRow,
  SectionLabel,
  Subtitle,
  Title,
} from '../../src/components/ui';
import { useApp } from '../../src/context/AppContext';
import { healthPlatformName } from '../../src/services/health';
import { colors } from '../../src/theme/colors';
import { layout, radius, spacing, type } from '../../src/theme/tokens';
import type { ReminderSettings } from '../../src/types';

export default function SettingsScreen() {
  const {
    profile,
    session,
    aiToken,
    setAiToken,
    updateReminders,
    logout,
    syncHealth,
    googleSession,
    sheetsUrl,
    sheetsSyncing,
    syncGoogleSheets,
  } = useApp();

  const [tokenDraft, setTokenDraft] = useState(aiToken ?? '');
  const [reminders, setReminders] = useState<ReminderSettings | null>(profile?.reminders ?? null);

  useEffect(() => {
    setTokenDraft(aiToken ?? '');
  }, [aiToken]);

  useEffect(() => {
    setReminders(profile?.reminders ?? null);
  }, [profile?.reminders]);

  const saveToken = async () => {
    await setAiToken(tokenDraft.trim() || null);
    Alert.alert('Saved', 'AI token stored securely on this device.');
  };

  const saveReminders = async () => {
    if (!reminders) return;
    await updateReminders(reminders);
    Alert.alert('Reminders updated', 'Water and meal alarms are scheduled.');
  };

  const isGoogle = session?.provider === 'google';
  const initials = (profile?.name || 'You')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Title>Settings</Title>
        <Subtitle>Account, cloud sync, AI token, and reminders.</Subtitle>

        <Card style={{ marginTop: spacing.xl }}>
          <View style={styles.account}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.accountName} numberOfLines={1}>
                {profile?.name || 'You'}
              </Text>
              <Text style={styles.accountEmail} numberOfLines={1}>
                {profile?.email}
              </Text>
            </View>
            <Badge label={isGoogle ? 'Google' : 'Local'} tone={isGoogle ? 'water' : 'neutral'} />
          </View>
        </Card>

        <SectionLabel>Cloud database</SectionLabel>
        <Card>
          <CardHeader
            title="Google Sheets"
            icon="cloud-upload-outline"
            tone="water"
            meta={isGoogle ? (sheetsSyncing ? 'Syncing…' : 'Connected') : 'Off'}
          />
          {isGoogle && googleSession ? (
            <>
              <Text style={styles.help}>
                Signed in as {googleSession.user.email}. Meals, water, weight, sleep, and mood sync
                to your “VitalTrack DB” spreadsheet.
              </Text>
              {sheetsUrl ? (
                <ListRow
                  icon="open-outline"
                  title="Open Google Sheet"
                  subtitle="View or edit your raw data"
                  tone="water"
                  onPress={() => Linking.openURL(sheetsUrl)}
                  last
                />
              ) : (
                <Text style={styles.help}>The sheet is created on your first sync.</Text>
              )}
              <Button
                label={sheetsSyncing ? 'Syncing…' : 'Sync now'}
                icon="sync-outline"
                loading={sheetsSyncing}
                onPress={async () => {
                  try {
                    const msg = await syncGoogleSheets();
                    Alert.alert('Google Sheets', msg);
                  } catch (e) {
                    Alert.alert(
                      'Sync failed',
                      e instanceof Error ? e.message : 'Try signing in again'
                    );
                  }
                }}
              />
            </>
          ) : (
            <Text style={styles.help}>
              Use “Continue with Google” on the login screen to back everything up to Google Sheets.
              Local email accounts stay on this device only.
            </Text>
          )}
        </Card>

        <SectionLabel>AI calorie token</SectionLabel>
        <Card>
          <CardHeader title="OpenAI vision" icon="sparkles-outline" tone="violet" />
          <Text style={styles.help}>
            Paste your OpenAI API key. Meal photos are analyzed with GPT-4o-mini to estimate
            calories and nutrients. The key never leaves this device.
          </Text>
          <Field
            label="API token"
            value={tokenDraft}
            onChangeText={setTokenDraft}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            placeholder="sk-..."
            icon="key-outline"
          />
          <Button label="Save AI token" onPress={saveToken} icon="lock-closed-outline" />
        </Card>

        <SectionLabel>Reminders</SectionLabel>
        {reminders && (
          <Card>
            <CardHeader title="Alarms" icon="notifications-outline" tone="accent" />
            <ToggleRow
              icon="water-outline"
              label="Water reminders"
              hint={`Every ${reminders.waterIntervalHours}h during the day`}
              value={reminders.waterEnabled}
              onChange={(v) => setReminders({ ...reminders, waterEnabled: v })}
            />
            <Field
              label="Water interval (hours)"
              keyboardType="number-pad"
              value={String(reminders.waterIntervalHours)}
              onChangeText={(t) =>
                setReminders({ ...reminders, waterIntervalHours: Math.max(1, Number(t) || 1) })
              }
              icon="time-outline"
              suffix="h"
            />
            <ToggleRow
              icon="restaurant-outline"
              label="Meal nutrient reminders"
              hint="Nudge with your per-meal targets"
              value={reminders.mealRemindersEnabled}
              onChange={(v) => setReminders({ ...reminders, mealRemindersEnabled: v })}
            />
            <View style={styles.timeRow}>
              <Field
                label="Breakfast"
                value={reminders.breakfastTime}
                onChangeText={(t) => setReminders({ ...reminders, breakfastTime: t })}
                containerStyle={{ flex: 1 }}
                placeholder="08:00"
              />
              <Field
                label="Lunch"
                value={reminders.lunchTime}
                onChangeText={(t) => setReminders({ ...reminders, lunchTime: t })}
                containerStyle={{ flex: 1 }}
                placeholder="13:00"
              />
              <Field
                label="Dinner"
                value={reminders.dinnerTime}
                onChangeText={(t) => setReminders({ ...reminders, dinnerTime: t })}
                containerStyle={{ flex: 1 }}
                placeholder="19:30"
              />
            </View>
            <Button label="Save reminder schedule" onPress={saveReminders} />
          </Card>
        )}

        <SectionLabel>Health & goals</SectionLabel>
        <Card padded={false} style={styles.listCard}>
          <ListRow
            icon="flag-outline"
            title="Nutrient, BMI & water goals"
            subtitle="Daily targets, height, activity level"
            onPress={() => router.push('/goals')}
          />
          <ListRow
            icon="barbell-outline"
            title="Weight log"
            tone="water"
            onPress={() => router.push('/weight')}
          />
          <ListRow
            icon="water-outline"
            title="Water log"
            tone="water"
            onPress={() => router.push('/water')}
          />
          <ListRow
            icon="heart-outline"
            title="Favorite foods"
            tone="danger"
            onPress={() => router.push('/favorites')}
          />
          <ListRow
            icon="timer-outline"
            title="Fasting timer"
            tone="neutral"
            onPress={() => router.push('/fasting')}
          />
          <ListRow
            icon="moon-outline"
            title="Sleep log"
            tone="violet"
            onPress={() => router.push('/sleep')}
          />
          <ListRow
            icon="happy-outline"
            title="Mood & energy"
            tone="accent"
            onPress={() => router.push('/mood')}
            last
          />
        </Card>

        <View style={{ marginTop: spacing.md }}>
          <Button
            label={`Sync ${healthPlatformName()}`}
            variant="secondary"
            icon="fitness-outline"
            onPress={async () => {
              const msg = await syncHealth();
              Alert.alert('Synced', msg);
            }}
          />
        </View>

        <SectionLabel>Account</SectionLabel>
        <Button
          label="Log out"
          variant="danger"
          icon="log-out-outline"
          onPress={async () => {
            await logout();
            router.replace('/(auth)/login');
          }}
        />
        <Text style={styles.version}>VitalTrack · v1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function ToggleRow({
  icon,
  label,
  hint,
  value,
  onChange,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.switchRow}>
      <View style={styles.switchIcon}>
        <Ionicons name={icon} size={17} color={colors.brandMid} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.switchLabel}>{label}</Text>
        {!!hint && <Text style={styles.switchHint}>{hint}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.brandBright, false: colors.borderStrong }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: layout.tabBarSpace,
  },
  account: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 18,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '800', color: colors.brandMid },
  accountName: { fontSize: 16.5, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  accountEmail: { marginTop: 2, fontSize: 12.5, fontWeight: '600', color: colors.inkMuted },

  help: { ...type.body, fontSize: 13.5, lineHeight: 20, marginBottom: spacing.md },

  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  switchIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchLabel: { fontSize: 14.5, fontWeight: '700', color: colors.ink },
  switchHint: { marginTop: 1, fontSize: 11.5, fontWeight: '600', color: colors.inkSoft },
  timeRow: { flexDirection: 'row', gap: spacing.sm },

  listCard: { paddingHorizontal: spacing.lg, borderRadius: radius.xl },
  version: {
    marginTop: spacing.xl,
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.inkSoft,
  },
});
