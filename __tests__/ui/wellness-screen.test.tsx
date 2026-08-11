import React from 'react';
import { Alert, Share } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import WellnessScreen from '../../app/(tabs)/wellness';
import { __resetApp, __setApp } from '../app-mock';
import { makeFasting, makeMeal, makeMood, makeSleep, makeWater, makeWeight, summaryFrom, TODAY } from '../test-utils';

jest.mock('../../src/context/AppContext');

let alertSpy: jest.SpyInstance;
let shareSpy: jest.SpyInstance;

beforeEach(() => {
  __resetApp();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
});

afterEach(() => {
  alertSpy.mockRestore();
  shareSpy.mockRestore();
});

describe('WellnessScreen', () => {
  it('shows the weekly insight with hit badges', async () => {
    __setApp({
      meals: [makeMeal()],
      summaryForDate: jest.fn((key: string) => summaryFrom(key, { meals: [makeMeal()] })),
    });
    await render(<WellnessScreen />);
    expect(screen.getByText('Weekly insight')).toBeTruthy();
    expect(screen.getByText('Streak')).toBeTruthy();
    expect(screen.getByText(/^Protein \d\/7$/)).toBeTruthy();
    expect(screen.getByText(/^Calories \d\/7$/)).toBeTruthy();
  });

  it('shows a dash when no sleep has been logged this week', async () => {
    await render(<WellnessScreen />);
    expect(screen.getByText('—')).toBeTruthy();
  });

  it('invites a fast when none is running', async () => {
    await render(<WellnessScreen />);
    expect(screen.getByText('Fasting timer')).toBeTruthy();
    expect(screen.getByText('Not started')).toBeTruthy();
    expect(screen.getByText('Tap to start a 16h window.')).toBeTruthy();
  });

  it('reports elapsed and remaining time for a running fast', async () => {
    __setApp({ fasting: makeFasting({ goalHours: 16 }) });
    await render(<WellnessScreen />);
    expect(screen.getByText('Fasting in progress')).toBeTruthy();
    expect(screen.getByText(/^04:00:0\d$/)).toBeTruthy();
    expect(screen.getByText('Goal 16h · 12h remaining')).toBeTruthy();
  });

  it('opens the fasting screen from the card', async () => {
    await render(<WellnessScreen />);
    await fireEvent.press(screen.getByText('Fasting timer'));
    expect(router.push).toHaveBeenCalledWith('/fasting');
  });

  it('summarises each check-in tile from today’s log', async () => {
    __setApp({
      todaySummary: summaryFrom(TODAY, {
        sleep: [makeSleep({ hours: 7.5 })],
        mood: [makeMood({ mood: 4 })],
        water: [makeWater({ ml: 900 })],
        weights: [makeWeight({ kg: 71.4 })],
      }),
    });
    await render(<WellnessScreen />);
    expect(screen.getByText('7.5h last night')).toBeTruthy();
    expect(screen.getByText('Great')).toBeTruthy();
    expect(screen.getByText('900 ml today')).toBeTruthy();
    expect(screen.getByText('71.4 kg')).toBeTruthy();
  });

  it('marks unlogged check-ins', async () => {
    await render(<WellnessScreen />);
    expect(screen.getAllByText('Not logged').length).toBe(3);
    expect(screen.getByText('0 ml today')).toBeTruthy();
  });

  it('routes every tile', async () => {
    await render(<WellnessScreen />);
    const cases: Array<[string, string]> = [
      ['Sleep', '/sleep'],
      ['Mood', '/mood'],
      ['Water', '/water'],
      ['Weight', '/weight'],
      ['Barcode', '/barcode'],
      ['Food search', '/food-search'],
      ['Favorites', '/favorites'],
      ['Goals', '/goals'],
    ];
    for (const [label, target] of cases) {
      await fireEvent.press(screen.getByRole('button', { name: label }));
      expect(router.push).toHaveBeenCalledWith(target);
    }
  });

  it('shares the daily summary through the OS sheet', async () => {
    await render(<WellnessScreen />);
    await fireEvent.press(screen.getByRole('button', { name: "Share today's summary" }));
    await waitFor(() => expect(shareSpy).toHaveBeenCalled());
    const message = shareSpy.mock.calls[0][0].message as string;
    expect(message).toContain('VitalTrack');
    expect(Clipboard.setStringAsync).not.toHaveBeenCalled();
  });

  it('falls back to the clipboard when sharing is unavailable', async () => {
    shareSpy.mockRejectedValueOnce(new Error('no share sheet'));
    await render(<WellnessScreen />);
    await fireEvent.press(screen.getByRole('button', { name: "Share today's summary" }));
    await waitFor(() => expect(Clipboard.setStringAsync).toHaveBeenCalled());
    expect(alertSpy).toHaveBeenCalledWith('Copied', 'Daily summary copied to clipboard.');
  });
});
