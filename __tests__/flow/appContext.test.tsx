import React from 'react';
import { act, render, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { AppProvider, useApp } from '../../src/context/AppContext';
import { storage } from '../../src/services/storage';
import { dateKey } from '../../src/utils/helpers';
import { nutrients } from '../test-utils';

jest.mock('../../src/services/googleAuth', () => {
  const actual = jest.requireActual('../../src/services/googleAuth');
  return {
    ...actual,
    useGoogleAuthRequest: jest.fn(),
    fetchGoogleProfile: jest.fn(async () => ({
      id: 'google-1',
      email: 'g@example.com',
      name: 'Google User',
      picture: 'pic.png',
    })),
  };
});

jest.mock('../../src/services/googleSheetsDb', () => ({
  spreadsheetUrl: (id: string) => `https://docs.google.com/spreadsheets/d/${id}/edit`,
  pullAllFromSheets: jest.fn(),
  pushAllToSheets: jest.fn(),
}));

const { pullAllFromSheets, pushAllToSheets } = jest.requireMock(
  '../../src/services/googleSheetsDb'
);

type App = ReturnType<typeof useApp>;

let app: App;

function Probe() {
  app = useApp();
  return null;
}

async function mountApp() {
  const view = await render(
    <AppProvider>
      <Probe />
    </AppProvider>
  );
  await waitFor(() => expect(app.ready).toBe(true));
  return view;
}

/** Runs an async context action inside act so state settles before assertions. */
async function run(fn: () => Promise<unknown>) {
  await act(async () => {
    await fn();
  });
}

const TODAY = dateKey();

beforeEach(() => {
  pullAllFromSheets.mockReset();
  pushAllToSheets.mockReset();
  pullAllFromSheets.mockImplementation(async (session: { spreadsheetId: string | null }) => ({
    session: { ...session, spreadsheetId: session.spreadsheetId ?? 'sheet-new' },
    payload: {
      profile: null,
      meals: [],
      water: [],
      weights: [],
      activity: [],
      favorites: [],
      sleep: [],
      mood: [],
      fasting: null,
    },
  }));
  pushAllToSheets.mockImplementation(async (session: unknown) => session);
});

describe('startup', () => {
  it('becomes ready with no session on a fresh install', async () => {
    await mountApp();
    expect(app.session).toBeNull();
    expect(app.profile).toBeNull();
    expect(app.meals).toEqual([]);
    expect(app.todaySummary.dateKey).toBe(TODAY);
  });

  it('restores a saved local session and its data', async () => {
    await storage.saveUsers([
      {
        id: 'u1',
        name: 'Ada',
        email: 'ada@example.com',
        passwordHash: 'x',
        authProvider: 'local',
        dailyTargets: { calories: 2000, protein: 100, carbs: 200, fat: 60, fiber: 25 },
        waterGoalMl: 2000,
        mealTargets: {
          breakfast: { calories: 400, protein: 20, carbs: 40, fat: 12, fiber: 6 },
          lunch: { calories: 600, protein: 35, carbs: 60, fat: 18, fiber: 8 },
          dinner: { calories: 600, protein: 35, carbs: 60, fat: 18, fiber: 8 },
          snack: { calories: 200, protein: 10, carbs: 20, fat: 8, fiber: 3 },
        },
        reminders: {
          waterEnabled: true,
          waterIntervalHours: 2,
          mealRemindersEnabled: true,
          breakfastTime: '08:00',
          lunchTime: '13:00',
          dinnerTime: '19:30',
        },
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    await storage.setSession({
      userId: 'u1',
      email: 'ada@example.com',
      name: 'Ada',
      provider: 'local',
    });

    await mountApp();
    expect(app.session?.userId).toBe('u1');
    expect(app.profile?.name).toBe('Ada');
  });

  it('adopts data saved before per-account storage existed', async () => {
    await storage.setSession({
      userId: 'u1',
      email: 'ada@example.com',
      name: 'Ada',
      provider: 'local',
    });
    // Written by an older build that kept one unscoped log per device.
    await storage.saveMeals([
      {
        id: 'legacy-meal',
        name: 'Legacy oats',
        mealType: 'breakfast',
        nutrients: nutrients(),
        source: 'manual',
        createdAt: `${TODAY}T08:00:00.000Z`,
        dateKey: TODAY,
      },
    ]);

    await mountApp();
    expect(app.meals.map((m) => m.id)).toEqual(['legacy-meal']);
  });
});

describe('register', () => {
  it('creates an account, signs in, and schedules reminders', async () => {
    await mountApp();
    await run(() => app.register('Ada Lovelace', 'Ada@Example.com ', 'secret123'));

    expect(app.session).toMatchObject({
      email: 'ada@example.com',
      name: 'Ada Lovelace',
      provider: 'local',
    });
    expect(app.profile?.email).toBe('ada@example.com');
    expect(app.profile?.passwordHash).toBeTruthy();
    expect(app.profile?.passwordHash).not.toContain('secret123');
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled();

    const stored = await storage.getUsers();
    expect(stored).toHaveLength(1);
    expect((await storage.getSession())?.email).toBe('ada@example.com');
  });

  it('rejects a duplicate email regardless of case', async () => {
    await mountApp();
    await run(() => app.register('Ada', 'ada@example.com', 'secret123'));
    await run(() => app.logout());
    await expect(app.register('Ada 2', 'ADA@example.com', 'secret123')).rejects.toThrow(
      'An account with this email already exists.'
    );
    expect(await storage.getUsers()).toHaveLength(1);
  });

  it('rejects a short password before creating anything', async () => {
    await mountApp();
    await expect(app.register('Ada', 'ada@example.com', '12345')).rejects.toThrow(
      'Password must be at least 6 characters.'
    );
    expect(await storage.getUsers()).toEqual([]);
  });

  it('requires a name', async () => {
    await mountApp();
    await expect(app.register('   ', 'ada@example.com', 'secret123')).rejects.toThrow(
      'Enter your name.'
    );
    expect(await storage.getUsers()).toEqual([]);
  });

  it('requires an email address that looks valid', async () => {
    await mountApp();
    await expect(app.register('Ada', 'not-an-email', 'secret123')).rejects.toThrow(
      'Enter a valid email address.'
    );
    expect(await storage.getUsers()).toEqual([]);
  });
});

describe('login', () => {
  async function seedAccount() {
    await mountApp();
    await run(() => app.register('Ada', 'ada@example.com', 'secret123'));
    await run(() => app.logout());
  }

  it('signs in with the right password', async () => {
    await seedAccount();
    await run(() => app.login(' ADA@example.com ', 'secret123'));
    expect(app.session?.email).toBe('ada@example.com');
    expect(app.profile?.name).toBe('Ada');
  });

  it('rejects a wrong password', async () => {
    await seedAccount();
    await expect(app.login('ada@example.com', 'wrong-password')).rejects.toThrow(
      'Incorrect password.'
    );
    expect(app.session).toBeNull();
  });

  it('rejects an unknown email', async () => {
    await seedAccount();
    await expect(app.login('nobody@example.com', 'secret123')).rejects.toThrow(
      'No account found for that email.'
    );
  });

  it('points Google accounts at Google Sign-In', async () => {
    await mountApp();
    await storage.saveUsers([
      {
        id: 'g1',
        name: 'G',
        email: 'g@example.com',
        authProvider: 'google',
        dailyTargets: { calories: 2000, protein: 100, carbs: 200, fat: 60, fiber: 25 },
        waterGoalMl: 2000,
        mealTargets: {
          breakfast: { calories: 400, protein: 20, carbs: 40, fat: 12, fiber: 6 },
          lunch: { calories: 600, protein: 35, carbs: 60, fat: 18, fiber: 8 },
          dinner: { calories: 600, protein: 35, carbs: 60, fat: 18, fiber: 8 },
          snack: { calories: 200, protein: 10, carbs: 20, fat: 8, fiber: 3 },
        },
        reminders: {
          waterEnabled: true,
          waterIntervalHours: 2,
          mealRemindersEnabled: true,
          breakfastTime: '08:00',
          lunchTime: '13:00',
          dinnerTime: '19:30',
        },
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    await expect(app.login('g@example.com', 'secret123')).rejects.toThrow(
      'This account uses Google Sign-In.'
    );
  });
});

describe('logout', () => {
  it('clears the session, the profile, and every logged entry', async () => {
    await mountApp();
    await run(() => app.register('Ada', 'ada@example.com', 'secret123'));
    await run(() =>
      app.addMeal({ name: 'Oats', mealType: 'breakfast', nutrients: nutrients(), source: 'manual' })
    );
    await run(() => app.addWater(500));

    await run(() => app.logout());

    expect(app.session).toBeNull();
    expect(app.profile).toBeNull();
    expect(app.meals).toEqual([]);
    expect(app.water).toEqual([]);
    expect(app.todaySummary.intake.calories).toBe(0);
    expect(await storage.getSession()).toBeNull();
  });
});

describe('per-account data isolation', () => {
  it('does not show one local account the previous account log', async () => {
    await mountApp();
    await run(() => app.register('Ada', 'ada@example.com', 'secret123'));
    await run(() =>
      app.addMeal({ name: 'Oats', mealType: 'breakfast', nutrients: nutrients(), source: 'manual' })
    );
    await run(() => app.addWater(400));
    await run(() => app.logout());

    await run(() => app.register('Bob', 'bob@example.com', 'secret123'));
    expect(app.meals).toEqual([]);
    expect(app.water).toEqual([]);
    expect(app.todaySummary.waterMl).toBe(0);
  });

  it('gives each account its own log back on the next login', async () => {
    await mountApp();
    await run(() => app.register('Ada', 'ada@example.com', 'secret123'));
    await run(() =>
      app.addMeal({ name: 'Oats', mealType: 'breakfast', nutrients: nutrients(), source: 'manual' })
    );
    await run(() => app.logout());

    await run(() => app.register('Bob', 'bob@example.com', 'secret123'));
    await run(() =>
      app.addMeal({ name: 'Bob burger', mealType: 'dinner', nutrients: nutrients(), source: 'manual' })
    );
    await run(() => app.logout());

    await run(() => app.login('ada@example.com', 'secret123'));
    expect(app.meals.map((m) => m.name)).toEqual(['Oats']);

    await run(() => app.logout());
    await run(() => app.login('bob@example.com', 'secret123'));
    expect(app.meals.map((m) => m.name)).toEqual(['Bob burger']);
  });
});

describe('meals', () => {
  beforeEach(async () => {
    await mountApp();
    await run(() => app.register('Ada', 'ada@example.com', 'secret123'));
  });

  it('adds a meal to today, newest first, and persists it', async () => {
    await run(() =>
      app.addMeal({ name: 'Oats', mealType: 'breakfast', nutrients: nutrients(), source: 'manual' })
    );
    await run(() =>
      app.addMeal({ name: 'Salad', mealType: 'lunch', nutrients: nutrients(), source: 'manual' })
    );

    expect(app.meals.map((m) => m.name)).toEqual(['Salad', 'Oats']);
    expect(app.meals[0].dateKey).toBe(TODAY);
    expect(app.meals[0].id).toBeTruthy();
    expect((await storage.getMeals()).map((m) => m.name)).toEqual(['Salad', 'Oats']);
  });

  it('keeps both meals when two saves land in the same render', async () => {
    await run(() =>
      Promise.all([
        app.addMeal({
          name: 'Oats',
          mealType: 'breakfast',
          nutrients: nutrients(),
          source: 'manual',
        }),
        app.addMeal({
          name: 'Salad',
          mealType: 'lunch',
          nutrients: nutrients(),
          source: 'manual',
        }),
      ])
    );
    expect(app.meals.map((m) => m.name).sort()).toEqual(['Oats', 'Salad']);
    expect(await storage.getMeals()).toHaveLength(2);
  });

  it('returns the created meal so callers can chain on it', async () => {
    let created: unknown;
    await run(async () => {
      created = await app.addMeal({
        name: 'Oats',
        mealType: 'breakfast',
        nutrients: nutrients(),
        source: 'manual',
      });
    });
    expect(created).toMatchObject({ name: 'Oats', dateKey: TODAY });
  });

  it('rolls meals into the daily summary', async () => {
    await run(() =>
      app.addMeal({
        name: 'Oats',
        mealType: 'breakfast',
        nutrients: nutrients({ calories: 300, protein: 12 }),
        source: 'manual',
      })
    );
    await run(() =>
      app.addMeal({
        name: 'Salad',
        mealType: 'lunch',
        nutrients: nutrients({ calories: 450, protein: 28 }),
        source: 'manual',
      })
    );

    expect(app.todaySummary.intake.calories).toBe(750);
    expect(app.todaySummary.intake.protein).toBe(40);
    expect(app.todaySummary.meals).toHaveLength(2);
    expect(app.todaySummary.net).toBe(750);
  });

  it('sanitizes impossible nutrient values', async () => {
    await run(() =>
      app.addMeal({
        name: 'Weird',
        mealType: 'snack',
        nutrients: { calories: -100, protein: Number.NaN, carbs: 10, fat: 5, fiber: 1 },
        source: 'manual',
      })
    );
    expect(app.meals[0].nutrients).toEqual({
      calories: 0,
      protein: 0,
      carbs: 10,
      fat: 5,
      fiber: 1,
    });
    expect(app.todaySummary.intake.calories).toBe(0);
  });

  it('deletes a meal and updates the summary', async () => {
    await run(() =>
      app.addMeal({ name: 'Oats', mealType: 'breakfast', nutrients: nutrients(), source: 'manual' })
    );
    const id = app.meals[0].id;
    await run(() => app.deleteMeal(id));

    expect(app.meals).toEqual([]);
    expect(app.todaySummary.intake.calories).toBe(0);
    expect(await storage.getMeals()).toEqual([]);
  });

  it('ignores a delete for an unknown id', async () => {
    await run(() =>
      app.addMeal({ name: 'Oats', mealType: 'breakfast', nutrients: nutrients(), source: 'manual' })
    );
    await run(() => app.deleteMeal('nope'));
    expect(app.meals).toHaveLength(1);
  });
});

describe('water, weight, and activity', () => {
  beforeEach(async () => {
    await mountApp();
    await run(() => app.register('Ada', 'ada@example.com', 'secret123'));
  });

  it('accumulates water for today', async () => {
    await run(() => app.addWater(250));
    await run(() => app.addWater(500));
    expect(app.water).toHaveLength(2);
    expect(app.todaySummary.waterMl).toBe(750);
    expect(await storage.getWater()).toHaveLength(2);
  });

  it('keeps both entries when two quick adds land in the same render', async () => {
    await run(() => Promise.all([app.addWater(250), app.addWater(500)]));
    expect(app.water).toHaveLength(2);
    expect(app.todaySummary.waterMl).toBe(750);
    expect(await storage.getWater()).toHaveLength(2);
  });

  it('ignores a water amount that is not a positive number', async () => {
    await run(() => app.addWater(0));
    await run(() => app.addWater(-250));
    await run(() => app.addWater(Number.NaN));
    expect(app.water).toEqual([]);
    expect(app.todaySummary.waterMl).toBe(0);
  });

  it('records weight and exposes the latest value for today', async () => {
    await run(() => app.addWeight(72.4));
    await run(() => app.addWeight(72.1));
    expect(app.weights).toHaveLength(2);
    expect(app.todaySummary.weightKg).toBe(72.1);
  });

  it('ignores an impossible weight', async () => {
    await run(() => app.addWeight(0));
    await run(() => app.addWeight(-5));
    expect(app.weights).toEqual([]);
  });

  it('stores manually entered burned calories and nets them out', async () => {
    await run(() =>
      app.addMeal({
        name: 'Oats',
        mealType: 'breakfast',
        nutrients: nutrients({ calories: 500 }),
        source: 'manual',
      })
    );
    await run(() => app.setBurnedCalories(300, 6000));

    expect(app.todaySummary.burned).toBe(300);
    expect(app.todaySummary.net).toBe(200);
    expect(app.activity[0]).toMatchObject({ steps: 6000, source: 'manual' });
  });

  it('keeps existing steps when only calories are updated', async () => {
    await run(() => app.setBurnedCalories(300, 6000));
    await run(() => app.setBurnedCalories(450));
    expect(app.activity[0]).toMatchObject({ steps: 6000, caloriesBurned: 450 });
  });

  it('pulls activity into state when health sync runs', async () => {
    let message = '';
    await run(async () => {
      message = await app.syncHealth();
    });
    expect(message).toContain('Synced local activity');
    expect(app.activity).toHaveLength(1);
    expect(app.todaySummary.burned).toBeGreaterThan(0);
  });
});

describe('favorites', () => {
  beforeEach(async () => {
    await mountApp();
    await run(() => app.register('Ada', 'ada@example.com', 'secret123'));
  });

  it('saves a favorite with a zero use count', async () => {
    await run(() =>
      app.addFavorite({ name: 'Greek yogurt', nutrients: nutrients({ calories: 120 }) })
    );
    expect(app.favorites).toHaveLength(1);
    expect(app.favorites[0]).toMatchObject({ name: 'Greek yogurt', useCount: 0 });
  });

  it('does not save the same food twice', async () => {
    await run(() => app.addFavorite({ name: 'Greek yogurt', nutrients: nutrients() }));
    await run(() => app.addFavorite({ name: 'greek YOGURT', nutrients: nutrients() }));
    expect(app.favorites).toHaveLength(1);
  });

  it('treats different barcodes as different foods', async () => {
    await run(() => app.addFavorite({ name: 'Bar', nutrients: nutrients(), barcode: '1' }));
    await run(() => app.addFavorite({ name: 'Bar', nutrients: nutrients(), barcode: '2' }));
    expect(app.favorites).toHaveLength(2);
  });

  it('logs a favorite as a meal and counts the use', async () => {
    await run(() =>
      app.addFavorite({
        name: 'Greek yogurt',
        nutrients: nutrients({ calories: 120 }),
        defaultMealType: 'snack',
      })
    );
    await run(() => app.logFavorite(app.favorites[0].id));

    expect(app.meals).toHaveLength(1);
    expect(app.meals[0]).toMatchObject({
      name: 'Greek yogurt',
      mealType: 'snack',
      source: 'favorite',
    });
    expect(app.favorites[0].useCount).toBe(1);
    expect(app.todaySummary.intake.calories).toBe(120);
  });

  it('honours an explicit meal type when logging a favorite', async () => {
    await run(() =>
      app.addFavorite({ name: 'Greek yogurt', nutrients: nutrients(), defaultMealType: 'snack' })
    );
    await run(() => app.logFavorite(app.favorites[0].id, 'breakfast'));
    expect(app.meals[0].mealType).toBe('breakfast');
  });

  it('keeps both the meal and the updated count after logging', async () => {
    await run(() => app.addFavorite({ name: 'Greek yogurt', nutrients: nutrients() }));
    await run(() => app.logFavorite(app.favorites[0].id));
    expect(await storage.getMeals()).toHaveLength(1);
    expect((await storage.getFavorites())[0].useCount).toBe(1);
  });

  it('ignores logging an unknown favorite', async () => {
    await run(() => app.logFavorite('nope'));
    expect(app.meals).toEqual([]);
  });

  it('removes a favorite', async () => {
    await run(() => app.addFavorite({ name: 'Greek yogurt', nutrients: nutrients() }));
    await run(() => app.removeFavorite(app.favorites[0].id));
    expect(app.favorites).toEqual([]);
  });
});

describe('sleep and mood', () => {
  beforeEach(async () => {
    await mountApp();
    await run(() => app.register('Ada', 'ada@example.com', 'secret123'));
  });

  it('logs a night of sleep against today', async () => {
    await run(() =>
      app.addSleep({ bedTime: '23:00', wakeTime: '07:00', hours: 8, quality: 4 })
    );
    expect(app.sleep[0]).toMatchObject({ hours: 8, quality: 4, dateKey: TODAY });
    expect(app.todaySummary.sleepHours).toBe(8);
  });

  it('logs a mood check-in against today', async () => {
    await run(() => app.addMood({ mood: 4, energy: 3 }));
    expect(app.mood[0]).toMatchObject({ mood: 4, energy: 3, dateKey: TODAY });
    expect(app.todaySummary.mood).toBe(4);
    expect(app.todaySummary.energy).toBe(3);
  });

  it('shows the most recent check-in of the day', async () => {
    await run(() => app.addMood({ mood: 2, energy: 2 }));
    await run(() => app.addMood({ mood: 5, energy: 5 }));
    expect(app.todaySummary.mood).toBe(5);
  });
});

describe('fasting', () => {
  beforeEach(async () => {
    await mountApp();
    await run(() => app.register('Ada', 'ada@example.com', 'secret123'));
  });

  it('starts a fast using the profile goal', async () => {
    await run(() => app.startFasting());
    expect(app.fasting).toMatchObject({ active: true, goalHours: 16 });
    expect(app.fasting?.startedAt).toBeTruthy();
  });

  it('starts a fast with a preset window', async () => {
    await run(() => app.startFasting(20));
    expect(app.fasting?.goalHours).toBe(20);
  });

  it('does not restart a fast that is already running', async () => {
    await run(() => app.startFasting(18));
    const startedAt = app.fasting!.startedAt;
    await run(() => app.startFasting(12));
    expect(app.fasting).toMatchObject({ startedAt, goalHours: 18, active: true });
  });

  it('ends a fast and keeps it as history', async () => {
    await run(() => app.startFasting());
    await run(() => app.endFasting());
    expect(app.fasting).toMatchObject({ active: false });
    expect(app.fasting?.endedAt).toBeTruthy();
    expect((await storage.getFasting())?.active).toBe(false);
  });

  it('allows a new fast once the previous one ended', async () => {
    await run(() => app.startFasting(18));
    await run(() => app.endFasting());
    await run(() => app.startFasting(12));
    expect(app.fasting).toMatchObject({ active: true, goalHours: 12 });
  });

  it('ignores ending when nothing is running', async () => {
    await run(() => app.endFasting());
    expect(app.fasting).toBeNull();
  });
});

describe('profile, goals, and reminders', () => {
  beforeEach(async () => {
    await mountApp();
    await run(() => app.register('Ada', 'ada@example.com', 'secret123'));
  });

  it('merges a profile patch without changing identity', async () => {
    await run(() => app.updateProfile({ heightCm: 170, waterGoalMl: 3000 }));
    expect(app.profile).toMatchObject({
      id: expect.any(String),
      email: 'ada@example.com',
      heightCm: 170,
      waterGoalMl: 3000,
    });
    expect((await storage.getUsers())[0].heightCm).toBe(170);
  });

  it('keeps the session display name in step with the profile', async () => {
    await run(() => app.updateProfile({ name: 'Ada L' }));
    expect(app.session?.name).toBe('Ada L');
    expect((await storage.getSession())?.name).toBe('Ada L');
  });

  it('reschedules notifications when reminders change', async () => {
    (Notifications.scheduleNotificationAsync as jest.Mock).mockClear();
    await run(() =>
      app.updateReminders({
        waterEnabled: true,
        waterIntervalHours: 4,
        mealRemindersEnabled: false,
        breakfastTime: '07:30',
        lunchTime: '12:30',
        dinnerTime: '19:00',
      })
    );
    expect(app.profile?.reminders.waterIntervalHours).toBe(4);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  });

  it('stores the AI token in secure storage', async () => {
    await run(() => app.setAiToken('sk-secret'));
    expect(app.aiToken).toBe('sk-secret');
    expect(await storage.getAiToken()).toBe('sk-secret');

    await run(() => app.setAiToken(null));
    expect(app.aiToken).toBeNull();
    expect(await storage.getAiToken()).toBeNull();
  });
});

describe('google sheets as the database', () => {
  it('signs in, creates the sheet, and pushes the first snapshot', async () => {
    await mountApp();
    await run(() => app.loginWithGoogle('access-1', 'refresh-1', 3600));

    expect(app.session).toMatchObject({ provider: 'google', email: 'g@example.com' });
    expect(app.profile).toMatchObject({ authProvider: 'google', email: 'g@example.com' });
    expect(app.googleSession?.spreadsheetId).toBe('sheet-new');
    expect(app.sheetsUrl).toContain('sheet-new');
    await waitFor(() => expect(pushAllToSheets).toHaveBeenCalled(), { timeout: 3000 });
  });

  it('restores the data already in the sheet', async () => {
    pullAllFromSheets.mockImplementation(async (session: { spreadsheetId: string | null }) => ({
      session: { ...session, spreadsheetId: 'sheet-remote' },
      payload: {
        profile: {
          id: 'google-1',
          name: 'Old Name',
          email: 'g@example.com',
          authProvider: 'google',
          dailyTargets: { calories: 1800, protein: 90, carbs: 180, fat: 55, fiber: 22 },
          waterGoalMl: 2200,
          mealTargets: {
            breakfast: { calories: 400, protein: 20, carbs: 40, fat: 12, fiber: 6 },
            lunch: { calories: 600, protein: 35, carbs: 60, fat: 18, fiber: 8 },
            dinner: { calories: 600, protein: 35, carbs: 60, fat: 18, fiber: 8 },
            snack: { calories: 200, protein: 10, carbs: 20, fat: 8, fiber: 3 },
          },
          reminders: {
            waterEnabled: true,
            waterIntervalHours: 2,
            mealRemindersEnabled: true,
            breakfastTime: '08:00',
            lunchTime: '13:00',
            dinnerTime: '19:30',
          },
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        meals: [
          {
            id: 'remote-meal',
            name: 'Remote lunch',
            mealType: 'lunch',
            nutrients: nutrients(),
            source: 'manual',
            createdAt: `${TODAY}T12:00:00.000Z`,
            dateKey: TODAY,
          },
        ],
        water: [],
        weights: [],
        activity: [],
        favorites: [],
        sleep: [],
        mood: [],
        fasting: null,
      },
    }));

    await mountApp();
    await run(() => app.loginWithGoogle('access-1'));

    expect(app.meals.map((m) => m.id)).toEqual(['remote-meal']);
    expect(app.profile?.dailyTargets.calories).toBe(1800);
    // Google identity always wins over whatever the sheet held.
    expect(app.profile?.name).toBe('Google User');
  });

  it('pushes later edits back to the sheet', async () => {
    await mountApp();
    await run(() => app.loginWithGoogle('access-1'));
    await waitFor(() => expect(pushAllToSheets).toHaveBeenCalled(), { timeout: 3000 });
    pushAllToSheets.mockClear();

    await run(() =>
      app.addMeal({ name: 'Oats', mealType: 'breakfast', nutrients: nutrients(), source: 'manual' })
    );
    await waitFor(() => expect(pushAllToSheets).toHaveBeenCalled(), { timeout: 3000 });
    const payload = pushAllToSheets.mock.calls.at(-1)![1];
    expect(payload.meals.map((m: { name: string }) => m.name)).toEqual(['Oats']);
  });

  it('refuses a manual sync when Google is not connected', async () => {
    await mountApp();
    await run(() => app.register('Ada', 'ada@example.com', 'secret123'));
    await expect(app.syncGoogleSheets()).rejects.toThrow(
      'Sign in with Google to use Sheets as your database.'
    );
  });

  it('keeps local entries when a manual sync merges with an empty sheet', async () => {
    await mountApp();
    await run(() => app.loginWithGoogle('access-1'));
    await run(() =>
      app.addMeal({ name: 'Oats', mealType: 'breakfast', nutrients: nutrients(), source: 'manual' })
    );

    let message = '';
    await run(async () => {
      message = await app.syncGoogleSheets();
    });
    expect(message).toContain('Synced to Google Sheets');
    expect(app.meals.map((m) => m.name)).toEqual(['Oats']);
  });

  it('falls back to the local cache when the sheet cannot be read at startup', async () => {
    await mountApp();
    await run(() => app.loginWithGoogle('access-1'));
    await run(() =>
      app.addMeal({ name: 'Oats', mealType: 'breakfast', nutrients: nutrients(), source: 'manual' })
    );

    pullAllFromSheets.mockRejectedValue(new Error('offline'));
    await mountApp();

    expect(app.session?.provider).toBe('google');
    expect(app.meals.map((m) => m.name)).toEqual(['Oats']);
  });

  it('signs the Google user out completely', async () => {
    await mountApp();
    await run(() => app.loginWithGoogle('access-1'));
    await run(() => app.logout());

    expect(app.session).toBeNull();
    expect(app.googleSession).toBeNull();
    expect(app.sheetsUrl).toBeNull();
    expect(app.meals).toEqual([]);
  });
});
