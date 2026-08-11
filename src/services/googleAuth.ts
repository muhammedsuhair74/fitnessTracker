import * as AuthSession from 'expo-auth-session';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { googleConfig, googleConfigError, isGoogleConfigured } from '../config/google';
import { storage } from './storage';

WebBrowser.maybeCompleteAuthSession();

export type GoogleUser = {
  id: string;
  email: string;
  name: string;
  picture?: string;
};

export type GoogleAuthTokens = {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
};

export type GoogleSession = {
  user: GoogleUser;
  tokens: GoogleAuthTokens;
  spreadsheetId: string | null;
};

export function useGoogleAuthRequest() {
  const redirectUri = AuthSession.makeRedirectUri({
    scheme: 'vitaltrack',
  });

  // expo-auth-session's Google provider throws synchronously (during render)
  // if the client ID for the *current* platform is undefined. Fall back to
  // the web client ID so iOS/Android never hit that invariant, even before
  // real platform-specific client IDs are configured.
  const fallbackClientId = googleConfig.webClientId || undefined;

  return Google.useAuthRequest({
    webClientId: fallbackClientId,
    iosClientId: googleConfig.iosClientId || fallbackClientId,
    androidClientId: googleConfig.androidClientId || fallbackClientId,
    scopes: googleConfig.scopes,
    redirectUri,
    extraParams: {
      access_type: 'offline',
      prompt: 'consent',
    },
  });
}

export async function fetchGoogleProfile(accessToken: string): Promise<GoogleUser> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('Could not load Google profile.');
  }
  const data = await res.json();
  if (!data.sub || !data.email) {
    throw new Error('Google profile was incomplete.');
  }
  return {
    id: String(data.sub),
    email: String(data.email).toLowerCase(),
    name: String(data.name || data.email),
    picture: data.picture ? String(data.picture) : undefined,
  };
}

export async function saveGoogleSession(session: GoogleSession): Promise<void> {
  await storage.setGoogleSession(session);
}

export async function loadGoogleSession(): Promise<GoogleSession | null> {
  return storage.getGoogleSession();
}

export async function clearGoogleSession(): Promise<void> {
  await storage.clearGoogleSession();
}

export function assertGoogleReady(): void {
  const err = googleConfigError();
  if (err) throw new Error(err);
}

export function googleAuthHint(): string {
  if (!isGoogleConfigured()) {
    return googleConfigError() || 'Google is not configured.';
  }
  return Platform.select({
    ios: 'Uses Google OAuth (iOS + Web client IDs recommended).',
    android: 'Uses Google OAuth (Android + Web client IDs recommended).',
    default: 'Uses Google OAuth with your Web client ID.',
  }) as string;
}

export async function refreshAccessToken(refreshToken: string): Promise<GoogleAuthTokens> {
  if (!googleConfig.webClientId) {
    throw new Error('Web client ID required to refresh Google tokens.');
  }
  const body = new URLSearchParams({
    client_id: googleConfig.webClientId,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!res.ok) {
    throw new Error('Google session expired. Sign in again.');
  }
  const data = await res.json();
  return {
    accessToken: data.access_token,
    refreshToken,
    expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
  };
}

export async function getValidAccessToken(session: GoogleSession): Promise<string> {
  const { tokens } = session;
  if (tokens.expiresAt && Date.now() < tokens.expiresAt - 60_000) {
    return tokens.accessToken;
  }
  if (!tokens.refreshToken) {
    return tokens.accessToken;
  }
  const next = await refreshAccessToken(tokens.refreshToken);
  const updated = { ...session, tokens: next };
  await saveGoogleSession(updated);
  return next.accessToken;
}
