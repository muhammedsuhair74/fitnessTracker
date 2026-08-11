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
  ScreenHeader,
  SectionLabel,
} from '../src/components/ui';
import { useApp } from '../src/context/AppContext';
import { colors } from '../src/theme/colors';
import { radius, spacing, type } from '../src/theme/tokens';
import { moodLabel } from '../src/utils/helpers';

type Score = 1 | 2 | 3 | 4 | 5;

const MOOD_FACES: Record<Score, keyof typeof Ionicons.glyphMap> = {
  1: 'sad-outline',
  2: 'sad-outline',
  3: 'happy-outline',
  4: 'happy-outline',
  5: 'happy-outline',
};

export default function MoodScreen() {
  const { mood, addMood } = useApp();
  const [moodScore, setMoodScore] = useState<Score>(4);
  const [energy, setEnergy] = useState<Score>(3);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    await addMood({ mood: moodScore, energy, note: note.trim() || undefined });
    setSaving(false);
    Alert.alert('Checked in', `Mood ${moodLabel(moodScore)}, energy ${moodLabel(energy)}.`);
  };

  const recent = [...mood].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ScreenHeader
            title="Mood & energy"
            subtitle="Quick check-ins help spot patterns with food and sleep."
          />

          <Card>
            <View style={styles.summary}>
              <View style={[styles.faceWrap, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name={MOOD_FACES[moodScore]} size={30} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.summaryTitle}>{moodLabel(moodScore)}</Text>
                <Text style={styles.summaryMeta}>Energy · {moodLabel(energy)}</Text>
              </View>
            </View>

            <Text style={styles.scoreLabel}>Mood</Text>
            <ScoreRow
              name="Mood"
              value={moodScore}
              onChange={setMoodScore}
              tone={colors.accent}
              tint={colors.accentSoft}
            />

            <Text style={styles.scoreLabel}>Energy</Text>
            <ScoreRow
              name="Energy"
              value={energy}
              onChange={setEnergy}
              tone={colors.water}
              tint={colors.waterSoft}
            />

            <Field
              label="Note"
              value={note}
              onChangeText={setNote}
              placeholder="Anything worth remembering?"
              icon="create-outline"
            />
            <Button label="Save check-in" icon="checkmark-outline" onPress={save} loading={saving} />
          </Card>

          <SectionLabel>Recent check-ins</SectionLabel>
          {recent.length === 0 ? (
            <EmptyState
              icon="happy-outline"
              title="No check-ins yet"
              message="Log how you feel and patterns will emerge over the week."
            />
          ) : (
            <Card padded={false} style={styles.listCard}>
              {recent.map((entry, i) => (
                <View key={entry.id} style={[styles.row, i < recent.length - 1 && styles.rowBorder]}>
                  <View style={styles.rowIcon}>
                    <Ionicons
                      name={MOOD_FACES[entry.mood as Score]}
                      size={18}
                      color={colors.accent}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>
                      {moodLabel(entry.mood)} · energy {moodLabel(entry.energy)}
                    </Text>
                    <Text style={styles.rowMeta}>
                      {format(parseISO(entry.createdAt), 'MMM d · h:mm a')}
                    </Text>
                    {!!entry.note && (
                      <Text style={styles.rowNote} numberOfLines={2}>
                        {entry.note}
                      </Text>
                    )}
                  </View>
                  <View style={styles.pips}>
                    {Array.from({ length: 5 }).map((_, k) => (
                      <View
                        key={k}
                        style={[styles.pip, k < entry.mood && { backgroundColor: colors.accent }]}
                      />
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

function ScoreRow({
  name,
  value,
  onChange,
  tone,
  tint,
}: {
  name: string;
  value: Score;
  onChange: (n: Score) => void;
  tone: string;
  tint: string;
}) {
  return (
    <View style={styles.scoreRow}>
      {[1, 2, 3, 4, 5].map((n) => {
        const active = value === n;
        return (
          <Pressable
            key={n}
            onPress={() => onChange(n as Score)}
            accessibilityRole="button"
            accessibilityLabel={`${name} ${n}`}
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              styles.score,
              active && { backgroundColor: tint, borderColor: tone },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.scoreText, active && { color: tone }]}>{n}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
  pressed: { opacity: 0.85 },

  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.xl },
  faceWrap: {
    width: 58,
    height: 58,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryTitle: { fontSize: 21, fontWeight: '800', color: colors.ink, letterSpacing: -0.5 },
  summaryMeta: { marginTop: 2, fontSize: 12.5, fontWeight: '600', color: colors.inkMuted },

  scoreLabel: {
    marginBottom: spacing.sm,
    fontSize: 13,
    fontWeight: '700',
    color: colors.inkMuted,
  },
  scoreRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  score: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgSunken,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  scoreText: { fontSize: 14.5, fontWeight: '800', color: colors.inkMuted, ...type.numeric },

  listCard: { paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 15,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  rowMeta: { marginTop: 2, fontSize: 11.5, fontWeight: '600', color: colors.inkMuted },
  rowNote: { marginTop: 3, fontSize: 11.5, fontWeight: '500', color: colors.inkSoft },
  pips: { flexDirection: 'row', gap: 3 },
  pip: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.border },
});
