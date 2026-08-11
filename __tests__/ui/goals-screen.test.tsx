import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import GoalsScreen from '../../app/goals';
import { __app, __resetApp, __setApp } from '../app-mock';
import { makeProfile, makeWeight } from '../test-utils';
import { estimateTdee } from '../../src/services/insights';

jest.mock('../../src/context/AppContext');

let alertSpy: jest.SpyInstance;

beforeEach(() => {
  __resetApp();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

afterEach(() => alertSpy.mockRestore());

describe('GoalsScreen', () => {
  it('waits for the profile before showing the form', async () => {
    __setApp({ profile: null });
    await render(<GoalsScreen />);
    expect(screen.getByText('Loading…')).toBeTruthy();
    expect(screen.queryByText('Body snapshot')).toBeNull();
  });

  it('fills the form from the saved profile', async () => {
    __setApp({
      profile: makeProfile({
        waterGoalMl: 2800,
        goalWeightKg: 70,
        heightCm: 178,
        age: 31,
        stepGoal: 9000,
        fastingGoalHours: 18,
      }),
    });
    await render(<GoalsScreen />);
    expect(screen.getByDisplayValue('2800')).toBeTruthy();
    expect(screen.getAllByDisplayValue('70').length).toBeGreaterThan(0);
    expect(screen.getByDisplayValue('178')).toBeTruthy();
    expect(screen.getByDisplayValue('31')).toBeTruthy();
    expect(screen.getByDisplayValue('9000')).toBeTruthy();
    expect(screen.getByDisplayValue('18')).toBeTruthy();
  });

  it('asks for the missing body metrics before estimating', async () => {
    await render(<GoalsScreen />);
    expect(screen.getByText('add age, height, weight')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Use TDEE as calorie goal' })).toBeNull();
  });

  it('derives BMI and TDEE once height, age, and weight are known', async () => {
    __setApp({
      profile: makeProfile({ heightCm: 175, age: 30, sex: 'male', activityLevel: 'moderate' }),
      weights: [makeWeight({ kg: 72 })],
    });
    await render(<GoalsScreen />);
    expect(screen.getByText('23.5')).toBeTruthy();
    expect(screen.getByText('Healthy')).toBeTruthy();
    expect(screen.getByText('BMI')).toBeTruthy();
    expect(screen.getByText('Est. TDEE kcal')).toBeTruthy();
  });

  it('recomputes BMI as the height is edited', async () => {
    __setApp({
      profile: makeProfile({ heightCm: 175, age: 30 }),
      weights: [makeWeight({ kg: 72 })],
    });
    await render(<GoalsScreen />);
    expect(screen.getByText('23.5')).toBeTruthy();
    await fireEvent.changeText(screen.getByDisplayValue('175'), '165');
    expect(screen.getByText('26.4')).toBeTruthy();
    expect(screen.getByText('Overweight')).toBeTruthy();
  });

  it('copies the TDEE estimate into the calorie target', async () => {
    __setApp({
      profile: makeProfile({ heightCm: 175, age: 30, sex: 'male' }),
      weights: [makeWeight({ kg: 72 })],
    });
    const estimate = estimateTdee({
      weightKg: 72,
      heightCm: 175,
      age: 30,
      sex: 'male',
      activityLevel: 'moderate',
    });
    await render(<GoalsScreen />);
    expect(screen.getByText(String(estimate))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Use TDEE as calorie goal' }));
    expect(screen.getByDisplayValue(String(estimate))).toBeTruthy();
  });

  it('saves every edited goal and closes the screen', async () => {
    await render(<GoalsScreen />);
    await fireEvent.changeText(screen.getByDisplayValue('2500'), '3000');
    await fireEvent.changeText(screen.getByDisplayValue('8000'), '10000');
    await fireEvent.changeText(screen.getByDisplayValue('16'), '18');
    await fireEvent.press(screen.getByRole('button', { name: 'Save goals' }));

    await waitFor(() =>
      expect(__app().updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          waterGoalMl: 3000,
          stepGoal: 10000,
          fastingGoalHours: 18,
          goalWeightKg: undefined,
          heightCm: undefined,
          age: undefined,
        })
      )
    );
    expect(alertSpy).toHaveBeenCalledWith('Saved', 'Goals and body metrics updated.');
    expect(router.back).toHaveBeenCalled();
  });

  it('falls back to sane defaults when a goal field is cleared', async () => {
    await render(<GoalsScreen />);
    await fireEvent.changeText(screen.getByDisplayValue('2500'), '');
    await fireEvent.changeText(screen.getByDisplayValue('8000'), '');
    await fireEvent.changeText(screen.getByDisplayValue('16'), '');
    await fireEvent.press(screen.getByRole('button', { name: 'Save goals' }));

    await waitFor(() =>
      expect(__app().updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({ waterGoalMl: 2500, stepGoal: 8000, fastingGoalHours: 16 })
      )
    );
  });

  it('edits a daily nutrient target', async () => {
    await render(<GoalsScreen />);
    await fireEvent.changeText(screen.getByDisplayValue('2200'), '2400');
    await fireEvent.press(screen.getByRole('button', { name: 'Save goals' }));
    await waitFor(() =>
      expect(__app().updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          dailyTargets: expect.objectContaining({ calories: 2400 }),
        })
      )
    );
  });

  it('edits a single meal target without touching the others', async () => {
    await render(<GoalsScreen />);
    // Breakfast calories default to 500; the heading mirrors the field.
    expect(screen.getByText('500 kcal')).toBeTruthy();
    await fireEvent.changeText(screen.getByDisplayValue('500'), '450');
    expect(screen.getByText('450 kcal')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save goals' }));

    await waitFor(() =>
      expect(__app().updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          mealTargets: expect.objectContaining({
            breakfast: expect.objectContaining({ calories: 450 }),
            lunch: expect.objectContaining({ calories: 700 }),
          }),
        })
      )
    );
  });

  it('lists a card per meal type', async () => {
    await render(<GoalsScreen />);
    for (const label of ['Breakfast', 'Lunch', 'Dinner', 'Snack']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });
});
