export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type MealSource = 'manual' | 'ai-photo' | 'barcode' | 'search' | 'favorite';

export type NutrientTargets = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export type MealNutrients = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export type Meal = {
  id: string;
  name: string;
  mealType: MealType;
  nutrients: MealNutrients;
  notes?: string;
  photoUri?: string;
  barcode?: string;
  source: MealSource;
  createdAt: string;
  dateKey: string;
};

export type FavoriteFood = {
  id: string;
  name: string;
  nutrients: MealNutrients;
  barcode?: string;
  defaultMealType?: MealType;
  createdAt: string;
  useCount: number;
};

export type WaterLog = {
  id: string;
  ml: number;
  createdAt: string;
  dateKey: string;
};

export type WeightEntry = {
  id: string;
  kg: number;
  createdAt: string;
  dateKey: string;
  source: 'manual' | 'health';
};

export type ActivityDay = {
  dateKey: string;
  steps: number;
  caloriesBurned: number;
  source: 'manual' | 'health' | 'estimated';
  updatedAt: string;
};

export type SleepLog = {
  id: string;
  dateKey: string;
  bedTime: string;
  wakeTime: string;
  hours: number;
  quality: 1 | 2 | 3 | 4 | 5;
  notes?: string;
  createdAt: string;
};

export type MoodLog = {
  id: string;
  dateKey: string;
  mood: 1 | 2 | 3 | 4 | 5;
  energy: 1 | 2 | 3 | 4 | 5;
  note?: string;
  createdAt: string;
};

export type FastingSession = {
  id: string;
  startedAt: string;
  endedAt?: string;
  goalHours: number;
  active: boolean;
};

export type ReminderSettings = {
  waterEnabled: boolean;
  waterIntervalHours: number;
  mealRemindersEnabled: boolean;
  breakfastTime: string;
  lunchTime: string;
  dinnerTime: string;
};

export type UserProfile = {
  id: string;
  name: string;
  email: string;
  passwordHash?: string;
  authProvider?: 'local' | 'google';
  picture?: string;
  age?: number;
  sex?: 'male' | 'female' | 'other';
  heightCm?: number;
  goalWeightKg?: number;
  stepGoal?: number;
  activityLevel?: 'sedentary' | 'light' | 'moderate' | 'active';
  dailyTargets: NutrientTargets;
  waterGoalMl: number;
  mealTargets: Record<MealType, NutrientTargets>;
  reminders: ReminderSettings;
  fastingGoalHours?: number;
  createdAt: string;
};

export type AuthSession = {
  userId: string;
  email: string;
  name: string;
  provider: 'local' | 'google';
  picture?: string;
};

export type AiFoodAnalysis = {
  name: string;
  mealType: MealType;
  nutrients: MealNutrients;
  confidence: number;
  notes: string;
};

export type CatalogFood = {
  name: string;
  barcode?: string;
  brand?: string;
  nutrients: MealNutrients;
  imageUrl?: string;
};

export type DailySummary = {
  dateKey: string;
  intake: MealNutrients;
  burned: number;
  net: number;
  waterMl: number;
  meals: Meal[];
  weightKg?: number;
  sleepHours?: number;
  mood?: number;
  energy?: number;
};

export type WeeklyInsight = {
  avgCalories: number;
  avgBurned: number;
  avgWater: number;
  avgSleep: number;
  loggingStreak: number;
  proteinHitDays: number;
  calorieHitDays: number;
  bestDayKey?: string;
  tip: string;
};
