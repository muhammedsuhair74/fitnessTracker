import type {
  DailySummary,
  Meal,
  NutrientTargets,
  SleepLog,
  WeeklyInsight,
} from '../types';
import { dateKey, lastNDateKeys } from '../utils/helpers';

export function calcBmi(weightKg?: number, heightCm?: number): number | null {
  if (!weightKg || !heightCm || heightCm <= 0) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

export function bmiLabel(bmi: number): string {
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Healthy';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
}

export function estimateTdee(input: {
  weightKg?: number;
  heightCm?: number;
  age?: number;
  sex?: 'male' | 'female' | 'other';
  activityLevel?: 'sedentary' | 'light' | 'moderate' | 'active';
}): number | null {
  const { weightKg, heightCm, age, sex, activityLevel } = input;
  if (!weightKg || !heightCm || !age) return null;
  const s = sex === 'female' ? -161 : 5;
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + s;
  const mult =
    activityLevel === 'active'
      ? 1.725
      : activityLevel === 'moderate'
        ? 1.55
        : activityLevel === 'light'
          ? 1.375
          : 1.2;
  return Math.round(bmr * mult);
}

export function loggingStreak(meals: Meal[], today = new Date()): number {
  const keys = new Set(meals.map((m) => m.dateKey));
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = dateKey(d);
    if (keys.has(key)) streak += 1;
    else break;
  }
  return streak;
}

export function buildWeeklyInsight(
  summaryForDate: (key: string) => DailySummary,
  targets: NutrientTargets,
  meals: Meal[],
  sleep: SleepLog[]
): WeeklyInsight {
  const keys = lastNDateKeys(7);
  const summaries = keys.map(summaryForDate);
  const avg = (arr: number[]) =>
    arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

  const calorieHitDays = summaries.filter(
    (s) => s.intake.calories > 0 && s.intake.calories <= targets.calories * 1.1
  ).length;
  const proteinHitDays = summaries.filter(
    (s) => s.intake.protein > 0 && s.intake.protein >= targets.protein * 0.9
  ).length;

  const sleepHours = keys.map((key) => {
    const entry = sleep
      .filter((s) => s.dateKey === key)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    return entry?.hours ?? 0;
  });

  const best = [...summaries]
    .filter((s) => s.intake.calories > 0)
    .sort(
      (a, b) =>
        Math.abs(a.intake.calories - targets.calories) -
        Math.abs(b.intake.calories - targets.calories)
    )[0];

  const streak = loggingStreak(meals);
  let tip = 'Log at least one meal daily to build your streak.';
  if (proteinHitDays < 3) {
    tip = 'Aim for more protein at breakfast and lunch this week.';
  } else if (avg(sleepHours.filter((h) => h > 0)) > 0 && avg(sleepHours.filter((h) => h > 0)) < 7) {
    tip = 'Sleep is under 7h on average — protect a consistent bedtime.';
  } else if (calorieHitDays >= 5) {
    tip = 'Strong calorie consistency this week. Keep the rhythm.';
  } else if (streak >= 3) {
    tip = `Nice ${streak}-day logging streak. Stay consistent.`;
  }

  return {
    avgCalories: avg(summaries.map((s) => s.intake.calories)),
    avgBurned: avg(summaries.map((s) => s.burned)),
    avgWater: avg(summaries.map((s) => s.waterMl)),
    avgSleep: avg(sleepHours.filter((h) => h > 0)),
    loggingStreak: streak,
    proteinHitDays,
    calorieHitDays,
    bestDayKey: best?.dateKey,
    tip,
  };
}

export function formatDailyShare(summary: DailySummary, name: string): string {
  return [
    `VitalTrack — ${summary.dateKey}`,
    `${name}'s day`,
    `Calories in: ${summary.intake.calories}`,
    `Burned: ${summary.burned}`,
    `Net: ${summary.net}`,
    `Protein ${summary.intake.protein}g · Carbs ${summary.intake.carbs}g · Fat ${summary.intake.fat}g`,
    `Water: ${summary.waterMl} ml`,
    summary.weightKg ? `Weight: ${summary.weightKg} kg` : null,
    summary.sleepHours ? `Sleep: ${summary.sleepHours} h` : null,
    `Meals logged: ${summary.meals.length}`,
  ]
    .filter(Boolean)
    .join('\n');
}
