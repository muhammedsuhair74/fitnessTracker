import {
  assertGoogleReady,
  clearGoogleSession,
  fetchGoogleProfile,
  getValidAccessToken,
  googleAuthHint,
  loadGoogleSession,
  refreshAccessToken,
  saveGoogleSession,
  type GoogleSession,
} from '../../src/services/googleAuth';
import { googleConfigError, isGoogleConfigured } from '../../src/config/google';
import { queueFetch } from '../test-utils';

function session(patch: Partial<GoogleSession> = {}): GoogleSession {
  return {
    user: { id: 'g1', email: 'g@example.com', name: 'G User' },
    tokens: { accessToken: 'access-1', expiresAt: Date.now() + 3_600_000 },
    spreadsheetId: null,
    ...patch,
  };
}

describe('google config', () => {
  it('reads the web client id from expo extra', () => {
    expect(isGoogleConfigured()).toBe(true);
    expect(googleConfigError()).toBeNull();
    expect(() => assertGoogleReady()).not.toThrow();
  });

  it('describes the OAuth setup for the current platform', () => {
    expect(googleAuthHint()).toContain('Google OAuth');
  });
});

describe('fetchGoogleProfile', () => {
  it('maps the userinfo response and lowercases the email', async () => {
    const fetchMock = queueFetch([
      { json: { sub: '123', email: 'Person@Example.COM', name: 'Person', picture: 'p.png' } },
    ]);
    const user = await fetchGoogleProfile('token-1');
    expect(user).toEqual({
      id: '123',
      email: 'person@example.com',
      name: 'Person',
      picture: 'p.png',
    });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token-1');
  });

  it('falls back to the email as display name', async () => {
    queueFetch([{ json: { sub: '123', email: 'person@example.com' } }]);
    expect((await fetchGoogleProfile('t')).name).toBe('person@example.com');
  });

  it('throws when the profile request fails', async () => {
    queueFetch([{ ok: false, status: 401 }]);
    await expect(fetchGoogleProfile('t')).rejects.toThrow('Could not load Google profile.');
  });

  it('throws when the profile is missing an id or email', async () => {
    queueFetch([{ json: { sub: '123' } }]);
    await expect(fetchGoogleProfile('t')).rejects.toThrow('Google profile was incomplete.');
  });
});

describe('session persistence', () => {
  it('saves, loads, and clears the Google session', async () => {
    await saveGoogleSession(session({ spreadsheetId: 'sheet-9' }));
    expect((await loadGoogleSession())?.spreadsheetId).toBe('sheet-9');
    await clearGoogleSession();
    expect(await loadGoogleSession()).toBeNull();
  });
});

describe('getValidAccessToken', () => {
  it('reuses a token that is still comfortably valid', async () => {
    const fetchMock = queueFetch([]);
    expect(await getValidAccessToken(session())).toBe('access-1');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refreshes a token that is about to expire', async () => {
    queueFetch([{ json: { access_token: 'access-2', expires_in: 3600 } }]);
    const stale = session({
      tokens: { accessToken: 'access-1', refreshToken: 'refresh-1', expiresAt: Date.now() + 1000 },
    });
    expect(await getValidAccessToken(stale)).toBe('access-2');
    expect((await loadGoogleSession())?.tokens.accessToken).toBe('access-2');
  });

  it('returns the existing token when there is nothing to refresh with', async () => {
    const fetchMock = queueFetch([]);
    const stale = session({ tokens: { accessToken: 'access-1', expiresAt: Date.now() - 1000 } });
    expect(await getValidAccessToken(stale)).toBe('access-1');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks the user to sign in again when the refresh is rejected', async () => {
    queueFetch([{ ok: false, status: 400 }]);
    await expect(refreshAccessToken('refresh-1')).rejects.toThrow(
      'Google session expired. Sign in again.'
    );
  });

  it('keeps the refresh token across a refresh', async () => {
    queueFetch([{ json: { access_token: 'access-3', expires_in: 60 } }]);
    const tokens = await refreshAccessToken('refresh-1');
    expect(tokens).toMatchObject({ accessToken: 'access-3', refreshToken: 'refresh-1' });
    expect(tokens.expiresAt).toBeGreaterThan(Date.now());
  });
});
