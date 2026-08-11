import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { router } from 'expo-router';
import { colors, gradients, tones, type ToneName } from '../theme/colors';
import { layout, radius, shadows, spacing, type } from '../theme/tokens';

type IconName = keyof typeof Ionicons.glyphMap;

/* ------------------------------------------------------------------ layout */

export function Screen({
  children,
  style,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  return (
    <View style={[styles.screen, padded && { paddingHorizontal: layout.screenPadding }, style]}>
      {children}
    </View>
  );
}

export function Title({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[type.title, style]}>{children}</Text>;
}

export function Subtitle({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[type.body, { marginTop: 4 }, style]}>{children}</Text>;
}

export function SectionLabel({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={styles.sectionLabelRow}>
      <Text style={type.overline}>{children}</Text>
      {action && (
        <Pressable onPress={action.onPress} hitSlop={8}>
          <Text style={styles.sectionAction}>{action.label}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, style]} />;
}

/** Back chevron + title block used at the top of every stack screen. */
export function ScreenHeader({
  title,
  subtitle,
  back = true,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  onBack?: () => void;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.headerTopRow}>
        {back ? (
          <Pressable
            onPress={onBack ?? (() => router.back())}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <Ionicons name="chevron-back" size={20} color={colors.ink} />
          </Pressable>
        ) : (
          <View />
        )}
        {right}
      </View>
      <Title style={{ marginTop: spacing.md }}>{title}</Title>
      {!!subtitle && <Subtitle>{subtitle}</Subtitle>}
    </View>
  );
}

/* ------------------------------------------------------------------ cards */

export function Card({
  children,
  style,
  variant = 'elevated',
  tone,
  onPress,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: 'elevated' | 'outline' | 'tinted' | 'sunken';
  tone?: ToneName;
  onPress?: () => void;
  padded?: boolean;
}) {
  const toneStyle: ViewStyle =
    variant === 'tinted' && tone ? { backgroundColor: tones[tone].bg } : {};
  const content = (
    <>
      {children}
    </>
  );
  const cardStyle: StyleProp<ViewStyle> = [
    styles.card,
    padded && { padding: layout.cardPadding },
    variant === 'elevated' && styles.cardElevated,
    variant === 'outline' && styles.cardOutline,
    variant === 'tinted' && styles.cardTinted,
    variant === 'sunken' && styles.cardSunken,
    toneStyle,
    style,
  ];

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [cardStyle, pressed && styles.pressed]}>
        {content}
      </Pressable>
    );
  }
  return <View style={cardStyle}>{content}</View>;
}

export function GradientCard({
  children,
  colors: gradientColors = gradients.brand,
  style,
  padded = true,
}: {
  children: React.ReactNode;
  colors?: readonly string[];
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  return (
    <LinearGradient
      colors={gradientColors as [string, string, ...string[]]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.card,
        styles.gradientCard,
        padded && { padding: layout.cardPadding + 2 },
        style,
      ]}
    >
      {children}
    </LinearGradient>
  );
}

export function CardHeader({
  title,
  meta,
  icon,
  tone = 'brand',
  onPress,
}: {
  title: string;
  meta?: string;
  icon?: IconName;
  tone?: ToneName;
  onPress?: () => void;
}) {
  const body = (
    <View style={styles.cardHeader}>
      {icon && (
        <View style={[styles.cardHeaderIcon, { backgroundColor: tones[tone].bg }]}>
          <Ionicons name={icon} size={16} color={tones[tone].fg} />
        </View>
      )}
      <Text style={[type.heading, { flex: 1 }]} numberOfLines={1}>
        {title}
      </Text>
      {!!meta && <Text style={styles.cardHeaderMeta}>{meta}</Text>}
      {onPress && <Ionicons name="chevron-forward" size={16} color={colors.inkSoft} />}
    </View>
  );
  return onPress ? <Pressable onPress={onPress}>{body}</Pressable> : body;
}

/* ------------------------------------------------------------------ inputs */

export function Field({
  label,
  hint,
  icon,
  suffix,
  containerStyle,
  ...props
}: {
  label?: string;
  hint?: string;
  icon?: IconName;
  suffix?: string;
  containerStyle?: StyleProp<ViewStyle>;
} & TextInputProps) {
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={[styles.fieldWrap, containerStyle]}>
      {!!label && <Text style={styles.fieldLabel}>{label}</Text>}
      <View style={[styles.inputShell, focused && styles.inputShellFocused]}>
        {icon && <Ionicons name={icon} size={18} color={focused ? colors.brandMid : colors.inkSoft} />}
        <TextInput
          placeholderTextColor={colors.inkSoft}
          {...props}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          style={[styles.input, props.style]}
        />
        {!!suffix && <Text style={styles.inputSuffix}>{suffix}</Text>}
      </View>
      {!!hint && <Text style={styles.fieldHint}>{hint}</Text>}
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  disabled,
  loading,
  tone = 'brand',
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'tonal';
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  iconRight?: IconName;
  disabled?: boolean;
  loading?: boolean;
  tone?: ToneName;
  style?: StyleProp<ViewStyle>;
}) {
  const isDark = variant === 'primary' || variant === 'danger';
  const fg =
    variant === 'primary'
      ? '#FFFFFF'
      : variant === 'danger'
        ? '#FFFFFF'
        : variant === 'tonal'
          ? tones[tone].fg
          : colors.ink;

  const sizeStyle =
    size === 'sm' ? styles.btnSm : size === 'lg' ? styles.btnLg : styles.btnMd;
  const textSize = size === 'sm' ? 14 : size === 'lg' ? 17 : 16;

  const inner = loading ? (
    <ActivityIndicator color={fg} size="small" />
  ) : (
    <View style={styles.btnInner}>
      {icon && <Ionicons name={icon} size={textSize + 2} color={fg} />}
      <Text style={[styles.btnText, { color: fg, fontSize: textSize }]} numberOfLines={1}>
        {label}
      </Text>
      {iconRight && <Ionicons name={iconRight} size={textSize + 2} color={fg} />}
    </View>
  );

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      style={({ pressed }) => [
        styles.btn,
        sizeStyle,
        variant === 'secondary' && styles.btnSecondary,
        variant === 'ghost' && styles.btnGhost,
        variant === 'danger' && styles.btnDanger,
        variant === 'tonal' && { backgroundColor: tones[tone].bg },
        variant === 'primary' && shadows.brand,
        (disabled || loading) && styles.btnDisabled,
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      {variant === 'primary' ? (
        <LinearGradient
          colors={gradients.brand as unknown as [string, string, ...string[]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {isDark ? <View style={styles.btnContentOnDark}>{inner}</View> : inner}
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  tone = 'neutral',
  size = 40,
  label,
}: {
  icon: IconName;
  onPress: () => void;
  tone?: ToneName;
  size?: number;
  label?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.iconBtn,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: tones[tone].bg,
        },
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={icon} size={size * 0.48} color={tones[tone].fg} />
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  icon,
  tone = 'brand',
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  tone?: ToneName;
}) {
  const fg = selected ? '#FFFFFF' : colors.inkMuted;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        styles.chip,
        selected && { backgroundColor: tones[tone].solid, borderColor: tones[tone].solid },
        pressed && styles.pressed,
      ]}
    >
      {icon && <Ionicons name={icon} size={14} color={fg} />}
      <Text style={[styles.chipText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = 'brand' }: { label: string; tone?: ToneName }) {
  return (
    <View style={[styles.badge, { backgroundColor: tones[tone].bg }]}>
      <Text style={[styles.badgeText, { color: tones[tone].fg }]}>{label}</Text>
    </View>
  );
}

/* ------------------------------------------------------------------ data viz */

export function ProgressBar({
  value,
  max,
  color = colors.brandMid,
  height = 10,
  gradientColors,
  track = colors.bgSunken,
}: {
  value: number;
  max: number;
  color?: string;
  height?: number;
  gradientColors?: readonly string[];
  track?: string;
}) {
  const pct = max <= 0 ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <View style={[styles.progressTrack, { height, backgroundColor: track }]}>
      {gradientColors ? (
        <LinearGradient
          colors={gradientColors as unknown as [string, string, ...string[]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.progressFill, { width: `${pct}%` }]}
        />
      ) : (
        <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: color }]} />
      )}
    </View>
  );
}

export function Ring({
  value,
  max,
  size = 132,
  thickness = 12,
  color = colors.brandBright,
  track = 'rgba(255,255,255,0.22)',
  children,
}: {
  value: number;
  max: number;
  size?: number;
  thickness?: number;
  color?: string;
  track?: string;
  children?: React.ReactNode;
}) {
  const pct = max <= 0 ? 0 : Math.max(0, Math.min(1, value / max));
  const r = (size - thickness) / 2;
  const circumference = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={track}
          strokeWidth={thickness}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - pct)}
          fill="none"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.ringCenter}>{children}</View>
    </View>
  );
}

export function StatPill({
  label,
  value,
  unit,
  tone = 'brand',
  icon,
}: {
  label: string;
  value: string;
  unit?: string;
  tone?: ToneName;
  icon?: IconName;
}) {
  const t = tones[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <View style={styles.pillTop}>
        {icon && <Ionicons name={icon} size={13} color={t.fg} />}
        <Text style={[styles.pillLabel, { color: t.fg }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <View style={styles.pillValueRow}>
        <Text style={[type.metricSm, { color: colors.ink }]}>{value}</Text>
        {!!unit && <Text style={styles.pillUnit}>{unit}</Text>}
      </View>
    </View>
  );
}

export function MetricRow({
  label,
  value,
  goal,
  unit,
  color = colors.brandMid,
}: {
  label: string;
  value: number;
  goal: number;
  unit?: string;
  color?: string;
}) {
  const over = goal > 0 && value > goal;
  return (
    <View style={{ marginBottom: spacing.md }}>
      <View style={styles.spread}>
        <Text style={styles.metricLabel}>{label}</Text>
        <Text style={[styles.metricValue, over && { color: colors.warning }]}>
          {Math.round(value)}
          <Text style={styles.metricGoal}>
            {' / '}
            {goal}
            {unit ? ` ${unit}` : ''}
          </Text>
        </Text>
      </View>
      <ProgressBar value={value} max={goal} height={8} color={over ? colors.warning : color} />
    </View>
  );
}

/* ------------------------------------------------------------------ lists */

export function ListRow({
  icon,
  title,
  subtitle,
  right,
  onPress,
  tone = 'brand',
  danger,
  last,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  tone?: ToneName;
  danger?: boolean;
  last?: boolean;
}) {
  const t = tones[danger ? 'danger' : tone];
  const body = (
    <View style={[styles.listRow, !last && styles.listRowBorder]}>
      {icon && (
        <View style={[styles.listIcon, { backgroundColor: t.bg }]}>
          <Ionicons name={icon} size={18} color={t.fg} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={[styles.listTitle, danger && { color: colors.danger }]} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={styles.listSubtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        )}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={colors.inkSoft} /> : null)}
    </View>
  );
  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  ) : (
    body
  );
}

export function ActionTile({
  icon,
  label,
  onPress,
  tone = 'brand',
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: ToneName;
}) {
  const t = tones[tone];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View style={[styles.tileIcon, { backgroundColor: t.bg }]}>
        <Ionicons name={icon} size={20} color={t.fg} />
      </View>
      <Text style={styles.tileLabel} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

export function EmptyState({
  icon = 'sparkles-outline',
  title,
  message,
  action,
}: {
  icon?: IconName;
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={22} color={colors.brandMid} />
      </View>
      <Text style={[type.bodyStrong, { textAlign: 'center' }]}>{title}</Text>
      {!!message && <Text style={styles.emptyMsg}>{message}</Text>}
      {action && (
        <Button
          label={action.label}
          onPress={action.onPress}
          variant="tonal"
          size="sm"
          style={{ marginTop: spacing.md, paddingHorizontal: spacing.xl }}
        />
      )}
    </View>
  );
}

/** Scrollable body with sane bottom padding for tab/stack screens. */
export function Body({
  children,
  style,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        { paddingBottom: spacing.xxxl },
        padded && { paddingHorizontal: layout.screenPadding },
        style,
      ]}
    >
      {children}
    </ScrollView>
  );
}

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  pressed: { opacity: 0.86, transform: [{ scale: 0.985 }] },
  spread: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },

  sectionLabelRow: {
    marginTop: spacing.xxl - 4,
    marginBottom: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionAction: { ...type.caption, color: colors.brandMid, fontWeight: '800' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },

  header: { paddingTop: spacing.sm, paddingBottom: spacing.lg },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 36,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },

  card: {
    borderRadius: radius.xl,
    backgroundColor: colors.bgElevated,
  },
  cardElevated: { ...shadows.sm, borderWidth: 1, borderColor: colors.border },
  cardOutline: { borderWidth: 1, borderColor: colors.border },
  cardTinted: { backgroundColor: colors.brandTint },
  cardSunken: { backgroundColor: colors.bgSunken },
  gradientCard: { ...shadows.brand, overflow: 'hidden' },

  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  cardHeaderIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderMeta: { ...type.caption, color: colors.inkMuted, ...type.numeric },

  fieldWrap: { marginBottom: spacing.md },
  fieldLabel: {
    marginBottom: 6,
    marginLeft: 2,
    fontSize: 13,
    fontWeight: '700',
    color: colors.inkMuted,
  },
  fieldHint: { marginTop: 5, marginLeft: 2, ...type.caption },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bgElevated,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md + 2,
    paddingHorizontal: spacing.lg - 2,
    minHeight: 52,
  },
  // Focus only repaints. A shadow here adds an Android elevation change on every
  // focus, which relayouts the row while the keyboard is animating.
  inputShellFocused: {
    borderColor: colors.brandBright,
    backgroundColor: '#FFFFFF',
  },
  input: {
    flex: 1,
    paddingVertical: spacing.md,
    fontSize: 16,
    fontWeight: '600',
    color: colors.ink,
  },
  inputSuffix: { ...type.caption, color: colors.inkMuted },

  btn: {
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  btnSm: { minHeight: 40, paddingHorizontal: spacing.lg },
  btnMd: { minHeight: 52, paddingHorizontal: spacing.xl },
  btnLg: { minHeight: 58, paddingHorizontal: spacing.xl },
  btnInner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  btnContentOnDark: { flexDirection: 'row', alignItems: 'center' },
  btnSecondary: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
  },
  btnGhost: { backgroundColor: 'transparent' },
  btnDanger: { backgroundColor: colors.danger },
  btnDisabled: { opacity: 0.45 },
  btnText: { fontWeight: '800', letterSpacing: -0.2 },

  iconBtn: { alignItems: 'center', justifyContent: 'center' },

  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.lg - 2,
    paddingVertical: spacing.sm + 1,
    borderRadius: radius.pill,
    backgroundColor: colors.bgElevated,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  chipText: { fontSize: 13, fontWeight: '700' },

  badge: {
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  badgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.2 },

  progressTrack: {
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: radius.pill },
  ringCenter: { alignItems: 'center', justifyContent: 'center' },

  pill: {
    flex: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.md + 2,
  },
  pillTop: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pillLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase' },
  pillValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3, marginTop: 4 },
  pillUnit: { ...type.caption, color: colors.inkMuted },

  metricLabel: { fontSize: 13, fontWeight: '700', color: colors.inkMuted },
  metricValue: { fontSize: 13, fontWeight: '800', color: colors.ink, ...type.numeric },
  metricGoal: { fontWeight: '600', color: colors.inkSoft },

  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md + 2,
  },
  listRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  listIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  listSubtitle: { marginTop: 2, fontSize: 12.5, lineHeight: 17, color: colors.inkMuted },

  tile: {
    width: '31%',
    backgroundColor: colors.bgElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.md - 2,
    gap: spacing.sm,
    ...shadows.sm,
  },
  tileIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: { fontSize: 12.5, fontWeight: '700', color: colors.ink, lineHeight: 16 },

  empty: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.bgElevated,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyMsg: { marginTop: 4, textAlign: 'center', ...type.body, fontSize: 13.5 },
});
