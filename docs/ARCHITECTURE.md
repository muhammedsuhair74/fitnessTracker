# Architecture

How VitalTrack is structured: folders, navigation, state, storage, and external APIs.

## High-level diagram

```mermaid
flowchart TB
  subgraph UI["UI — Expo Router"]
    Auth["(auth) login / register"]
    Tabs["(tabs) Today · Meals · Progress · Wellness · Settings"]
    Stack["Stack screens: add-meal, barcode, favorites, fasting, sleep, mood, …"]
  end

  subgraph State["State"]
    Ctx["AppContext — src/context/AppContext.tsx"]
  end

  subgraph Services["Services — src/services"]
    Storage["storage.ts — AsyncStorage + SecureStore"]
    AI["aiFood.ts — OpenAI Vision"]
    OFF["openFoodFacts.ts — barcode / search"]
    Remind["reminders.ts — notifications"]
    Health["health.ts — activity bridge"]
    Insights["insights.ts — BMI, TDEE, weekly tips"]
  end

  subgraph External["External"]
    OpenAI["OpenAI API"]
    FoodFacts["Open Food Facts API"]
    Notif["OS notifications"]
  end

  Auth --> Ctx
  Tabs --> Ctx
  Stack --> Ctx
  Ctx --> Storage
  Ctx --> Remind
  Ctx --> Health
  Stack --> AI
  Stack --> OFF
  Tabs --> Insights
  AI --> OpenAI
  OFF --> FoodFacts
  Remind --> Notif
  Storage --> Device[("Device storage")]
```

---

## Tech stack

| Layer | Choice |
|-------|--------|
| Framework | Expo SDK **57** + React Native **0.86** |
| Language | TypeScript (strict) |
| Navigation | **Expo Router** (file-based) |
| UI | React Native + custom components + `expo-linear-gradient` |
| Charts | `react-native-gifted-charts` |
| Local DB | `@react-native-async-storage/async-storage` |
| Secrets | `expo-secure-store` (AI token) |
| Camera / barcode | `expo-camera`, `expo-image-picker` |
| Notifications | `expo-notifications` |

There is **no backend** today. Accounts and health logs live on the device.

---

## Directory map

```
Health APP/
├── app/                      # Routes (Expo Router)
│   ├── _layout.tsx           # Root: providers + Stack
│   ├── index.tsx             # Auth redirect
│   ├── (auth)/               # Unauthenticated flow
│   ├── (tabs)/               # Main tab navigator
│   ├── add-meal.tsx
│   ├── barcode.tsx
│   ├── food-search.tsx
│   ├── favorites.tsx
│   ├── fasting.tsx
│   ├── sleep.tsx
│   ├── mood.tsx
│   ├── water.tsx
│   ├── weight.tsx
│   └── goals.tsx
├── src/
│   ├── components/
│   │   ├── ui.tsx            # UI kit: Card, Button, Field, Ring, ListRow…
│   │   └── MealCard.tsx
│   ├── context/AppContext.tsx
│   ├── services/             # Side effects & I/O
│   ├── theme/                # Design system
│   │   ├── colors.ts         # Palette, gradients, tonal roles
│   │   ├── tokens.ts         # Spacing, radii, shadows, typography
│   │   └── index.ts
│   ├── types/index.ts        # Domain models
│   └── utils/helpers.ts
├── assets/                   # Icons, splash
├── docs/                     # This documentation
├── app.json                  # Expo config, permissions, plugins
├── package.json
└── babel.config.js
```

---

## Navigation

### Root flow

1. `app/index.tsx` checks `session`.
2. Logged in → `/(tabs)`.
3. Logged out → `/(auth)/login`.

### Tabs (`app/(tabs)/`)

| Tab | File | Role |
|-----|------|------|
| Today | `index.tsx` | Daily calories, water, quick actions |
| Meals | `meals.tsx` | Today’s meals + filters |
| Progress | `progress.tsx` | Charts, weekly insight, burned calories |
| Wellness | `wellness.tsx` | Fasting, sleep, mood, barcode hub, share |
| Settings | `settings.tsx` | AI token, reminders, links |

### Stack screens

Pushed from tabs (no tab bar): meal logging, barcode, search, favorites, fasting, sleep, mood, water, weight, goals.

---

## State management

All mutable app data flows through **`AppProvider`** (`src/context/AppContext.tsx`).

Responsibilities:

- Session + profile
- Meals, water, weights, activity
- Favorites, sleep, mood, fasting
- AI token (via SecureStore)
- Derived `todaySummary` / `summaryForDate`
- Mutations: `addMeal`, `addWater`, `syncHealth`, `startFasting`, …

Screens call `useApp()` — they do not talk to AsyncStorage directly.

### Domain types

Defined in `src/types/index.ts`:

- `Meal`, `FavoriteFood`, `WaterLog`, `WeightEntry`
- `SleepLog`, `MoodLog`, `FastingSession`
- `UserProfile`, `NutrientTargets`, `DailySummary`, `WeeklyInsight`

---

## Persistence

| Data | Store | Key / API |
|------|--------|-----------|
| Users (incl. password hash) | AsyncStorage | `vt_users` |
| Session | AsyncStorage | `vt_session` |
| Meals, water, weights, activity | AsyncStorage | `vt_*` |
| Favorites, sleep, mood, fasting | AsyncStorage | `vt_*` |
| OpenAI API token | SecureStore | `vt_ai_token` |

Implementation: `src/services/storage.ts`.

> **Known limitation:** logs are not yet scoped per `userId`. Multiple accounts on one device share the same meal/water keys. See review notes / future work.

---

## External integrations

### 0. Google Sign-In + Google Sheets (cloud DB)

- Config: `src/config/google.ts` + `app.json` → `extra`
- Auth: `src/services/googleAuth.ts` (`expo-auth-session`)
- DB: `src/services/googleSheetsDb.ts` (Sheets API v4)
- Sync: `AppContext` debounced push / pull on login
- Setup guide: [GOOGLE_SHEETS.md](./GOOGLE_SHEETS.md)

### 1. OpenAI (meal photos)

- File: `src/services/aiFood.ts`
- Model: `gpt-4o-mini` (vision)
- Input: meal photo → base64 → chat completions
- Output: name, meal type, nutrients, confidence

### 2. Open Food Facts (barcode + search)

- File: `src/services/openFoodFacts.ts`
- Barcode: `GET /api/v2/product/{code}.json`
- Search: `cgi/search.pl?...`
- No API key; send a descriptive `User-Agent`

### 3. Notifications

- File: `src/services/reminders.ts`
- Water: repeating time-interval trigger
- Meals: daily triggers at configured HH:MM
- Rescheduled on login / when Settings save reminders

### 4. Health platforms

- File: `src/services/health.ts`
- Today: local/estimated activity (Expo Go friendly)
- Future: HealthKit (iOS) / Health Connect (Android) behind the same `syncWithPhoneHealth()` API

### 5. Insights

- File: `src/services/insights.ts`
- BMI, TDEE estimate, logging streak, weekly tip text, shareable day summary

---

## Feature → code map

| Feature | Primary files |
|---------|----------------|
| Login / register | `app/(auth)/*`, `AppContext` auth methods |
| Photo AI calories | `app/add-meal.tsx`, `aiFood.ts` |
| Barcode | `app/barcode.tsx`, `openFoodFacts.ts` |
| Food search | `app/food-search.tsx` |
| Favorites | `app/favorites.tsx` |
| Charts | `app/(tabs)/progress.tsx` |
| Reminders | `app/(tabs)/settings.tsx`, `reminders.ts` |
| Fasting | `app/fasting.tsx` |
| Sleep / mood | `app/sleep.tsx`, `app/mood.tsx` |
| Goals / BMI | `app/goals.tsx`, `insights.ts` |

---

## Configuration

`app.json` defines:

- App name / slug / scheme (`vitaltrack`)
- Bundle IDs
- Camera, photos, notification, health permission strings
- Expo plugins: router, secure-store, image-picker, notifications, camera, sharing, datetimepicker

---

## Security & privacy notes

- AI token stays in SecureStore (not AsyncStorage).
- Passwords are hashed (SHA-256) before storage — local demo only; not a production auth system.
- No server means data never leaves the device except when calling OpenAI / Open Food Facts / share sheet.
- Do not commit API keys or `.env` files.

---

## Future architecture directions

1. Per-user namespaced storage keys (or SQLite).
2. Real backend (auth, sync, multi-device).
3. Native HealthKit / Health Connect modules in a Dev Client.
4. Consistent Open Food Facts serving vs 100g nutrient basis.
5. Automated tests (Jest / Maestro) for logging and auth flows.
