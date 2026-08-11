/**
 * Manual Jest mock for the app context.
 * Screen tests drive the UI by pushing state through `__setApp`.
 */
import React from 'react';
import type { DailySummary } from '../../types';
import { dateKey, defaultDailyTargets, defaultMealTargets, defaultReminders } from '../../utils/helpers';

function emptySummary(key = dateKey()): DailySummary {
  return {
    dateKey: key,
    intake: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
    burned: 0,
    net: 0,
    waterMl: 0,
    meals: [],
  };
}

export function defaultProfile() {
  return {
    id: 'user-1',
    name: 'Test User',
    email: 'test@example.com',
    authProvider: 'local' as const,
    dailyTargets: defaultDailyTargets(),
    waterGoalMl: 2500,
    stepGoal: 8000,
    mealTargets: defaultMealTargets(),
    reminders: defaultReminders(),
    fastingGoalHours: 16,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

function baseValue(): Record<string, unknown> {
  return {
    ready: true,
    session: {
      userId: 'user-1',
      email: 'test@example.com',
      name: 'Test User',
      provider: 'local',
    },
    profile: defaultProfile(),
    meals: [],
    water: [],
    weights: [],
    activity: [],
    favorites: [],
    sleep: [],
    mood: [],
    fasting: null,
    aiToken: null,
    googleSession: null,
    sheetsUrl: null,
    sheetsSyncing: false,
    todaySummary: emptySummary(),
    register: jest.fn(async () => undefined),
    login: jest.fn(async () => undefined),
    loginWithGoogle: jest.fn(async () => undefined),
    logout: jest.fn(async () => undefined),
    updateProfile: jest.fn(async () => undefined),
    setAiToken: jest.fn(async () => undefined),
    addMeal: jest.fn(async () => undefined),
    deleteMeal: jest.fn(async () => undefined),
    addWater: jest.fn(async () => undefined),
    addWeight: jest.fn(async () => undefined),
    updateReminders: jest.fn(async () => undefined),
    syncHealth: jest.fn(async () => 'Synced activity.'),
    setBurnedCalories: jest.fn(async () => undefined),
    summaryForDate: jest.fn((key: string) => emptySummary(key)),
    addFavorite: jest.fn(async () => undefined),
    removeFavorite: jest.fn(async () => undefined),
    logFavorite: jest.fn(async () => undefined),
    addSleep: jest.fn(async () => undefined),
    addMood: jest.fn(async () => undefined),
    startFasting: jest.fn(async () => undefined),
    endFasting: jest.fn(async () => undefined),
    syncGoogleSheets: jest.fn(async () => 'Synced to Google Sheets (sheet-1).'),
  };
}

let value = baseValue();

export function __setApp(patch: Record<string, unknown>) {
  value = { ...value, ...patch };
}

export function __resetApp() {
  value = baseValue();
}

export function __app(): any {
  return value;
}

export function useApp(): any {
  return value;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
