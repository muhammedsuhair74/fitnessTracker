import * as Crypto from 'expo-crypto';
import { format, parseISO, subDays } from 'date-fns';
import type { MealNutrients, MealType, NutrientTargets } from '../types';

export function dateKey(date = new Date()): string {
  return format(date, 'yyyy-MM-dd');
}

export function formatDisplayDate(key: string): string {
  return format(parseISO(key), 'EEE, MMM d');
}

export function lastNDateKeys(n: number, end = new Date()): string[] {
  return Array.from({ length: n }, (_, i) => dateKey(subDays(end, n - 1 - i)));
}

export function emptyNutrients(): MealNutrients {
  return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
}

export function addNutrients(a: MealNutrients, b: MealNutrients): MealNutrients {
  return {
    calories: a.calories + b.calories,
    protein: a.protein + b.protein,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
    fiber: a.fiber + b.fiber,
  };
}

export function defaultDailyTargets(): NutrientTargets {
  return { calories: 2200, protein: 120, carbs: 250, fat: 70, fiber: 30 };
}

export function defaultMealTargets(): Record<MealType, NutrientTargets> {
  return {
    breakfast: { calories: 500, protein: 30, carbs: 55, fat: 15, fiber: 8 },
    lunch: { calories: 700, protein: 40, carbs: 80, fat: 22, fiber: 10 },
    dinner: { calories: 700, protein: 40, carbs: 80, fat: 22, fiber: 10 },
    snack: { calories: 300, protein: 10, carbs: 35, fat: 11, fiber: 2 },
  };
}

export function defaultReminders() {
  return {
    waterEnabled: true,
    waterIntervalHours: 2,
    mealRemindersEnabled: true,
    breakfastTime: '08:00',
    lunchTime: '13:00',
    dinnerTime: '19:30',
  };
}

export function mealTypeLabel(type: MealType): string {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function percentOf(value: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.round((value / goal) * 100);
}

export function estimateBurnFromSteps(steps: number): number {
  return Math.round(steps * 0.04);
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Local demo auth hash (device-only). Use a real backend for production. */
export async function hashPassword(password: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `vitaltrack:${password}`
  );
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function moodLabel(n: number): string {
  return ['', 'Low', 'Okay', 'Good', 'Great', 'Excellent'][n] || 'Okay';
}
