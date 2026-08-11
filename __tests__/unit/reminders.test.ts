import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { ensureNotificationPermission, syncReminders } from '../../src/services/reminders';
import { defaultReminders } from '../../src/utils/helpers';

const schedule = Notifications.scheduleNotificationAsync as jest.Mock;
const getPermissions = Notifications.getPermissionsAsync as jest.Mock;
const requestPermissions = Notifications.requestPermissionsAsync as jest.Mock;
const cancelAll = Notifications.cancelAllScheduledNotificationsAsync as jest.Mock;

function scheduledTitles() {
  return schedule.mock.calls.map((call) => call[0].content.title);
}

describe('ensureNotificationPermission', () => {
  it('does not re-prompt when permission is already granted', async () => {
    getPermissions.mockResolvedValueOnce({ granted: true });
    expect(await ensureNotificationPermission()).toBe(true);
    expect(requestPermissions).not.toHaveBeenCalled();
  });

  it('asks the user when permission is missing', async () => {
    getPermissions.mockResolvedValueOnce({ granted: false });
    requestPermissions.mockResolvedValueOnce({ granted: true });
    expect(await ensureNotificationPermission()).toBe(true);
    expect(requestPermissions).toHaveBeenCalled();
  });

  it('reports false when the user declines', async () => {
    getPermissions.mockResolvedValueOnce({ granted: false });
    requestPermissions.mockResolvedValueOnce({ granted: false });
    expect(await ensureNotificationPermission()).toBe(false);
  });

  it('reports false when the permission check throws', async () => {
    getPermissions.mockRejectedValueOnce(new Error('no module'));
    expect(await ensureNotificationPermission()).toBe(false);
  });
});

describe('syncReminders', () => {
  it('clears old notifications before scheduling new ones', async () => {
    await syncReminders(defaultReminders());
    expect(cancelAll).toHaveBeenCalled();
  });

  it('schedules water plus three meal reminders by default', async () => {
    await syncReminders(defaultReminders());
    expect(schedule).toHaveBeenCalledTimes(4);
    expect(scheduledTitles()).toEqual([
      'Hydration check',
      'Breakfast reminder',
      'Lunch reminder',
      'Dinner reminder',
    ]);
  });

  it('converts the water interval to seconds and repeats', async () => {
    await syncReminders({ ...defaultReminders(), waterIntervalHours: 3 });
    const trigger = schedule.mock.calls[0][0].trigger;
    expect(trigger.seconds).toBe(3 * 60 * 60);
    expect(trigger.repeats).toBe(true);
  });

  it('never schedules a sub-hour water interval', async () => {
    await syncReminders({ ...defaultReminders(), waterIntervalHours: 0 });
    expect(schedule.mock.calls[0][0].trigger.seconds).toBe(3600);
  });

  it('parses meal times into hour and minute', async () => {
    await syncReminders({ ...defaultReminders(), dinnerTime: '19:45' });
    const dinner = schedule.mock.calls.find((c) => c[0].content.title === 'Dinner reminder')!;
    expect(dinner[0].trigger).toMatchObject({ hour: 19, minute: 45 });
  });

  it('falls back to 08:00 for an unparseable meal time', async () => {
    await syncReminders({ ...defaultReminders(), breakfastTime: 'not-a-time' });
    const breakfast = schedule.mock.calls.find((c) => c[0].content.title === 'Breakfast reminder')!;
    expect(breakfast[0].trigger).toMatchObject({ hour: 8, minute: 0 });
  });

  it('skips water when disabled', async () => {
    await syncReminders({ ...defaultReminders(), waterEnabled: false });
    expect(scheduledTitles()).not.toContain('Hydration check');
  });

  it('skips meals when disabled', async () => {
    await syncReminders({ ...defaultReminders(), mealRemindersEnabled: false });
    expect(scheduledTitles()).toEqual(['Hydration check']);
  });

  it('schedules nothing when permission is denied', async () => {
    getPermissions.mockResolvedValue({ granted: false });
    requestPermissions.mockResolvedValue({ granted: false });
    await syncReminders(defaultReminders());
    expect(schedule).not.toHaveBeenCalled();
  });

  it('creates an Android channel before scheduling', async () => {
    if (Platform.OS !== 'android') return;
    await syncReminders(defaultReminders());
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      'vitaltrack',
      expect.objectContaining({ name: 'VitalTrack Reminders' })
    );
  });

  it('swallows scheduling errors so logging in never fails', async () => {
    schedule.mockRejectedValueOnce(new Error('scheduler down'));
    await expect(syncReminders(defaultReminders())).resolves.toBeUndefined();
  });

  it('is a no-op in Expo Go on Android where push is unavailable', async () => {
    const original = Constants.appOwnership;
    (Constants as { appOwnership?: unknown }).appOwnership = 'expo';
    jest.resetModules();
    try {
      const fresh = require('../../src/services/reminders');
      await fresh.syncReminders(defaultReminders());
      if (Platform.OS === 'android') {
        expect(schedule).not.toHaveBeenCalled();
      }
    } finally {
      (Constants as { appOwnership?: unknown }).appOwnership = original;
      jest.resetModules();
    }
  });
});
