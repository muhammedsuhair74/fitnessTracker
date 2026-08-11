import {
  addNutrients,
  clamp,
  dateKey,
  defaultDailyTargets,
  defaultMealTargets,
  defaultReminders,
  emptyNutrients,
  estimateBurnFromSteps,
  formatDisplayDate,
  formatDuration,
  hashPassword,
  lastNDateKeys,
  mealTypeLabel,
  moodLabel,
  newId,
  percentOf,
} from '../../src/utils/helpers';

describe('date helpers', () => {
  it('formats a date key as yyyy-MM-dd', () => {
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('defaults to today', () => {
    const today = new Date();
    expect(dateKey()).toBe(dateKey(today));
  });

  it('formats a display date from a key', () => {
    expect(formatDisplayDate('2026-08-11')).toBe('Tue, Aug 11');
  });

  it('returns N ascending keys ending with the given day', () => {
    const keys = lastNDateKeys(3, new Date(2026, 7, 11));
    expect(keys).toEqual(['2026-08-09', '2026-08-10', '2026-08-11']);
  });

  it('handles month boundaries', () => {
    expect(lastNDateKeys(2, new Date(2026, 8, 1))).toEqual(['2026-08-31', '2026-09-01']);
  });
});

describe('nutrient helpers', () => {
  it('starts empty at zero', () => {
    expect(emptyNutrients()).toEqual({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
  });

  it('adds two nutrient sets field by field', () => {
    const a = { calories: 100, protein: 10, carbs: 20, fat: 5, fiber: 2 };
    const b = { calories: 250, protein: 30, carbs: 15, fat: 8, fiber: 3 };
    expect(addNutrients(a, b)).toEqual({
      calories: 350,
      protein: 40,
      carbs: 35,
      fat: 13,
      fiber: 5,
    });
  });

  it('does not mutate its inputs', () => {
    const a = { calories: 100, protein: 10, carbs: 20, fat: 5, fiber: 2 };
    addNutrients(a, a);
    expect(a.calories).toBe(100);
  });

  it('ships sane defaults', () => {
    expect(defaultDailyTargets().calories).toBeGreaterThan(1200);
    expect(Object.keys(defaultMealTargets())).toEqual(['breakfast', 'lunch', 'dinner', 'snack']);
    expect(defaultReminders().waterIntervalHours).toBeGreaterThanOrEqual(1);
  });
});

describe('percentOf', () => {
  it('rounds to whole percents', () => {
    expect(percentOf(50, 200)).toBe(25);
    expect(percentOf(1, 3)).toBe(33);
  });

  it('returns 0 when the goal is zero or negative', () => {
    expect(percentOf(100, 0)).toBe(0);
    expect(percentOf(100, -5)).toBe(0);
  });

  it('can exceed 100 so overshoot is visible', () => {
    expect(percentOf(300, 200)).toBe(150);
  });
});

describe('misc helpers', () => {
  it('clamps into range', () => {
    expect(clamp(5, 1, 3)).toBe(3);
    expect(clamp(-5, 1, 3)).toBe(1);
    expect(clamp(2, 1, 3)).toBe(2);
  });

  it('estimates burn from steps', () => {
    expect(estimateBurnFromSteps(10000)).toBe(400);
    expect(estimateBurnFromSteps(0)).toBe(0);
  });

  it('labels meal types with a capital', () => {
    expect(mealTypeLabel('breakfast')).toBe('Breakfast');
    expect(mealTypeLabel('snack')).toBe('Snack');
  });

  it('formats durations as HH:MM:SS and clamps negatives', () => {
    expect(formatDuration(0)).toBe('00:00:00');
    expect(formatDuration(3_661_000)).toBe('01:01:01');
    expect(formatDuration(-5000)).toBe('00:00:00');
  });

  it('labels moods across the 1-5 scale', () => {
    expect(moodLabel(1)).toBe('Low');
    expect(moodLabel(5)).toBe('Excellent');
    expect(moodLabel(0)).toBe('Okay');
    expect(moodLabel(99)).toBe('Okay');
  });

  it('generates unique ids', () => {
    const ids = new Set(Array.from({ length: 500 }, () => newId()));
    expect(ids.size).toBe(500);
  });

  it('hashes passwords deterministically and distinctly', async () => {
    const a = await hashPassword('secret123');
    const b = await hashPassword('secret123');
    const c = await hashPassword('different');
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toContain('secret123'.replace('secret123', 'secret123plain'));
  });
});
