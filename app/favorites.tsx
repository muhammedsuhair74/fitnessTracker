import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Badge, Button, Card, EmptyState, ScreenHeader, SectionLabel } from '../src/components/ui';
import { useApp } from '../src/context/AppContext';
import { colors } from '../src/theme/colors';
import { radius, spacing, type } from '../src/theme/tokens';

export default function FavoritesScreen() {
  const { favorites, logFavorite, removeFavorite } = useApp();
  const sorted = [...favorites].sort((a, b) => b.useCount - a.useCount);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Favorites" subtitle="One-tap re-log for foods you eat often." />

        <View style={styles.actions}>
          <Button
            label="Search foods"
            icon="search-outline"
            onPress={() => router.push('/food-search')}
            style={{ flex: 1 }}
          />
          <Button
            label="Scan"
            icon="barcode-outline"
            variant="secondary"
            onPress={() => router.push('/barcode')}
            style={{ flex: 1 }}
          />
        </View>

        <SectionLabel>{sorted.length > 0 ? `${sorted.length} saved` : 'Saved foods'}</SectionLabel>
        {sorted.length === 0 ? (
          <EmptyState
            icon="heart-outline"
            title="No favorites yet"
            message="Save foods from search, barcode scans, or while logging a meal to reuse them instantly."
            action={{ label: 'Find a food', onPress: () => router.push('/food-search') }}
          />
        ) : (
          sorted.map((fav) => (
            <Card key={fav.id} style={{ marginBottom: spacing.md - 2 }}>
              <View style={styles.head}>
                <View style={styles.icon}>
                  <Ionicons name="heart" size={17} color={colors.danger} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {fav.name}
                  </Text>
                  <Text style={styles.macros}>
                    {fav.nutrients.calories} kcal · P {Math.round(fav.nutrients.protein)}g · C{' '}
                    {Math.round(fav.nutrients.carbs)}g · F {Math.round(fav.nutrients.fat)}g
                  </Text>
                </View>
                {fav.useCount > 0 && <Badge label={`${fav.useCount}×`} tone="neutral" />}
              </View>

              <View style={styles.row}>
                <Button
                  label="Log now"
                  icon="add-outline"
                  size="sm"
                  onPress={async () => {
                    await logFavorite(fav.id);
                    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    Alert.alert('Logged', `${fav.name} added to today.`);
                  }}
                  style={{ flex: 1 }}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${fav.name}`}
                  style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
                  onPress={() =>
                    Alert.alert('Remove favorite?', fav.name, [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Remove',
                        style: 'destructive',
                        onPress: () => removeFavorite(fav.id),
                      },
                    ])
                  }
                >
                  <Ionicons name="trash-outline" size={17} color={colors.danger} />
                </Pressable>
              </View>
            </Card>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
  actions: { flexDirection: 'row', gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 15.5, fontWeight: '800', color: colors.ink, letterSpacing: -0.2 },
  macros: { marginTop: 3, ...type.caption, color: colors.inkMuted, ...type.numeric },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  remove: {
    width: 44,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
});
