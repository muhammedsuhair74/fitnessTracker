# VitalTrack

Cross-platform health & calorie tracker for **iOS** and **Android**, built with **Expo SDK 57** and **React Native**.

Track meals (photo AI, barcode, search, manual), water, weight, fasting, sleep, and mood — with charts, reminders, and weekly insights.

---

## Quick start

```bash
# 1. Clone (after you push to GitHub)
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>

# 2. Install dependencies
npm install --legacy-peer-deps

# 3. Start Expo
npx expo start
```

Then:

- Scan the QR code with **Expo Go** (Android) or the Camera app (iOS), or
- Press `i` for iOS Simulator / `a` for Android emulator

> Folder name tip: if the project lives in `Health APP`, quote the path: `cd "/Users/you/Desktop/Health APP"`.

---

## Documentation

| Doc | What it covers |
|-----|----------------|
| [docs/INSTALLATION.md](docs/INSTALLATION.md) | Prerequisites, install, simulators, Expo Go, env notes |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | App structure, data flow, screens, services |
| [docs/GOOGLE_SHEETS.md](docs/GOOGLE_SHEETS.md) | Google Sign-In + Google Sheets as database |
| [docs/TESTING.md](docs/TESTING.md) | Jest + React Native Testing Library setup and suites |
| [docs/DEBUGGING.md](docs/DEBUGGING.md) | Common errors, logs, Metro, device debugging |
| [docs/GITHUB.md](docs/GITHUB.md) | Create repo, first push, branches, `.gitignore` |

---

## Features

- **Auth** — Google Sign-In or local register / login
- **Google Sheets DB** — meals and health logs synced to “VitalTrack DB”
- **AI photo calories** — OpenAI vision (API key in Settings)
- **Barcode scan** — Open Food Facts lookup (no key)
- **Food search** — search packaged foods by name
- **Favorites** — one-tap re-log
- **Manual meal entry** — calories + macros
- **Meal nutrient targets** — per breakfast/lunch/dinner/snack
- **Water + meal reminders** — local notifications
- **Fasting timer** — intermittent fasting windows
- **Sleep & mood** — recovery and energy check-ins
- **Progress charts** — intake vs burned, weight trend
- **BMI / TDEE** — body metrics and calorie suggestion
- **Share day summary** — native share / clipboard
- **Health sync bridge** — ready for Apple Health / Health Connect (native build)

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm start` / `npx expo start` | Start Metro / Expo Dev Tools |
| `npm run ios` | Open iOS Simulator |
| `npm run android` | Open Android emulator |
| `npm run web` | Run in browser (limited native APIs) |
| `npm test` | Run the full Jest suite |
| `npm run test:unit` / `test:ui` / `test:flow` | Run one layer of the suite |
| `npm run test:coverage` | Suite plus coverage summary |
| `npm run typecheck` | Typecheck (`tsc --noEmit`) |

Always install with:

```bash
npm install --legacy-peer-deps
```

---

## Project layout

```
app/                 Expo Router screens (file-based routes)
  (auth)/            Login & register
  (tabs)/            Today, Meals, Progress, Wellness, Settings
  add-meal.tsx       Photo / manual meal logging
  barcode.tsx        Barcode scanner
  ...
src/
  components/        Shared UI kit
  context/           App state (AppContext)
  services/          Storage, AI, Open Food Facts, reminders, health, insights
  theme/             Colors, tokens
  types/             TypeScript models
  utils/             Helpers
__tests__/           unit / ui / flow suites + fixtures
jest/                Jest setup and native module fakes
docs/                Architecture, install, testing, debug, GitHub guides
assets/              App icons & splash
```

---

## Configuration notes

- **Google login + Sheets:** set `expo.extra.googleWebClientId` (and iOS/Android IDs) in `app.json`. Full guide: [docs/GOOGLE_SHEETS.md](docs/GOOGLE_SHEETS.md).
- **AI calories:** Settings → paste OpenAI API key (`sk-...`). Stored in Expo SecureStore on device.
- **Barcode / search:** Uses [Open Food Facts](https://world.openfoodfacts.org/) — no API key.
- **Health platforms:** Full Apple Health / Health Connect needs a **development build** (`npx expo prebuild`), not Expo Go alone.

App IDs (see `app.json`):

- iOS: `com.vitaltrack.app`
- Android: `com.vitaltrack.app`

---

## Requirements

- Node.js **18+** (20 LTS or 22 recommended)
- npm **10+**
- Expo Go app on a phone, **or** Xcode (iOS) / Android Studio (emulator)
- macOS required for iOS Simulator

---

## License

See [LICENSE](LICENSE).
