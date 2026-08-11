/* Global test environment: native modules replaced with deterministic fakes. */
import React from 'react';

/* ------------------------------------------------------------ async storage */

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

/* ------------------------------------------------------------ secure store */

jest.mock('expo-secure-store', () => {
  const vault = new Map<string, string>();
  return {
    __vault: vault,
    __reset: () => vault.clear(),
    getItemAsync: jest.fn(async (key: string) => vault.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      vault.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      vault.delete(key);
    }),
    isAvailableAsync: jest.fn(async () => true),
  };
});

/* ------------------------------------------------------------ expo modules */

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    appOwnership: 'standalone',
    expoConfig: {
      extra: {
        googleWebClientId: 'test-web-client-id.apps.googleusercontent.com',
        googleIosClientId: '',
        googleAndroidClientId: '',
      },
    },
  },
}));

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  // Deterministic, non-reversible enough for assertions; never echoes the input.
  digestStringAsync: jest.fn(async (_algo: string, data: string) => {
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < data.length; i++) {
      h1 = ((h1 ^ data.charCodeAt(i)) * 0x01000193) >>> 0;
      h2 = ((h2 + data.charCodeAt(i) * (i + 7)) * 0x85ebca6b) >>> 0;
    }
    return `${h1.toString(16)}${h2.toString(16)}`.padStart(16, '0');
  }),
}));

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval', DAILY: 'daily' },
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  setNotificationChannelAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => 'notification-id'),
}));

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success' },
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  selectionAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(async () => true),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: jest.fn(),
  openAuthSessionAsync: jest.fn(async () => ({ type: 'dismiss' })),
}));

jest.mock('expo-file-system/legacy', () => ({
  EncodingType: { Base64: 'base64' },
  readAsStringAsync: jest.fn(async () => 'ZmFrZS1pbWFnZQ=='),
}));

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///photo.jpg' }],
  })),
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///library.jpg' }],
  })),
}));

jest.mock('expo-camera', () => {
  const { View } = require('react-native');
  const React2 = require('react');
  return {
    CameraView: (props: Record<string, unknown>) =>
      React2.createElement(View, { ...props, testID: 'camera-view' }),
    useCameraPermissions: jest.fn(() => [{ granted: true }, jest.fn()]),
  };
});

jest.mock('expo-auth-session', () => ({
  makeRedirectUri: jest.fn(() => 'vitaltrack://redirect'),
}));

jest.mock('expo-auth-session/providers/google', () => ({
  useAuthRequest: jest.fn(() => [{ url: 'https://accounts.google.com' }, null, jest.fn()]),
}));

jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  const React2 = require('react');
  return {
    LinearGradient: ({ children, ...rest }: any) =>
      React2.createElement(View, rest, children),
  };
});

jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));

/* ------------------------------------------------------------ icons */

jest.mock('@expo/vector-icons', () => {
  const React2 = require('react');
  const { View } = require('react-native');
  const glyphMap = new Proxy({}, { get: (_t, prop) => String(prop) });
  const makeIconSet = (family: string) => {
    const Icon = ({ name, ...rest }: { name: string }) =>
      React2.createElement(View, { ...rest, testID: `icon-${name}`, accessibilityRole: 'image' });
    Icon.glyphMap = glyphMap;
    Icon.displayName = family;
    return Icon;
  };
  return {
    Ionicons: makeIconSet('Ionicons'),
    MaterialIcons: makeIconSet('MaterialIcons'),
    FontAwesome: makeIconSet('FontAwesome'),
  };
});

/* ------------------------------------------------------------ charts */

jest.mock('react-native-gifted-charts', () => {
  const { View } = require('react-native');
  const React2 = require('react');
  return {
    BarChart: (props: any) => React2.createElement(View, { ...props, testID: 'bar-chart' }),
    LineChart: (props: any) => React2.createElement(View, { ...props, testID: 'line-chart' }),
  };
});

/* ------------------------------------------------------------ expo-router */

jest.mock('expo-router', () => {
  const React2 = require('react');
  const { Text, Pressable, View } = require('react-native');
  const router = {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    navigate: jest.fn(),
    dismiss: jest.fn(),
    setParams: jest.fn(),
  };
  let params: Record<string, string> = {};
  const Stack = ({ children }: any) => React2.createElement(React2.Fragment, null, children);
  Stack.Screen = () => null;
  const Tabs = ({ children }: any) => React2.createElement(React2.Fragment, null, children);
  // Renders enough of each tab (title + both icon states) for layout assertions.
  Tabs.Screen = ({ name, options }: any) =>
    React2.createElement(
      View,
      { testID: `tab-${name}` },
      React2.createElement(Text, null, options?.title ?? name),
      options?.tabBarIcon?.({ color: '#000000', focused: false, size: 20 }),
      options?.tabBarIcon?.({ color: '#111111', focused: true, size: 20 })
    );
  return {
    router,
    __setParams: (next: Record<string, string>) => {
      params = next;
    },
    useRouter: () => router,
    useLocalSearchParams: () => params,
    usePathname: () => '/',
    useSegments: () => [],
    useFocusEffect: (cb: () => void) => React2.useEffect(cb, []),
    useNavigation: () => ({ setOptions: jest.fn() }),
    Link: ({ children, href, style }: any) =>
      React2.createElement(
        Pressable,
        { onPress: () => router.push(href), accessibilityRole: 'link' },
        React2.createElement(Text, { style }, children)
      ),
    Redirect: ({ href }: { href: string }) =>
      React2.createElement(Text, { testID: 'redirect' }, `redirect:${href}`),
    Stack,
    Tabs,
    SplashScreen: { preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() },
  };
});

/* ------------------------------------------------------------ safe area */

jest.mock('react-native-safe-area-context', () => {
  const React2 = require('react');
  const { View } = require('react-native');
  const inset = { top: 24, right: 0, bottom: 16, left: 0 };
  return {
    SafeAreaProvider: ({ children }: any) => React2.createElement(View, null, children),
    SafeAreaView: ({ children, style }: any) => React2.createElement(View, { style }, children),
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
    initialWindowMetrics: { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: inset },
  };
});

/* ------------------------------------------------------------ test globals */

beforeEach(() => {
  const asyncStorage = require('@react-native-async-storage/async-storage');
  (asyncStorage.default ?? asyncStorage).clear();
  require('expo-secure-store').__reset();
  const { router, __setParams } = require('expo-router');
  Object.values(router).forEach((fn: any) => fn.mockClear?.());
  __setParams({});
});

/** Keep expected app-level warnings out of the report. */
const realWarn = console.warn;
const realError = console.error;
console.warn = (...args: unknown[]) => {
  if (String(args[0] ?? '').includes('[VitalTrack]')) return;
  realWarn(...args);
};
console.error = (...args: unknown[]) => {
  const first = String(args[0] ?? '');
  if (first.includes('not wrapped in act')) return;
  realError(...args);
};

export {};
