import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, tones, type ToneName } from '../theme/colors';
import { radius, shadows, spacing, type } from '../theme/tokens';
import type { Meal, MealType, NutrientTargets } from '../types';
import { mealTypeLabel, percentOf } from '../utils/helpers';
import { MetricRow } from './ui';

const sourceMeta: Record<
  NonNullable<Meal['source']>,
  { label: string; icon: keyof typeof Ionicons.glyphMap; tone: ToneName }
> = {
  'ai-photo': { label: 'AI photo', icon: 'sparkles-outline', tone: 'violet' },
  barcode: { label: 'Barcode', icon: 'barcode-outline', tone: 'water' },
  search: { label: 'Search', icon: 'search-outline', tone: 'accent' },
  favorite: { label: 'Favorite', icon: 'heart-outline', tone: 'danger' },
  manual: { label: 'Manual', icon: 'create-outline', tone: 'brand' },
};

const mealTypeIcon: Record<MealType, keyof typeof Ionicons.glyphMap> = {
  breakfast: 'cafe-outline',
  lunch: 'restaurant-outline',
  dinner: 'moon-outline',
  snack: 'nutrition-outline',
};

export function MealCard({
  meal,
  onPress,
}: {
  meal: Meal;
  onPress?: () => void;
}) {
  const source = sourceMeta[meal.source ?? 'manual'] ?? sourceMeta.manual;
  const tone = tones[source.tone];

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.card, pressed && onPress && styles.pressed]}
    >
      <View style={[styles.thumb, { backgroundColor: tone.bg }]}>
        <Ionicons name={mealTypeIcon[meal.mealType]} size={20} color={tone.fg} />
      </View>

      <View style={{ flex: 1 }}>
        <View style={styles.topRow}>
          <Text style={styles.name} numberOfLines={1}>
            {meal.name}
          </Text>
          <Text style={styles.kcal}>
            {meal.nutrients.calories}
            <Text style={styles.kcalUnit}> kcal</Text>
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.meta}>{mealTypeLabel(meal.mealType)}</Text>
          <View style={styles.dot} />
          <Ionicons name={source.icon} size={11} color={colors.inkSoft} />
          <Text style={styles.meta}>{source.label}</Text>
        </View>

        <View style={styles.macroRow}>
          <MacroChip label="P" value={meal.nutrients.protein} color={colors.brandMid} />
          <MacroChip label="C" value={meal.nutrients.carbs} color={colors.accent} />
          <MacroChip label="F" value={meal.nutrients.fat} color={colors.water} />
          <MacroChip label="Fiber" value={meal.nutrients.fiber} color={colors.violet} />
        </View>
      </View>
    </Pressable>
  );
}

function MacroChip({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.macroChip}>
      <View style={[styles.macroDot, { backgroundColor: color }]} />
      <Text style={styles.macroText}>
        {label} {Math.round(value)}g
      </Text>
    </View>
  );
}

export function NutrientGuide({
  mealType,
  targets,
  current,
}: {
  mealType: MealType;
  targets: NutrientTargets;
  current: NutrientTargets;
}) {
  const rows: Array<{ key: keyof NutrientTargets; label: string; unit: string; color: string }> = [
    { key: 'calories', label: 'Calories', unit: 'kcal', color: colors.brandMid },
    { key: 'protein', label: 'Protein', unit: 'g', color: colors.brandBright },
    { key: 'carbs', label: 'Carbs', unit: 'g', color: colors.accent },
    { key: 'fat', label: 'Fat', unit: 'g', color: colors.water },
    { key: 'fiber', label: 'Fiber', unit: 'g', color: colors.violet },
  ];
  const overall = percentOf(current.calories, targets.calories);

  return (
    <View style={styles.guide}>
      <View style={styles.guideHead}>
        <View style={styles.guideIcon}>
          <Ionicons name={mealTypeIcon[mealType]} size={16} color={colors.brandMid} />
        </View>
        <Text style={[type.heading, { flex: 1, fontSize: 16 }]}>
          {mealTypeLabel(mealType)} targets
        </Text>
        <Text style={styles.guidePct}>{overall}%</Text>
      </View>
      {rows.map((row) => (
        <MetricRow
          key={row.key}
          label={row.label}
          value={current[row.key]}
          goal={targets[row.key]}
          unit={row.unit}
          color={row.color}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.bgElevated,
    borderRadius: radius.lg,
    padding: spacing.md + 2,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md - 2,
    ...shadows.sm,
  },
  pressed: { opacity: 0.86, transform: [{ scale: 0.985 }] },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  name: { flex: 1, fontSize: 15.5, fontWeight: '800', color: colors.ink, letterSpacing: -0.2 },
  kcal: { fontSize: 15, fontWeight: '800', color: colors.brandMid, ...type.numeric },
  kcalUnit: { fontSize: 11, fontWeight: '700', color: colors.inkSoft },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  meta: { fontSize: 11.5, fontWeight: '600', color: colors.inkSoft },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.inkSoft },
  macroRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm + 2 },
  macroChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  macroDot: { width: 6, height: 6, borderRadius: 3 },
  macroText: { fontSize: 11.5, fontWeight: '700', color: colors.inkMuted, ...type.numeric },

  guide: {
    backgroundColor: colors.bgElevated,
    borderRadius: radius.xl,
    padding: spacing.lg + 2,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  guideHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  guideIcon: {
    width: 30,
    height: 30,
    borderRadius: 11,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guidePct: { fontSize: 13, fontWeight: '800', color: colors.brandMid, ...type.numeric },
});
