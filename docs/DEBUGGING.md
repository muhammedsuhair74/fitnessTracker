# Debugging

Practical guide for fixing VitalTrack build, Metro, device, and feature issues.

## Quick checklist

1. Are you in the project root? (`package.json` visible)
2. Did you install with `npm install --legacy-peer-deps`?
3. Try a clean Metro start: `npx expo start --clear`
4. Phone and computer on the same network? (or use `--tunnel`)
5. Check the terminal red error first — it usually names the missing module or route

---

## Useful commands

```bash
# Clean start
npx expo start --clear

# Tunnel if LAN/QR fails
npx expo start --tunnel

# TypeScript errors
npx tsc --noEmit

# See resolved Expo config
npx expo config --type public

# Reinstall deps
rm -rf node_modules .expo
npm install --legacy-peer-deps

# Kill a stuck process on 8081 (macOS/Linux)
lsof -ti:8081 | xargs kill -9
```

---

## Install & Metro errors

### `ERESOLVE` / peer dependency conflict

**Cause:** React 19 / Expo 57 peer ranges disagree.  
**Fix:**

```bash
npm install --legacy-peer-deps
```

Always use that flag for this project.

### `Cannot find module 'babel-preset-expo'`

```bash
npm install -D babel-preset-expo --legacy-peer-deps
npx expo start --clear
```

### `Cannot find module 'react-native-worklets/plugin'`

Reanimated 4 needs worklets:

```bash
npx expo install react-native-worklets -- --legacy-peer-deps
```

Keep `babel.config.js` simple unless you need the Reanimated Babel plugin:

```js
module.exports = function (api) {
  api.cache(true);
  return { presets: ['babel-preset-expo'] };
};
```

### `Unable to resolve module … gesture-handler / Renderer/shims`

Usually a **version mismatch**. Align packages:

```bash
npx expo install --fix -- --legacy-peer-deps
npx expo start --clear
```

### `expo-router/internal/routing` / typed routes crash

Typed routes are disabled in `app.json` (`experiments.typedRoutes: false`). Don’t turn them on unless your Expo Router version fully supports them.

### Port already in use (`8081`)

```bash
lsof -ti:8081 | xargs kill -9
npx expo start
```

Or start on another port: `npx expo start --port 8082`.

---

## Device / Expo Go connection

| Problem | What to try |
|---------|-------------|
| QR does nothing | Install Expo Go; same Wi‑Fi; disable VPN |
| “Could not connect to server” | `npx expo start --tunnel` |
| Old UI after code change | Shake device → Reload; or `r` in terminal |
| Cache weirdness | `npx expo start --clear` |
| Path with spaces (`Health APP`) | Always quote: `cd "/Users/.../Health APP"` |

---

## Feature-specific debugging

### Login / register fails

- Password must be ≥ 6 characters.
- Email must be unique (stored lowercased).
- Data is local — clearing app storage wipes accounts.
- Inspect AsyncStorage in Flipper / React Native debugger if needed (keys `vt_users`, `vt_session`).

### AI photo analysis fails

1. Settings → confirm OpenAI key is saved.
2. Key must have access to `gpt-4o-mini` (or change model in `src/services/aiFood.ts`).
3. Watch for `401` → bad/revoked key.
4. Large photos can fail — retake with lower quality (picker already uses `quality: 0.7`).
5. Device needs network access to `api.openai.com`.

### Barcode / food search empty or errors

1. Network required (`world.openfoodfacts.org`).
2. Some products lack nutrition → app shows “nutrition data is missing”.
3. Camera permission denied → use manual barcode field.
4. Check `User-Agent` isn’t blocked (see `src/services/openFoodFacts.ts`).

### Notifications never fire

1. Grant notification permission when prompted.
2. Settings → enable water/meal reminders → **Save reminder schedule**.
3. iOS Simulator notifications can be flaky — test on a real device.
4. Android: ensure notification channel `vitaltrack` was created (done in `reminders.ts`).
5. Note: `syncReminders` cancels all scheduled notifications first; denying permission afterward leaves none scheduled.

### Camera black screen / barcode

- Permission must be granted.
- Expo Go supports `expo-camera` barcode scanning on recent versions; update Expo Go.
- Reload after granting permission.

### Charts blank / crash

- Needs `react-native-svg`.
- Empty weight history shows a placeholder point — log at least one weight.

### Health sync looks “fake”

Expected in Expo Go. `src/services/health.ts` seeds/estimates activity until HealthKit / Health Connect is wired in a native build. Read the alert message after sync.

---

## Logging while developing

### Terminal

Metro prints redbox errors and `console.log` from the app.

### In-app

Temporarily add:

```ts
console.log('[VitalTrack]', { session, todaySummary });
```

Remove before committing.

### React Native / Expo debugging

- Press `j` in Expo terminal → open debugger (Expo Dev Tools).
- Or shake device → **Open JS Debugger**.

---

## TypeScript

```bash
npx tsc --noEmit
```

Fix reported paths before assuming a runtime bug. Common spots:

- Route `href` strings vs Expo Router types
- Notification trigger shapes (`expo-notifications`)
- `StyleSheet.absoluteFill` vs older `absoluteFillObject`

---

## Reset local app data

If the app is stuck in a bad state on a device:

1. Expo Go → clear VitalTrack data / remove the project, or
2. Uninstall Expo Go and reinstall, or
3. On a native build: clear app storage in OS settings

This wipes accounts, meals, and the saved AI token on that device.

---

## Production / release debugging

When you move past Expo Go:

```bash
npx expo prebuild
npx expo run:ios
npx expo run:android
```

Native crashes won’t show only in Metro — use Xcode Console / `adb logcat`.

---

## Still stuck?

1. Copy the **full** terminal error (not just the title).
2. Note OS (iOS/Android), Expo Go vs simulator, and whether `--clear` was tried.
3. Check [Expo SDK 57 docs](https://docs.expo.dev/versions/v57.0.0/).
4. Review [ARCHITECTURE.md](./ARCHITECTURE.md) for which service owns the failing feature.
