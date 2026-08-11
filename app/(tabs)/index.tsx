import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { MealCard, NutrientGuide } from '../../src/components/MealCard';
import {
  ActionTile,
  Card,
  CardHeader,
  EmptyState,
  GradientCard,
  MetricRow,
  ProgressBar,
  Ring,
  SectionLabel,
} from '../../src/components/ui';
import { useApp } from '../../src/context/AppContext';
import { colors, gradients } from '../../src/theme/colors';
import { layout, radius, shadows, spacing, type } from '../../src/theme/tokens';
import { emptyNutrients, formatDisplayDate, percentOf } from '../../src/utils/helpers';
import type { MealType } from '../../src/types';

export default function TodayScreen() {
  const { session, profile, todaySummary, addWater } = useApp();
  const targets = profile?.dailyTargets;
  const waterGoal = profile?.waterGoalMl ?? 2500;
  const calorieGoal = targets?.calories ?? 2000;
  const remaining = Math.max(0, calorieGoal - todaySummary.intake.calories);
  const initials = (session?.name || 'You')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const mealOrder: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
  const selectedType =
    mealOrder.find((type) => todaySummary.meals.some((m) => m.mealType === type)) ?? 'breakfast';
  const mealCurrent = todaySummary.meals
    .filter((m) => m.mealType === selectedType)
    .reduce(
      (acc, m) => ({
        calories: acc.calories + m.nutrients.calories,
        protein: acc.protein + m.nutrients.protein,
        carbs: acc.carbs + m.nutrients.carbs,
        fat: acc.fat + m.nutrients.fat,
        fiber: acc.fiber + m.nutrients.fiber,
      }),
      emptyNutrients()
    );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <View style={styles.greetRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View>
              <Text style={styles.hello}>{greeting()}</Text>
              <Text style={styles.name}>{session?.name?.split(' ')[0] || 'there'}</Text>
            </View>
          </View>
          <Pressable
            onPress={() => router.push('/(tabs)/settings')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Open settings"
            style={({ pressed }) => [styles.topIcon, pressed && styles.pressed]}
          >
            <Ionicons name="options-outline" size={20} color={colors.ink} />
          </Pressable>
        </View>

        <GradientCard style={{ marginTop: spacing.lg }}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroLabel}>{formatDisplayDate(todaySummary.dateKey)}</Text>
              <Text style={styles.heroValue}>{remaining}</Text>
              <Text style={styles.heroCaption}>kcal left of {calorieGoal}</Text>
            </View>
            <Ring value={todaySummary.intake.calories} max={calorieGoal} size={116} thickness={11}>
              <Text style={styles.ringPct}>
                {percentOf(todaySummary.intake.calories, calorieGoal)}%
              </Text>
              <Text style={styles.ringHint}>eaten</Text>
            </Ring>
          </View>

          <View style={styles.heroStats}>
            <HeroStat icon="restaurant-outline" label="Taken" value={todaySummary.intake.calories} />
            <View style={styles.heroSep} />
            <HeroStat icon="flame-outline" label="Burned" value={todaySummary.burned} />
            <View style={styles.heroSep} />
            <HeroStat icon="swap-vertical-outline" label="Net" value={todaySummary.net} />
          </View>
        </GradientCard>

        {targets && (
          <Card style={{ marginTop: spacing.md }}>
            <CardHeader
              title="Macros"
              icon="pie-chart-outline"
              meta={`${todaySummary.intake.calories} / ${targets.calories} kcal`}
            />
            <MetricRow
              label="Protein"
              value={todaySummary.intake.protein}
              goal={targets.protein}
              unit="g"
              color={colors.brandBright}
            />
            <MetricRow
              label="Carbs"
              value={todaySummary.intake.carbs}
              goal={targets.carbs}
              unit="g"
              color={colors.accent}
            />
            <MetricRow
              label="Fat"
              value={todaySummary.intake.fat}
              goal={targets.fat}
              unit="g"
              color={colors.water}
            />
            <MetricRow
              label="Fiber"
              value={todaySummary.intake.fiber}
              goal={targets.fiber}
              unit="g"
              color={colors.violet}
            />
          </Card>
        )}

        <Card style={{ marginTop: spacing.md }}>
          <CardHeader
            title="Water"
            icon="water-outline"
            tone="water"
            meta={`${todaySummary.waterMl} / ${waterGoal} ml`}
          />
          <ProgressBar
            value={todaySummary.waterMl}
            max={waterGoal}
            gradientColors={gradients.water}
            height={12}
          />
          <View style={styles.waterRow}>
            <QuickAdd label="+250" onPress={() => addWater(250)} />
            <QuickAdd label="+500" onPress={() => addWater(500)} />
            <Pressable
              onPress={() => router.push('/water')}
              accessibilityRole="button"
              accessibilityLabel="Log water and set reminders"
              style={({ pressed }) => [styles.waterMore, pressed && styles.pressed]}
            >
              <Text style={styles.waterMoreText}>Log & remind</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.water} />
            </Pressable>
          </View>
        </Card>

        {profile && (
          <View style={{ marginTop: spacing.md }}>
            <NutrientGuide
              mealType={selectedType}
              targets={profile.mealTargets[selectedType]}
              current={mealCurrent}
            />
          </View>
        )}

        <SectionLabel>Quick add</SectionLabel>
        <View style={styles.tiles}>
          <ActionTile
            icon="camera-outline"
            label="Photo meal"
            tone="violet"
            onPress={() => router.push({ pathname: '/add-meal', params: { mode: 'photo' } })}
          />
          <ActionTile
            icon="barcode-outline"
            label="Scan barcode"
            tone="water"
            onPress={() => router.push('/barcode')}
          />
          <ActionTile
            icon="search-outline"
            label="Search food"
            tone="accent"
            onPress={() => router.push('/food-search')}
          />
          <ActionTile
            icon="heart-outline"
            label="Favorites"
            tone="danger"
            onPress={() => router.push('/favorites')}
          />
          <ActionTile
            icon="barbell-outline"
            label="Weight"
            tone="brand"
            onPress={() => router.push('/weight')}
          />
          <ActionTile
            icon="timer-outline"
            label="Fasting"
            tone="neutral"
            onPress={() => router.push('/fasting')}
          />
        </View>

        <SectionLabel
          action={
            todaySummary.meals.length > 0
              ? { label: 'See all', onPress: () => router.push('/(tabs)/meals') }
              : undefined
          }
        >
          Recent meals
        </SectionLabel>
        {todaySummary.meals.length === 0 ? (
          <EmptyState
            icon="restaurant-outline"
            title="Nothing logged yet"
            message="Snap a photo, scan a barcode, or add a meal by hand to start today's log."
            action={{
              label: 'Add a meal',
              onPress: () => router.push({ pathname: '/add-meal', params: { mode: 'manual' } }),
            }}
          />
        ) : (
          todaySummary.meals.slice(0, 4).map((meal) => <MealCard key={meal.id} meal={meal} />)
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

function HeroStat({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: number;
}) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Ionicons name={icon} size={15} color="rgba(255,255,255,0.75)" />
      <Text style={styles.heroStatValue}>{value}</Text>
      <Text style={styles.heroStatLabel}>{label}</Text>
    </View>
  );
}

function QuickAdd({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Add ${label.replace('+', '')} ml of water`}
      style={({ pressed }) => [styles.quickAdd, pressed && styles.pressed]}
    >
      <Text style={styles.quickAddText}>{label} ml</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingBottom: layout.tabBarSpace },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },

  topBar: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  greetRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '800', color: colors.brandMid },
  hello: { fontSize: 12.5, fontWeight: '600', color: colors.inkSoft },
  name: { fontSize: 19, fontWeight: '800', color: colors.ink, letterSpacing: -0.4 },
  topIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },

  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.72)',
    letterSpacing: 0.3,
  },
  heroValue: {
    marginTop: 6,
    fontSize: 44,
    lineHeight: 48,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1.5,
    ...type.numeric,
  },
  heroCaption: { marginTop: 2, fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.78)' },
  ringPct: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', ...type.numeric },
  ringHint: { fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.7)' },

  heroStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.18)',
  },
  heroSep: { width: 1, height: 30, backgroundColor: 'rgba(255,255,255,0.16)' },
  heroStatValue: {
    marginTop: 4,
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    ...type.numeric,
  },
  heroStatLabel: { fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.7)' },

  waterRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  quickAdd: {
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.waterSoft,
  },
  quickAddText: { fontSize: 12.5, fontWeight: '800', color: colors.water },
  waterMore: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 2 },
  waterMoreText: { fontSize: 12.5, fontWeight: '800', color: colors.water },

  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md - 2 },
});
