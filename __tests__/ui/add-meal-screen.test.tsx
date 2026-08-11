import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import AddMealScreen from '../../app/add-meal';
import { __app, __resetApp, __setApp } from '../app-mock';

jest.mock('../../src/context/AppContext');
jest.mock('../../src/services/aiFood', () => ({ analyzeMealPhoto: jest.fn() }));

const { analyzeMealPhoto } = jest.requireMock('../../src/services/aiFood');
const { __setParams } = jest.requireMock('expo-router');

let alertSpy: jest.SpyInstance;

beforeEach(() => {
  __resetApp();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  analyzeMealPhoto.mockReset();
  analyzeMealPhoto.mockResolvedValue({
    name: 'Chicken rice bowl',
    mealType: 'dinner',
    nutrients: { calories: 640, protein: 42, carbs: 70, fat: 18, fiber: 6 },
    notes: 'Estimated from one serving.',
    confidence: 0.82,
  });
});

afterEach(() => alertSpy.mockRestore());

/** Puts a photo on screen through the picker, as a user would. */
async function attachPhoto() {
  await fireEvent.press(screen.getByRole('button', { name: 'Camera' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Remove photo' })).toBeTruthy());
}

describe('AddMealScreen', () => {
  it('titles itself for the manual entry mode', async () => {
    await render(<AddMealScreen />);
    expect(screen.getByText('Log a meal')).toBeTruthy();
  });

  it('titles itself for the photo mode', async () => {
    __setParams({ mode: 'photo' });
    await render(<AddMealScreen />);
    expect(screen.getByText('Photo meal')).toBeTruthy();
  });

  it('saves a hand-typed meal and returns', async () => {
    await render(<AddMealScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Grilled chicken bowl'), '  Dal fry  ');
    const [calories, protein, carbs, fat, fiber] = screen.getAllByPlaceholderText('0');
    await fireEvent.changeText(calories, '320');
    await fireEvent.changeText(protein, '14');
    await fireEvent.changeText(carbs, '38');
    await fireEvent.changeText(fat, '9');
    await fireEvent.changeText(fiber, '7');
    await fireEvent.press(screen.getByRole('button', { name: 'Save meal' }));

    await waitFor(() =>
      expect(__app().addMeal).toHaveBeenCalledWith({
        name: 'Dal fry',
        mealType: 'lunch',
        nutrients: { calories: 320, protein: 14, carbs: 38, fat: 9, fiber: 7 },
        notes: undefined,
        photoUri: undefined,
        source: 'manual',
      })
    );
    expect(router.back).toHaveBeenCalled();
  });

  it('treats blank nutrient fields as zero', async () => {
    await render(<AddMealScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Grilled chicken bowl'), 'Black coffee');
    await fireEvent.press(screen.getByRole('button', { name: 'Save meal' }));
    await waitFor(() =>
      expect(__app().addMeal).toHaveBeenCalledWith(
        expect.objectContaining({
          nutrients: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
        })
      )
    );
  });

  it('refuses to save without a name', async () => {
    await render(<AddMealScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save meal' }));
    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Name required', 'Enter a meal name.')
    );
    expect(__app().addMeal).not.toHaveBeenCalled();
    expect(router.back).not.toHaveBeenCalled();
  });

  it('refuses to save a name made only of spaces', async () => {
    await render(<AddMealScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Grilled chicken bowl'), '    ');
    await fireEvent.press(screen.getByRole('button', { name: 'Save meal' }));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Name required', 'Enter a meal name.'));
  });

  it('saves the chosen meal type', async () => {
    await render(<AddMealScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Grilled chicken bowl'), 'Idli');
    await fireEvent.press(screen.getByRole('button', { name: 'Breakfast' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save meal' }));
    await waitFor(() =>
      expect(__app().addMeal).toHaveBeenCalledWith(
        expect.objectContaining({ mealType: 'breakfast' })
      )
    );
  });

  it('shows the target for the selected meal type', async () => {
    await render(<AddMealScreen />);
    expect(screen.getByText(/Lunch target: 700 kcal/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Snack' }));
    expect(screen.getByText(/Snack target: 300 kcal/)).toBeTruthy();
  });

  it('also stores a favorite on request', async () => {
    await render(<AddMealScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Grilled chicken bowl'), 'Protein shake');
    const [calories] = screen.getAllByPlaceholderText('0');
    await fireEvent.changeText(calories, '180');
    await fireEvent.press(screen.getByRole('button', { name: 'Save + add to favorites' }));

    await waitFor(() =>
      expect(__app().addFavorite).toHaveBeenCalledWith({
        name: 'Protein shake',
        nutrients: { calories: 180, protein: 0, carbs: 0, fat: 0, fiber: 0 },
        defaultMealType: 'lunch',
      })
    );
  });

  it('reports a save failure and stays put', async () => {
    __app().addMeal.mockRejectedValueOnce(new Error('Storage full'));
    await render(<AddMealScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Grilled chicken bowl'), 'Soup');
    await fireEvent.press(screen.getByRole('button', { name: 'Save meal' }));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Could not save', 'Storage full'));
    expect(router.back).not.toHaveBeenCalled();
  });

  it('asks for permission before opening the camera', async () => {
    (ImagePicker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      granted: false,
    });
    await render(<AddMealScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add a meal photo' }));
    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith(
        'Permission needed',
        'Allow camera/photos to analyze meals.'
      )
    );
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
  });

  it('ignores a cancelled picker', async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({ canceled: true });
    await render(<AddMealScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Gallery' }));
    expect(screen.queryByRole('button', { name: 'Remove photo' })).toBeNull();
  });

  it('keeps AI analysis behind the token, then fills the form from the result', async () => {
    __setApp({ aiToken: 'sk-live' });
    await render(<AddMealScreen />);
    await attachPhoto();
    await fireEvent.press(screen.getByRole('button', { name: 'Analyze with AI' }));

    await waitFor(() =>
      expect(analyzeMealPhoto).toHaveBeenCalledWith('file:///photo.jpg', 'sk-live')
    );
    expect(screen.getByDisplayValue('Chicken rice bowl')).toBeTruthy();
    expect(screen.getByDisplayValue('640')).toBeTruthy();
    expect(screen.getByDisplayValue('42')).toBeTruthy();
    expect(screen.getByDisplayValue('Estimated from one serving. Confidence 82%.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Dinner', selected: true })).toBeTruthy();
  });

  it('marks the photo as the meal source once analyzed', async () => {
    __setApp({ aiToken: 'sk-live' });
    await render(<AddMealScreen />);
    await attachPhoto();
    await fireEvent.press(screen.getByRole('button', { name: 'Analyze with AI' }));
    await waitFor(() => expect(screen.getByDisplayValue('Chicken rice bowl')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Save meal' }));

    await waitFor(() =>
      expect(__app().addMeal).toHaveBeenCalledWith(
        expect.objectContaining({ source: 'ai-photo', photoUri: 'file:///photo.jpg' })
      )
    );
  });

  it('disables analysis until a token is saved', async () => {
    await render(<AddMealScreen />);
    await attachPhoto();
    const button = screen.getByRole('button', { name: 'Add AI token in Settings first' });
    await fireEvent.press(button);
    expect(analyzeMealPhoto).not.toHaveBeenCalled();
  });

  it('reports an AI failure', async () => {
    __setApp({ aiToken: 'sk-live' });
    analyzeMealPhoto.mockRejectedValueOnce(new Error('OpenAI rejected the token.'));
    await render(<AddMealScreen />);
    await attachPhoto();
    await fireEvent.press(screen.getByRole('button', { name: 'Analyze with AI' }));
    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('AI analysis failed', 'OpenAI rejected the token.')
    );
  });

  it('lets the photo be removed again', async () => {
    await render(<AddMealScreen />);
    await attachPhoto();
    await fireEvent.press(screen.getByRole('button', { name: 'Remove photo' }));
    expect(screen.getByRole('button', { name: 'Add a meal photo' })).toBeTruthy();
  });
});
