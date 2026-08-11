import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type {
  ActivityDay,
  AuthSession,
  FavoriteFood,
  FastingSession,
  Meal,
  MoodLog,
  SleepLog,
  UserProfile,
  WaterLog,
  WeightEntry,
} from '../types';

const KEYS = {
  users: 'vt_users',
  session: 'vt_session',
  meals: 'vt_meals',
  water: 'vt_water',
  weights: 'vt_weights',
  activity: 'vt_activity',
  favorites: 'vt_favorites',
  sleep: 'vt_sleep',
  mood: 'vt_mood',
  fasting: 'vt_fasting',
  aiToken: 'vt_ai_token',
  googleSession: 'vt_google_session',
  legacyClaimedBy: 'vt_legacy_claimed_by',
};

/** Logs that belong to one account rather than to the device. */
const SCOPED_KEYS = [
  KEYS.meals,
  KEYS.water,
  KEYS.weights,
  KEYS.activity,
  KEYS.favorites,
  KEYS.sleep,
  KEYS.mood,
  KEYS.fasting,
];

let scope: string | null = null;

/** Namespaces a scoped key so two accounts on one device never share entries. */
function key(base: string): string {
  return scope && SCOPED_KEYS.includes(base) ? `${base}::${scope}` : base;
}

async function getJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function setJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export const storage = {
  /** Points every log read/write at one account. Pass null when signed out. */
  setScope(userId: string | null): void {
    scope = userId;
  },

  getScope(): string | null {
    return scope;
  },

  /**
   * Older builds kept a single unscoped log per device. The first account to
   * sign in after upgrading inherits it; later accounts start clean.
   */
  async claimLegacyData(userId: string): Promise<void> {
    if (await AsyncStorage.getItem(KEYS.legacyClaimedBy)) return;
    await AsyncStorage.setItem(KEYS.legacyClaimedBy, userId);
    for (const base of SCOPED_KEYS) {
      const legacy = await AsyncStorage.getItem(base);
      if (legacy == null) continue;
      const target = `${base}::${userId}`;
      if ((await AsyncStorage.getItem(target)) == null) {
        await AsyncStorage.setItem(target, legacy);
      }
      await AsyncStorage.removeItem(base);
    }
  },

  async getUsers(): Promise<UserProfile[]> {
    return getJson(KEYS.users, []);
  },
  async saveUsers(users: UserProfile[]): Promise<void> {
    await setJson(KEYS.users, users);
  },
  async getSession(): Promise<AuthSession | null> {
    return getJson(KEYS.session, null);
  },
  async setSession(session: AuthSession | null): Promise<void> {
    if (!session) {
      await AsyncStorage.removeItem(KEYS.session);
      return;
    }
    await setJson(KEYS.session, session);
  },
  async getMeals(): Promise<Meal[]> {
    return getJson(key(KEYS.meals), []);
  },
  async saveMeals(meals: Meal[]): Promise<void> {
    await setJson(key(KEYS.meals), meals);
  },
  async getWater(): Promise<WaterLog[]> {
    return getJson(key(KEYS.water), []);
  },
  async saveWater(logs: WaterLog[]): Promise<void> {
    await setJson(key(KEYS.water), logs);
  },
  async getWeights(): Promise<WeightEntry[]> {
    return getJson(key(KEYS.weights), []);
  },
  async saveWeights(entries: WeightEntry[]): Promise<void> {
    await setJson(key(KEYS.weights), entries);
  },
  async getActivity(): Promise<ActivityDay[]> {
    return getJson(key(KEYS.activity), []);
  },
  async saveActivity(days: ActivityDay[]): Promise<void> {
    await setJson(key(KEYS.activity), days);
  },
  async getFavorites(): Promise<FavoriteFood[]> {
    return getJson(key(KEYS.favorites), []);
  },
  async saveFavorites(items: FavoriteFood[]): Promise<void> {
    await setJson(key(KEYS.favorites), items);
  },
  async getSleep(): Promise<SleepLog[]> {
    return getJson(key(KEYS.sleep), []);
  },
  async saveSleep(logs: SleepLog[]): Promise<void> {
    await setJson(key(KEYS.sleep), logs);
  },
  async getMood(): Promise<MoodLog[]> {
    return getJson(key(KEYS.mood), []);
  },
  async saveMood(logs: MoodLog[]): Promise<void> {
    await setJson(key(KEYS.mood), logs);
  },
  async getFasting(): Promise<FastingSession | null> {
    return getJson(key(KEYS.fasting), null);
  },
  async saveFasting(session: FastingSession | null): Promise<void> {
    if (!session) {
      await AsyncStorage.removeItem(key(KEYS.fasting));
      return;
    }
    await setJson(key(KEYS.fasting), session);
  },
  async getAiToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(KEYS.aiToken);
    } catch {
      return null;
    }
  },
  async setAiToken(token: string | null): Promise<void> {
    try {
      if (!token) {
        await SecureStore.deleteItemAsync(KEYS.aiToken);
        return;
      }
      await SecureStore.setItemAsync(KEYS.aiToken, token);
    } catch (e) {
      console.warn('[VitalTrack] Could not write the AI token to secure storage', e);
    }
  },

  async getGoogleSession(): Promise<import('./googleAuth').GoogleSession | null> {
    try {
      const raw = await SecureStore.getItemAsync(KEYS.googleSession);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  async setGoogleSession(session: import('./googleAuth').GoogleSession): Promise<void> {
    try {
      await SecureStore.setItemAsync(KEYS.googleSession, JSON.stringify(session));
    } catch (e) {
      console.warn('[VitalTrack] Could not persist the Google session', e);
    }
  },

  async clearGoogleSession(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(KEYS.googleSession);
    } catch {
      // ignore
    }
  },
};
