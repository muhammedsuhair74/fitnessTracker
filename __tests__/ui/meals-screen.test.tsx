import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import MealsScreen from '../../app/(tabs)/meals';
import { __resetApp, __setApp } from '../app-mock';
import { makeMeal, summaryFrom, TODAY } from '../test-utils';
import { lastNDateKeys } from '../../src/utils/helpers';

jest.mock('../../src/context/AppContext');

const YESTERDAY = lastNDateKeys(2)[0];

const breakfast = makeMeal({
  id: 'm-breakfast',
  name: 'Oat porridge',
  mealType: 'breakfast',
  createdAt: `${TODAY}T07:30:00.000Z`,
  nutrients: { calories: 320, protein: 12, carbs: 52, fat: 6, fiber: 7 },
});
const lunch = makeMeal({
  id: 'm-lunch',
  name: 'Chicken salad',
  mealType: 'lunch',
  createdAt: `${TODAY}T12:30:00.000Z`,
  nutrients: { calories: 480, protein: 38, carbs: 30, fat: 18, fiber: 6 },
});
const yesterdayMeal = makeMeal({
  id: 'm-old',
  name: 'Yesterday pasta',
  dateKey: YESTERDAY,
  createdAt: `${YESTERDAY}T20:00:00.000Z`,
});

beforeEach(() => {
  __resetApp();
  const meals = [breakfast, lunch, yesterdayMeal];
  __setApp({ meals, todaySummary: summaryFrom(TODAY, { meals }) });
});

describe('MealsScreen', () => {
  it('shows only today’s meals with the day total', async () => {
    await render(<MealsScreen />);
    expect(screen.getByText('Oat porridge')).toBeTruthy();
    expect(screen.getByText('Chicken salad')).toBeTruthy();
    expect(screen.queryByText('Yesterday pasta')).toBeNull();
    expect(screen.getByText('800')).toBeTruthy();
  });

  it('orders the newest meal first', async () => {
    await render(<MealsScreen />);
    const names = screen.getAllByText(/Oat porridge|Chicken salad/).map((n) => n.props.children);
    expect(names).toEqual(['Chicken salad', 'Oat porridge']);
  });

  it('filters by meal type and updates the total', async () => {
    await render(<MealsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Breakfast' }));
    expect(screen.getByText('Oat porridge')).toBeTruthy();
    expect(screen.queryByText('Chicken salad')).toBeNull();
    expect(screen.getByText('320')).toBeTruthy();
  });

  it('swaps the nutrient guide to the active filter', async () => {
    await render(<MealsScreen />);
    expect(screen.getByText('Lunch targets')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Snack' }));
    expect(screen.getByText('Snack targets')).toBeTruthy();
  });

  it('offers a way back to an unfiltered list', async () => {
    await render(<MealsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Dinner' }));
    expect(screen.getByText('No meals in this filter')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'All meals' }));
    expect(screen.getByText('All logged today')).toBeTruthy();
  });

  it('prompts a manual entry from an empty filter', async () => {
    await render(<MealsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Dinner' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add meal' }));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/add-meal',
      params: { mode: 'manual' },
    });
  });

  it('routes each logging shortcut', async () => {
    await render(<MealsScreen />);
    const cases: Array<[string, unknown]> = [
      ['Photo meal', { pathname: '/add-meal', params: { mode: 'photo' } }],
      ['Barcode', '/barcode'],
      ['Search', '/food-search'],
      ['Favorites', '/favorites'],
      ['Manual entry', { pathname: '/add-meal', params: { mode: 'manual' } }],
      ['Meal goals', '/goals'],
    ];
    for (const [label, target] of cases) {
      await fireEvent.press(screen.getByRole('button', { name: label }));
      expect(router.push).toHaveBeenCalledWith(target);
    }
  });

  it('hides the guide until the profile is available', async () => {
    __setApp({ profile: null });
    await render(<MealsScreen />);
    expect(screen.queryByText('Lunch targets')).toBeNull();
  });

  it('shows a zero total on an empty day', async () => {
    __setApp({ meals: [], todaySummary: summaryFrom(TODAY, {}) });
    await render(<MealsScreen />);
    expect(screen.getByText('0')).toBeTruthy();
    expect(screen.getByText('No meals in this filter')).toBeTruthy();
  });
});
