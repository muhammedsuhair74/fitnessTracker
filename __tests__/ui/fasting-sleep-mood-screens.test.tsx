import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import FastingScreen from '../../app/fasting';
import SleepScreen from '../../app/sleep';
import MoodScreen from '../../app/mood';
import { __app, __resetApp, __setApp } from '../app-mock';
import { makeFasting, makeMood, makeProfile, makeSleep, TODAY } from '../test-utils';

jest.mock('../../src/context/AppContext');

let alertSpy: jest.SpyInstance;

beforeEach(() => {
  __resetApp();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

afterEach(() => alertSpy.mockRestore());

describe('FastingScreen', () => {
  it('offers presets and the profile default when idle', async () => {
    await render(<FastingScreen />);
    expect(screen.getByText('READY')).toBeTruthy();
    expect(screen.getByText('00:00:00')).toBeTruthy();
    expect(screen.getByText('16h target')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Start 16h fast' }));
    expect(__app().startFasting).toHaveBeenCalledWith();
  });

  it('starts each preset window', async () => {
    await render(<FastingScreen />);
    for (const hours of [12, 14, 18, 20]) {
      await fireEvent.press(screen.getByRole('button', { name: `${hours}h` }));
      expect(__app().startFasting).toHaveBeenCalledWith(hours);
    }
  });

  it('uses the profile’s default window on the start button', async () => {
    __setApp({ profile: makeProfile({ fastingGoalHours: 18 }) });
    await render(<FastingScreen />);
    expect(screen.getByRole('button', { name: 'Start 18h fast' })).toBeTruthy();
    expect(screen.getByText('18h target')).toBeTruthy();
  });

  it('counts up while a fast runs and can end it', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-11T12:00:00.000Z'));
    __setApp({
      fasting: makeFasting({ startedAt: '2026-08-11T08:00:00.000Z', goalHours: 16 }),
    });
    await render(<FastingScreen />);

    expect(screen.getByText('FASTING')).toBeTruthy();
    expect(screen.getByText('04:00:00')).toBeTruthy();
    expect(screen.getByText('25% of 16h')).toBeTruthy();
    expect(screen.getByText('Remaining')).toBeTruthy();
    expect(screen.getByText('12:00:00')).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(screen.getByText('04:00:02')).toBeTruthy();

    jest.useRealTimers();
    await fireEvent.press(screen.getByRole('button', { name: 'End fast' }));
    expect(__app().endFasting).toHaveBeenCalled();
  });

  it('never shows more than 100 percent of the goal', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-11T12:00:00.000Z'));
    __setApp({
      fasting: makeFasting({ startedAt: '2026-08-10T12:00:00.000Z', goalHours: 16 }),
    });
    await render(<FastingScreen />);
    expect(screen.getByText('100% of 16h')).toBeTruthy();
    expect(screen.getByText('00:00:00')).toBeTruthy();
    jest.useRealTimers();
  });

  it('shows the duration of the last completed fast', async () => {
    __setApp({
      fasting: makeFasting({
        active: false,
        startedAt: '2026-08-10T20:00:00.000Z',
        endedAt: '2026-08-11T12:00:00.000Z',
      }),
    });
    await render(<FastingScreen />);
    expect(screen.getByText('LAST FAST')).toBeTruthy();
    expect(screen.getByText('16:00:00')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start 16h fast' })).toBeTruthy();
  });
});

describe('SleepScreen', () => {
  it('derives hours from the default window', async () => {
    await render(<SleepScreen />);
    expect(screen.getByText('8')).toBeTruthy();
    expect(screen.getByText('23:00 → 07:00 · Good')).toBeTruthy();
  });

  it('handles a window that crosses midnight and one that does not', async () => {
    await render(<SleepScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('23:00'), '01:30');
    await fireEvent.changeText(screen.getByPlaceholderText('07:00'), '09:00');
    expect(screen.getByText('7.5')).toBeTruthy();
    expect(screen.getByText('01:30 → 09:00 · Good')).toBeTruthy();
  });

  it('saves the logged night', async () => {
    await render(<SleepScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Quality 5 — Deep' }));
    await fireEvent.changeText(
      screen.getByPlaceholderText('Woke up once, room was warm…'),
      '  Slept through  '
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Save sleep' }));

    await waitFor(() =>
      expect(__app().addSleep).toHaveBeenCalledWith({
        bedTime: '23:00',
        wakeTime: '07:00',
        hours: 8,
        quality: 5,
        notes: 'Slept through',
      })
    );
    expect(alertSpy).toHaveBeenCalledWith('Saved', '8h sleep logged.');
  });

  it('rejects an unreadable time', async () => {
    await render(<SleepScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('23:00'), 'late');
    await fireEvent.press(screen.getByRole('button', { name: 'Save sleep' }));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Check bed/wake times'));
    expect(__app().addSleep).not.toHaveBeenCalled();
  });

  it('lists recent nights with an average', async () => {
    __setApp({
      sleep: [
        makeSleep({ id: 's1', hours: 8, quality: 4, createdAt: `${TODAY}T07:00:00.000Z` }),
        makeSleep({ id: 's2', hours: 6, quality: 2, createdAt: `${TODAY}T06:00:00.000Z` }),
      ],
    });
    await render(<SleepScreen />);
    expect(screen.getByText('7h average across your last 2 logs')).toBeTruthy();
    expect(screen.getByText('Poor')).toBeTruthy();
    expect(screen.getAllByText('Good').length).toBeGreaterThan(0);
  });

  it('prompts a first night when there are no logs', async () => {
    await render(<SleepScreen />);
    expect(screen.getByText('No sleep logs yet')).toBeTruthy();
  });
});

describe('MoodScreen', () => {
  it('shows the current mood and energy labels', async () => {
    await render(<MoodScreen />);
    expect(screen.getByText('Great')).toBeTruthy();
    expect(screen.getByText('Energy · Good')).toBeTruthy();
  });

  it('saves the chosen scores and note', async () => {
    await render(<MoodScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Mood 2' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Energy 5' }));
    await fireEvent.changeText(
      screen.getByPlaceholderText('Anything worth remembering?'),
      '  long run  '
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Save check-in' }));

    await waitFor(() =>
      expect(__app().addMood).toHaveBeenCalledWith({ mood: 2, energy: 5, note: 'long run' })
    );
    expect(alertSpy).toHaveBeenCalledWith('Checked in', 'Mood Okay, energy Excellent.');
  });

  it('omits an empty note', async () => {
    await render(<MoodScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save check-in' }));
    await waitFor(() =>
      expect(__app().addMood).toHaveBeenCalledWith({ mood: 4, energy: 3, note: undefined })
    );
  });

  it('marks the selected score for screen readers', async () => {
    await render(<MoodScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Mood 1' }));
    expect(screen.getByRole('button', { name: 'Mood 1', selected: true })).toBeTruthy();
    expect(screen.getByText('Low')).toBeTruthy();
  });

  it('lists recent check-ins', async () => {
    __setApp({
      mood: [
        makeMood({ id: 'm1', mood: 5, energy: 4, note: 'great day' }),
        makeMood({ id: 'm2', mood: 2, energy: 2, createdAt: `${TODAY}T08:00:00.000Z` }),
      ],
    });
    await render(<MoodScreen />);
    expect(screen.getByText('Excellent · energy Great')).toBeTruthy();
    expect(screen.getByText('Okay · energy Okay')).toBeTruthy();
    expect(screen.getByText('great day')).toBeTruthy();
  });

  it('prompts a first check-in when empty', async () => {
    await render(<MoodScreen />);
    expect(screen.getByText('No check-ins yet')).toBeTruthy();
  });
});
