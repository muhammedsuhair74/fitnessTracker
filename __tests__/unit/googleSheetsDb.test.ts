import {
  createVitalTrackSpreadsheet,
  ensureSpreadsheet,
  pullAllFromSheets,
  pushAllToSheets,
  spreadsheetUrl,
  type SheetsPayload,
} from '../../src/services/googleSheetsDb';
import type { GoogleSession } from '../../src/services/googleAuth';
import { makeFasting, makeMeal, makeProfile, makeWater, queueFetch } from '../test-utils';

function session(patch: Partial<GoogleSession> = {}): GoogleSession {
  return {
    user: { id: 'g1', email: 'g@example.com', name: 'G User' },
    tokens: { accessToken: 'access-1', expiresAt: Date.now() + 3_600_000 },
    spreadsheetId: 'sheet-1',
    ...patch,
  };
}

function emptyPayload(patch: Partial<SheetsPayload> = {}): SheetsPayload {
  return {
    profile: null,
    meals: [],
    water: [],
    weights: [],
    activity: [],
    favorites: [],
    sleep: [],
    mood: [],
    fasting: null,
    ...patch,
  };
}

/** Nine sheets, each needing a clear (+ a write when rows exist). */
function okResponses(count: number) {
  return Array.from({ length: count }, () => ({ json: {} }));
}

describe('spreadsheetUrl', () => {
  it('builds an editable Drive link', () => {
    expect(spreadsheetUrl('abc123')).toBe('https://docs.google.com/spreadsheets/d/abc123/edit');
  });
});

describe('createVitalTrackSpreadsheet', () => {
  it('creates the workbook with all nine tabs and seeds headers', async () => {
    const fetchMock = queueFetch([{ json: { spreadsheetId: 'new-sheet' } }, { json: {} }]);
    const id = await createVitalTrackSpreadsheet('access-1');

    expect(id).toBe('new-sheet');
    const createBody = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(createBody.properties.title).toBe('VitalTrack DB');
    expect(createBody.sheets.map((s: { properties: { title: string } }) => s.properties.title)).toEqual([
      'Profile',
      'Meals',
      'Water',
      'Weights',
      'Activity',
      'Favorites',
      'Sleep',
      'Mood',
      'Fasting',
    ]);

    const headerBody = JSON.parse(String((fetchMock.mock.calls[1][1] as RequestInit).body));
    expect(headerBody.data).toHaveLength(9);
    expect(headerBody.data[0].values).toEqual([['key', 'json']]);
  });

  it('reports a readable error when creation is refused', async () => {
    queueFetch([{ ok: false, status: 403, text: 'insufficient permissions' }]);
    await expect(createVitalTrackSpreadsheet('access-1')).rejects.toThrow(
      /Could not create Google Sheet: insufficient permissions/
    );
  });
});

describe('ensureSpreadsheet', () => {
  it('reuses a spreadsheet that still exists', async () => {
    const fetchMock = queueFetch([{ json: { spreadsheetId: 'sheet-1' } }]);
    const result = await ensureSpreadsheet(session());
    expect(result.session.spreadsheetId).toBe('sheet-1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('recreates the spreadsheet when the saved id is gone', async () => {
    queueFetch([
      { ok: false, status: 404 },
      { json: { spreadsheetId: 'sheet-2' } },
      { json: {} },
    ]);
    const result = await ensureSpreadsheet(session());
    expect(result.session.spreadsheetId).toBe('sheet-2');
  });

  it('creates a spreadsheet for a brand new session', async () => {
    queueFetch([{ json: { spreadsheetId: 'sheet-3' } }, { json: {} }]);
    const result = await ensureSpreadsheet(session({ spreadsheetId: null }));
    expect(result.session.spreadsheetId).toBe('sheet-3');
  });

  it('sends the bearer token on every call', async () => {
    const fetchMock = queueFetch([{ json: { spreadsheetId: 'sheet-1' } }]);
    await ensureSpreadsheet(session());
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer access-1');
  });
});

describe('pushAllToSheets', () => {
  it('clears every tab and writes rows keyed by id', async () => {
    // 1 verify + 9 clears + writes for Profile, Meals, Water, Fasting
    const fetchMock = queueFetch([{ json: { spreadsheetId: 'sheet-1' } }, ...okResponses(20)]);
    const payload = emptyPayload({
      profile: makeProfile(),
      meals: [makeMeal({ id: 'meal-a' })],
      water: [makeWater({ id: 'water-a' })],
      fasting: makeFasting(),
    });

    const updated = await pushAllToSheets(session(), payload);
    expect(updated.spreadsheetId).toBe('sheet-1');

    const urls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(urls.filter((u) => u.includes(':clear'))).toHaveLength(9);

    const mealWrite = fetchMock.mock.calls.find(
      (c) => String(c[0]).includes('Meals') && (c[1] as RequestInit).method === 'PUT'
    )!;
    const body = JSON.parse(String((mealWrite[1] as RequestInit).body));
    expect(body.values[0][0]).toBe('meal-a');
    expect(JSON.parse(body.values[0][1]).name).toBe('Grilled chicken bowl');
  });

  it('keys activity rows by date so a day is never duplicated', async () => {
    const fetchMock = queueFetch([{ json: { spreadsheetId: 'sheet-1' } }, ...okResponses(12)]);
    await pushAllToSheets(
      session(),
      emptyPayload({
        activity: [
          {
            dateKey: '2026-08-11',
            steps: 100,
            caloriesBurned: 50,
            source: 'manual',
            updatedAt: '2026-08-11T10:00:00.000Z',
          },
        ],
      })
    );
    const write = fetchMock.mock.calls.find(
      (c) => String(c[0]).includes('Activity') && (c[1] as RequestInit).method === 'PUT'
    )!;
    expect(JSON.parse(String((write[1] as RequestInit).body)).values[0][0]).toBe('2026-08-11');
  });

  it('only clears, never writes, when a collection is empty', async () => {
    const fetchMock = queueFetch([{ json: { spreadsheetId: 'sheet-1' } }, ...okResponses(9)]);
    await pushAllToSheets(session(), emptyPayload());
    const puts = fetchMock.mock.calls.filter((c) => (c[1] as RequestInit).method === 'PUT');
    expect(puts).toHaveLength(0);
  });

  it('surfaces write failures', async () => {
    queueFetch([
      { json: { spreadsheetId: 'sheet-1' } },
      { json: {} },
      { ok: false, status: 500, text: 'boom' },
    ]);
    await expect(
      pushAllToSheets(session(), emptyPayload({ profile: makeProfile() }))
    ).rejects.toThrow(/Sheet write failed \(Profile\)/);
  });
});

describe('pullAllFromSheets', () => {
  function rows(values: string[][]) {
    return { json: { values } };
  }

  it('decodes each tab back into typed records', async () => {
    const meal = makeMeal({ id: 'meal-a' });
    queueFetch([
      { json: { spreadsheetId: 'sheet-1' } },
      rows([['profile', JSON.stringify(makeProfile())]]),
      rows([['meal-a', JSON.stringify(meal)]]),
      rows([['water-a', JSON.stringify(makeWater())]]),
      rows([]),
      rows([]),
      rows([]),
      rows([]),
      rows([]),
      rows([['fasting', JSON.stringify(makeFasting())]]),
    ]);

    const { payload } = await pullAllFromSheets(session());
    expect(payload.profile?.email).toBe('test@example.com');
    expect(payload.meals).toHaveLength(1);
    expect(payload.meals[0].name).toBe(meal.name);
    expect(payload.water[0].ml).toBe(250);
    expect(payload.weights).toEqual([]);
    expect(payload.fasting?.active).toBe(true);
  });

  it('treats a missing tab as empty instead of failing', async () => {
    queueFetch([
      { json: { spreadsheetId: 'sheet-1' } },
      { ok: false, status: 400 },
      { ok: false, status: 404 },
      ...Array.from({ length: 7 }, () => ({ json: {} })),
    ]);
    const { payload } = await pullAllFromSheets(session());
    expect(payload.profile).toBeNull();
    expect(payload.meals).toEqual([]);
  });

  it('drops rows whose JSON is corrupt rather than crashing the sync', async () => {
    queueFetch([
      { json: { spreadsheetId: 'sheet-1' } },
      rows([]),
      rows([
        ['meal-a', '{ broken json'],
        ['meal-b', JSON.stringify(makeMeal({ id: 'meal-b' }))],
      ]),
      ...Array.from({ length: 7 }, () => ({ json: {} })),
    ]);
    const { payload } = await pullAllFromSheets(session());
    expect(payload.meals.map((m) => m.id)).toEqual(['meal-b']);
  });

  it('surfaces unexpected read failures', async () => {
    queueFetch([
      { json: { spreadsheetId: 'sheet-1' } },
      { ok: false, status: 500, text: 'server error' },
    ]);
    await expect(pullAllFromSheets(session())).rejects.toThrow(/Sheet read failed \(Profile\)/);
  });
});
