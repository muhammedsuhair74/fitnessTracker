import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import FavoritesScreen from '../../app/favorites';
import { __app, __resetApp, __setApp } from '../app-mock';
import { makeFavorite } from '../test-utils';

jest.mock('../../src/context/AppContext');

let alertSpy: jest.SpyInstance;

beforeEach(() => {
  __resetApp();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

afterEach(() => alertSpy.mockRestore());

describe('FavoritesScreen', () => {
  it('invites a first favorite when the list is empty', async () => {
    await render(<FavoritesScreen />);
    expect(screen.getByText('No favorites yet')).toBeTruthy();
    expect(screen.getByText('Saved foods')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Find a food' }));
    expect(router.push).toHaveBeenCalledWith('/food-search');
  });

  it('routes the search and scan shortcuts', async () => {
    await render(<FavoritesScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Search foods' }));
    expect(router.push).toHaveBeenCalledWith('/food-search');
    await fireEvent.press(screen.getByRole('button', { name: 'Scan' }));
    expect(router.push).toHaveBeenCalledWith('/barcode');
  });

  it('shows saved foods with rounded macros and a saved count', async () => {
    __setApp({
      favorites: [
        makeFavorite({
          id: 'f1',
          name: 'Greek yogurt',
          nutrients: { calories: 120, protein: 17.4, carbs: 6.6, fat: 2.2, fiber: 0 },
          useCount: 3,
        }),
      ],
    });
    await render(<FavoritesScreen />);
    expect(screen.getByText('1 saved')).toBeTruthy();
    expect(screen.getByText('Greek yogurt')).toBeTruthy();
    expect(screen.getByText('120 kcal · P 17g · C 7g · F 2g')).toBeTruthy();
    expect(screen.getByText('3×')).toBeTruthy();
  });

  it('sorts the most used favorite first and hides an unused count', async () => {
    __setApp({
      favorites: [
        makeFavorite({ id: 'f1', name: 'Rarely used', useCount: 0 }),
        makeFavorite({ id: 'f2', name: 'Daily shake', useCount: 9 }),
      ],
    });
    await render(<FavoritesScreen />);
    const names = screen.getAllByText(/Rarely used|Daily shake/).map((n) => n.props.children);
    expect(names).toEqual(['Daily shake', 'Rarely used']);
    expect(screen.getByText('9×')).toBeTruthy();
    expect(screen.queryByText('0×')).toBeNull();
  });

  it('logs a favorite and confirms it', async () => {
    __setApp({ favorites: [makeFavorite({ id: 'f1', name: 'Greek yogurt' })] });
    await render(<FavoritesScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Log now' }));
    await waitFor(() => expect(__app().logFavorite).toHaveBeenCalledWith('f1'));
    expect(alertSpy).toHaveBeenCalledWith('Logged', 'Greek yogurt added to today.');
  });

  it('confirms before removing a favorite', async () => {
    __setApp({ favorites: [makeFavorite({ id: 'f1', name: 'Greek yogurt' })] });
    await render(<FavoritesScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Remove Greek yogurt' }));

    expect(alertSpy).toHaveBeenCalledWith(
      'Remove favorite?',
      'Greek yogurt',
      expect.arrayContaining([expect.objectContaining({ text: 'Remove' })])
    );
    expect(__app().removeFavorite).not.toHaveBeenCalled();

    const actions = alertSpy.mock.calls[0][2] as Array<{ text: string; onPress?: () => void }>;
    actions.find((a) => a.text === 'Remove')?.onPress?.();
    expect(__app().removeFavorite).toHaveBeenCalledWith('f1');
  });
});
