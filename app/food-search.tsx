import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  Field,
  ScreenHeader,
  SectionLabel,
} from '../src/components/ui';
import { useApp } from '../src/context/AppContext';
import { searchFoods } from '../src/services/openFoodFacts';
import { colors } from '../src/theme/colors';
import { spacing, type } from '../src/theme/tokens';
import type { CatalogFood, MealType } from '../src/types';
import { mealTypeLabel } from '../src/utils/helpers';

const TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export default function FoodSearchScreen() {
  const { addMeal, addFavorite } = useApp();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CatalogFood[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [mealType, setMealType] = useState<MealType>('lunch');

  const search = async () => {
    if (query.trim().length < 2) {
      Alert.alert('Type at least 2 characters');
      return;
    }
    try {
      setLoading(true);
      setResults(await searchFoods(query));
      setSearched(true);
    } catch (e) {
      Alert.alert('Search failed', e instanceof Error ? e.message : 'Try again');
    } finally {
      setLoading(false);
    }
  };

  const log = async (food: CatalogFood, favorite: boolean) => {
    await addMeal({
      name: food.brand ? `${food.name} (${food.brand})` : food.name,
      mealType,
      nutrients: food.nutrients,
      barcode: food.barcode,
      source: 'search',
    });
    if (favorite) {
      await addFavorite({
        name: food.name,
        nutrients: food.nutrients,
        barcode: food.barcode,
        defaultMealType: mealType,
      });
    }
    router.back();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ScreenHeader
            title="Search foods"
            subtitle="Packaged food nutrients from Open Food Facts — no API key needed."
          />

          <Card>
            <Field
              label="Food name"
              value={query}
              onChangeText={setQuery}
              placeholder="oats, greek yogurt, banana…"
              onSubmitEditing={search}
              returnKeyType="search"
              icon="search-outline"
              autoCorrect={false}
            />
            <Text style={styles.chipLabel}>Log as</Text>
            <View style={styles.chips}>
              {TYPES.map((t) => (
                <Chip
                  key={t}
                  label={mealTypeLabel(t)}
                  selected={mealType === t}
                  onPress={() => setMealType(t)}
                />
              ))}
            </View>
            <Button label="Search" icon="search-outline" onPress={search} loading={loading} />
          </Card>

          {loading && <ActivityIndicator style={{ marginTop: spacing.xxl }} color={colors.brandMid} />}

          {!loading && results.length > 0 && (
            <>
              <SectionLabel>{results.length} results</SectionLabel>
              {results.map((food, idx) => (
                <Card key={`${food.name}-${idx}`} style={{ marginBottom: spacing.md - 2 }}>
                  <View style={styles.head}>
                    <View style={styles.icon}>
                      <Ionicons name="fast-food-outline" size={17} color={colors.accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name} numberOfLines={2}>
                        {food.name}
                      </Text>
                      {!!food.brand && <Text style={styles.brand}>{food.brand}</Text>}
                    </View>
                    <View style={styles.kcalBox}>
                      <Text style={styles.kcalValue}>{food.nutrients.calories}</Text>
                      <Text style={styles.kcalUnit}>kcal</Text>
                    </View>
                  </View>
                  <Text style={styles.macros}>
                    P {food.nutrients.protein}g · C {food.nutrients.carbs}g · F {food.nutrients.fat}g
                    {food.nutrients.fiber ? ` · Fiber ${food.nutrients.fiber}g` : ''}
                  </Text>
                  <View style={styles.row}>
                    <Button
                      label="Log"
                      size="sm"
                      onPress={() => log(food, false)}
                      style={{ flex: 1 }}
                    />
                    <Button
                      label="Log + favorite"
                      icon="heart-outline"
                      size="sm"
                      variant="secondary"
                      onPress={() => log(food, true)}
                      style={{ flex: 1.4 }}
                    />
                  </View>
                </Card>
              ))}
            </>
          )}

          {!loading && searched && results.length === 0 && (
            <View style={{ marginTop: spacing.xl }}>
              <EmptyState
                icon="search-outline"
                title="No matches"
                message="Try a simpler term, or scan the package barcode instead."
                action={{ label: 'Scan barcode', onPress: () => router.push('/barcode') }}
              />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
  chipLabel: {
    marginBottom: spacing.sm,
    fontSize: 13,
    fontWeight: '700',
    color: colors.inkMuted,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 15, fontWeight: '800', color: colors.ink, letterSpacing: -0.2 },
  brand: { marginTop: 2, fontSize: 11.5, fontWeight: '600', color: colors.inkSoft },
  kcalBox: { alignItems: 'flex-end' },
  kcalValue: { fontSize: 17, fontWeight: '800', color: colors.brandMid, ...type.numeric },
  kcalUnit: { fontSize: 10, fontWeight: '700', color: colors.inkSoft },
  macros: {
    marginTop: spacing.md,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.inkMuted,
    ...type.numeric,
  },
  row: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
