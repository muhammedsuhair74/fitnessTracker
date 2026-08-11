import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import {
  Button,
  Card,
  EmptyState,
  Field,
  GradientCard,
  ScreenHeader,
  SectionLabel,
} from '../src/components/ui';
import { useApp } from '../src/context/AppContext';
import { colors, gradients } from '../src/theme/colors';
import { radius, spacing, type } from '../src/theme/tokens';

const QUALITY_LABELS = ['', 'Restless', 'Poor', 'Okay', 'Good', 'Deep'];

export default function SleepScreen() {
  const { sleep, addSleep } = useApp();
  const [bedTime, setBedTime] = useState('23:00');
  const [wakeTime, setWakeTime] = useState('07:00');
  const [quality, setQuality] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const calcHours = () => {
    const [bh, bm] = bedTime.split(':').map(Number);
    const [wh, wm] = wakeTime.split(':').map(Number);
    if ([bh, bm, wh, wm].some((n) => !Number.isFinite(n))) return 0;
    let mins = wh * 60 + wm - (bh * 60 + bm);
    if (mins <= 0) mins += 24 * 60;
    return Math.round((mins / 60) * 10) / 10;
  };

  const hours = calcHours();

  const save = async () => {
    if (hours <= 0 || hours > 24) {
      Alert.alert('Check bed/wake times');
      return;
    }
    setSaving(true);
    await addSleep({ bedTime, wakeTime, hours, quality, notes: notes.trim() || undefined });
    setSaving(false);
    Alert.alert('Saved', `${hours}h sleep logged.`);
  };

  const recent = [...sleep].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10);
  const avg = recent.length
    ? Math.round((recent.reduce((s, e) => s + e.hours, 0) / recent.length) * 10) / 10
    : 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ScreenHeader
            title="Sleep"
            subtitle="Log rest quality to connect recovery with your nutrition days."
          />

          <GradientCard colors={gradients.violet}>
            <View style={styles.heroRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroLabel}>TONIGHT&apos;S WINDOW</Text>
                <View style={styles.heroValueRow}>
                  <Text style={styles.heroValue}>{hours}</Text>
                  <Text style={styles.heroUnit}>hours</Text>
                </View>
                <Text style={styles.heroMeta}>
                  {bedTime} → {wakeTime} · {QUALITY_LABELS[quality]}
                </Text>
              </View>
              <View style={styles.moonWrap}>
                <Ionicons name="moon" size={30} color="#FFFFFF" />
              </View>
            </View>
            {avg > 0 && (
              <View style={styles.heroFooter}>
                <Ionicons name="analytics-outline" size={14} color="rgba(255,255,255,0.75)" />
                <Text style={styles.heroFooterText}>
                  {avg}h average across your last {recent.length} logs
                </Text>
              </View>
            )}
          </GradientCard>

          <SectionLabel>Log last night</SectionLabel>
          <Card>
            <View style={styles.timeRow}>
              <Field
                label="Bed time"
                value={bedTime}
                onChangeText={setBedTime}
                placeholder="23:00"
                icon="bed-outline"
                containerStyle={{ flex: 1 }}
              />
              <Field
                label="Wake time"
                value={wakeTime}
                onChangeText={setWakeTime}
                placeholder="07:00"
                icon="alarm-outline"
                containerStyle={{ flex: 1 }}
              />
            </View>

            <Text style={styles.scoreLabel}>Quality · {QUALITY_LABELS[quality]}</Text>
            <View style={styles.scoreRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable
                  key={n}
                  onPress={() => setQuality(n as 1 | 2 | 3 | 4 | 5)}
                  accessibilityRole="button"
                  accessibilityLabel={`Quality ${n} — ${QUALITY_LABELS[n]}`}
                  accessibilityState={{ selected: quality === n }}
                  style={({ pressed }) => [
                    styles.score,
                    quality >= n && styles.scoreActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name={quality >= n ? 'star' : 'star-outline'}
                    size={19}
                    color={quality >= n ? colors.violet : colors.inkSoft}
                  />
                </Pressable>
              ))}
            </View>

            <Field
              label="Notes"
              value={notes}
              onChangeText={setNotes}
              placeholder="Woke up once, room was warm…"
              icon="create-outline"
            />
            <Button label="Save sleep" icon="checkmark-outline" onPress={save} loading={saving} />
          </Card>

          <SectionLabel>Recent nights</SectionLabel>
          {recent.length === 0 ? (
            <EmptyState
              icon="moon-outline"
              title="No sleep logs yet"
              message="Log a night and your average shows up above."
            />
          ) : (
            <Card padded={false} style={styles.listCard}>
              {recent.map((entry, i) => (
                <View
                  key={entry.id}
                  style={[styles.row, i < recent.length - 1 && styles.rowBorder]}
                >
                  <View style={styles.rowIcon}>
                    <Text style={styles.rowHours}>{entry.hours}</Text>
                    <Text style={styles.rowHoursUnit}>h</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{QUALITY_LABELS[entry.quality]}</Text>
                    <Text style={styles.rowMeta}>
                      {format(parseISO(entry.createdAt), 'MMM d')} · {entry.bedTime} →{' '}
                      {entry.wakeTime}
                    </Text>
                    {!!entry.notes && (
                      <Text style={styles.rowNote} numberOfLines={2}>
                        {entry.notes}
                      </Text>
                    )}
                  </View>
                  <View style={styles.stars}>
                    {Array.from({ length: entry.quality }).map((_, k) => (
                      <Ionicons key={k} name="star" size={11} color={colors.violet} />
                    ))}
                  </View>
                </View>
              ))}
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
  pressed: { opacity: 0.85 },

  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroLabel: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1, color: 'rgba(255,255,255,0.72)' },
  heroValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5, marginTop: 5 },
  heroValue: {
    fontSize: 40,
    lineHeight: 44,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1.2,
    ...type.numeric,
  },
  heroUnit: { fontSize: 14, fontWeight: '800', color: 'rgba(255,255,255,0.8)' },
  heroMeta: { marginTop: 3, fontSize: 12.5, fontWeight: '600', color: 'rgba(255,255,255,0.8)' },
  moonWrap: {
    width: 60,
    height: 60,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.18)',
  },
  heroFooterText: { fontSize: 11.5, fontWeight: '700', color: 'rgba(255,255,255,0.8)' },

  timeRow: { flexDirection: 'row', gap: spacing.md },
  scoreLabel: {
    marginBottom: spacing.sm,
    fontSize: 13,
    fontWeight: '700',
    color: colors.inkMuted,
  },
  scoreRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  score: {
    width: 46,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgSunken,
  },
  scoreActive: { backgroundColor: colors.violetSoft },

  listCard: { paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.violetSoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  rowHours: { fontSize: 15, fontWeight: '800', color: colors.violet, ...type.numeric },
  rowHoursUnit: { fontSize: 10, fontWeight: '800', color: colors.violet },
  rowTitle: { fontSize: 14.5, fontWeight: '800', color: colors.ink },
  rowMeta: { marginTop: 2, fontSize: 11.5, fontWeight: '600', color: colors.inkMuted },
  rowNote: { marginTop: 3, fontSize: 11.5, fontWeight: '500', color: colors.inkSoft },
  stars: { flexDirection: 'row', gap: 1 },
});
