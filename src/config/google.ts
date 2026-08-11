import Constants from 'expo-constants';

type GoogleExtra = {
  googleWebClientId?: string;
  googleIosClientId?: string;
  googleAndroidClientId?: string;
};

const extra = (Constants.expoConfig?.extra ?? {}) as GoogleExtra;

/** Fill these in app.json → expo.extra (see docs/GOOGLE_SHEETS.md). */
export const googleConfig = {
  webClientId: extra.googleWebClientId?.trim() || '',
  iosClientId: extra.googleIosClientId?.trim() || '',
  androidClientId: extra.googleAndroidClientId?.trim() || '',
  spreadsheetTitle: 'VitalTrack DB',
  scopes: [
    'openid',
    'profile',
    'email',
    'https://www.googleapis.com/auth/spreadsheets',
    'https://www.googleapis.com/auth/drive.file',
  ] as string[],
};

export function isGoogleConfigured(): boolean {
  // Expo Go / universal flows typically need the Web client ID.
  const id = googleConfig.webClientId;
  return Boolean(id) && !id.startsWith('REPLACE_WITH_');
}

export function googleConfigError(): string | null {
  if (!isGoogleConfigured()) {
    return 'Add googleWebClientId in app.json under expo.extra. See docs/GOOGLE_SHEETS.md.';
  }
  return null;
}
