import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { syncReminders } from '../services/reminders';
import { setManualBurn, syncWithPhoneHealth } from '../services/health';
import {
  clearGoogleSession,
  fetchGoogleProfile,
  loadGoogleSession,
  saveGoogleSession,
  type GoogleSession,
} from '../services/googleAuth';
import { pullAllFromSheets, pushAllToSheets, spreadsheetUrl } from '../services/googleSheetsDb';
import { storage } from '../services/storage';
import type {
  ActivityDay,
  AuthSession,
  DailySummary,
  FavoriteFood,
  FastingSession,
  Meal,
  MealNutrients,
  MealSource,
  MealType,
  MoodLog,
  ReminderSettings,
  SleepLog,
  UserProfile,
  WaterLog,
  WeightEntry,
} from '../types';
import {
  addNutrients,
  dateKey,
  defaultDailyTargets,
  defaultMealTargets,
  defaultReminders,
  emptyNutrients,
  hashPassword,
  newId,
} from '../utils/helpers';

type MealInput = {
  name: string;
  mealType: MealType;
  nutrients: MealNutrients;
  notes?: string;
  photoUri?: string;
  barcode?: string;
  source: MealSource;
};

type AppContextValue = {
  ready: boolean;
  session: AuthSession | null;
  profile: UserProfile | null;
  meals: Meal[];
  water: WaterLog[];
  weights: WeightEntry[];
  activity: ActivityDay[];
  favorites: FavoriteFood[];
  sleep: SleepLog[];
  mood: MoodLog[];
  fasting: FastingSession | null;
  aiToken: string | null;
  googleSession: GoogleSession | null;
  sheetsUrl: string | null;
  sheetsSyncing: boolean;
  todaySummary: DailySummary;
  register: (name: string, email: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (accessToken: string, refreshToken?: string, expiresIn?: number) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  setAiToken: (token: string | null) => Promise<void>;
  addMeal: (input: MealInput) => Promise<Meal>;
  deleteMeal: (id: string) => Promise<void>;
  addWater: (ml: number) => Promise<void>;
  addWeight: (kg: number) => Promise<void>;
  updateReminders: (reminders: ReminderSettings) => Promise<void>;
  syncHealth: () => Promise<string>;
  setBurnedCalories: (calories: number, steps?: number) => Promise<void>;
  summaryForDate: (key: string) => DailySummary;
  addFavorite: (item: Omit<FavoriteFood, 'id' | 'createdAt' | 'useCount'>) => Promise<void>;
  removeFavorite: (id: string) => Promise<void>;
  logFavorite: (id: string, mealType?: MealType) => Promise<void>;
  addSleep: (input: Omit<SleepLog, 'id' | 'createdAt' | 'dateKey'>) => Promise<void>;
  addMood: (input: Omit<MoodLog, 'id' | 'createdAt' | 'dateKey'>) => Promise<void>;
  startFasting: (goalHours?: number) => Promise<void>;
  endFasting: () => Promise<void>;
  syncGoogleSheets: () => Promise<string>;
};

const AppContext = createContext<AppContextValue | null>(null);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EMPTY_LOGS = {
  meals: [] as Meal[],
  water: [] as WaterLog[],
  weights: [] as WeightEntry[],
  activity: [] as ActivityDay[],
  favorites: [] as FavoriteFood[],
  sleep: [] as SleepLog[],
  mood: [] as MoodLog[],
  fasting: null as FastingSession | null,
};

/** Keeps a stray NaN or negative value from poisoning every daily total. */
function safeNumber(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function safeNutrients(input: MealNutrients): MealNutrients {
  return {
    calories: safeNumber(input.calories),
    protein: safeNumber(input.protein),
    carbs: safeNumber(input.carbs),
    fat: safeNumber(input.fat),
    fiber: safeNumber(input.fiber),
  };
}

function buildGoogleProfile(user: {
  id: string;
  email: string;
  name: string;
  picture?: string;
}): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    authProvider: 'google',
    picture: user.picture,
    dailyTargets: defaultDailyTargets(),
    waterGoalMl: 2500,
    stepGoal: 8000,
    mealTargets: defaultMealTargets(),
    reminders: defaultReminders(),
    fastingGoalHours: 16,
    createdAt: new Date().toISOString(),
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [water, setWater] = useState<WaterLog[]>([]);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [activity, setActivity] = useState<ActivityDay[]>([]);
  const [favorites, setFavorites] = useState<FavoriteFood[]>([]);
  const [sleep, setSleep] = useState<SleepLog[]>([]);
  const [mood, setMood] = useState<MoodLog[]>([]);
  const [fasting, setFasting] = useState<FastingSession | null>(null);
  const [aiToken, setAiTokenState] = useState<string | null>(null);
  const [googleSession, setGoogleSession] = useState<GoogleSession | null>(null);
  const [sheetsSyncing, setSheetsSyncing] = useState(false);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const googleRef = useRef<GoogleSession | null>(null);
  const payloadRef = useRef({
    profile: null as UserProfile | null,
    meals: [] as Meal[],
    water: [] as WaterLog[],
    weights: [] as WeightEntry[],
    activity: [] as ActivityDay[],
    favorites: [] as FavoriteFood[],
    sleep: [] as SleepLog[],
    mood: [] as MoodLog[],
    fasting: null as FastingSession | null,
  });

  useEffect(() => {
    googleRef.current = googleSession;
  }, [googleSession]);

  useEffect(() => {
    payloadRef.current = {
      profile,
      meals,
      water,
      weights,
      activity,
      favorites,
      sleep,
      mood,
      fasting,
    };
  }, [profile, meals, water, weights, activity, favorites, sleep, mood, fasting]);

  const persistLocalMirror = useCallback(async (next: typeof payloadRef.current) => {
    await Promise.all([
      next.profile
        ? storage.saveUsers(
            (await storage.getUsers())
              .filter((u) => u.id !== next.profile!.id)
              .concat(next.profile)
          )
        : Promise.resolve(),
      storage.saveMeals(next.meals),
      storage.saveWater(next.water),
      storage.saveWeights(next.weights),
      storage.saveActivity(next.activity),
      storage.saveFavorites(next.favorites),
      storage.saveSleep(next.sleep),
      storage.saveMood(next.mood),
      storage.saveFasting(next.fasting),
    ]);
  }, []);

  const scheduleSheetsPush = useCallback(() => {
    if (!googleRef.current) return;
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(async () => {
      const g = googleRef.current;
      if (!g) return;
      try {
        setSheetsSyncing(true);
        const updated = await pushAllToSheets(g, payloadRef.current);
        googleRef.current = updated;
        setGoogleSession(updated);
        await saveGoogleSession(updated);
      } catch (e) {
        console.warn('[VitalTrack] Sheets sync failed', e);
      } finally {
        setSheetsSyncing(false);
      }
    }, 900);
  }, []);

  const applyPayload = useCallback(
    async (
      next: typeof payloadRef.current,
      opts?: { skipSheets?: boolean; skipLocal?: boolean }
    ) => {
      setProfile(next.profile);
      setMeals(next.meals);
      setWater(next.water);
      setWeights(next.weights);
      setActivity(next.activity);
      setFavorites(next.favorites);
      setSleep(next.sleep);
      setMood(next.mood);
      setFasting(next.fasting);
      payloadRef.current = next;
      if (!opts?.skipLocal) await persistLocalMirror(next);
      if (!opts?.skipSheets) scheduleSheetsPush();
    },
    [persistLocalMirror, scheduleSheetsPush]
  );

  const refreshProfile = useCallback(async (userId: string) => {
    const users = await storage.getUsers();
    setProfile(users.find((u) => u.id === userId) ?? null);
  }, []);

  /** Reads the signed-in account's logs out of storage into state. */
  const hydrateLogs = useCallback(async () => {
    const [mealList, waterList, weightList, activityList, favoriteList, sleepList, moodList, fastingSession] =
      await Promise.all([
        storage.getMeals(),
        storage.getWater(),
        storage.getWeights(),
        storage.getActivity(),
        storage.getFavorites(),
        storage.getSleep(),
        storage.getMood(),
        storage.getFasting(),
      ]);
    setMeals(mealList);
    setWater(waterList);
    setWeights(weightList);
    setActivity(activityList);
    setFavorites(favoriteList);
    setSleep(sleepList);
    setMood(moodList);
    setFasting(fastingSession);
    payloadRef.current = {
      ...payloadRef.current,
      meals: mealList,
      water: waterList,
      weights: weightList,
      activity: activityList,
      favorites: favoriteList,
      sleep: sleepList,
      mood: moodList,
      fasting: fastingSession,
    };
  }, []);

  const clearLogs = useCallback(() => {
    setMeals(EMPTY_LOGS.meals);
    setWater(EMPTY_LOGS.water);
    setWeights(EMPTY_LOGS.weights);
    setActivity(EMPTY_LOGS.activity);
    setFavorites(EMPTY_LOGS.favorites);
    setSleep(EMPTY_LOGS.sleep);
    setMood(EMPTY_LOGS.mood);
    setFasting(EMPTY_LOGS.fasting);
    payloadRef.current = { profile: null, ...EMPTY_LOGS };
  }, []);

  const loadAll = useCallback(async () => {
    const sess = await storage.getSession();
    if (sess) {
      storage.setScope(sess.userId);
      await storage.claimLegacyData(sess.userId);
    } else {
      storage.setScope(null);
    }

    const [token, gSession] = await Promise.all([storage.getAiToken(), loadGoogleSession()]);

    setAiTokenState(token);
    setGoogleSession(gSession);
    googleRef.current = gSession;

    if (gSession && sess?.provider === 'google') {
      try {
        const pulled = await pullAllFromSheets(gSession);
        setGoogleSession(pulled.session);
        googleRef.current = pulled.session;
        await saveGoogleSession(pulled.session);
        const profileData =
          pulled.payload.profile ||
          buildGoogleProfile(gSession.user);
        await applyPayload(
          {
            profile: profileData,
            meals: pulled.payload.meals,
            water: pulled.payload.water,
            weights: pulled.payload.weights,
            activity: pulled.payload.activity,
            favorites: pulled.payload.favorites,
            sleep: pulled.payload.sleep,
            mood: pulled.payload.mood,
            fasting: pulled.payload.fasting,
          },
          { skipSheets: true }
        );
        setSession(sess);
        if (profileData.reminders) await syncReminders(profileData.reminders);
      } catch (e) {
        console.warn('[VitalTrack] Could not pull Google Sheets, using local cache', e);
        setSession(sess);
        await hydrateLogs();
        if (sess) await refreshProfile(sess.userId);
      }
    } else {
      setSession(
        sess
          ? {
              ...sess,
              provider: sess.provider || 'local',
            }
          : null
      );
      if (sess) {
        await hydrateLogs();
        await refreshProfile(sess.userId);
      } else {
        clearLogs();
      }
    }

    setReady(true);
  }, [applyPayload, clearLogs, hydrateLogs, refreshProfile]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // A pending debounced push must not outlive the provider.
  useEffect(
    () => () => {
      if (syncTimer.current) clearTimeout(syncTimer.current);
    },
    []
  );

  const summaryForDate = useCallback(
    (key: string): DailySummary => {
      const dayMeals = meals.filter((m) => m.dateKey === key);
      const intake = dayMeals.reduce(
        (acc, m) => addNutrients(acc, m.nutrients),
        emptyNutrients()
      );
      const burned =
        activity.find((a) => a.dateKey === key)?.caloriesBurned ?? 0;
      const waterMl = water
        .filter((w) => w.dateKey === key)
        .reduce((sum, w) => sum + w.ml, 0);
      const weightKg = weights
        .filter((w) => w.dateKey === key)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.kg;
      const sleepEntry = sleep
        .filter((s) => s.dateKey === key)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      const moodEntry = mood
        .filter((m) => m.dateKey === key)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

      return {
        dateKey: key,
        intake,
        burned,
        net: intake.calories - burned,
        waterMl,
        meals: dayMeals.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        weightKg,
        sleepHours: sleepEntry?.hours,
        mood: moodEntry?.mood,
        energy: moodEntry?.energy,
      };
    },
    [activity, meals, mood, sleep, water, weights]
  );

  const todaySummary = useMemo(
    () => summaryForDate(dateKey()),
    [summaryForDate]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const trimmedName = name.trim();
      const normalized = email.trim().toLowerCase();
      if (!trimmedName) {
        throw new Error('Enter your name.');
      }
      if (!EMAIL_PATTERN.test(normalized)) {
        throw new Error('Enter a valid email address.');
      }
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters.');
      }
      const users = await storage.getUsers();
      if (users.some((u) => u.email === normalized)) {
        throw new Error('An account with this email already exists.');
      }

      const user: UserProfile = {
        id: newId(),
        name: trimmedName,
        email: normalized,
        passwordHash: await hashPassword(password),
        authProvider: 'local',
        dailyTargets: defaultDailyTargets(),
        waterGoalMl: 2500,
        stepGoal: 8000,
        mealTargets: defaultMealTargets(),
        reminders: defaultReminders(),
        fastingGoalHours: 16,
        createdAt: new Date().toISOString(),
      };

      await storage.saveUsers([...users, user]);
      const nextSession: AuthSession = {
        userId: user.id,
        email: user.email,
        name: user.name,
        provider: 'local',
      };
      await storage.setSession(nextSession);
      storage.setScope(user.id);
      clearLogs();
      payloadRef.current = { profile: user, ...EMPTY_LOGS };
      setSession(nextSession);
      setProfile(user);
      await syncReminders(user.reminders);
    },
    [clearLogs]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const users = await storage.getUsers();
      const normalized = email.trim().toLowerCase();
      const user = users.find((u) => u.email === normalized);
      if (!user) throw new Error('No account found for that email.');
      if (user.authProvider === 'google' || !user.passwordHash) {
        throw new Error('This account uses Google Sign-In.');
      }
      const hash = await hashPassword(password);
      if (hash !== user.passwordHash) throw new Error('Incorrect password.');
      const nextSession: AuthSession = {
        userId: user.id,
        email: user.email,
        name: user.name,
        provider: 'local',
      };
      await storage.setSession(nextSession);
      storage.setScope(user.id);
      await storage.claimLegacyData(user.id);
      setSession(nextSession);
      setProfile(user);
      payloadRef.current = { ...payloadRef.current, profile: user };
      await hydrateLogs();
      await syncReminders(user.reminders);
    },
    [hydrateLogs]
  );

  const loginWithGoogle = useCallback(
    async (accessToken: string, refreshToken?: string, expiresIn?: number) => {
      const user = await fetchGoogleProfile(accessToken);
      let gSession: GoogleSession = {
        user,
        tokens: {
          accessToken,
          refreshToken,
          expiresAt: Date.now() + (expiresIn || 3600) * 1000,
        },
        spreadsheetId: null,
      };

      // Reuse spreadsheet id if same Google user signed in before
      const previous = await loadGoogleSession();
      if (previous?.user.id === user.id && previous.spreadsheetId) {
        gSession.spreadsheetId = previous.spreadsheetId;
      }

      const pulled = await pullAllFromSheets(gSession);
      gSession = pulled.session;
      await saveGoogleSession(gSession);
      setGoogleSession(gSession);
      googleRef.current = gSession;

      const profileData = pulled.payload.profile || buildGoogleProfile(user);
      // Keep Google identity fields fresh
      profileData.name = user.name;
      profileData.email = user.email;
      profileData.picture = user.picture;
      profileData.authProvider = 'google';
      profileData.id = user.id;

      const nextSession: AuthSession = {
        userId: user.id,
        email: user.email,
        name: user.name,
        provider: 'google',
        picture: user.picture,
      };
      await storage.setSession(nextSession);
      storage.setScope(user.id);
      await storage.claimLegacyData(user.id);
      setSession(nextSession);

      await applyPayload(
        {
          profile: profileData,
          meals: pulled.payload.meals,
          water: pulled.payload.water,
          weights: pulled.payload.weights,
          activity: pulled.payload.activity,
          favorites: pulled.payload.favorites,
          sleep: pulled.payload.sleep,
          mood: pulled.payload.mood,
          fasting: pulled.payload.fasting,
        },
        { skipSheets: pulled.payload.profile ? true : false }
      );

      // First-time user: push empty profile scaffold to Sheets
      if (!pulled.payload.profile) {
        scheduleSheetsPush();
      }

      await syncReminders(profileData.reminders);
    },
    [applyPayload, scheduleSheetsPush]
  );

  const logout = useCallback(async () => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
    await storage.setSession(null);
    await clearGoogleSession();
    storage.setScope(null);
    setSession(null);
    setProfile(null);
    setGoogleSession(null);
    googleRef.current = null;
    clearLogs();
  }, [clearLogs]);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (!profile) return;
      const nextProfile = { ...profile, ...patch, id: profile.id, email: profile.email };
      const users = await storage.getUsers();
      await storage.saveUsers(
        users.some((u) => u.id === nextProfile.id)
          ? users.map((u) => (u.id === nextProfile.id ? nextProfile : u))
          : [...users, nextProfile]
      );
      await applyPayload({ ...payloadRef.current, profile: nextProfile });
      if (session) {
        const nextSession = { ...session, name: nextProfile.name };
        await storage.setSession(nextSession);
        setSession(nextSession);
      }
    },
    [applyPayload, profile, session]
  );

  const setAiToken = useCallback(async (token: string | null) => {
    await storage.setAiToken(token);
    setAiTokenState(token);
  }, []);

  /*
   * Every mutation below builds on payloadRef.current rather than on the state
   * captured at render time. Two taps that land in the same render (a double
   * tapped quick-add, say) would otherwise both start from the same array and
   * the second write would drop the first entry.
   */

  const addMeal = useCallback(
    async (input: MealInput) => {
      const meal: Meal = {
        id: newId(),
        ...input,
        nutrients: safeNutrients(input.nutrients),
        createdAt: new Date().toISOString(),
        dateKey: dateKey(),
      };
      const current = payloadRef.current;
      await applyPayload({ ...current, meals: [meal, ...current.meals] });
      return meal;
    },
    [applyPayload]
  );

  const deleteMeal = useCallback(
    async (id: string) => {
      const current = payloadRef.current;
      await applyPayload({ ...current, meals: current.meals.filter((m) => m.id !== id) });
    },
    [applyPayload]
  );

  const addWater = useCallback(
    async (ml: number) => {
      if (!Number.isFinite(ml) || ml <= 0) return;
      const entry: WaterLog = {
        id: newId(),
        ml,
        createdAt: new Date().toISOString(),
        dateKey: dateKey(),
      };
      const current = payloadRef.current;
      await applyPayload({ ...current, water: [entry, ...current.water] });
    },
    [applyPayload]
  );

  const addWeight = useCallback(
    async (kg: number) => {
      if (!Number.isFinite(kg) || kg <= 0) return;
      const entry: WeightEntry = {
        id: newId(),
        kg,
        createdAt: new Date().toISOString(),
        dateKey: dateKey(),
        source: 'manual',
      };
      const current = payloadRef.current;
      await applyPayload({ ...current, weights: [entry, ...current.weights] });
    },
    [applyPayload]
  );

  const updateReminders = useCallback(
    async (reminders: ReminderSettings) => {
      await updateProfile({ reminders });
      await syncReminders(reminders);
    },
    [updateProfile]
  );

  const syncHealth = useCallback(async () => {
    const result = await syncWithPhoneHealth();
    const list = await storage.getActivity();
    await applyPayload({ ...payloadRef.current, activity: list });
    return result.message;
  }, [applyPayload]);

  const setBurnedCalories = useCallback(
    async (calories: number, steps = 0) => {
      const existing = payloadRef.current.activity.find((a) => a.dateKey === dateKey());
      await setManualBurn(calories, steps || existing?.steps || 0);
      const list = await storage.getActivity();
      await applyPayload({ ...payloadRef.current, activity: list });
    },
    [applyPayload]
  );

  const addFavorite = useCallback(
    async (item: Omit<FavoriteFood, 'id' | 'createdAt' | 'useCount'>) => {
      const current = payloadRef.current;
      const exists = current.favorites.find(
        (f) => f.name.toLowerCase() === item.name.toLowerCase() && f.barcode === item.barcode
      );
      if (exists) return;
      const next: FavoriteFood[] = [
        {
          ...item,
          id: newId(),
          createdAt: new Date().toISOString(),
          useCount: 0,
        },
        ...current.favorites,
      ];
      await applyPayload({ ...current, favorites: next });
    },
    [applyPayload]
  );

  const removeFavorite = useCallback(
    async (id: string) => {
      const current = payloadRef.current;
      await applyPayload({
        ...current,
        favorites: current.favorites.filter((f) => f.id !== id),
      });
    },
    [applyPayload]
  );

  const logFavorite = useCallback(
    async (id: string, mealType?: MealType) => {
      const fav = payloadRef.current.favorites.find((f) => f.id === id);
      if (!fav) return;
      await addMeal({
        name: fav.name,
        mealType: mealType || fav.defaultMealType || 'snack',
        nutrients: fav.nutrients,
        source: 'favorite',
        barcode: fav.barcode,
      });
      const current = payloadRef.current;
      await applyPayload({
        ...current,
        favorites: current.favorites.map((f) =>
          f.id === id ? { ...f, useCount: f.useCount + 1 } : f
        ),
      });
    },
    [addMeal, applyPayload]
  );

  const addSleep = useCallback(
    async (input: Omit<SleepLog, 'id' | 'createdAt' | 'dateKey'>) => {
      const entry: SleepLog = {
        ...input,
        id: newId(),
        dateKey: dateKey(),
        createdAt: new Date().toISOString(),
      };
      const current = payloadRef.current;
      await applyPayload({ ...current, sleep: [entry, ...current.sleep] });
    },
    [applyPayload]
  );

  const addMood = useCallback(
    async (input: Omit<MoodLog, 'id' | 'createdAt' | 'dateKey'>) => {
      const entry: MoodLog = {
        ...input,
        id: newId(),
        dateKey: dateKey(),
        createdAt: new Date().toISOString(),
      };
      const current = payloadRef.current;
      await applyPayload({ ...current, mood: [entry, ...current.mood] });
    },
    [applyPayload]
  );

  const startFasting = useCallback(
    async (goalHours?: number) => {
      // A second tap must not silently reset the window that is already running.
      if (payloadRef.current.fasting?.active) return;
      const sessionFast: FastingSession = {
        id: newId(),
        startedAt: new Date().toISOString(),
        goalHours: goalHours || profile?.fastingGoalHours || 16,
        active: true,
      };
      await applyPayload({ ...payloadRef.current, fasting: sessionFast });
    },
    [applyPayload, profile?.fastingGoalHours]
  );

  const endFasting = useCallback(async () => {
    const current = payloadRef.current;
    if (!current.fasting) return;
    await applyPayload({
      ...current,
      fasting: {
        ...current.fasting,
        endedAt: new Date().toISOString(),
        active: false,
      },
    });
  }, [applyPayload]);

  const syncGoogleSheets = useCallback(async () => {
    const g = googleRef.current;
    if (!g) throw new Error('Sign in with Google to use Sheets as your database.');
    setSheetsSyncing(true);
    try {
      // Pull first, then push local (local wins on conflict for this manual sync)
      const pulled = await pullAllFromSheets(g);
      // Prefer non-empty local collections over empty remote when merging simply:
      const merged = {
        profile: payloadRef.current.profile || pulled.payload.profile,
        meals: payloadRef.current.meals.length ? payloadRef.current.meals : pulled.payload.meals,
        water: payloadRef.current.water.length ? payloadRef.current.water : pulled.payload.water,
        weights: payloadRef.current.weights.length
          ? payloadRef.current.weights
          : pulled.payload.weights,
        activity: payloadRef.current.activity.length
          ? payloadRef.current.activity
          : pulled.payload.activity,
        favorites: payloadRef.current.favorites.length
          ? payloadRef.current.favorites
          : pulled.payload.favorites,
        sleep: payloadRef.current.sleep.length ? payloadRef.current.sleep : pulled.payload.sleep,
        mood: payloadRef.current.mood.length ? payloadRef.current.mood : pulled.payload.mood,
        fasting: payloadRef.current.fasting || pulled.payload.fasting,
      };
      const updated = await pushAllToSheets(pulled.session, merged);
      googleRef.current = updated;
      setGoogleSession(updated);
      await saveGoogleSession(updated);
      await applyPayload(merged, { skipSheets: true });
      return `Synced to Google Sheets (${updated.spreadsheetId}).`;
    } finally {
      setSheetsSyncing(false);
    }
  }, [applyPayload]);

  const sheetsUrl = googleSession?.spreadsheetId
    ? spreadsheetUrl(googleSession.spreadsheetId)
    : null;

  const value: AppContextValue = {
    ready,
    session,
    profile,
    meals,
    water,
    weights,
    activity,
    favorites,
    sleep,
    mood,
    fasting,
    aiToken,
    googleSession,
    sheetsUrl,
    sheetsSyncing,
    todaySummary,
    register,
    login,
    loginWithGoogle,
    logout,
    updateProfile,
    setAiToken,
    addMeal,
    deleteMeal,
    addWater,
    addWeight,
    updateReminders,
    syncHealth,
    setBurnedCalories,
    summaryForDate,
    addFavorite,
    removeFavorite,
    logFavorite,
    addSleep,
    addMood,
    startFasting,
    endFasting,
    syncGoogleSheets,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
