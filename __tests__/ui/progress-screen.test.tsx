import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import ProgressScreen from '../../app/(tabs)/progress';
import { __app, __resetApp, __setApp } from '../app-mock';
import { makeActivity, makeMeal, makeProfile, makeWeight, summaryFrom, TODAY } from '../test-utils';
import { lastNDateKeys } from '../../src/utils/helpers';

jest.mock('../../src/context/AppContext');

const [, , , , , YESTERDAY] = lastNDateKeys(7);

let alertSpy: jest.SpyInstance;

beforeEach(() => {
  __resetApp();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

afterEach(() => alertSpy.mockRestore());

/** Wires summaryForDate so charts and stats read from the same fixtures. */
function withData(data: Parameters<typeof summaryFrom>[1]) {
  __setApp({
    ...data,
    todaySummary: summaryFrom(TODAY, data),
    summaryForDate: jest.fn((key: string) => summaryFrom(key, data)),
  });
}

describe('ProgressScreen', () => {
  it('renders both charts and the header copy', async () => {
    await render(<ProgressScreen />);
    expect(screen.getByText('Progress')).toBeTruthy();
    expect(screen.getByTestId('bar-chart')).toBeTruthy();
    expect(screen.getByTestId('line-chart')).toBeTruthy();
    expect(screen.getByText('7-day calories')).toBeTruthy();
    expect(screen.getByText('Weight trend')).toBeTruthy();
  });

  it('summarises today in the stat pills', async () => {
    withData({
      meals: [makeMeal({ nutrients: { calories: 1450, protein: 90, carbs: 120, fat: 40, fiber: 20 } })],
      activity: [makeActivity({ caloriesBurned: 520, steps: 9100 })],
    });
    await render(<ProgressScreen />);
    expect(screen.getByText('1450')).toBeTruthy();
    expect(screen.getAllByText('520').length).toBeGreaterThan(0);
    expect(screen.getByText('9100')).toBeTruthy();
    expect(screen.getByText('steps of 8000')).toBeTruthy();
  });

  it('reports the weight delta between the first and latest entry', async () => {
    withData({
      weights: [
        makeWeight({ id: 'w1', kg: 75, dateKey: YESTERDAY, createdAt: `${YESTERDAY}T07:00:00.000Z` }),
        makeWeight({ id: 'w2', kg: 73.2, dateKey: TODAY, createdAt: `${TODAY}T07:00:00.000Z` }),
      ],
    });
    await render(<ProgressScreen />);
    expect(screen.getByText('-1.8')).toBeTruthy();
    expect(screen.getByText('73.2 kg')).toBeTruthy();
    expect(screen.getByText('2 entries logged · down 1.8 kg overall')).toBeTruthy();
  });

  it('marks a gain with a leading plus', async () => {
    withData({
      weights: [
        makeWeight({ id: 'w1', kg: 70, dateKey: YESTERDAY, createdAt: `${YESTERDAY}T07:00:00.000Z` }),
        makeWeight({ id: 'w2', kg: 71.5, dateKey: TODAY, createdAt: `${TODAY}T07:00:00.000Z` }),
      ],
    });
    await render(<ProgressScreen />);
    expect(screen.getByText('+1.5')).toBeTruthy();
    expect(screen.getByText('2 entries logged · up 1.5 kg overall')).toBeTruthy();
  });

  it('invites a first weight entry when none exist', async () => {
    await render(<ProgressScreen />);
    expect(screen.getByText('Log your weight to see a trendline here.')).toBeTruthy();
  });

  it('shows the weekly insight card', async () => {
    withData({ meals: [makeMeal()] });
    await render(<ProgressScreen />);
    expect(screen.getByText('This week')).toBeTruthy();
    expect(screen.getByText('day streak')).toBeTruthy();
    expect(screen.getByText('avg kcal')).toBeTruthy();
    expect(screen.getByText('protein hits')).toBeTruthy();
  });

  it('drops the insight card without a profile', async () => {
    __setApp({ profile: null });
    await render(<ProgressScreen />);
    expect(screen.queryByText('This week')).toBeNull();
  });

  it('reports the result of a health sync', async () => {
    await render(<ProgressScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sync phone health data' }));
    await waitFor(() => expect(__app().syncHealth).toHaveBeenCalled());
    expect(alertSpy).toHaveBeenCalledWith('Health sync', 'Synced activity.');
  });

  it('surfaces a failed health sync', async () => {
    __app().syncHealth.mockRejectedValueOnce(new Error('Health Connect unavailable.'));
    await render(<ProgressScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sync phone health data' }));
    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Sync failed', 'Health Connect unavailable.')
    );
  });

  it('saves a manual burn and clears the field', async () => {
    await render(<ProgressScreen />);
    const input = screen.getByPlaceholderText('400');
    await fireEvent.changeText(input, '525');
    await fireEvent.press(screen.getByRole('button', { name: 'Save burned calories' }));
    await waitFor(() => expect(__app().setBurnedCalories).toHaveBeenCalledWith(525));
    expect(alertSpy).toHaveBeenCalledWith('Saved', 'Burned calories updated for today.');
    expect(input.props.value).toBe('');
  });

  it('rejects a manual burn that is not a number', async () => {
    await render(<ProgressScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('400'), 'abc');
    await fireEvent.press(screen.getByRole('button', { name: 'Save burned calories' }));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Enter a valid calorie number'));
    expect(__app().setBurnedCalories).not.toHaveBeenCalled();
  });

  it('rejects a negative manual burn', async () => {
    await render(<ProgressScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('400'), '-50');
    await fireEvent.press(screen.getByRole('button', { name: 'Save burned calories' }));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Enter a valid calorie number'));
    expect(__app().setBurnedCalories).not.toHaveBeenCalled();
  });

  it('uses the step goal from the profile', async () => {
    __setApp({ profile: makeProfile({ stepGoal: 12000 }) });
    await render(<ProgressScreen />);
    expect(screen.getByText('steps of 12000')).toBeTruthy();
  });
});
