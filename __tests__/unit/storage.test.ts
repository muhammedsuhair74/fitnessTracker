import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { storage } from '../../src/services/storage';
import {
  makeActivity,
  makeFasting,
  makeFavorite,
  makeMeal,
  makeMood,
  makeProfile,
  makeSleep,
  makeWater,
  makeWeight,
} from '../test-utils';

describe('collection round-trips', () => {
  it('returns empty defaults on a fresh install', async () => {
    expect(await storage.getUsers()).toEqual([]);
    expect(await storage.getMeals()).toEqual([]);
    expect(await storage.getWater()).toEqual([]);
    expect(await storage.getWeights()).toEqual([]);
    expect(await storage.getActivity()).toEqual([]);
    expect(await storage.getFavorites()).toEqual([]);
    expect(await storage.getSleep()).toEqual([]);
    expect(await storage.getMood()).toEqual([]);
    expect(await storage.getSession()).toBeNull();
    expect(await storage.getFasting()).toBeNull();
  });

  it('persists and reloads every collection', async () => {
    await storage.saveUsers([makeProfile()]);
    await storage.saveMeals([makeMeal()]);
    await storage.saveWater([makeWater()]);
    await storage.saveWeights([makeWeight()]);
    await storage.saveActivity([makeActivity()]);
    await storage.saveFavorites([makeFavorite()]);
    await storage.saveSleep([makeSleep()]);
    await storage.saveMood([makeMood()]);
    await storage.saveFasting(makeFasting());

    expect(await storage.getUsers()).toHaveLength(1);
    expect((await storage.getMeals())[0].name).toBe('Grilled chicken bowl');
    expect((await storage.getWater())[0].ml).toBe(250);
    expect((await storage.getWeights())[0].kg).toBe(72.5);
    expect((await storage.getActivity())[0].steps).toBe(7200);
    expect((await storage.getFavorites())[0].name).toBe('Greek yogurt');
    expect((await storage.getSleep())[0].hours).toBe(8);
    expect((await storage.getMood())[0].mood).toBe(4);
    expect((await storage.getFasting())?.active).toBe(true);
  });

  it('recovers from corrupted JSON instead of throwing', async () => {
    await AsyncStorage.setItem('vt_meals', '{not json');
    expect(await storage.getMeals()).toEqual([]);
  });
});

describe('session', () => {
  it('stores and clears the session', async () => {
    await storage.setSession({
      userId: 'u1',
      email: 'a@b.c',
      name: 'A',
      provider: 'local',
    });
    expect((await storage.getSession())?.userId).toBe('u1');

    await storage.setSession(null);
    expect(await storage.getSession()).toBeNull();
  });
});

describe('fasting', () => {
  it('removes the record when set to null', async () => {
    await storage.saveFasting(makeFasting());
    await storage.saveFasting(null);
    expect(await storage.getFasting()).toBeNull();
  });
});

describe('secure values', () => {
  it('keeps the AI token in secure storage, not AsyncStorage', async () => {
    await storage.setAiToken('sk-secret');
    expect(await storage.getAiToken()).toBe('sk-secret');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('vt_ai_token', 'sk-secret');
    expect(await AsyncStorage.getItem('vt_ai_token')).toBeNull();
  });

  it('deletes the AI token when cleared', async () => {
    await storage.setAiToken('sk-secret');
    await storage.setAiToken(null);
    expect(await storage.getAiToken()).toBeNull();
  });

  it('returns null when secure storage is unavailable', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockRejectedValueOnce(new Error('unavailable'));
    expect(await storage.getAiToken()).toBeNull();
  });

  it('does not throw when clearing a token fails', async () => {
    (SecureStore.deleteItemAsync as jest.Mock).mockRejectedValueOnce(new Error('unavailable'));
    await expect(storage.setAiToken(null)).resolves.toBeUndefined();
  });

  it('does not throw when saving a token fails', async () => {
    (SecureStore.setItemAsync as jest.Mock).mockRejectedValueOnce(new Error('unavailable'));
    await expect(storage.setAiToken('sk-x')).resolves.toBeUndefined();
  });

  it('round-trips the Google session', async () => {
    const session = {
      user: { id: 'g1', email: 'g@x.com', name: 'G' },
      tokens: { accessToken: 'at', expiresAt: 123 },
      spreadsheetId: 'sheet-1',
    };
    await storage.setGoogleSession(session);
    expect(await storage.getGoogleSession()).toEqual(session);

    await storage.clearGoogleSession();
    expect(await storage.getGoogleSession()).toBeNull();
  });

  it('returns null for a corrupted Google session', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce('{broken');
    expect(await storage.getGoogleSession()).toBeNull();
  });
});
