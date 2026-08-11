import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import TodayScreen from '../../app/(tabs)/index';
import { __app, __resetApp, __setApp } from '../app-mock';
import { makeMeal, makeProfile, summaryFrom, TODAY } from '../test-utils';

jest.mock('../../src/context/AppContext');

beforeEach(() => __resetApp());

function withMeals(...meals: ReturnType<typeof makeMeal>[]) {
  const summary = summaryFrom(TODAY, { meals, water: [], activity: [] });
  __setApp({ meals, todaySummary: summary });
  return summary;
}

describe('TodayScreen', () => {
  it('greets the signed-in user by first name', async () => {
    __setApp({
      session: { userId: 'u1', email: 'a@b.c', name: 'Suhair Ahmed', provider: 'local' },
    });
    await render(<TodayScreen />);
    expect(screen.getByText('Suhair')).toBeTruthy();
    expect(screen.getByText('SA')).toBeTruthy();
  });

  it('falls back gracefully when the session has no name', async () => {
    __setApp({ session: { userId: 'u1', email: 'a@b.c', name: '', provider: 'local' } });
    await render(<TodayScreen />);
    expect(screen.getByText('there')).toBeTruthy();
    expect(screen.getByText('Y')).toBeTruthy();
  });

  it('shows calories left, eaten percentage, and the in/out/net strip', async () => {
    const meals = [
      makeMeal({ nutrients: { calories: 500, protein: 30, carbs: 40, fat: 12, fiber: 5 } }),
    ];
    __setApp({
      profile: makeProfile({
        dailyTargets: { calories: 2000, protein: 120, carbs: 250, fat: 70, fiber: 30 },
      }),
      meals,
      todaySummary: { ...summaryFrom(TODAY, { meals }), burned: 300, net: 200 },
    });
    await render(<TodayScreen />);
    expect(screen.getByText('1500')).toBeTruthy();
    expect(screen.getByText('kcal left of 2000')).toBeTruthy();
    expect(screen.getByText('25%')).toBeTruthy();
    expect(screen.getByText('Taken')).toBeTruthy();
    expect(screen.getByText('Burned')).toBeTruthy();
    expect(screen.getByText('Net')).toBeTruthy();
    expect(screen.getByText('300')).toBeTruthy();
    expect(screen.getByText('200')).toBeTruthy();
  });

  it('never shows negative calories left after an overshoot', async () => {
    const meals = [
      makeMeal({ nutrients: { calories: 2600, protein: 0, carbs: 0, fat: 0, fiber: 0 } }),
    ];
    __setApp({
      profile: makeProfile({
        dailyTargets: { calories: 2000, protein: 120, carbs: 250, fat: 70, fiber: 30 },
      }),
      meals,
      todaySummary: summaryFrom(TODAY, { meals }),
    });
    await render(<TodayScreen />);
    expect(screen.getByText('kcal left of 2000')).toBeTruthy();
    expect(screen.getByText('130%')).toBeTruthy();
    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
  });

  it('renders macro rows against the daily targets', async () => {
    await render(<TodayScreen />);
    expect(screen.getByText('Macros')).toBeTruthy();
    for (const label of ['Protein', 'Carbs', 'Fat', 'Fiber']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
  });

  it('hides the macro card when the profile has not loaded', async () => {
    __setApp({ profile: null });
    await render(<TodayScreen />);
    expect(screen.queryByText('Macros')).toBeNull();
  });

  it('logs water straight from the hero card', async () => {
    await render(<TodayScreen />);
    await fireEvent.press(screen.getByText('+250 ml'));
    expect(__app().addWater).toHaveBeenCalledWith(250);
    await fireEvent.press(screen.getByText('+500 ml'));
    expect(__app().addWater).toHaveBeenCalledWith(500);
  });

  it('shows water progress against the goal', async () => {
    __setApp({ todaySummary: summaryFrom(TODAY, { water: [{ id: 'w', ml: 750, createdAt: '', dateKey: TODAY }] }) });
    await render(<TodayScreen />);
    expect(screen.getByText('750 / 2500 ml')).toBeTruthy();
  });

  it('opens the water screen for the full log', async () => {
    await render(<TodayScreen />);
    await fireEvent.press(screen.getByText('Log & remind'));
    expect(router.push).toHaveBeenCalledWith('/water');
  });

  it('routes every quick action', async () => {
    await render(<TodayScreen />);
    const cases: Array<[string, unknown]> = [
      ['Photo meal', { pathname: '/add-meal', params: { mode: 'photo' } }],
      ['Scan barcode', '/barcode'],
      ['Search food', '/food-search'],
      ['Favorites', '/favorites'],
      ['Weight', '/weight'],
      ['Fasting', '/fasting'],
    ];
    for (const [label, target] of cases) {
      await fireEvent.press(screen.getByRole('button', { name: label }));
      expect(router.push).toHaveBeenCalledWith(target);
    }
  });

  it('opens settings from the header', async () => {
    await render(<TodayScreen />);
    await fireEvent.press(screen.getByTestId('icon-options-outline'));
    expect(router.push).toHaveBeenCalledWith('/(tabs)/settings');
  });

  it('invites the first meal when nothing is logged', async () => {
    await render(<TodayScreen />);
    expect(screen.getByText('Nothing logged yet')).toBeTruthy();
    expect(screen.queryByText('See all')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Add a meal' }));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/add-meal',
      params: { mode: 'manual' },
    });
  });

  it('lists at most four recent meals with a link to the full list', async () => {
    withMeals(
      makeMeal({ id: 'm1', name: 'Meal one' }),
      makeMeal({ id: 'm2', name: 'Meal two' }),
      makeMeal({ id: 'm3', name: 'Meal three' }),
      makeMeal({ id: 'm4', name: 'Meal four' }),
      makeMeal({ id: 'm5', name: 'Meal five' })
    );
    await render(<TodayScreen />);
    expect(screen.getByText('Meal one')).toBeTruthy();
    expect(screen.getByText('Meal four')).toBeTruthy();
    expect(screen.queryByText('Meal five')).toBeNull();

    await fireEvent.press(screen.getByText('See all'));
    expect(router.push).toHaveBeenCalledWith('/(tabs)/meals');
  });

  it('guides the first meal type that has entries', async () => {
    withMeals(makeMeal({ id: 'm1', mealType: 'dinner' }));
    await render(<TodayScreen />);
    expect(screen.getByText('Dinner targets')).toBeTruthy();
  });

  it('defaults the guide to breakfast on an empty day', async () => {
    await render(<TodayScreen />);
    expect(screen.getByText('Breakfast targets')).toBeTruthy();
  });

  it('uses a custom water goal from the profile', async () => {
    __setApp({ profile: makeProfile({ waterGoalMl: 3000 }) });
    await render(<TodayScreen />);
    expect(screen.getByText('0 / 3000 ml')).toBeTruthy();
  });
});
