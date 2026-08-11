import type {
  ActivityDay,
  DailySummary,
  FastingSession,
  FavoriteFood,
  Meal,
  MealNutrients,
  MoodLog,
  SleepLog,
  UserProfile,
  WaterLog,
  WeightEntry,
} from '../src/types';
import {
  addNutrients,
  dateKey,
  defaultDailyTargets,
  defaultMealTargets,
  defaultReminders,
  emptyNutrients,
} from '../src/utils/helpers';

export const TODAY = dateKey();

export function nutrients(patch: Partial<MealNutrients> = {}): MealNutrients {
  return { calories: 400, protein: 30, carbs: 40, fat: 12, fiber: 5, ...patch };
}

export function makeMeal(patch: Partial<Meal> = {}): Meal {
  return {
    id: 'meal-1',
    name: 'Grilled chicken bowl',
    mealType: 'lunch',
    nutrients: nutrients(),
    source: 'manual',
    createdAt: `${TODAY}T12:00:00.000Z`,
    dateKey: TODAY,
    ...patch,
  };
}

export function makeWater(patch: Partial<WaterLog> = {}): WaterLog {
  return {
    id: 'water-1',
    ml: 250,
    createdAt: `${TODAY}T09:00:00.000Z`,
    dateKey: TODAY,
    ...patch,
  };
}

export function makeWeight(patch: Partial<WeightEntry> = {}): WeightEntry {
  return {
    id: 'weight-1',
    kg: 72.5,
    createdAt: `${TODAY}T07:00:00.000Z`,
    dateKey: TODAY,
    source: 'manual',
    ...patch,
  };
}

export function makeActivity(patch: Partial<ActivityDay> = {}): ActivityDay {
  return {
    dateKey: TODAY,
    steps: 7200,
    caloriesBurned: 460,
    source: 'estimated',
    updatedAt: `${TODAY}T20:00:00.000Z`,
    ...patch,
  };
}

export function makeFavorite(patch: Partial<FavoriteFood> = {}): FavoriteFood {
  return {
    id: 'fav-1',
    name: 'Greek yogurt',
    nutrients: nutrients({ calories: 120, protein: 17, carbs: 6, fat: 2, fiber: 0 }),
    useCount: 0,
    createdAt: `${TODAY}T08:00:00.000Z`,
    ...patch,
  };
}

export function makeSleep(patch: Partial<SleepLog> = {}): SleepLog {
  return {
    id: 'sleep-1',
    dateKey: TODAY,
    bedTime: '23:00',
    wakeTime: '07:00',
    hours: 8,
    quality: 4,
    createdAt: `${TODAY}T07:05:00.000Z`,
    ...patch,
  };
}

export function makeMood(patch: Partial<MoodLog> = {}): MoodLog {
  return {
    id: 'mood-1',
    dateKey: TODAY,
    mood: 4,
    energy: 3,
    createdAt: `${TODAY}T10:00:00.000Z`,
    ...patch,
  };
}

export function makeFasting(patch: Partial<FastingSession> = {}): FastingSession {
  return {
    id: 'fast-1',
    startedAt: new Date(Date.now() - 4 * 3600_000).toISOString(),
    goalHours: 16,
    active: true,
    ...patch,
  };
}

export function makeProfile(patch: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'user-1',
    name: 'Test User',
    email: 'test@example.com',
    authProvider: 'local',
    dailyTargets: defaultDailyTargets(),
    waterGoalMl: 2500,
    stepGoal: 8000,
    mealTargets: defaultMealTargets(),
    reminders: defaultReminders(),
    fastingGoalHours: 16,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...patch,
  };
}

/** Mirrors AppContext.summaryForDate so screen tests get consistent numbers. */
export function summaryFrom(
  key: string,
  data: {
    meals?: Meal[];
    water?: WaterLog[];
    weights?: WeightEntry[];
    activity?: ActivityDay[];
    sleep?: SleepLog[];
    mood?: MoodLog[];
  }
): DailySummary {
  const dayMeals = (data.meals ?? []).filter((m) => m.dateKey === key);
  const intake = dayMeals.reduce((acc, m) => addNutrients(acc, m.nutrients), emptyNutrients());
  const burned = (data.activity ?? []).find((a) => a.dateKey === key)?.caloriesBurned ?? 0;
  const waterMl = (data.water ?? [])
    .filter((w) => w.dateKey === key)
    .reduce((sum, w) => sum + w.ml, 0);
  const sleepEntry = (data.sleep ?? []).filter((s) => s.dateKey === key)[0];
  const moodEntry = (data.mood ?? []).filter((m) => m.dateKey === key)[0];
  return {
    dateKey: key,
    intake,
    burned,
    net: intake.calories - burned,
    waterMl,
    meals: dayMeals,
    weightKg: (data.weights ?? []).filter((w) => w.dateKey === key)[0]?.kg,
    sleepHours: sleepEntry?.hours,
    mood: moodEntry?.mood,
    energy: moodEntry?.energy,
  };
}

/** Builds a fetch mock that returns queued JSON/text responses in order. */
export function queueFetch(
  responses: Array<{ ok?: boolean; status?: number; json?: unknown; text?: string }>
) {
  const fn = jest.fn(async (_url: string, _init?: RequestInit): Promise<Response> => {
    const next = responses.shift();
    if (!next) throw new Error('fetch called more times than queued responses');
    return {
      ok: next.ok ?? true,
      status: next.status ?? (next.ok === false ? 500 : 200),
      json: async () => next.json,
      text: async () => next.text ?? JSON.stringify(next.json ?? ''),
    } as unknown as Response;
  });
  (global as unknown as { fetch: unknown }).fetch = fn;
  return fn;
}
