export const colors = {
  /* Surfaces */
  bg: '#F4F7F6',
  bgElevated: '#FFFFFF',
  bgSunken: '#EAF1EE',
  bgTint: '#F0F8F4',

  /* Text */
  ink: '#0E1B16',
  inkMuted: '#5B6B64',
  inkSoft: '#93A29B',
  inkOnBrand: '#F5FBF8',

  /* Brand — deep green base, vivid accent for fills */
  brand: '#0A3D2C',
  brandMid: '#0E7A58',
  brandBright: '#12C48B',
  brandSoft: '#DCF2E8',
  brandTint: '#EFF9F4',

  /* Secondary tones */
  accent: '#E4712C',
  accentSoft: '#FCEBDE',
  water: '#2478C8',
  waterSoft: '#E2EFFB',
  violet: '#6355E0',
  violetSoft: '#EBE9FD',

  /* Feedback */
  danger: '#CE3F3C',
  dangerSoft: '#FAE5E4',
  warning: '#B87A12',
  warningSoft: '#FBF0DA',
  success: '#0E7A58',
  successSoft: '#DCF2E8',

  /* Lines */
  border: '#E4EBE8',
  borderStrong: '#D0DCD7',

  /* Charts */
  chartBurn: '#E4712C',
  chartIntake: '#12A377',
  chartWeight: '#2478C8',
  chartGrid: '#E4EBE8',

  overlay: 'rgba(10, 32, 25, 0.55)',
  scrim: 'rgba(255, 255, 255, 0.14)',
};

export const gradients = {
  brand: ['#0A3D2C', '#0E7A58', '#16B583'] as const,
  brandSoft: ['#12C48B', '#0E9E6E'] as const,
  water: ['#1E5FA8', '#2E9BD6'] as const,
  accent: ['#D9631F', '#F09A4B'] as const,
  violet: ['#4B3FC7', '#7C6FEC'] as const,
  night: ['#10241D', '#173A2C'] as const,
};

export type ToneName = 'brand' | 'accent' | 'water' | 'violet' | 'neutral' | 'danger';

export const tones: Record<
  ToneName,
  { fg: string; bg: string; solid: string; gradient: readonly string[] }
> = {
  brand: {
    fg: colors.brandMid,
    bg: colors.brandSoft,
    solid: colors.brandMid,
    gradient: gradients.brandSoft,
  },
  accent: {
    fg: colors.accent,
    bg: colors.accentSoft,
    solid: colors.accent,
    gradient: gradients.accent,
  },
  water: {
    fg: colors.water,
    bg: colors.waterSoft,
    solid: colors.water,
    gradient: gradients.water,
  },
  violet: {
    fg: colors.violet,
    bg: colors.violetSoft,
    solid: colors.violet,
    gradient: gradients.violet,
  },
  neutral: {
    fg: colors.inkMuted,
    bg: colors.bgSunken,
    solid: colors.inkMuted,
    gradient: [colors.inkSoft, colors.inkMuted] as const,
  },
  danger: {
    fg: colors.danger,
    bg: colors.dangerSoft,
    solid: colors.danger,
    gradient: [colors.danger, '#E4635F'] as const,
  },
};
