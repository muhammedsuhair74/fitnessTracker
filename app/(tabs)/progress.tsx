import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import {
  Button,
  Card,
  CardHeader,
  Field,
  GradientCard,
  StatPill,
  Subtitle,
  Title,
} from '../../src/components/ui';
import { useApp } from '../../src/context/AppContext';
import { buildWeeklyInsight } from '../../src/services/insights';
import { colors, gradients } from '../../src/theme/colors';
import { layout, radius, spacing, type } from '../../src/theme/tokens';
import { format, parseISO } from 'date-fns';
import { lastNDateKeys } from '../../src/utils/helpers';

export default function ProgressScreen() {
  const {
    summaryForDate,
    weights,
    syncHealth,
    setBurnedCalories,
    activity,
    profile,
    meals,
    sleep,
  } = useApp();
  const keys = lastNDateKeys(7);
  const [burnDraft, setBurnDraft] = useState('');
  const [syncing, setSyncing] = useState(false);

  const insight = useMemo(() => {
    if (!profile) return null;
    return buildWeeklyInsight(summaryForDate, profile.dailyTargets, meals, sleep);
  }, [meals, profile, sleep, summaryForDate]);

  const calorieBars = useMemo(() => {
    return keys.flatMap((key) => {
      const s = summaryForDate(key);
      const label = format(parseISO(key), 'EE');
      return [
        { value: s.intake.calories, label, frontColor: colors.chartIntake, spacing: 4 },
        { value: s.burned, frontColor: colors.chartBurn, spacing: 16 },
      ];
    });
  }, [keys, summaryForDate]);

  const weightPoints = useMemo(() => {
    const sorted = [...weights].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const recent = sorted.slice(-10);
    if (recent.length === 0) return [{ value: 70, label: '—' }];
    return recent.map((w) => ({
      value: w.kg,
      label: format(parseISO(w.dateKey), 'M/d'),
      dataPointText: `${w.kg}`,
    }));
  }, [weights]);

  const today = summaryForDate(keys[keys.length - 1]);
  const sortedWeights = [...weights].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const firstWeight = sortedWeights[0];
  const latestWeight = sortedWeights[sortedWeights.length - 1];
  const deltaNum =
    firstWeight && latestWeight ? Number((latestWeight.kg - firstWeight.kg).toFixed(1)) : 0;
  const steps = activity.find((a) => a.dateKey === today.dateKey)?.steps ?? 0;
  const stepGoal = profile?.stepGoal ?? 8000;

  const onSync = async () => {
    setSyncing(true);
    try {
      const message = await syncHealth();
      Alert.alert('Health sync', message);
    } catch (e) {
      Alert.alert('Sync failed', e instanceof Error ? e.message : 'Try again');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Title>Progress</Title>
        <Subtitle>Calories in vs burned, weight trend, and weekly momentum.</Subtitle>

        <View style={styles.statsRow}>
          <StatPill label="In" value={`${today.intake.calories}`} unit="kcal" icon="restaurant-outline" />
          <View style={{ width: spacing.sm + 2 }} />
          <StatPill
            label="Out"
            value={`${today.burned}`}
            unit="kcal"
            tone="accent"
            icon="flame-outline"
          />
          <View style={{ width: spacing.sm + 2 }} />
          <StatPill
            label="Weight"
            value={`${deltaNum > 0 ? '+' : ''}${deltaNum.toFixed(1)}`}
            unit="kg"
            tone="water"
            icon="trending-up-outline"
          />
        </View>

        {insight && (
          <GradientCard colors={gradients.violet} style={{ marginTop: spacing.md }}>
            <View style={styles.insightHead}>
              <Ionicons name="sparkles" size={16} color="#FFFFFF" />
              <Text style={styles.insightTitle}>This week</Text>
            </View>
            <Text style={styles.insightTip}>{insight.tip}</Text>
            <View style={styles.insightStats}>
              <InsightStat value={`${insight.loggingStreak}`} label="day streak" />
              <InsightStat value={`${insight.avgCalories}`} label="avg kcal" />
              <InsightStat value={`${insight.proteinHitDays}/7`} label="protein hits" />
            </View>
          </GradientCard>
        )}

        <Card style={{ marginTop: spacing.md, overflow: 'hidden' }}>
          <CardHeader title="7-day calories" icon="bar-chart-outline" />
          <View style={styles.legend}>
            <LegendDot color={colors.chartIntake} label="Intake" />
            <LegendDot color={colors.chartBurn} label="Burned" />
          </View>
          <BarChart
            data={calorieBars}
            barWidth={11}
            height={170}
            noOfSections={4}
            initialSpacing={8}
            yAxisThickness={0}
            xAxisThickness={0}
            rulesColor={colors.chartGrid}
            rulesType="dashed"
            yAxisTextStyle={{ color: colors.inkSoft, fontSize: 10 }}
            xAxisLabelTextStyle={{ color: colors.inkSoft, fontSize: 10 }}
            barBorderTopLeftRadius={5}
            barBorderTopRightRadius={5}
            isAnimated
          />
        </Card>

        <Card style={{ marginTop: spacing.md, overflow: 'hidden' }}>
          <CardHeader
            title="Weight trend"
            icon="barbell-outline"
            tone="water"
            meta={latestWeight ? `${latestWeight.kg} kg` : undefined}
          />
          <LineChart
            data={weightPoints}
            height={170}
            thickness={3}
            color={colors.chartWeight}
            hideDataPoints={weightPoints.length < 2}
            dataPointsColor={colors.chartWeight}
            startFillColor={colors.chartWeight}
            endFillColor={colors.bgElevated}
            startOpacity={0.28}
            endOpacity={0.02}
            areaChart
            curved
            yAxisThickness={0}
            xAxisThickness={0}
            rulesColor={colors.chartGrid}
            rulesType="dashed"
            yAxisTextStyle={{ color: colors.inkSoft, fontSize: 10 }}
            xAxisLabelTextStyle={{ color: colors.inkSoft, fontSize: 10 }}
            isAnimated
          />
          <Text style={styles.note}>
            {latestWeight
              ? `${sortedWeights.length} entries logged · ${
                  deltaNum === 0
                    ? 'holding steady'
                    : `${deltaNum > 0 ? 'up' : 'down'} ${Math.abs(deltaNum).toFixed(1)} kg overall`
                }`
              : 'Log your weight to see a trendline here.'}
          </Text>
        </Card>

        <Card style={{ marginTop: spacing.md }}>
          <CardHeader title="Activity sync" icon="footsteps-outline" tone="accent" />
          <View style={styles.activityRow}>
            <View style={styles.activityBox}>
              <Text style={styles.activityValue}>{steps}</Text>
              <Text style={styles.activityLabel}>steps of {stepGoal}</Text>
            </View>
            <View style={styles.activityBox}>
              <Text style={styles.activityValue}>{today.burned}</Text>
              <Text style={styles.activityLabel}>kcal burned</Text>
            </View>
          </View>
          <Button
            label="Sync phone health data"
            icon="sync-outline"
            onPress={onSync}
            loading={syncing}
          />
          <View style={{ height: spacing.lg }} />
          <Field
            label="Manual burned calories"
            keyboardType="number-pad"
            value={burnDraft}
            onChangeText={setBurnDraft}
            placeholder={String(today.burned || 400)}
            icon="flame-outline"
            suffix="kcal"
          />
          <Button
            label="Save burned calories"
            variant="secondary"
            onPress={async () => {
              const n = Number(burnDraft);
              if (!Number.isFinite(n) || n < 0) {
                Alert.alert('Enter a valid calorie number');
                return;
              }
              await setBurnedCalories(n);
              setBurnDraft('');
              Alert.alert('Saved', 'Burned calories updated for today.');
            }}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

function InsightStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.insightValue}>{value}</Text>
      <Text style={styles.insightLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: layout.tabBarSpace,
  },
  statsRow: { flexDirection: 'row', marginTop: spacing.xl },

  insightHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  insightTitle: { fontSize: 13, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.3 },
  insightTip: {
    marginTop: spacing.sm,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  insightStats: {
    flexDirection: 'row',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
  },
  insightValue: { fontSize: 18, fontWeight: '800', color: '#FFFFFF', ...type.numeric },
  insightLabel: { fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.72)' },

  legend: { flexDirection: 'row', gap: spacing.lg, marginBottom: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 12, fontWeight: '700', color: colors.inkMuted },

  note: { marginTop: spacing.md, ...type.caption, color: colors.inkMuted, lineHeight: 18 },

  activityRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg },
  activityBox: {
    flex: 1,
    backgroundColor: colors.bgSunken,
    borderRadius: radius.lg,
    padding: spacing.md + 2,
  },
  activityValue: { fontSize: 20, fontWeight: '800', color: colors.ink, ...type.numeric },
  activityLabel: { marginTop: 2, fontSize: 11.5, fontWeight: '700', color: colors.inkMuted },
});
