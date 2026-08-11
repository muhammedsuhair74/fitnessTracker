import Constants from 'expo-constants';
import { Platform } from 'react-native';
import type { ReminderSettings } from '../types';

type NotificationsModule = typeof import('expo-notifications');

let notifications: NotificationsModule | null = null;
let handlerReady = false;

function isExpoGo(): boolean {
  return Constants.appOwnership === 'expo';
}

async function getNotifications(): Promise<NotificationsModule | null> {
  // Remote push was removed from Expo Go (SDK 53+). Loading/using the
  // module can throw on Android Expo Go — keep reminders optional there.
  if (isExpoGo() && Platform.OS === 'android') {
    return null;
  }
  if (notifications) return notifications;
  try {
    notifications = require('expo-notifications') as NotificationsModule;
    if (!handlerReady) {
      notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      handlerReady = true;
    }
    return notifications;
  } catch (e) {
    console.warn('[VitalTrack] Notifications unavailable', e);
    return null;
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  const Notifications = await getNotifications();
  if (!Notifications) return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

function parseTime(hhmm: string): { hour: number; minute: number } {
  const [h, m] = hhmm.split(':').map((v) => Number(v));
  return {
    hour: Number.isFinite(h) ? h : 8,
    minute: Number.isFinite(m) ? m : 0,
  };
}

export async function syncReminders(settings: ReminderSettings): Promise<void> {
  const Notifications = await getNotifications();
  if (!Notifications) {
    console.warn(
      '[VitalTrack] Skipping reminders in this environment (use a dev build for Android notifications).'
    );
    return;
  }

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();

    const allowed = await ensureNotificationPermission();
    if (!allowed) return;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('vitaltrack', {
        name: 'VitalTrack Reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    if (settings.waterEnabled) {
      const hours = Math.max(1, settings.waterIntervalHours);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Hydration check',
          body: 'Time to drink a glass of water.',
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: hours * 60 * 60,
          repeats: true,
          channelId: 'vitaltrack',
        },
      });
    }

    if (settings.mealRemindersEnabled) {
      const meals: Array<{ title: string; body: string; time: string }> = [
        {
          title: 'Breakfast reminder',
          body: 'Log breakfast and hit your morning nutrient targets.',
          time: settings.breakfastTime,
        },
        {
          title: 'Lunch reminder',
          body: 'Balance protein, carbs, and veggies for lunch.',
          time: settings.lunchTime,
        },
        {
          title: 'Dinner reminder',
          body: 'Finish the day with a nutrient-balanced dinner.',
          time: settings.dinnerTime,
        },
      ];

      for (const meal of meals) {
        const { hour, minute } = parseTime(meal.time);
        await Notifications.scheduleNotificationAsync({
          content: {
            title: meal.title,
            body: meal.body,
            sound: true,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour,
            minute,
            channelId: 'vitaltrack',
          },
        });
      }
    }
  } catch (e) {
    console.warn('[VitalTrack] Could not schedule reminders', e);
  }
}
