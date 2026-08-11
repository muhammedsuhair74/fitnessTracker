import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../src/context/AppContext';
import { colors } from '../../src/theme/colors';
import { radius, shadows } from '../../src/theme/tokens';

type IconName = keyof typeof Ionicons.glyphMap;

const TABS: Array<{ name: string; title: string; icon: IconName; iconActive: IconName }> = [
  { name: 'index', title: 'Today', icon: 'sunny-outline', iconActive: 'sunny' },
  { name: 'meals', title: 'Meals', icon: 'restaurant-outline', iconActive: 'restaurant' },
  { name: 'progress', title: 'Progress', icon: 'stats-chart-outline', iconActive: 'stats-chart' },
  { name: 'wellness', title: 'Wellness', icon: 'leaf-outline', iconActive: 'leaf' },
  { name: 'settings', title: 'Settings', icon: 'options-outline', iconActive: 'options' },
];

export default function TabsLayout() {
  const { session } = useApp();
  const insets = useSafeAreaInsets();
  if (!session) return <Redirect href="/(auth)/login" />;

  const bottomPad = Math.max(insets.bottom, Platform.OS === 'ios' ? 20 : 10);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brandMid,
        tabBarInactiveTintColor: colors.inkSoft,
        tabBarStyle: [styles.bar, { height: 66 + bottomPad, paddingBottom: bottomPad }],
        tabBarItemStyle: { paddingTop: 8 },
        tabBarLabelStyle: styles.label,
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, focused }) => (
              <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
                <Ionicons
                  name={focused ? tab.iconActive : tab.icon}
                  size={focused ? 21 : 20}
                  color={color}
                />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.bgElevated,
    borderTopWidth: 0,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: 6,
    position: 'absolute',
    ...shadows.lg,
  },
  label: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.1,
    marginTop: 2,
  },
  iconWrap: {
    width: 46,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: { backgroundColor: colors.brandSoft },
});
