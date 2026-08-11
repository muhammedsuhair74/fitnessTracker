import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import {
  Button,
  Card,
  GradientCard,
  Ring,
  ScreenHeader,
  SectionLabel,
} from '../src/components/ui';
import { useApp } from '../src/context/AppContext';
import { colors, gradients } from '../src/theme/colors';
import { spacing, type } from '../src/theme/tokens';
import { formatDuration } from '../src/utils/helpers';

export default function FastingScreen() {
  const { fasting, profile, startFasting, endFasting } = useApp();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!fasting?.active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [fasting?.active]);

  const elapsed = fasting?.active
    ? now - new Date(fasting.startedAt).getTime()
    : fasting?.endedAt && fasting.startedAt
      ? new Date(fasting.endedAt).getTime() - new Date(fasting.startedAt).getTime()
      : 0;
  const goalHours = fasting?.goalHours || profile?.fastingGoalHours || 16;
  const goalMs = goalHours * 3600_000;
  const remaining = Math.max(0, goalMs - elapsed);
  const active = !!fasting?.active;
  const pct = Math.min(100, Math.round((elapsed / goalMs) * 100));

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader
          title="Fasting"
          subtitle="Track intermittent fasting windows and hit your goal hours."
        />

        <GradientCard colors={active ? gradients.brand : gradients.night}>
          <View style={styles.timerWrap}>
            <Ring value={elapsed} max={goalMs} size={188} thickness={14}>
              <Text style={styles.state}>
                {active ? 'FASTING' : fasting ? 'LAST FAST' : 'READY'}
              </Text>
              <Text style={styles.timer}>{formatDuration(elapsed)}</Text>
              <Text style={styles.goalHint}>
                {active ? `${pct}% of ${goalHours}h` : `${goalHours}h target`}
              </Text>
            </Ring>
          </View>

          {active && (
            <View style={styles.metaRow}>
              <Meta
                icon="play-outline"
                label="Started"
                value={format(parseISO(fasting.startedAt), 'h:mm a')}
              />
              <View style={styles.metaSep} />
              <Meta icon="hourglass-outline" label="Remaining" value={formatDuration(remaining)} />
            </View>
          )}
        </GradientCard>

        {active ? (
          <View style={{ marginTop: spacing.xl }}>
            <Button label="End fast" variant="danger" icon="stop-circle-outline" onPress={endFasting} />
          </View>
        ) : (
          <>
            <SectionLabel>Start a window</SectionLabel>
            <View style={{ gap: spacing.md }}>
              <Button
                label={`Start ${profile?.fastingGoalHours || 16}h fast`}
                icon="play"
                onPress={() => startFasting()}
              />
              <View style={styles.presetRow}>
                <Preset hours={12} onPress={() => startFasting(12)} />
                <Preset hours={14} onPress={() => startFasting(14)} />
                <Preset hours={18} onPress={() => startFasting(18)} />
                <Preset hours={20} onPress={() => startFasting(20)} />
              </View>
            </View>

            <Card style={{ marginTop: spacing.xl }}>
              <View style={styles.tipRow}>
                <Ionicons name="information-circle-outline" size={17} color={colors.brandMid} />
                <Text style={styles.tipText}>
                  A 16:8 window (16h fasting, 8h eating) is the most common starting point. Water,
                  black coffee, and plain tea don&apos;t break a fast.
                </Text>
              </View>
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Meta({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Ionicons name={icon} size={14} color="rgba(255,255,255,0.7)" />
      <Text style={styles.metaValue}>{value}</Text>
      <Text style={styles.metaLabel}>{label}</Text>
    </View>
  );
}

function Preset({ hours, onPress }: { hours: number; onPress: () => void }) {
  return (
    <Button
      label={`${hours}h`}
      variant="tonal"
      size="sm"
      onPress={onPress}
      style={{ flex: 1, paddingHorizontal: 0 }}
    />
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
  timerWrap: { alignItems: 'center', paddingVertical: spacing.md },
  state: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: 'rgba(255,255,255,0.7)',
  },
  timer: {
    marginTop: 6,
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.8,
    ...type.numeric,
  },
  goalHint: { marginTop: 4, fontSize: 11.5, fontWeight: '700', color: 'rgba(255,255,255,0.7)' },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.18)',
  },
  metaSep: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.16)' },
  metaValue: {
    marginTop: 3,
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
    ...type.numeric,
  },
  metaLabel: { fontSize: 10.5, fontWeight: '700', color: 'rgba(255,255,255,0.65)' },
  presetRow: { flexDirection: 'row', gap: spacing.sm },
  tipRow: { flexDirection: 'row', gap: spacing.sm },
  tipText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
    color: colors.inkMuted,
  },
});
