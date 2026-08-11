import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  ScreenHeader,
  SectionLabel,
} from '../src/components/ui';
import { useApp } from '../src/context/AppContext';
import { colors } from '../src/theme/colors';
import { radius, spacing, type } from '../src/theme/tokens';

export default function WeightScreen() {
  const { weights, addWeight, profile } = useApp();
  const [kg, setKg] = useState('');
  const [saving, setSaving] = useState(false);

  const sorted = [...weights].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const latest = sorted[0];
  const first = sorted[sorted.length - 1];
  const delta = latest && first ? Number((latest.kg - first.kg).toFixed(1)) : null;
  const goal = profile?.goalWeightKg;
  const toGoal = latest && goal ? Number((latest.kg - goal).toFixed(1)) : null;

  const save = async () => {
    const value = Number(kg);
    if (!Number.isFinite(value) || value <= 0) {
      Alert.alert('Enter a valid weight in kg');
      return;
    }
    setSaving(true);
    await addWeight(value);
    setKg('');
    setSaving(false);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ScreenHeader title="Weight" subtitle="Track body weight changes over time." />

          <Card>
            <View style={styles.heroRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroLabel}>CURRENT</Text>
                <View style={styles.heroValueRow}>
                  <Text style={styles.heroValue}>{latest ? latest.kg : '—'}</Text>
                  {!!latest && <Text style={styles.heroUnit}>kg</Text>}
                </View>
                <Text style={styles.heroMeta}>
                  {goal ? `Goal ${goal} kg` : 'Goal not set'}
                  {toGoal !== null && toGoal !== 0
                    ? ` · ${Math.abs(toGoal).toFixed(1)} kg ${toGoal > 0 ? 'above' : 'below'}`
                    : ''}
                </Text>
              </View>
              {delta !== null && (
                <View
                  style={[
                    styles.deltaBox,
                    { backgroundColor: delta > 0 ? colors.accentSoft : colors.brandSoft },
                  ]}
                >
                  <Ionicons
                    name={delta > 0 ? 'trending-up' : delta < 0 ? 'trending-down' : 'remove'}
                    size={16}
                    color={delta > 0 ? colors.accent : colors.brandMid}
                  />
                  <Text
                    style={[
                      styles.deltaText,
                      { color: delta > 0 ? colors.accent : colors.brandMid },
                    ]}
                  >
                    {delta > 0 ? '+' : ''}
                    {delta.toFixed(1)} kg
                  </Text>
                  <Text style={styles.deltaHint}>overall</Text>
                </View>
              )}
            </View>
          </Card>

          <SectionLabel>Log a new entry</SectionLabel>
          <Card>
            <Field
              label="Weight"
              keyboardType="decimal-pad"
              value={kg}
              onChangeText={setKg}
              placeholder="72.5"
              icon="barbell-outline"
              suffix="kg"
            />
            <Button label="Save weight" onPress={save} loading={saving} />
          </Card>

          <SectionLabel>History</SectionLabel>
          {sorted.length === 0 ? (
            <EmptyState
              icon="barbell-outline"
              title="No entries yet"
              message="Log your weight regularly to see the trend on the Progress tab."
            />
          ) : (
            <Card padded={false} style={styles.listCard}>
              {sorted.map((entry, i) => {
                const prev = sorted[i + 1];
                const diff = prev ? Number((entry.kg - prev.kg).toFixed(1)) : null;
                return (
                  <View
                    key={entry.id}
                    style={[styles.row, i < sorted.length - 1 && styles.rowBorder]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowKg}>{entry.kg} kg</Text>
                      <Text style={styles.rowDate}>
                        {format(parseISO(entry.createdAt), 'MMM d, yyyy · h:mm a')}
                      </Text>
                    </View>
                    {diff !== null && diff !== 0 && (
                      <Badge
                        label={`${diff > 0 ? '+' : ''}${diff.toFixed(1)}`}
                        tone={diff > 0 ? 'accent' : 'brand'}
                      />
                    )}
                  </View>
                );
              })}
            </Card>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1, color: colors.inkSoft },
  heroValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 4 },
  heroValue: {
    fontSize: 38,
    lineHeight: 42,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -1,
    ...type.numeric,
  },
  heroUnit: { fontSize: 15, fontWeight: '800', color: colors.inkMuted },
  heroMeta: { marginTop: 4, fontSize: 12.5, fontWeight: '600', color: colors.inkMuted },
  deltaBox: {
    alignItems: 'center',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md - 2,
    minWidth: 88,
  },
  deltaText: { marginTop: 2, fontSize: 14, fontWeight: '800', ...type.numeric },
  deltaHint: { fontSize: 10.5, fontWeight: '700', color: colors.inkSoft },

  listCard: { paddingHorizontal: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md + 1,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowKg: { fontSize: 15.5, fontWeight: '800', color: colors.ink, ...type.numeric },
  rowDate: { marginTop: 2, fontSize: 12, fontWeight: '600', color: colors.inkMuted },
});
