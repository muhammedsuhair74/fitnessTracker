import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MealCard, NutrientGuide } from '../../src/components/MealCard';
import {
  ActionTile,
  Chip,
  EmptyState,
  SectionLabel,
  Subtitle,
  Title,
} from '../../src/components/ui';
import { useApp } from '../../src/context/AppContext';
import { colors } from '../../src/theme/colors';
import { layout, spacing, type } from '../../src/theme/tokens';
import type { MealType } from '../../src/types';
import { dateKey, emptyNutrients, mealTypeLabel } from '../../src/utils/helpers';

const TYPES: Array<MealType | 'all'> = ['all', 'breakfast', 'lunch', 'dinner', 'snack'];

export default function MealsScreen() {
  const { meals, profile, todaySummary } = useApp();
  const [filter, setFilter] = useState<MealType | 'all'>('all');
  const today = dateKey();

  const filtered = useMemo(() => {
    return meals
      .filter((m) => m.dateKey === today)
      .filter((m) => (filter === 'all' ? true : m.mealType === filter))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [filter, meals, today]);

  const guideType: MealType = filter === 'all' ? 'lunch' : filter;
  const current = todaySummary.meals
    .filter((m) => m.mealType === guideType)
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

  const totalKcal = filtered.reduce((sum, m) => sum + m.nutrients.calories, 0);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headRow}>
          <View style={{ flex: 1 }}>
            <Title>Meals</Title>
            <Subtitle>Today&apos;s menu with per-meal nutrient guidance.</Subtitle>
          </View>
          <View style={styles.totalBox}>
            <Text style={styles.totalValue}>{totalKcal}</Text>
            <Text style={styles.totalLabel}>kcal</Text>
          </View>
        </View>

        <View style={styles.tiles}>
          <ActionTile
            icon="camera-outline"
            label="Photo meal"
            tone="violet"
            onPress={() => router.push({ pathname: '/add-meal', params: { mode: 'photo' } })}
          />
          <ActionTile
            icon="barcode-outline"
            label="Barcode"
            tone="water"
            onPress={() => router.push('/barcode')}
          />
          <ActionTile
            icon="search-outline"
            label="Search"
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
            icon="create-outline"
            label="Manual entry"
            tone="brand"
            onPress={() => router.push({ pathname: '/add-meal', params: { mode: 'manual' } })}
          />
          <ActionTile
            icon="flag-outline"
            label="Meal goals"
            tone="neutral"
            onPress={() => router.push('/goals')}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          style={{ marginHorizontal: -spacing.xl }}
        >
          {TYPES.map((t) => (
            <Chip
              key={t}
              label={t === 'all' ? 'All meals' : mealTypeLabel(t)}
              selected={filter === t}
              onPress={() => setFilter(t)}
            />
          ))}
        </ScrollView>

        {profile && (
          <NutrientGuide
            mealType={guideType}
            targets={profile.mealTargets[guideType]}
            current={current}
          />
        )}

        <SectionLabel>{filter === 'all' ? 'All logged today' : mealTypeLabel(filter)}</SectionLabel>
        {filtered.length === 0 ? (
          <EmptyState
            icon="fast-food-outline"
            title="No meals in this filter"
            message="Log something for this slot and it will show up here instantly."
            action={{
              label: 'Add meal',
              onPress: () => router.push({ pathname: '/add-meal', params: { mode: 'manual' } }),
            }}
          />
        ) : (
          filtered.map((meal) => <MealCard key={meal.id} meal={meal} />)
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingBottom: layout.tabBarSpace, paddingTop: spacing.sm },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  totalBox: {
    alignItems: 'center',
    backgroundColor: colors.brandSoft,
    borderRadius: 18,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    minWidth: 72,
  },
  totalValue: { fontSize: 20, fontWeight: '800', color: colors.brandMid, ...type.numeric },
  totalLabel: { fontSize: 10.5, fontWeight: '800', color: colors.brandMid, letterSpacing: 0.4 },
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md - 2,
    marginTop: spacing.xl,
  },
  chips: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
  },
});
