import React, { useMemo } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ProgressBar,
  SectionLabel,
  StatPill,
  Subtitle,
  Title,
} from '../../src/components/ui';
import { useApp } from '../../src/context/AppContext';
import { buildWeeklyInsight, formatDailyShare } from '../../src/services/insights';
import { colors, gradients, tones, type ToneName } from '../../src/theme/colors';
import { layout, radius, shadows, spacing, type } from '../../src/theme/tokens';
import { formatDuration, moodLabel } from '../../src/utils/helpers';

export default function WellnessScreen() {
  const { profile, session, todaySummary, meals, sleep, fasting, summaryForDate } = useApp();

  const insight = useMemo(() => {
    if (!profile) return null;
    return buildWeeklyInsight(summaryForDate, profile.dailyTargets, meals, sleep);
  }, [meals, profile, sleep, summaryForDate]);

  const fastingElapsed = fasting?.active ? Date.now() - new Date(fasting.startedAt).getTime() : 0;
  const fastingGoalMs = (fasting?.goalHours ?? profile?.fastingGoalHours ?? 16) * 3600_000;

  const shareToday = async () => {
    const text = formatDailyShare(todaySummary, session?.name || 'Me');
    try {
      await Share.share({ message: text });
    } catch {
      await Clipboard.setStringAsync(text);
      Alert.alert('Copied', 'Daily summary copied to clipboard.');
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Title>Wellness</Title>
        <Subtitle>Fasting, recovery, mood, and weekly coaching.</Subtitle>

        {insight && (
          <Card style={{ marginTop: spacing.xl }}>
            <CardHeader title="Weekly insight" icon="sparkles-outline" tone="violet" />
            <View style={styles.statsRow}>
              <StatPill label="Streak" value={`${insight.loggingStreak}`} unit="d" />
              <View style={{ width: spacing.sm }} />
              <StatPill label="Avg kcal" value={`${insight.avgCalories}`} tone="accent" />
              <View style={{ width: spacing.sm }} />
              <StatPill
                label="Sleep"
                value={insight.avgSleep ? `${insight.avgSleep}` : '—'}
                unit="h"
                tone="water"
              />
            </View>
            <Text style={styles.tip}>{insight.tip}</Text>
            <View style={styles.badgeRow}>
              <Badge label={`Protein ${insight.proteinHitDays}/7`} tone="brand" />
              <Badge label={`Calories ${insight.calorieHitDays}/7`} tone="accent" />
            </View>
          </Card>
        )}

        <Card
          style={{ marginTop: spacing.md }}
          onPress={() => router.push('/fasting')}
        >
          <CardHeader
            title={fasting?.active ? 'Fasting in progress' : 'Fasting timer'}
            icon="timer-outline"
            tone={fasting?.active ? 'brand' : 'neutral'}
            meta={fasting?.active ? formatDuration(fastingElapsed) : 'Not started'}
            onPress={() => router.push('/fasting')}
          />
          <ProgressBar
            value={fasting?.active ? fastingElapsed : 0}
            max={fastingGoalMs}
            gradientColors={gradients.brandSoft}
            height={10}
          />
          <Text style={styles.cardNote}>
            {fasting?.active
              ? `Goal ${fasting.goalHours}h · ${Math.max(
                  0,
                  Math.round((fastingGoalMs - fastingElapsed) / 3600_000)
                )}h remaining`
              : `Tap to start a ${profile?.fastingGoalHours ?? 16}h window.`}
          </Text>
        </Card>

        <SectionLabel>Check in</SectionLabel>
        <View style={styles.grid}>
          <Tile
            icon="moon-outline"
            label="Sleep"
            tone="violet"
            detail={todaySummary.sleepHours ? `${todaySummary.sleepHours}h last night` : 'Not logged'}
            onPress={() => router.push('/sleep')}
          />
          <Tile
            icon="happy-outline"
            label="Mood"
            tone="accent"
            detail={todaySummary.mood ? moodLabel(todaySummary.mood) : 'Not logged'}
            onPress={() => router.push('/mood')}
          />
          <Tile
            icon="water-outline"
            label="Water"
            tone="water"
            detail={`${todaySummary.waterMl} ml today`}
            onPress={() => router.push('/water')}
          />
          <Tile
            icon="barbell-outline"
            label="Weight"
            tone="brand"
            detail={todaySummary.weightKg ? `${todaySummary.weightKg} kg` : 'Not logged'}
            onPress={() => router.push('/weight')}
          />
        </View>

        <SectionLabel>Faster logging</SectionLabel>
        <View style={styles.grid}>
          <Tile
            icon="barcode-outline"
            label="Barcode"
            tone="water"
            detail="Scan a package"
            onPress={() => router.push('/barcode')}
          />
          <Tile
            icon="search-outline"
            label="Food search"
            tone="accent"
            detail="Open Food Facts"
            onPress={() => router.push('/food-search')}
          />
          <Tile
            icon="heart-outline"
            label="Favorites"
            tone="danger"
            detail="One-tap meals"
            onPress={() => router.push('/favorites')}
          />
          <Tile
            icon="flag-outline"
            label="Goals"
            tone="brand"
            detail="Targets & BMI"
            onPress={() => router.push('/goals')}
          />
        </View>

        <View style={{ marginTop: spacing.xl }}>
          <Button
            label="Share today's summary"
            icon="share-outline"
            onPress={shareToday}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Tile({
  icon,
  label,
  detail,
  tone = 'brand',
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  detail?: string;
  tone?: ToneName;
  onPress: () => void;
}) {
  const t = tones[tone];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={detail}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View style={[styles.tileIcon, { backgroundColor: t.bg }]}>
        <Ionicons name={icon} size={19} color={t.fg} />
      </View>
      <Text style={styles.tileLabel}>{label}</Text>
      {!!detail && (
        <Text style={styles.tileDetail} numberOfLines={1}>
          {detail}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: layout.tabBarSpace,
  },
  pressed: { opacity: 0.86, transform: [{ scale: 0.985 }] },
  statsRow: { flexDirection: 'row' },
  tip: {
    marginTop: spacing.lg,
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '600',
    color: colors.ink,
  },
  badgeRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  cardNote: { marginTop: spacing.md, ...type.caption, color: colors.inkMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md - 2 },
  tile: {
    width: '48%',
    backgroundColor: colors.bgElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg - 2,
    gap: spacing.sm,
    ...shadows.sm,
  },
  tileIcon: {
    width: 36,
    height: 36,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: { fontSize: 14.5, fontWeight: '800', color: colors.ink, letterSpacing: -0.2 },
  tileDetail: { fontSize: 11.5, fontWeight: '600', color: colors.inkMuted },
});
