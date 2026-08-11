import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import {
  Button,
  Card,
  EmptyState,
  GradientCard,
  ProgressBar,
  Ring,
  ScreenHeader,
  SectionLabel,
} from '../src/components/ui';
import { useApp } from '../src/context/AppContext';
import { colors, gradients } from '../src/theme/colors';
import { radius, spacing, type } from '../src/theme/tokens';
import { percentOf } from '../src/utils/helpers';

const QUICK = [200, 250, 330, 500];

export default function WaterScreen() {
  const { todaySummary, profile, addWater, water } = useApp();
  const goal = profile?.waterGoalMl ?? 2500;
  const [saving, setSaving] = useState(false);

  const todayLogs = water
    .filter((w) => w.dateKey === todaySummary.dateKey)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const log = async (ml: number) => {
    setSaving(true);
    await addWater(ml);
    setSaving(false);
  };

  const left = Math.max(0, goal - todaySummary.waterMl);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader
          title="Water"
          subtitle="Stay hydrated — set reminder intervals in Settings."
        />

        <GradientCard colors={gradients.water}>
          <View style={styles.heroRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroLabel}>TODAY</Text>
              <Text style={styles.heroValue}>{todaySummary.waterMl}</Text>
              <Text style={styles.heroCaption}>
                ml of {goal} · {left === 0 ? 'goal reached' : `${left} ml to go`}
              </Text>
            </View>
            <Ring value={todaySummary.waterMl} max={goal} size={102} thickness={10} color="#FFFFFF">
              <Text style={styles.ringText}>{percentOf(todaySummary.waterMl, goal)}%</Text>
            </Ring>
          </View>
        </GradientCard>

        <SectionLabel>Quick add</SectionLabel>
        <View style={styles.quickRow}>
          {QUICK.map((ml) => (
            <Pressable
              key={ml}
              onPress={() => log(ml)}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel={`Add ${ml} ml`}
              style={({ pressed }) => [styles.quick, pressed && styles.pressed]}
            >
              <Ionicons name="water" size={16} color={colors.water} />
              <Text style={styles.quickText}>+{ml}</Text>
              <Text style={styles.quickUnit}>ml</Text>
            </Pressable>
          ))}
        </View>
        <Button
          label="Add a 250 ml glass"
          icon="add-circle-outline"
          onPress={() => log(250)}
          loading={saving}
        />

        <SectionLabel>Today&apos;s log</SectionLabel>
        {todayLogs.length === 0 ? (
          <EmptyState
            icon="water-outline"
            title="No water logged yet"
            message="Tap a quick add above and your intake shows up here."
          />
        ) : (
          <Card padded={false} style={styles.listCard}>
            {todayLogs.map((entry, i) => (
              <View
                key={entry.id}
                style={[styles.logRow, i < todayLogs.length - 1 && styles.logRowBorder]}
              >
                <View style={styles.logIcon}>
                  <Ionicons name="water-outline" size={16} color={colors.water} />
                </View>
                <Text style={styles.logMl}>{entry.ml} ml</Text>
                <Text style={styles.logTime}>{format(parseISO(entry.createdAt), 'h:mm a')}</Text>
              </View>
            ))}
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>{todaySummary.waterMl} ml</Text>
            </View>
            <ProgressBar
              value={todaySummary.waterMl}
              max={goal}
              gradientColors={gradients.water}
              height={8}
            />
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },

  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1, color: 'rgba(255,255,255,0.75)' },
  heroValue: {
    marginTop: 6,
    fontSize: 42,
    lineHeight: 46,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1.2,
    ...type.numeric,
  },
  heroCaption: { marginTop: 2, fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.82)' },
  ringText: { fontSize: 18, fontWeight: '800', color: '#FFFFFF', ...type.numeric },

  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  quick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.waterSoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.md - 1,
  },
  quickText: { fontSize: 14, fontWeight: '800', color: colors.water, ...type.numeric },
  quickUnit: { fontSize: 11, fontWeight: '700', color: colors.water, opacity: 0.7 },

  listCard: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  logRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  logIcon: {
    width: 32,
    height: 32,
    borderRadius: 12,
    backgroundColor: colors.waterSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logMl: { flex: 1, fontSize: 14.5, fontWeight: '700', color: colors.ink, ...type.numeric },
  logTime: { fontSize: 12.5, fontWeight: '600', color: colors.inkSoft },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  totalLabel: { fontSize: 12.5, fontWeight: '800', color: colors.inkMuted },
  totalValue: { fontSize: 13, fontWeight: '800', color: colors.water, ...type.numeric },
});
