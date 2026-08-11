import { googleConfig } from '../config/google';
import type {
  ActivityDay,
  FavoriteFood,
  FastingSession,
  Meal,
  MoodLog,
  SleepLog,
  UserProfile,
  WaterLog,
  WeightEntry,
} from '../types';
import { getValidAccessToken, type GoogleSession } from './googleAuth';

export type SheetsPayload = {
  profile: UserProfile | null;
  meals: Meal[];
  water: WaterLog[];
  weights: WeightEntry[];
  activity: ActivityDay[];
  favorites: FavoriteFood[];
  sleep: SleepLog[];
  mood: MoodLog[];
  fasting: FastingSession | null;
};

const SHEETS = [
  'Profile',
  'Meals',
  'Water',
  'Weights',
  'Activity',
  'Favorites',
  'Sleep',
  'Mood',
  'Fasting',
] as const;

async function sheetsFetch(
  accessToken: string,
  path: string,
  init?: RequestInit
): Promise<Response> {
  const res = await fetch(`https://sheets.googleapis.com/v4/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  return res;
}

function encodeJson(value: unknown): string {
  return JSON.stringify(value ?? null);
}

function decodeJson<T>(raw: string, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function createVitalTrackSpreadsheet(accessToken: string): Promise<string> {
  const res = await sheetsFetch(accessToken, 'spreadsheets', {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: googleConfig.spreadsheetTitle },
      sheets: SHEETS.map((title, index) => ({
        properties: { title, index },
      })),
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Could not create Google Sheet: ${text.slice(0, 180)}`);
  }
  const data = await res.json();
  const id = data.spreadsheetId as string;
  // Seed header rows
  await sheetsFetch(
    accessToken,
    `spreadsheets/${id}/values:batchUpdate?valueInputOption=RAW`,
    {
      method: 'POST',
      body: JSON.stringify({
        data: SHEETS.map((title) => ({
          range: `${title}!A1:B1`,
          values: [['key', 'json']],
        })),
      }),
    }
  );
  return id;
}

export async function ensureSpreadsheet(
  session: GoogleSession
): Promise<{ session: GoogleSession; accessToken: string }> {
  const accessToken = await getValidAccessToken(session);
  if (session.spreadsheetId) {
    // Verify it still exists / is readable
    const check = await sheetsFetch(
      accessToken,
      `spreadsheets/${session.spreadsheetId}?fields=spreadsheetId`
    );
    if (check.ok) {
      return { session, accessToken };
    }
  }
  const spreadsheetId = await createVitalTrackSpreadsheet(accessToken);
  return {
    session: { ...session, spreadsheetId },
    accessToken,
  };
}

async function writeSheetJson(
  accessToken: string,
  spreadsheetId: string,
  sheet: string,
  rows: Array<[string, string]>
): Promise<void> {
  await sheetsFetch(
    accessToken,
    `spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`${sheet}!A2:B`)}:clear`,
    { method: 'POST', body: '{}' }
  );
  if (rows.length === 0) return;
  const res = await sheetsFetch(
    accessToken,
    `spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`${sheet}!A2:B`)}?valueInputOption=RAW`,
    {
      method: 'PUT',
      body: JSON.stringify({ values: rows }),
    }
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Sheet write failed (${sheet}): ${text.slice(0, 160)}`);
  }
}

async function readSheetJson(
  accessToken: string,
  spreadsheetId: string,
  sheet: string
): Promise<Array<[string, string]>> {
  const res = await sheetsFetch(
    accessToken,
    `spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`${sheet}!A2:B`)}`
  );
  if (res.status === 400 || res.status === 404) return [];
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Sheet read failed (${sheet}): ${text.slice(0, 160)}`);
  }
  const data = await res.json();
  const values = (data.values || []) as string[][];
  return values
    .filter((row) => row[0])
    .map((row) => [String(row[0]), String(row[1] ?? '')]);
}

export async function pushAllToSheets(
  session: GoogleSession,
  payload: SheetsPayload
): Promise<GoogleSession> {
  const ensured = await ensureSpreadsheet(session);
  const { accessToken } = ensured;
  const spreadsheetId = ensured.session.spreadsheetId!;

  const listRows = <T extends { id?: string; dateKey?: string }>(
    items: T[],
    idOf: (item: T) => string
  ): Array<[string, string]> => items.map((item) => [idOf(item), encodeJson(item)]);

  await writeSheetJson(
    accessToken,
    spreadsheetId,
    'Profile',
    payload.profile ? [['profile', encodeJson(payload.profile)]] : []
  );
  await writeSheetJson(
    accessToken,
    spreadsheetId,
    'Meals',
    listRows(payload.meals, (m) => m.id)
  );
  await writeSheetJson(
    accessToken,
    spreadsheetId,
    'Water',
    listRows(payload.water, (w) => w.id)
  );
  await writeSheetJson(
    accessToken,
    spreadsheetId,
    'Weights',
    listRows(payload.weights, (w) => w.id)
  );
  await writeSheetJson(
    accessToken,
    spreadsheetId,
    'Activity',
    listRows(payload.activity, (a) => a.dateKey)
  );
  await writeSheetJson(
    accessToken,
    spreadsheetId,
    'Favorites',
    listRows(payload.favorites, (f) => f.id)
  );
  await writeSheetJson(
    accessToken,
    spreadsheetId,
    'Sleep',
    listRows(payload.sleep, (s) => s.id)
  );
  await writeSheetJson(
    accessToken,
    spreadsheetId,
    'Mood',
    listRows(payload.mood, (m) => m.id)
  );
  await writeSheetJson(
    accessToken,
    spreadsheetId,
    'Fasting',
    payload.fasting ? [['fasting', encodeJson(payload.fasting)]] : []
  );

  return ensured.session;
}

export async function pullAllFromSheets(session: GoogleSession): Promise<{
  session: GoogleSession;
  payload: SheetsPayload;
}> {
  const ensured = await ensureSpreadsheet(session);
  const { accessToken } = ensured;
  const spreadsheetId = ensured.session.spreadsheetId!;

  const profileRows = await readSheetJson(accessToken, spreadsheetId, 'Profile');
  const mealRows = await readSheetJson(accessToken, spreadsheetId, 'Meals');
  const waterRows = await readSheetJson(accessToken, spreadsheetId, 'Water');
  const weightRows = await readSheetJson(accessToken, spreadsheetId, 'Weights');
  const activityRows = await readSheetJson(accessToken, spreadsheetId, 'Activity');
  const favoriteRows = await readSheetJson(accessToken, spreadsheetId, 'Favorites');
  const sleepRows = await readSheetJson(accessToken, spreadsheetId, 'Sleep');
  const moodRows = await readSheetJson(accessToken, spreadsheetId, 'Mood');
  const fastingRows = await readSheetJson(accessToken, spreadsheetId, 'Fasting');

  return {
    session: ensured.session,
    payload: {
      profile: decodeJson<UserProfile | null>(profileRows[0]?.[1] || '', null),
      meals: mealRows.map(([, json]) => decodeJson<Meal>(json, null!)).filter(Boolean),
      water: waterRows.map(([, json]) => decodeJson<WaterLog>(json, null!)).filter(Boolean),
      weights: weightRows.map(([, json]) => decodeJson<WeightEntry>(json, null!)).filter(Boolean),
      activity: activityRows
        .map(([, json]) => decodeJson<ActivityDay>(json, null!))
        .filter(Boolean),
      favorites: favoriteRows
        .map(([, json]) => decodeJson<FavoriteFood>(json, null!))
        .filter(Boolean),
      sleep: sleepRows.map(([, json]) => decodeJson<SleepLog>(json, null!)).filter(Boolean),
      mood: moodRows.map(([, json]) => decodeJson<MoodLog>(json, null!)).filter(Boolean),
      fasting: decodeJson<FastingSession | null>(fastingRows[0]?.[1] || '', null),
    },
  };
}

export function spreadsheetUrl(spreadsheetId: string): string {
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
}
