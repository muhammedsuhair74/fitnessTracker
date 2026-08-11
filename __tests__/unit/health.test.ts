import { Platform } from 'react-native';
import { healthPlatformName, setManualBurn, syncWithPhoneHealth } from '../../src/services/health';
import { storage } from '../../src/services/storage';
import { dateKey } from '../../src/utils/helpers';
import { makeActivity } from '../test-utils';

const TODAY = dateKey();

describe('syncWithPhoneHealth', () => {
  it('seeds an estimated activity day when nothing is stored', async () => {
    const result = await syncWithPhoneHealth();
    expect(result.connected).toBe(true);
    expect(result.activity?.dateKey).toBe(TODAY);
    expect(result.activity?.source).toBe('estimated');
    expect(result.activity!.steps).toBeGreaterThan(0);
    expect(result.activity!.caloriesBurned).toBeGreaterThan(0);

    const stored = await storage.getActivity();
    expect(stored).toHaveLength(1);
    expect(stored[0].dateKey).toBe(TODAY);
  });

  it('keeps values a user entered manually', async () => {
    await storage.saveActivity([
      makeActivity({ dateKey: TODAY, steps: 1234, caloriesBurned: 321, source: 'manual' }),
    ]);
    const result = await syncWithPhoneHealth();
    expect(result.activity).toMatchObject({ steps: 1234, caloriesBurned: 321, source: 'manual' });
  });

  it('preserves an explicit zero instead of re-seeding a random estimate', async () => {
    await storage.saveActivity([
      makeActivity({ dateKey: TODAY, steps: 0, caloriesBurned: 0, source: 'manual' }),
    ]);
    const result = await syncWithPhoneHealth();
    expect(result.activity?.steps).toBe(0);
    expect(result.activity?.caloriesBurned).toBe(0);
  });

  it('replaces only today and leaves history untouched', async () => {
    await storage.saveActivity([makeActivity({ dateKey: '2020-01-01', steps: 10 })]);
    await syncWithPhoneHealth();
    const stored = await storage.getActivity();
    expect(stored).toHaveLength(2);
    expect(stored.find((d) => d.dateKey === '2020-01-01')?.steps).toBe(10);
  });

  it('names the platform in its message', async () => {
    const result = await syncWithPhoneHealth();
    expect(result.message).toContain(
      Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect'
    );
  });
});

describe('setManualBurn', () => {
  it('stores a rounded, non-negative manual entry for today', async () => {
    const day = await setManualBurn(432.7, 5000);
    expect(day).toMatchObject({
      dateKey: TODAY,
      steps: 5000,
      caloriesBurned: 433,
      source: 'manual',
    });
    expect((await storage.getActivity())[0].caloriesBurned).toBe(433);
  });

  it('clamps negative calories to zero', async () => {
    const day = await setManualBurn(-100);
    expect(day.caloriesBurned).toBe(0);
    expect(day.steps).toBe(0);
  });

  it('overwrites an earlier entry for the same day', async () => {
    await setManualBurn(100);
    await setManualBurn(500);
    const stored = await storage.getActivity();
    expect(stored.filter((d) => d.dateKey === TODAY)).toHaveLength(1);
    expect(stored[0].caloriesBurned).toBe(500);
  });
});

describe('healthPlatformName', () => {
  it('returns a human label for the current platform', () => {
    expect(['Apple Health', 'Health Connect', 'Phone Health']).toContain(healthPlatformName());
  });
});
