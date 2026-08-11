# Google Sign-In + Google Sheets database

VitalTrack can authenticate with **Google** and store the user’s health data in a Google Spreadsheet named **VitalTrack DB**.

Local email/password accounts still work and stay on-device only. Google accounts use Sheets as the cloud database (with a local cache for speed).

---

## What you get

| Piece | Behavior |
|-------|----------|
| **Continue with Google** | OAuth login on the login screen |
| **VitalTrack DB** spreadsheet | Created in the user’s Google Drive on first Google login |
| **Tabs in the sheet** | Profile, Meals, Water, Weights, Activity, Favorites, Sleep, Mood, Fasting |
| **Auto sync** | Debounced push after each change (~0.9s) |
| **Manual sync** | Settings → Sync now |
| **Open sheet** | Settings → Open Google Sheet |

Each sheet uses columns `key` + `json` so rows stay flexible while remaining editable/inspectable in Sheets.

---

## 1. Google Cloud setup

### Create a project

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create a project (e.g. `VitalTrack`).
3. Enable APIs:
   - [Google Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com)
   - [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com) (needed to create the spreadsheet)

### Configure OAuth consent screen

1. **APIs & Services → OAuth consent screen**
2. User type: **External** (or Internal for Workspace-only)
3. App name: VitalTrack
4. Add scopes:
   - `openid`
   - `.../auth/userinfo.email`
   - `.../auth/userinfo.profile`
   - `https://www.googleapis.com/auth/spreadsheets`
   - `https://www.googleapis.com/auth/drive.file`
5. Add test users while the app is in **Testing** mode.

### Create OAuth client IDs

**APIs & Services → Credentials → Create credentials → OAuth client ID**

Create:

1. **Web application**
   - Name: `VitalTrack Web`
   - Authorized redirect URIs (Expo):
     - `https://auth.expo.io/@your-expo-username/VitalTrack` (if using Expo username proxy)
     - Or the redirect printed by `AuthSession.makeRedirectUri({ scheme: 'vitaltrack' })`
     - For Expo Go development, also add the URI shown in Metro / Expo docs for your workflow
   - Copy the **Client ID** → this is `googleWebClientId`

2. **iOS** (recommended for device builds)
   - Bundle ID: `com.vitaltrack.app`
   - Copy Client ID → `googleIosClientId`

3. **Android** (recommended for device builds)
   - Package: `com.vitaltrack.app`
   - SHA-1: from your keystore / `eas credentials`
   - Copy Client ID → `googleAndroidClientId`

---

## 2. Put client IDs in the app

Edit `app.json`:

```json
"extra": {
  "googleWebClientId": "123456789-xxxx.apps.googleusercontent.com",
  "googleIosClientId": "123456789-yyyy.apps.googleusercontent.com",
  "googleAndroidClientId": "123456789-zzzz.apps.googleusercontent.com"
}
```

At minimum set **`googleWebClientId`**. Restart Expo after changing `app.json`:

```bash
npx expo start --clear
```

Scheme is already set to `vitaltrack` in `app.json` for OAuth redirects.

---

## 3. Run and sign in

```bash
npm install --legacy-peer-deps
npx expo start
```

1. Open the app → **Continue with Google**
2. Approve Sheets + Drive file access
3. App creates **VitalTrack DB** (or reuses the saved spreadsheet id)
4. Log a meal → wait ~1s → open the sheet from Settings

---

## 4. How data is stored

```
Google account
 └── Spreadsheet "VitalTrack DB"
      ├── Profile     (1 row: full profile JSON)
      ├── Meals       (one row per meal)
      ├── Water
      ├── Weights
      ├── Activity
      ├── Favorites
      ├── Sleep
      ├── Mood
      └── Fasting
```

Code map:

| Concern | File |
|---------|------|
| Client IDs | `src/config/google.ts`, `app.json` → `extra` |
| OAuth | `src/services/googleAuth.ts` |
| Sheets CRUD | `src/services/googleSheetsDb.ts` |
| Sync in app state | `src/context/AppContext.tsx` |
| Login button | `app/(auth)/login.tsx` |
| Sync / open sheet | `app/(tabs)/settings.tsx` |

---

## 5. Scopes explained

| Scope | Why |
|-------|-----|
| `openid` / profile / email | Identify the user |
| `spreadsheets` | Read/write cell data |
| `drive.file` | Create and access the VitalTrack spreadsheet the app creates |

The app does **not** request full Drive access.

---

## 6. Troubleshooting

| Issue | Fix |
|-------|-----|
| “Add googleWebClientId…” | Fill `expo.extra.googleWebClientId` and restart Expo |
| OAuth redirect mismatch | Add the exact redirect URI from Expo to the Web client |
| `access_denied` / app not verified | Add your Google account as a **Test user** |
| Sheet not created | Ensure Sheets API + Drive API are enabled |
| Token expired | Sign out and Google Sign-In again (refresh token requires `access_type=offline`) |
| Expo Go quirks | Prefer a [development build](https://docs.expo.dev/develop/development-builds/introduction/) for production-like Google auth on device |

Print redirect URI while debugging:

```ts
import * as AuthSession from 'expo-auth-session';
console.log(AuthSession.makeRedirectUri({ scheme: 'vitaltrack' }));
```

---

## 7. Security notes

- OAuth tokens are stored in **SecureStore**, not AsyncStorage.
- Never commit real client secrets (mobile OAuth clients are public IDs; still don’t commit service-account keys).
- Each user’s spreadsheet lives in **their** Google account.
- Local email accounts are separate and do not write to Sheets.

---

## Related docs

- [INSTALLATION.md](./INSTALLATION.md)
- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [DEBUGGING.md](./DEBUGGING.md)
