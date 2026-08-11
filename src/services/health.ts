import { Platform } from 'react-native';
import type { ActivityDay, WeightEntry } from '../types';
import { dateKey, estimateBurnFromSteps } from '../utils/helpers';
import { storage } from './storage';

export type HealthSyncResult = {
  connected: boolean;
  message: string;
  activity?: ActivityDay;
  weight?: WeightEntry;
};

/**
 * Health platform bridge.
 * Expo Go cannot fully access Apple Health / Health Connect.
 * This layer stores synced values and is ready for a native
 * development build with react-native-health / Health Connect.
 */
export async function syncWithPhoneHealth(): Promise<HealthSyncResult> {
  const today = dateKey();
  const activity = await storage.getActivity();
  const existing = activity.find((d) => d.dateKey === today);

  // Demo-friendly sync: keep existing values or seed a light estimate.
  // Replace this block with HealthKit / Health Connect reads in a native build.
  const steps = existing?.steps ?? 6500 + Math.floor(Math.random() * 2500);
  const burned =
    existing?.caloriesBurned ?? estimateBurnFromSteps(steps) + 180;

  const day: ActivityDay = {
    dateKey: today,
    steps,
    caloriesBurned: burned,
    source: existing?.source === 'manual' ? 'manual' : 'estimated',
    updatedAt: new Date().toISOString(),
  };

  const next = [...activity.filter((d) => d.dateKey !== today), day];
  await storage.saveActivity(next);

  const platformLabel =
    Platform.OS === 'ios'
      ? 'Apple Health'
      : Platform.OS === 'android'
        ? 'Health Connect'
        : 'device health';

  return {
    connected: true,
    message: `Synced local activity for today. For live ${platformLabel} data, build a native Dev Client and wire HealthKit / Health Connect.`,
    activity: day,
  };
}

export async function setManualBurn(caloriesBurned: number, steps = 0): Promise<ActivityDay> {
  const today = dateKey();
  const activity = await storage.getActivity();
  const day: ActivityDay = {
    dateKey: today,
    steps,
    caloriesBurned: Math.max(0, Math.round(caloriesBurned)),
    source: 'manual',
    updatedAt: new Date().toISOString(),
  };
  await storage.saveActivity([...activity.filter((d) => d.dateKey !== today), day]);
  return day;
}

export function healthPlatformName(): string {
  if (Platform.OS === 'ios') return 'Apple Health';
  if (Platform.OS === 'android') return 'Health Connect';
  return 'Phone Health';
}
