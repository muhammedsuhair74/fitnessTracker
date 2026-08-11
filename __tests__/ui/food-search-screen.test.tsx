import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import FoodSearchScreen from '../../app/food-search';
import { __app, __resetApp } from '../app-mock';

jest.mock('../../src/context/AppContext');
jest.mock('../../src/services/openFoodFacts', () => ({
  searchFoods: jest.fn(),
  lookupBarcode: jest.fn(),
}));

const { searchFoods } = jest.requireMock('../../src/services/openFoodFacts');

const RESULTS = [
  {
    name: 'Rolled oats',
    brand: 'Quaker',
    barcode: '111',
    nutrients: { calories: 379, protein: 13, carbs: 67, fat: 7, fiber: 10 },
  },
  {
    name: 'Greek yogurt',
    nutrients: { calories: 97, protein: 9, carbs: 4, fat: 5, fiber: 0 },
  },
];

let alertSpy: jest.SpyInstance;

beforeEach(() => {
  __resetApp();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  searchFoods.mockReset();
  searchFoods.mockResolvedValue(RESULTS);
});

afterEach(() => alertSpy.mockRestore());

async function search(term: string) {
  await fireEvent.changeText(screen.getByPlaceholderText('oats, greek yogurt, banana…'), term);
  await fireEvent.press(screen.getByRole('button', { name: 'Search' }));
}

describe('FoodSearchScreen', () => {
  it('needs at least two characters', async () => {
    await render(<FoodSearchScreen />);
    await search('o');
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Type at least 2 characters'));
    expect(searchFoods).not.toHaveBeenCalled();
  });

  it('lists the matches with macros and a count', async () => {
    await render(<FoodSearchScreen />);
    await search('oats');
    await waitFor(() => expect(screen.getByText('2 results')).toBeTruthy());
    expect(screen.getByText('Rolled oats')).toBeTruthy();
    expect(screen.getByText('Quaker')).toBeTruthy();
    expect(screen.getByText('379')).toBeTruthy();
    expect(screen.getByText('P 13g · C 67g · F 7g · Fiber 10g')).toBeTruthy();
    expect(screen.getByText('P 9g · C 4g · F 5g')).toBeTruthy();
  });

  it('searches from the keyboard return key', async () => {
    await render(<FoodSearchScreen />);
    const input = screen.getByPlaceholderText('oats, greek yogurt, banana…');
    await fireEvent.changeText(input, 'oats');
    await fireEvent(input, 'submitEditing');
    await waitFor(() => expect(searchFoods).toHaveBeenCalledWith('oats'));
  });

  it('logs a result under the selected meal type', async () => {
    await render(<FoodSearchScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Dinner' }));
    await search('oats');
    await waitFor(() => expect(screen.getByText('Rolled oats')).toBeTruthy());
    await fireEvent.press(screen.getAllByRole('button', { name: 'Log' })[0]);

    await waitFor(() =>
      expect(__app().addMeal).toHaveBeenCalledWith({
        name: 'Rolled oats (Quaker)',
        mealType: 'dinner',
        nutrients: RESULTS[0].nutrients,
        barcode: '111',
        source: 'search',
      })
    );
    expect(router.back).toHaveBeenCalled();
  });

  it('logs a brandless result under its plain name', async () => {
    await render(<FoodSearchScreen />);
    await search('yogurt');
    await waitFor(() => expect(screen.getByText('Greek yogurt')).toBeTruthy());
    await fireEvent.press(screen.getAllByRole('button', { name: 'Log' })[1]);

    await waitFor(() =>
      expect(__app().addMeal).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Greek yogurt', barcode: undefined })
      )
    );
  });

  it('saves a favorite alongside the log', async () => {
    await render(<FoodSearchScreen />);
    await search('oats');
    await waitFor(() => expect(screen.getByText('Rolled oats')).toBeTruthy());
    await fireEvent.press(screen.getAllByRole('button', { name: 'Log + favorite' })[0]);

    await waitFor(() =>
      expect(__app().addFavorite).toHaveBeenCalledWith({
        name: 'Rolled oats',
        nutrients: RESULTS[0].nutrients,
        barcode: '111',
        defaultMealType: 'lunch',
      })
    );
  });

  it('offers a barcode scan when nothing matches', async () => {
    searchFoods.mockResolvedValueOnce([]);
    await render(<FoodSearchScreen />);
    await search('zzzz');
    await waitFor(() => expect(screen.getByText('No matches')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Scan barcode' }));
    expect(router.push).toHaveBeenCalledWith('/barcode');
  });

  it('reports a network failure without clearing the query', async () => {
    searchFoods.mockRejectedValueOnce(new Error('Food search failed. Check your connection.'));
    await render(<FoodSearchScreen />);
    await search('oats');
    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith(
        'Search failed',
        'Food search failed. Check your connection.'
      )
    );
    expect(screen.getByDisplayValue('oats')).toBeTruthy();
    expect(screen.queryByText('No matches')).toBeNull();
  });
});
