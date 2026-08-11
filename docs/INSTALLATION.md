# Installation & running VitalTrack

This guide walks through installing dependencies and running the app on a phone or simulator.

## 1. Prerequisites

Install these first:

| Tool | Why | Check |
|------|-----|--------|
| [Node.js](https://nodejs.org/) 18+ (20/22 LTS preferred) | Runs Expo / Metro | `node -v` |
| npm (comes with Node) | Installs packages | `npm -v` |
| [Git](https://git-scm.com/) | Clone / push | `git --version` |
| [Expo Go](https://expo.dev/go) (optional) | Run on a physical phone | App Store / Play Store |
| [Xcode](https://developer.apple.com/xcode/) (macOS) | iOS Simulator | — |
| [Android Studio](https://developer.android.com/studio) | Android emulator | — |

Optional but useful:

- [Watchman](https://facebook.github.io/watchman/) (macOS) — faster file watching  
- [EAS CLI](https://docs.expo.dev/eas/) — cloud builds later: `npm i -g eas-cli`

---

## 2. Get the code

### From GitHub (after you push)

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
```

### From this machine (local folder)

```bash
cd "/path/to/Health APP"
# or whatever you named the clone
```

---

## 3. Install packages

Peer dependency conflicts can appear with React 19 / Expo 57. Use:

```bash
npm install --legacy-peer-deps
```

You should see `node_modules/` created and no hard failure at the end.

If install is corrupted:

```bash
rm -rf node_modules package-lock.json
npm install --legacy-peer-deps
```

---

## 4. Start the development server

```bash
npx expo start
```

Or:

```bash
npm start
```

Clear cache if Metro acts weird:

```bash
npx expo start --clear
```

Expo Dev Tools open in the terminal (and often in a browser). Note the URL like `exp://192.168.x.x:8081`.

---

## 5. Run on a device or simulator

### A) Physical phone (easiest)

1. Install **Expo Go**.
2. Phone and computer must be on the **same Wi‑Fi**.
3. Scan the QR code from the terminal.
   - **iOS:** Camera app → open in Expo Go  
   - **Android:** Expo Go → Scan QR  

If the QR fails (corporate Wi‑Fi / VLANs), press `s` in the terminal for tunnel mode, or:

```bash
npx expo start --tunnel
```

### B) iOS Simulator (macOS only)

```bash
npm run ios
# or from Expo: press i
```

Requires Xcode + Simulator installed.

### C) Android emulator

1. Open Android Studio → Device Manager → start an AVD.
2. Then:

```bash
npm run android
# or from Expo: press a
```

### D) Web (limited)

```bash
npm run web
```

Camera, SecureStore, notifications, and some native modules are limited or unavailable on web.

---

## 6. First-run app setup

1. **Create account** on the register screen.
2. (Optional) **Settings → AI token** — paste OpenAI key for photo calorie analysis.
3. Allow **notifications** when prompted (water / meal reminders).
4. Allow **camera** when scanning barcodes or taking meal photos.

---

## 7. Native development build (optional)

Expo Go is enough for most features. For **live Apple Health / Health Connect**, you need a custom native build:

```bash
npx expo prebuild
npx expo run:ios
# or
npx expo run:android
```

Then wire HealthKit / Health Connect SDKs into `src/services/health.ts`.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the health sync bridge design.

---

## 8. Verify install

```bash
# Typecheck
npx tsc --noEmit

# Confirm Expo can resolve the project
npx expo config --type public
```

A successful Metro bundle for iOS looks like a large JS download with HTTP `200` when hitting the bundler URL.

---

## 9. Environment / secrets

VitalTrack does **not** require a `.env` file for basic use.

| Secret | Where it lives | Notes |
|--------|----------------|--------|
| OpenAI API key | Entered in **Settings**, stored via `expo-secure-store` | Never commit keys to Git |
| Open Food Facts | Public API | No key |

If you later add env-based config, use `app.config.ts` + `.env` and keep secrets out of git (see `.gitignore`).

---

## 10. Common install issues

| Symptom | Fix |
|---------|-----|
| `ERESOLVE` / peer dependency errors | Always use `npm install --legacy-peer-deps` |
| `Cannot find module 'babel-preset-expo'` | `npm install -D babel-preset-expo --legacy-peer-deps` |
| App name / path with spaces | Quote paths; or rename folder to `Health-APP` |
| Expo Go can’t connect | Same Wi‑Fi, disable VPN, try `--tunnel` |
| Old Metro cache | `npx expo start --clear` |

More troubleshooting: [DEBUGGING.md](./DEBUGGING.md).

---

## Next steps

- Push to GitHub → [GITHUB.md](./GITHUB.md)  
- Understand structure → [ARCHITECTURE.md](./ARCHITECTURE.md)
