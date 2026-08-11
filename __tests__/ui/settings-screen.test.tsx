import React from 'react';
import { Alert, Linking } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import SettingsScreen from '../../app/(tabs)/settings';
import { __app, __resetApp, __setApp } from '../app-mock';
import { makeProfile } from '../test-utils';

jest.mock('../../src/context/AppContext');

const googleSession = {
  user: { id: 'g1', email: 'me@gmail.com', name: 'Google User' },
  tokens: { accessToken: 'tok' },
  spreadsheetId: 'sheet-1',
};

let alertSpy: jest.SpyInstance;
let openUrlSpy: jest.SpyInstance;

beforeEach(() => {
  __resetApp();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
});

afterEach(() => {
  alertSpy.mockRestore();
  openUrlSpy.mockRestore();
});

function asGoogleUser(patch: Record<string, unknown> = {}) {
  __setApp({
    session: { userId: 'u1', email: 'me@gmail.com', name: 'Google User', provider: 'google' },
    profile: makeProfile({ name: 'Google User', email: 'me@gmail.com', authProvider: 'google' }),
    googleSession,
    sheetsUrl: 'https://docs.google.com/spreadsheets/d/sheet-1/edit',
    ...patch,
  });
}

describe('SettingsScreen', () => {
  it('shows the account with a local badge', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByText('Test User')).toBeTruthy();
    expect(screen.getByText('test@example.com')).toBeTruthy();
    expect(screen.getByText('Local')).toBeTruthy();
    expect(screen.getByText('TU')).toBeTruthy();
  });

  it('explains that Sheets sync needs a Google account', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByText('Off')).toBeTruthy();
    expect(screen.getByText(/Use “Continue with Google”/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sync now' })).toBeNull();
  });

  it('shows the connected Google account and sheet link', async () => {
    asGoogleUser();
    await render(<SettingsScreen />);
    expect(screen.getByText('Google')).toBeTruthy();
    expect(screen.getByText('Connected')).toBeTruthy();
    expect(screen.getByText(/Signed in as me@gmail.com/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Open Google Sheet' }));
    expect(openUrlSpy).toHaveBeenCalledWith('https://docs.google.com/spreadsheets/d/sheet-1/edit');
  });

  it('says the sheet appears after the first sync', async () => {
    asGoogleUser({ sheetsUrl: null });
    await render(<SettingsScreen />);
    expect(screen.getByText('The sheet is created on your first sync.')).toBeTruthy();
  });

  it('reports a manual Sheets sync', async () => {
    asGoogleUser();
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sync now' }));
    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Google Sheets', 'Synced to Google Sheets (sheet-1).')
    );
  });

  it('surfaces a failed Sheets sync', async () => {
    asGoogleUser();
    __app().syncGoogleSheets.mockRejectedValueOnce(new Error('Google session expired.'));
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sync now' }));
    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Sync failed', 'Google session expired.')
    );
  });

  it('shows a syncing state while Sheets is busy', async () => {
    asGoogleUser({ sheetsSyncing: true });
    await render(<SettingsScreen />);
    expect(screen.getByText('Syncing…')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Syncing…', busy: true })).toBeTruthy();
  });

  it('stores a trimmed AI token', async () => {
    await render(<SettingsScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('sk-...'), '  sk-live-123  ');
    await fireEvent.press(screen.getByRole('button', { name: 'Save AI token' }));
    await waitFor(() => expect(__app().setAiToken).toHaveBeenCalledWith('sk-live-123'));
    expect(alertSpy).toHaveBeenCalledWith('Saved', 'AI token stored securely on this device.');
  });

  it('clears the AI token when the field is emptied', async () => {
    __setApp({ aiToken: 'sk-old' });
    await render(<SettingsScreen />);
    expect(screen.getByPlaceholderText('sk-...').props.value).toBe('sk-old');
    await fireEvent.changeText(screen.getByPlaceholderText('sk-...'), '   ');
    await fireEvent.press(screen.getByRole('button', { name: 'Save AI token' }));
    await waitFor(() => expect(__app().setAiToken).toHaveBeenCalledWith(null));
  });

  it('saves the reminder schedule that is on screen', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByText('Every 2h during the day')).toBeTruthy();
    await fireEvent.changeText(screen.getByPlaceholderText('08:00'), '07:15');
    await fireEvent.press(screen.getByRole('button', { name: 'Save reminder schedule' }));
    await waitFor(() =>
      expect(__app().updateReminders).toHaveBeenCalledWith(
        expect.objectContaining({ breakfastTime: '07:15', waterIntervalHours: 2 })
      )
    );
    expect(alertSpy).toHaveBeenCalledWith(
      'Reminders updated',
      'Water and meal alarms are scheduled.'
    );
  });

  it('keeps the water interval at one hour or more', async () => {
    await render(<SettingsScreen />);
    const interval = screen.getByDisplayValue('2');
    await fireEvent.changeText(interval, '0');
    expect(screen.getByDisplayValue('1')).toBeTruthy();
    await fireEvent.changeText(interval, 'abc');
    expect(screen.getByDisplayValue('1')).toBeTruthy();
    await fireEvent.changeText(interval, '3');
    expect(screen.getByText('Every 3h during the day')).toBeTruthy();
  });

  it('toggles water and meal reminders', async () => {
    await render(<SettingsScreen />);
    const [water, meals] = screen.getAllByRole('switch');
    expect(water.props.value).toBe(true);
    await fireEvent(water, 'valueChange', false);
    await fireEvent(meals, 'valueChange', false);
    await fireEvent.press(screen.getByRole('button', { name: 'Save reminder schedule' }));
    await waitFor(() =>
      expect(__app().updateReminders).toHaveBeenCalledWith(
        expect.objectContaining({ waterEnabled: false, mealRemindersEnabled: false })
      )
    );
  });

  it('hides the reminder card when the profile has none', async () => {
    __setApp({ profile: makeProfile({ reminders: undefined as never }) });
    await render(<SettingsScreen />);
    expect(screen.queryByText('Alarms')).toBeNull();
  });

  it('routes every health and goals row', async () => {
    await render(<SettingsScreen />);
    const cases: Array<[string, string]> = [
      ['Nutrient, BMI & water goals', '/goals'],
      ['Weight log', '/weight'],
      ['Water log', '/water'],
      ['Favorite foods', '/favorites'],
      ['Fasting timer', '/fasting'],
      ['Sleep log', '/sleep'],
      ['Mood & energy', '/mood'],
    ];
    for (const [label, target] of cases) {
      await fireEvent.press(screen.getByRole('button', { name: label }));
      expect(router.push).toHaveBeenCalledWith(target);
    }
  });

  it('syncs the phone health platform', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: /^Sync (Apple Health|Health Connect|phone activity)$/ }));
    await waitFor(() => expect(__app().syncHealth).toHaveBeenCalled());
    expect(alertSpy).toHaveBeenCalledWith('Synced', 'Synced activity.');
  });

  it('logs out and returns to the login screen', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));
    await waitFor(() => expect(__app().logout).toHaveBeenCalled());
    expect(router.replace).toHaveBeenCalledWith('/(auth)/login');
  });
});
