import {
  bmiLabel,
  buildWeeklyInsight,
  calcBmi,
  estimateTdee,
  formatDailyShare,
  loggingStreak,
} from '../../src/services/insights';
import { dateKey, defaultDailyTargets, lastNDateKeys } from '../../src/utils/helpers';
import { makeMeal, makeSleep, summaryFrom, TODAY } from '../test-utils';

describe('calcBmi', () => {
  it('computes BMI to one decimal', () => {
    expect(calcBmi(70, 175)).toBe(22.9);
  });

  it('returns null for missing or invalid inputs', () => {
    expect(calcBmi(undefined, 175)).toBeNull();
    expect(calcBmi(70, undefined)).toBeNull();
    expect(calcBmi(70, 0)).toBeNull();
    expect(calcBmi(70, -175)).toBeNull();
  });

  it('labels every BMI band', () => {
    expect(bmiLabel(17)).toBe('Underweight');
    expect(bmiLabel(22)).toBe('Healthy');
    expect(bmiLabel(27)).toBe('Overweight');
    expect(bmiLabel(33)).toBe('Obese');
    expect(bmiLabel(18.5)).toBe('Healthy');
    expect(bmiLabel(25)).toBe('Overweight');
  });
});

describe('estimateTdee', () => {
  it('uses Mifflin-St Jeor with an activity multiplier', () => {
    // BMR = 10*80 + 6.25*180 - 5*30 + 5 = 1780; * 1.55 = 2759
    expect(
      estimateTdee({
        weightKg: 80,
        heightCm: 180,
        age: 30,
        sex: 'male',
        activityLevel: 'moderate',
      })
    ).toBe(2759);
  });

  it('applies the female offset', () => {
    const male = estimateTdee({ weightKg: 70, heightCm: 170, age: 30, sex: 'male' });
    const female = estimateTdee({ weightKg: 70, heightCm: 170, age: 30, sex: 'female' });
    expect(male!).toBeGreaterThan(female!);
  });

  it('defaults to the sedentary multiplier', () => {
    const sedentary = estimateTdee({ weightKg: 70, heightCm: 170, age: 30 });
    const active = estimateTdee({
      weightKg: 70,
      heightCm: 170,
      age: 30,
      activityLevel: 'active',
    });
    expect(active!).toBeGreaterThan(sedentary!);
  });

  it('returns null without weight, height, and age', () => {
    expect(estimateTdee({ weightKg: 70, heightCm: 170 })).toBeNull();
    expect(estimateTdee({})).toBeNull();
  });
});

describe('loggingStreak', () => {
  const today = new Date(2026, 7, 11);
  const keyFor = (daysAgo: number) => {
    const d = new Date(today);
    d.setDate(today.getDate() - daysAgo);
    return dateKey(d);
  };

  it('counts consecutive days ending today', () => {
    const meals = [0, 1, 2].map((n) => makeMeal({ id: `m${n}`, dateKey: keyFor(n) }));
    expect(loggingStreak(meals, today)).toBe(3);
  });

  it('is zero when today has no meals', () => {
    const meals = [1, 2].map((n) => makeMeal({ id: `m${n}`, dateKey: keyFor(n) }));
    expect(loggingStreak(meals, today)).toBe(0);
  });

  it('stops at the first gap', () => {
    const meals = [0, 2, 3].map((n) => makeMeal({ id: `m${n}`, dateKey: keyFor(n) }));
    expect(loggingStreak(meals, today)).toBe(1);
  });

  it('handles an empty log', () => {
    expect(loggingStreak([], today)).toBe(0);
  });
});

describe('buildWeeklyInsight', () => {
  const targets = defaultDailyTargets();

  function insightFor(meals = [] as ReturnType<typeof makeMeal>[], sleep = [] as ReturnType<typeof makeSleep>[]) {
    return buildWeeklyInsight(
      (key) => summaryFrom(key, { meals, sleep }),
      targets,
      meals,
      sleep
    );
  }

  it('averages a quiet week to zero and nudges the user to log', () => {
    const insight = insightFor();
    expect(insight.avgCalories).toBe(0);
    expect(insight.avgSleep).toBe(0);
    expect(insight.loggingStreak).toBe(0);
    expect(insight.calorieHitDays).toBe(0);
    expect(insight.bestDayKey).toBeUndefined();
    expect(typeof insight.tip).toBe('string');
  });

  it('averages calories across all seven days, not just logged ones', () => {
    const meals = [makeMeal({ nutrients: { calories: 700, protein: 50, carbs: 60, fat: 20, fiber: 8 } })];
    const insight = insightFor(meals);
    expect(insight.avgCalories).toBe(100); // 700 / 7 days
  });

  it('averages sleep over nights that were actually logged', () => {
    const keys = lastNDateKeys(7);
    const sleep = [
      makeSleep({ id: 's1', dateKey: keys[6], hours: 8, createdAt: `${keys[6]}T07:00:00.000Z` }),
      makeSleep({ id: 's2', dateKey: keys[5], hours: 6, createdAt: `${keys[5]}T07:00:00.000Z` }),
    ];
    expect(insightFor([], sleep).avgSleep).toBe(7);
  });

  it('counts a calorie hit only when intake is within 110% of target', () => {
    const onTarget = makeMeal({
      nutrients: { calories: targets.calories, protein: 130, carbs: 0, fat: 0, fiber: 0 },
    });
    expect(insightFor([onTarget]).calorieHitDays).toBe(1);

    const wayOver = makeMeal({
      nutrients: { calories: targets.calories * 2, protein: 130, carbs: 0, fat: 0, fiber: 0 },
    });
    expect(insightFor([wayOver]).calorieHitDays).toBe(0);
  });

  it('only counts protein hits on days with protein logged', () => {
    // Regression: days with zero intake must never count as protein hits.
    const insight = buildWeeklyInsight(
      (key) => summaryFrom(key, {}),
      { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
      [],
      []
    );
    expect(insight.proteinHitDays).toBe(0);
  });

  it('picks the day closest to the calorie target as the best day', () => {
    const keys = lastNDateKeys(7);
    const meals = [
      makeMeal({
        id: 'far',
        dateKey: keys[0],
        createdAt: `${keys[0]}T12:00:00.000Z`,
        nutrients: { calories: 800, protein: 20, carbs: 0, fat: 0, fiber: 0 },
      }),
      makeMeal({
        id: 'near',
        dateKey: keys[3],
        createdAt: `${keys[3]}T12:00:00.000Z`,
        nutrients: { calories: targets.calories - 40, protein: 120, carbs: 0, fat: 0, fiber: 0 },
      }),
    ];
    expect(insightFor(meals).bestDayKey).toBe(keys[3]);
  });

  it('coaches about protein when protein days are thin', () => {
    expect(insightFor().tip).toBe('Aim for more protein at breakfast and lunch this week.');
  });

  it('coaches about sleep once protein is handled', () => {
    const keys = lastNDateKeys(7);
    const meals = keys.map((key, i) =>
      makeMeal({
        id: `m${i}`,
        dateKey: key,
        createdAt: `${key}T12:00:00.000Z`,
        nutrients: { calories: 1000, protein: targets.protein, carbs: 0, fat: 0, fiber: 0 },
      })
    );
    const sleep = keys.map((key, i) =>
      makeSleep({ id: `s${i}`, dateKey: key, hours: 6, createdAt: `${key}T07:00:00.000Z` })
    );
    expect(insightFor(meals, sleep).tip).toContain('Sleep is under 7h');
  });
});

describe('formatDailyShare', () => {
  it('includes the headline numbers', () => {
    const summary = summaryFrom(TODAY, { meals: [makeMeal()] });
    const text = formatDailyShare(summary, 'Sam');
    expect(text).toContain('VitalTrack');
    expect(text).toContain("Sam's day");
    expect(text).toContain('Calories in: 400');
    expect(text).toContain('Meals logged: 1');
  });

  it('omits weight and sleep lines when absent', () => {
    const text = formatDailyShare(summaryFrom(TODAY, {}), 'Sam');
    expect(text).not.toContain('Weight:');
    expect(text).not.toContain('Sleep:');
  });

  it('includes weight and sleep when present', () => {
    const summary = { ...summaryFrom(TODAY, {}), weightKg: 71.2, sleepHours: 7.5 };
    const text = formatDailyShare(summary, 'Sam');
    expect(text).toContain('Weight: 71.2 kg');
    expect(text).toContain('Sleep: 7.5 h');
  });
});
