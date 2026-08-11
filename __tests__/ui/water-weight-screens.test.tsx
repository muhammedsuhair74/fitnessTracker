import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import WaterScreen from '../../app/water';
import WeightScreen from '../../app/weight';
import { __app, __resetApp, __setApp } from '../app-mock';
import { makeProfile, makeWater, makeWeight, summaryFrom, TODAY } from '../test-utils';
import { lastNDateKeys } from '../../src/utils/helpers';

jest.mock('../../src/context/AppContext');

const YESTERDAY = lastNDateKeys(2)[0];

let alertSpy: jest.SpyInstance;

beforeEach(() => {
  __resetApp();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

afterEach(() => alertSpy.mockRestore());

describe('WaterScreen', () => {
  it('shows an empty day against the goal', async () => {
    await render(<WaterScreen />);
    expect(screen.getByText('ml of 2500 · 2500 ml to go')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
    expect(screen.getByText('No water logged yet')).toBeTruthy();
  });

  it('logs each quick amount', async () => {
    await render(<WaterScreen />);
    for (const ml of [200, 250, 330, 500]) {
      await fireEvent.press(screen.getByRole('button', { name: `Add ${ml} ml` }));
      expect(__app().addWater).toHaveBeenCalledWith(ml);
    }
  });

  it('logs a glass from the primary button', async () => {
    await render(<WaterScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add a 250 ml glass' }));
    await waitFor(() => expect(__app().addWater).toHaveBeenCalledWith(250));
  });

  it('lists today’s entries newest first with a total', async () => {
    const water = [
      makeWater({ id: 'w1', ml: 250, createdAt: `${TODAY}T08:00:00.000Z` }),
      makeWater({ id: 'w2', ml: 500, createdAt: `${TODAY}T11:00:00.000Z` }),
      makeWater({ id: 'w3', ml: 330, dateKey: YESTERDAY, createdAt: `${YESTERDAY}T09:00:00.000Z` }),
    ];
    __setApp({ water, todaySummary: summaryFrom(TODAY, { water }) });
    await render(<WaterScreen />);

    const amounts = screen.getAllByText(/^\d+ ml$/).map((n) => n.props.children.join(''));
    expect(amounts.slice(0, 2)).toEqual(['500 ml', '250 ml']);
    expect(screen.getByText('Total')).toBeTruthy();
    expect(screen.getByText('750 ml')).toBeTruthy();
    expect(screen.getByText('ml of 2500 · 1750 ml to go')).toBeTruthy();
  });

  it('celebrates a reached goal instead of showing a negative remainder', async () => {
    const water = [makeWater({ ml: 2600 })];
    __setApp({ water, todaySummary: summaryFrom(TODAY, { water }) });
    await render(<WaterScreen />);
    expect(screen.getByText('ml of 2500 · goal reached')).toBeTruthy();
    expect(screen.getByText('104%')).toBeTruthy();
  });

  it('respects a custom water goal', async () => {
    __setApp({ profile: makeProfile({ waterGoalMl: 3000 }) });
    await render(<WaterScreen />);
    expect(screen.getByText('ml of 3000 · 3000 ml to go')).toBeTruthy();
  });
});

describe('WeightScreen', () => {
  it('prompts a first entry when there is no history', async () => {
    await render(<WeightScreen />);
    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.getByText('Goal not set')).toBeTruthy();
    expect(screen.getByText('No entries yet')).toBeTruthy();
  });

  it('saves a valid weight and clears the field', async () => {
    await render(<WeightScreen />);
    const input = screen.getByPlaceholderText('72.5');
    await fireEvent.changeText(input, '71.8');
    await fireEvent.press(screen.getByRole('button', { name: 'Save weight' }));
    await waitFor(() => expect(__app().addWeight).toHaveBeenCalledWith(71.8));
    expect(input.props.value).toBe('');
  });

  it('rejects a non-numeric weight', async () => {
    await render(<WeightScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('72.5'), 'heavy');
    await fireEvent.press(screen.getByRole('button', { name: 'Save weight' }));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Enter a valid weight in kg'));
    expect(__app().addWeight).not.toHaveBeenCalled();
  });

  it('rejects a zero or negative weight', async () => {
    await render(<WeightScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('72.5'), '0');
    await fireEvent.press(screen.getByRole('button', { name: 'Save weight' }));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Enter a valid weight in kg'));

    await fireEvent.changeText(screen.getByPlaceholderText('72.5'), '-5');
    await fireEvent.press(screen.getByRole('button', { name: 'Save weight' }));
    expect(__app().addWeight).not.toHaveBeenCalled();
  });

  it('shows the latest weight, overall delta, and per-entry change', async () => {
    __setApp({
      weights: [
        makeWeight({ id: 'w1', kg: 74, dateKey: YESTERDAY, createdAt: `${YESTERDAY}T07:00:00.000Z` }),
        makeWeight({ id: 'w2', kg: 72.5, dateKey: TODAY, createdAt: `${TODAY}T07:00:00.000Z` }),
      ],
    });
    await render(<WeightScreen />);
    expect(screen.getByText('72.5')).toBeTruthy();
    expect(screen.getByText('-1.5 kg')).toBeTruthy();
    expect(screen.getByText('overall')).toBeTruthy();
    expect(screen.getByText('-1.5')).toBeTruthy();
  });

  it('marks a gain with a plus sign', async () => {
    __setApp({
      weights: [
        makeWeight({ id: 'w1', kg: 70, dateKey: YESTERDAY, createdAt: `${YESTERDAY}T07:00:00.000Z` }),
        makeWeight({ id: 'w2', kg: 70.9, dateKey: TODAY, createdAt: `${TODAY}T07:00:00.000Z` }),
      ],
    });
    await render(<WeightScreen />);
    expect(screen.getByText('+0.9 kg')).toBeTruthy();
    expect(screen.getByText('+0.9')).toBeTruthy();
  });

  it('reports the distance to a goal weight', async () => {
    __setApp({
      profile: makeProfile({ goalWeightKg: 70 }),
      weights: [makeWeight({ kg: 72.5 })],
    });
    await render(<WeightScreen />);
    expect(screen.getByText('Goal 70 kg · 2.5 kg above')).toBeTruthy();
  });

  it('drops the comparison when the goal is met exactly', async () => {
    __setApp({
      profile: makeProfile({ goalWeightKg: 72.5 }),
      weights: [makeWeight({ kg: 72.5 })],
    });
    await render(<WeightScreen />);
    expect(screen.getByText('Goal 72.5 kg')).toBeTruthy();
  });
});
