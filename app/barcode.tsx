import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Chip, Field, ScreenHeader, SectionLabel } from '../src/components/ui';
import { useApp } from '../src/context/AppContext';
import { lookupBarcode } from '../src/services/openFoodFacts';
import { colors } from '../src/theme/colors';
import { radius, spacing, type } from '../src/theme/tokens';
import type { CatalogFood, MealType } from '../src/types';
import { mealTypeLabel } from '../src/utils/helpers';

const TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export default function BarcodeScreen() {
  const { addMeal, addFavorite } = useApp();
  const [permission, requestPermission] = useCameraPermissions();
  const [manualCode, setManualCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [food, setFood] = useState<CatalogFood | null>(null);
  const [mealType, setMealType] = useState<MealType>('snack');
  const locked = useRef(false);

  const handleCode = async (code: string) => {
    if (locked.current || loading) return;
    locked.current = true;
    setLoading(true);
    try {
      const result = await lookupBarcode(code);
      setFood(result);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      Alert.alert('Lookup failed', e instanceof Error ? e.message : 'Try again');
      locked.current = false;
    } finally {
      setLoading(false);
    }
  };

  const save = async (alsoFavorite: boolean) => {
    if (!food) return;
    await addMeal({
      name: food.brand ? `${food.name} (${food.brand})` : food.name,
      mealType,
      nutrients: food.nutrients,
      barcode: food.barcode,
      source: 'barcode',
      notes: food.barcode ? `Barcode ${food.barcode}` : undefined,
    });
    if (alsoFavorite) {
      await addFavorite({
        name: food.name,
        nutrients: food.nutrients,
        barcode: food.barcode,
        defaultMealType: mealType,
      });
    }
    router.back();
  };

  const cameraReady = useMemo(() => permission?.granted && !food, [food, permission]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ScreenHeader
          title="Scan barcode"
          subtitle="Packaged food lookup via Open Food Facts — no API key needed."
        />

        {!permission?.granted ? (
          <Card>
            <View style={styles.permIcon}>
              <Ionicons name="camera-outline" size={22} color={colors.brandMid} />
            </View>
            <Text style={styles.permTitle}>Camera access needed</Text>
            <Text style={styles.permText}>
              Grant camera permission to scan barcodes, or type the code manually below.
            </Text>
            <Button label="Allow camera" icon="camera-outline" onPress={requestPermission} />
          </Card>
        ) : cameraReady ? (
          <View style={styles.cameraWrap}>
            <CameraView
              style={StyleSheet.absoluteFill}
              barcodeScannerSettings={{
                barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128'],
              }}
              onBarcodeScanned={({ data }) => handleCode(data)}
            />
            <View style={styles.scanFrame}>
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />
            </View>
            <View style={styles.scanHintWrap}>
              <Text style={styles.scanHint}>Center the barcode in the frame</Text>
            </View>
            {loading && (
              <View style={styles.loadingOverlay}>
                <ActivityIndicator color="#fff" size="large" />
              </View>
            )}
          </View>
        ) : null}

        {food ? (
          <>
            <SectionLabel>Found</SectionLabel>
            <Card>
              <View style={styles.resultHead}>
                <View style={styles.resultIcon}>
                  <Ionicons name="checkmark-circle" size={20} color={colors.brandMid} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.foodName}>{food.name}</Text>
                  {!!food.brand && <Text style={styles.brand}>{food.brand}</Text>}
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.kcal}>{food.nutrients.calories}</Text>
                  <Text style={styles.kcalUnit}>kcal</Text>
                </View>
              </View>
              <Text style={styles.macros}>
                P {food.nutrients.protein}g · C {food.nutrients.carbs}g · F {food.nutrients.fat}g
                {food.nutrients.fiber ? ` · Fiber ${food.nutrients.fiber}g` : ''}
              </Text>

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

              <View style={{ gap: spacing.sm }}>
                <Button label="Log meal" onPress={() => save(false)} />
                <Button
                  label="Log + save favorite"
                  icon="heart-outline"
                  variant="secondary"
                  onPress={() => save(true)}
                />
                <Button
                  label="Scan another"
                  variant="ghost"
                  size="sm"
                  onPress={() => {
                    setFood(null);
                    locked.current = false;
                  }}
                />
              </View>
            </Card>
          </>
        ) : (
          <>
            <SectionLabel>Manual entry</SectionLabel>
            <Card>
              <Field
                label="Barcode number"
                value={manualCode}
                onChangeText={setManualCode}
                keyboardType="number-pad"
                placeholder="e.g. 3017620422003"
                icon="barcode-outline"
              />
              <Button
                label="Look up code"
                variant="secondary"
                icon="search-outline"
                loading={loading}
                onPress={() => handleCode(manualCode)}
              />
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },

  permIcon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  permTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  permText: {
    marginTop: 4,
    marginBottom: spacing.lg,
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: '500',
    color: colors.inkMuted,
  },

  cameraWrap: {
    height: 280,
    borderRadius: radius.xl,
    overflow: 'hidden',
    marginBottom: spacing.sm,
    backgroundColor: '#000',
  },
  scanFrame: {
    position: 'absolute',
    left: '14%',
    right: '14%',
    top: '26%',
    bottom: '26%',
  },
  corner: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderColor: '#FFFFFF',
  },
  cornerTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 10 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 10 },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 10,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 10,
  },
  scanHintWrap: {
    position: 'absolute',
    bottom: spacing.md,
    alignSelf: 'center',
    backgroundColor: 'rgba(10,32,25,0.6)',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  scanHint: { fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  resultHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  resultIcon: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foodName: { fontSize: 16, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  brand: { marginTop: 2, fontSize: 12, fontWeight: '600', color: colors.inkSoft },
  kcal: { fontSize: 18, fontWeight: '800', color: colors.brandMid, ...type.numeric },
  kcalUnit: { fontSize: 10, fontWeight: '700', color: colors.inkSoft },
  macros: {
    marginTop: spacing.md,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.inkMuted,
    ...type.numeric,
  },
  chipLabel: {
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    fontSize: 13,
    fontWeight: '700',
    color: colors.inkMuted,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
});
