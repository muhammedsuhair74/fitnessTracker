import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  ScreenHeader,
  SectionLabel,
} from '../src/components/ui';
import { useApp } from '../src/context/AppContext';
import { bmiLabel, calcBmi, estimateTdee } from '../src/services/insights';
import { colors } from '../src/theme/colors';
import { radius, spacing, type } from '../src/theme/tokens';
import type { MealType, NutrientTargets } from '../src/types';
import { mealTypeLabel } from '../src/utils/helpers';

const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export default function GoalsScreen() {
  const { profile, updateProfile, weights } = useApp();
  const [daily, setDaily] = useState<NutrientTargets | null>(null);
  const [mealTargets, setMealTargets] = useState<Record<MealType, NutrientTargets> | null>(null);
  const [waterGoal, setWaterGoal] = useState('2500');
  const [goalWeight, setGoalWeight] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [age, setAge] = useState('');
  const [stepGoal, setStepGoal] = useState('8000');
  const [fastingGoal, setFastingGoal] = useState('16');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDaily(profile.dailyTargets);
    setMealTargets(profile.mealTargets);
    setWaterGoal(String(profile.waterGoalMl));
    setGoalWeight(profile.goalWeightKg ? String(profile.goalWeightKg) : '');
    setHeightCm(profile.heightCm ? String(profile.heightCm) : '');
    setAge(profile.age ? String(profile.age) : '');
    setStepGoal(String(profile.stepGoal || 8000));
    setFastingGoal(String(profile.fastingGoalHours || 16));
  }, [profile]);

  const latestWeight = useMemo(
    () => [...weights].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.kg,
    [weights]
  );

  const bmi = calcBmi(latestWeight, Number(heightCm) || profile?.heightCm);
  const tdee = estimateTdee({
    weightKg: latestWeight,
    heightCm: Number(heightCm) || profile?.heightCm,
    age: Number(age) || profile?.age,
    sex: profile?.sex,
    activityLevel: profile?.activityLevel || 'moderate',
  });

  const save = async () => {
    if (!daily || !mealTargets) return;
    setSaving(true);
    try {
      await updateProfile({
        dailyTargets: daily,
        mealTargets,
        waterGoalMl: Number(waterGoal) || 2500,
        goalWeightKg: goalWeight ? Number(goalWeight) : undefined,
        heightCm: heightCm ? Number(heightCm) : undefined,
        age: age ? Number(age) : undefined,
        stepGoal: Number(stepGoal) || 8000,
        fastingGoalHours: Number(fastingGoal) || 16,
      });
      Alert.alert('Saved', 'Goals and body metrics updated.');
      router.back();
    } finally {
      setSaving(false);
    }
  };

  if (!daily || !mealTargets) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={{ padding: spacing.xl, color: colors.inkMuted }}>Loading…</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ScreenHeader
            title="Goals"
            subtitle="Body metrics, daily totals, and per-meal nutrient targets."
          />

          <Card variant="tinted" tone="brand">
            <CardHeader title="Body snapshot" icon="body-outline" />
            <View style={styles.snapRow}>
              <View style={styles.snapBox}>
                <Text style={styles.snapValue}>{bmi ? bmi : '—'}</Text>
                <Text style={styles.snapLabel}>BMI</Text>
                {!!bmi && <Badge label={bmiLabel(bmi)} tone="brand" />}
              </View>
              <View style={styles.snapBox}>
                <Text style={styles.snapValue}>{tdee ? tdee : '—'}</Text>
                <Text style={styles.snapLabel}>Est. TDEE kcal</Text>
                {!tdee && <Text style={styles.snapHint}>add age, height, weight</Text>}
              </View>
            </View>
            {!!tdee && (
              <Button
                label="Use TDEE as calorie goal"
                variant="secondary"
                size="sm"
                icon="download-outline"
                onPress={() => setDaily({ ...daily, calories: tdee })}
              />
            )}
          </Card>

          <SectionLabel>Body metrics</SectionLabel>
          <Card>
            <View style={styles.pairRow}>
              <Field
                label="Height"
                keyboardType="number-pad"
                value={heightCm}
                onChangeText={setHeightCm}
                suffix="cm"
                containerStyle={{ flex: 1 }}
              />
              <Field
                label="Age"
                keyboardType="number-pad"
                value={age}
                onChangeText={setAge}
                suffix="yrs"
                containerStyle={{ flex: 1 }}
              />
            </View>
            <View style={styles.pairRow}>
              <Field
                label="Goal weight"
                keyboardType="decimal-pad"
                value={goalWeight}
                onChangeText={setGoalWeight}
                placeholder="Optional"
                suffix="kg"
                containerStyle={{ flex: 1 }}
              />
              <Field
                label="Step goal"
                keyboardType="number-pad"
                value={stepGoal}
                onChangeText={setStepGoal}
                containerStyle={{ flex: 1 }}
              />
            </View>
            <Field
              label="Default fasting window"
              keyboardType="number-pad"
              value={fastingGoal}
              onChangeText={setFastingGoal}
              icon="timer-outline"
              suffix="hours"
            />
          </Card>

          <SectionLabel>Daily targets</SectionLabel>
          <Card>
            <NutrientFields value={daily} onChange={setDaily} />
            <Field
              label="Daily water goal"
              keyboardType="number-pad"
              value={waterGoal}
              onChangeText={setWaterGoal}
              icon="water-outline"
              suffix="ml"
            />
          </Card>

          <SectionLabel>Per-meal targets</SectionLabel>
          {MEALS.map((meal) => (
            <Card key={meal} style={{ marginBottom: spacing.md }}>
              <View style={styles.mealHead}>
                <View style={styles.mealIcon}>
                  <Ionicons name="restaurant-outline" size={15} color={colors.brandMid} />
                </View>
                <Text style={styles.mealTitle}>{mealTypeLabel(meal)}</Text>
                <Text style={styles.mealKcal}>{mealTargets[meal].calories} kcal</Text>
              </View>
              <NutrientFields
                value={mealTargets[meal]}
                onChange={(next) => setMealTargets({ ...mealTargets, [meal]: next })}
              />
            </Card>
          ))}

          <Button label="Save goals" onPress={save} loading={saving} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function NutrientFields({
  value,
  onChange,
}: {
  value: NutrientTargets;
  onChange: (v: NutrientTargets) => void;
}) {
  return (
    <View>
      <Field
        label="Calories"
        keyboardType="number-pad"
        value={String(value.calories)}
        onChangeText={(t) => onChange({ ...value, calories: Number(t) || 0 })}
        suffix="kcal"
      />
      <View style={styles.pairRow}>
        <Field
          label="Protein"
          keyboardType="number-pad"
          value={String(value.protein)}
          onChangeText={(t) => onChange({ ...value, protein: Number(t) || 0 })}
          suffix="g"
          containerStyle={{ flex: 1 }}
        />
        <Field
          label="Carbs"
          keyboardType="number-pad"
          value={String(value.carbs)}
          onChangeText={(t) => onChange({ ...value, carbs: Number(t) || 0 })}
          suffix="g"
          containerStyle={{ flex: 1 }}
        />
      </View>
      <View style={styles.pairRow}>
        <Field
          label="Fat"
          keyboardType="number-pad"
          value={String(value.fat)}
          onChangeText={(t) => onChange({ ...value, fat: Number(t) || 0 })}
          suffix="g"
          containerStyle={{ flex: 1 }}
        />
        <Field
          label="Fiber"
          keyboardType="number-pad"
          value={String(value.fiber)}
          onChangeText={(t) => onChange({ ...value, fiber: Number(t) || 0 })}
          suffix="g"
          containerStyle={{ flex: 1 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },

  snapRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
  snapBox: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 3,
    backgroundColor: colors.bgElevated,
    borderRadius: radius.lg,
    padding: spacing.md + 2,
  },
  snapValue: { fontSize: 24, fontWeight: '800', color: colors.ink, ...type.numeric },
  snapLabel: { fontSize: 11, fontWeight: '800', color: colors.inkSoft, letterSpacing: 0.4 },
  snapHint: { fontSize: 10.5, fontWeight: '600', color: colors.inkSoft },

  pairRow: { flexDirection: 'row', gap: spacing.md },
  mealHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  mealIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealTitle: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.ink },
  mealKcal: { fontSize: 12.5, fontWeight: '800', color: colors.brandMid, ...type.numeric },
});
