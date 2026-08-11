import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Button,
  Card,
  Chip,
  Field,
  ScreenHeader,
  SectionLabel,
} from '../src/components/ui';
import { useApp } from '../src/context/AppContext';
import { analyzeMealPhoto } from '../src/services/aiFood';
import { colors } from '../src/theme/colors';
import { radius, spacing, type } from '../src/theme/tokens';
import type { MealType } from '../src/types';
import { mealTypeLabel } from '../src/utils/helpers';

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export default function AddMealScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { aiToken, addMeal, addFavorite, profile } = useApp();

  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [fiber, setFiber] = useState('');
  const [notes, setNotes] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);

  const startInPhoto = mode === 'photo';
  const targets = useMemo(() => profile?.mealTargets[mealType], [mealType, profile]);

  const pickPhoto = async (fromCamera: boolean) => {
    const permission = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow camera/photos to analyze meals.');
      return;
    }

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.7, allowsEditing: true, aspect: [4, 3] })
      : await ImagePicker.launchImageLibraryAsync({
          quality: 0.7,
          allowsEditing: true,
          aspect: [4, 3],
        });

    if (result.canceled || !result.assets?.[0]?.uri) return;
    setPhotoUri(result.assets[0].uri);
  };

  const runAi = async () => {
    if (!photoUri) {
      Alert.alert('Add a photo first');
      return;
    }
    try {
      setAnalyzing(true);
      const result = await analyzeMealPhoto(photoUri, aiToken ?? '');
      setName(result.name);
      setMealType(result.mealType);
      setCalories(String(result.nutrients.calories));
      setProtein(String(result.nutrients.protein));
      setCarbs(String(result.nutrients.carbs));
      setFat(String(result.nutrients.fat));
      setFiber(String(result.nutrients.fiber));
      setNotes(`${result.notes} Confidence ${Math.round(result.confidence * 100)}%.`);
    } catch (e) {
      Alert.alert('AI analysis failed', e instanceof Error ? e.message : 'Try again');
    } finally {
      setAnalyzing(false);
    }
  };

  const save = async (alsoFavorite = false) => {
    if (!name.trim()) {
      Alert.alert('Name required', 'Enter a meal name.');
      return;
    }
    try {
      setSaving(true);
      const nutrients = {
        calories: Number(calories) || 0,
        protein: Number(protein) || 0,
        carbs: Number(carbs) || 0,
        fat: Number(fat) || 0,
        fiber: Number(fiber) || 0,
      };
      await addMeal({
        name: name.trim(),
        mealType,
        nutrients,
        notes: notes.trim() || undefined,
        photoUri: photoUri || undefined,
        source: photoUri ? 'ai-photo' : 'manual',
      });
      if (alsoFavorite) {
        await addFavorite({ name: name.trim(), nutrients, defaultMealType: mealType });
      }
      router.back();
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Try again');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ScreenHeader
            title={startInPhoto ? 'Photo meal' : 'Log a meal'}
            subtitle="Snap a photo for AI calorie counting, or enter nutrients by hand."
          />

          <Card>
            {photoUri ? (
              <View>
                <Image source={{ uri: photoUri }} style={styles.preview} />
                <Pressable
                  onPress={() => setPhotoUri(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Remove photo"
                  style={({ pressed }) => [styles.clearPhoto, pressed && styles.pressed]}
                >
                  <Ionicons name="close" size={16} color="#FFFFFF" />
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={() => pickPhoto(true)}
                accessibilityRole="button"
                accessibilityLabel="Add a meal photo"
                style={({ pressed }) => [styles.dropzone, pressed && styles.pressed]}
              >
                <View style={styles.dropIcon}>
                  <Ionicons name="camera-outline" size={22} color={colors.brandMid} />
                </View>
                <Text style={styles.dropTitle}>Add a meal photo</Text>
                <Text style={styles.dropHint}>AI estimates calories and macros for you</Text>
              </Pressable>
            )}

            <View style={styles.photoActions}>
              <Button
                label="Camera"
                icon="camera-outline"
                variant="secondary"
                size="sm"
                onPress={() => pickPhoto(true)}
                style={{ flex: 1 }}
              />
              <Button
                label="Gallery"
                icon="images-outline"
                variant="secondary"
                size="sm"
                onPress={() => pickPhoto(false)}
                style={{ flex: 1 }}
              />
            </View>

            {photoUri && (
              <View style={{ marginTop: spacing.md }}>
                <Button
                  label={aiToken ? 'Analyze with AI' : 'Add AI token in Settings first'}
                  icon="sparkles-outline"
                  onPress={runAi}
                  loading={analyzing}
                  disabled={!aiToken}
                />
              </View>
            )}
          </Card>

          <SectionLabel>Meal type</SectionLabel>
          <View style={styles.chips}>
            {MEAL_TYPES.map((t) => (
              <Chip
                key={t}
                label={mealTypeLabel(t)}
                selected={mealType === t}
                onPress={() => setMealType(t)}
              />
            ))}
          </View>

          {targets && (
            <View style={styles.tip}>
              <Ionicons name="bulb-outline" size={15} color={colors.brandMid} />
              <Text style={styles.tipText}>
                {mealTypeLabel(mealType)} target: {targets.calories} kcal · P {targets.protein}g · C{' '}
                {targets.carbs}g · F {targets.fat}g · Fiber {targets.fiber}g
              </Text>
            </View>
          )}

          <SectionLabel>Details</SectionLabel>
          <Card>
            <Field
              label="Meal name"
              value={name}
              onChangeText={setName}
              placeholder="Grilled chicken bowl"
              icon="restaurant-outline"
            />
            <Field
              label="Calories"
              keyboardType="decimal-pad"
              value={calories}
              onChangeText={setCalories}
              placeholder="0"
              suffix="kcal"
            />
            <View style={styles.macroGrid}>
              <Field
                label="Protein"
                keyboardType="decimal-pad"
                value={protein}
                onChangeText={setProtein}
                placeholder="0"
                suffix="g"
                containerStyle={{ flex: 1 }}
              />
              <Field
                label="Carbs"
                keyboardType="decimal-pad"
                value={carbs}
                onChangeText={setCarbs}
                placeholder="0"
                suffix="g"
                containerStyle={{ flex: 1 }}
              />
            </View>
            <View style={styles.macroGrid}>
              <Field
                label="Fat"
                keyboardType="decimal-pad"
                value={fat}
                onChangeText={setFat}
                placeholder="0"
                suffix="g"
                containerStyle={{ flex: 1 }}
              />
              <Field
                label="Fiber"
                keyboardType="decimal-pad"
                value={fiber}
                onChangeText={setFiber}
                placeholder="0"
                suffix="g"
                containerStyle={{ flex: 1 }}
              />
            </View>
            <Field
              label="Notes"
              value={notes}
              onChangeText={setNotes}
              placeholder="Optional"
              icon="create-outline"
            />
          </Card>

          <View style={{ marginTop: spacing.xl, gap: spacing.md }}>
            <Button label="Save meal" onPress={() => save(false)} loading={saving} />
            <Button
              label="Save + add to favorites"
              icon="heart-outline"
              variant="secondary"
              onPress={() => save(true)}
              loading={saving}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
  pressed: { opacity: 0.85 },
  preview: {
    width: '100%',
    height: 200,
    borderRadius: radius.lg,
    backgroundColor: colors.bgSunken,
  },
  clearPhoto: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(10,32,25,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropzone: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.brandTint,
  },
  dropIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  dropTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  dropHint: { marginTop: 3, ...type.caption },
  photoActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.lg,
    backgroundColor: colors.brandSoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  tipText: { flex: 1, fontSize: 12.5, lineHeight: 18, fontWeight: '600', color: colors.brand },
  macroGrid: { flexDirection: 'row', gap: spacing.md },
});
