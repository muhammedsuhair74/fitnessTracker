import { Platform, type TextStyle, type ViewStyle } from 'react-native';
import { colors } from './colors';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 40,
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  xxl: 30,
  pill: 999,
};

/** Cross-platform elevation presets. */
export const shadows: Record<'none' | 'sm' | 'md' | 'lg' | 'brand', ViewStyle> = {
  none: {},
  sm: Platform.select({
    ios: {
      shadowColor: '#0A2A20',
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
    },
    default: { elevation: 1 },
  }) as ViewStyle,
  md: Platform.select({
    ios: {
      shadowColor: '#0A2A20',
      shadowOpacity: 0.09,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
    },
    default: { elevation: 3 },
  }) as ViewStyle,
  lg: Platform.select({
    ios: {
      shadowColor: '#0A2A20',
      shadowOpacity: 0.14,
      shadowRadius: 28,
      shadowOffset: { width: 0, height: 14 },
    },
    default: { elevation: 8 },
  }) as ViewStyle,
  brand: Platform.select({
    ios: {
      shadowColor: '#0A3D2C',
      shadowOpacity: 0.26,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 10 },
    },
    default: { elevation: 6 },
  }) as ViewStyle,
};

const numeric: TextStyle = { fontVariant: ['tabular-nums'] };

export const type = {
  display: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: colors.ink,
  } as TextStyle,
  title: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: colors.ink,
  } as TextStyle,
  heading: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    letterSpacing: -0.2,
    color: colors.ink,
  } as TextStyle,
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
    color: colors.inkMuted,
  } as TextStyle,
  bodyStrong: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '700',
    color: colors.ink,
  } as TextStyle,
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: colors.inkSoft,
  } as TextStyle,
  overline: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.inkSoft,
  } as TextStyle,
  metric: {
    fontSize: 28,
    lineHeight: 32,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: colors.ink,
    ...numeric,
  } as TextStyle,
  metricSm: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: colors.ink,
    ...numeric,
  } as TextStyle,
  numeric,
};

export const layout = {
  screenPadding: spacing.xl,
  cardPadding: spacing.lg + 2,
  gap: spacing.md,
  /** Bottom padding for tab screens so content clears the floating tab bar. */
  tabBarSpace: 124,
};
