import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useCameraPermissions } from 'expo-camera';
import BarcodeScreen from '../../app/barcode';
import { __app, __resetApp } from '../app-mock';

jest.mock('../../src/context/AppContext');
jest.mock('../../src/services/openFoodFacts', () => ({
  lookupBarcode: jest.fn(),
  searchFoods: jest.fn(),
}));

const { lookupBarcode } = jest.requireMock('../../src/services/openFoodFacts');

const NUTELLA = {
  name: 'Nutella',
  brand: 'Ferrero',
  barcode: '3017620422003',
  nutrients: { calories: 539, protein: 6.3, carbs: 57.5, fat: 30.9, fiber: 0 },
};

let alertSpy: jest.SpyInstance;
let requestPermission: jest.Mock;

beforeEach(() => {
  __resetApp();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  lookupBarcode.mockReset();
  lookupBarcode.mockResolvedValue(NUTELLA);
  requestPermission = jest.fn(async () => ({ granted: true }));
  (useCameraPermissions as jest.Mock).mockReturnValue([{ granted: true }, requestPermission]);
});

afterEach(() => alertSpy.mockRestore());

describe('BarcodeScreen', () => {
  it('opens the camera when permission is granted', async () => {
    await render(<BarcodeScreen />);
    expect(screen.getByTestId('camera-view')).toBeTruthy();
    expect(screen.getByText('Center the barcode in the frame')).toBeTruthy();
  });

  it('asks for camera permission when it is missing', async () => {
    (useCameraPermissions as jest.Mock).mockReturnValue([{ granted: false }, requestPermission]);
    await render(<BarcodeScreen />);
    expect(screen.getByText('Camera access needed')).toBeTruthy();
    expect(screen.queryByTestId('camera-view')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Allow camera' }));
    expect(requestPermission).toHaveBeenCalled();
  });

  it('keeps manual entry available without the camera', async () => {
    (useCameraPermissions as jest.Mock).mockReturnValue([{ granted: false }, requestPermission]);
    await render(<BarcodeScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('e.g. 3017620422003'), '3017620422003');
    await fireEvent.press(screen.getByRole('button', { name: 'Look up code' }));
    await waitFor(() => expect(lookupBarcode).toHaveBeenCalledWith('3017620422003'));
    expect(screen.getByText('Nutella')).toBeTruthy();
  });

  it('shows the scanned product with its macros', async () => {
    await render(<BarcodeScreen />);
    await fireEvent(screen.getByTestId('camera-view'), 'barcodeScanned', { data: '3017620422003' });

    await waitFor(() => expect(screen.getByText('Nutella')).toBeTruthy());
    expect(screen.getByText('Ferrero')).toBeTruthy();
    expect(screen.getByText('539')).toBeTruthy();
    expect(screen.getByText('P 6.3g · C 57.5g · F 30.9g')).toBeTruthy();
    expect(screen.queryByTestId('camera-view')).toBeNull();
  });

  it('ignores repeat scans of the same frame', async () => {
    await render(<BarcodeScreen />);
    const camera = screen.getByTestId('camera-view');
    await fireEvent(camera, 'barcodeScanned', { data: '3017620422003' });
    await fireEvent(camera, 'barcodeScanned', { data: '3017620422003' });
    await waitFor(() => expect(screen.getByText('Nutella')).toBeTruthy());
    expect(lookupBarcode).toHaveBeenCalledTimes(1);
  });

  it('reports an unknown barcode and allows another try', async () => {
    lookupBarcode.mockRejectedValueOnce(new Error('No product found for that barcode.'));
    await render(<BarcodeScreen />);
    await fireEvent(screen.getByTestId('camera-view'), 'barcodeScanned', { data: '000' });
    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Lookup failed', 'No product found for that barcode.')
    );

    await fireEvent(screen.getByTestId('camera-view'), 'barcodeScanned', { data: '3017620422003' });
    await waitFor(() => expect(screen.getByText('Nutella')).toBeTruthy());
  });

  it('logs the product with the brand in the name', async () => {
    await render(<BarcodeScreen />);
    await fireEvent(screen.getByTestId('camera-view'), 'barcodeScanned', { data: '3017620422003' });
    await waitFor(() => expect(screen.getByText('Nutella')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Log meal' }));

    await waitFor(() =>
      expect(__app().addMeal).toHaveBeenCalledWith({
        name: 'Nutella (Ferrero)',
        mealType: 'snack',
        nutrients: NUTELLA.nutrients,
        barcode: '3017620422003',
        source: 'barcode',
        notes: 'Barcode 3017620422003',
      })
    );
    expect(router.back).toHaveBeenCalled();
  });

  it('logs under the chosen meal type and can save a favorite', async () => {
    await render(<BarcodeScreen />);
    await fireEvent(screen.getByTestId('camera-view'), 'barcodeScanned', { data: '3017620422003' });
    await waitFor(() => expect(screen.getByText('Nutella')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Breakfast' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Log + save favorite' }));

    await waitFor(() =>
      expect(__app().addFavorite).toHaveBeenCalledWith({
        name: 'Nutella',
        nutrients: NUTELLA.nutrients,
        barcode: '3017620422003',
        defaultMealType: 'breakfast',
      })
    );
    expect(__app().addMeal).toHaveBeenCalledWith(
      expect.objectContaining({ mealType: 'breakfast' })
    );
  });

  it('returns to the camera for another scan', async () => {
    await render(<BarcodeScreen />);
    await fireEvent(screen.getByTestId('camera-view'), 'barcodeScanned', { data: '3017620422003' });
    await waitFor(() => expect(screen.getByText('Nutella')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Scan another' }));

    expect(screen.getByTestId('camera-view')).toBeTruthy();
    await fireEvent(screen.getByTestId('camera-view'), 'barcodeScanned', { data: '3017620422003' });
    await waitFor(() => expect(lookupBarcode).toHaveBeenCalledTimes(2));
  });
});
