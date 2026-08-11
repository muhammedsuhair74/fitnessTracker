import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';
import RootLayout from '../../app/_layout';
import { storage } from '../../src/services/storage';

/* The root layout owns the real provider, so only the network edges are faked. */
jest.mock('../../src/services/googleSheetsDb', () => ({
  spreadsheetUrl: (id: string) => `https://docs.google.com/spreadsheets/d/${id}/edit`,
  pullAllFromSheets: jest.fn(),
  pushAllToSheets: jest.fn(),
}));

describe('RootLayout', () => {
  it('holds the branded splash while stored state is still loading', async () => {
    const pending = jest.spyOn(storage, 'getSession').mockReturnValue(new Promise(() => {}));
    await render(<RootLayout />);
    expect(screen.getByText('VitalTrack')).toBeTruthy();
    expect(screen.getByTestId('icon-nutrition')).toBeTruthy();
    pending.mockRestore();
  });

  it('drops the splash once the app is ready', async () => {
    await render(<RootLayout />);
    await waitFor(() => expect(screen.queryByText('VitalTrack')).toBeNull());
  });
});
