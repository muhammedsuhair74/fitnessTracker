import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import LoginScreen from '../../app/(auth)/login';
import RegisterScreen from '../../app/(auth)/register';
import Index from '../../app/index';
import { __app, __resetApp, __setApp } from '../app-mock';

jest.mock('../../src/context/AppContext');

jest.mock('../../src/services/googleAuth', () => ({
  useGoogleAuthRequest: jest.fn(() => [{ url: 'https://accounts.google.com' }, null, jest.fn()]),
  assertGoogleReady: jest.fn(),
}));

jest.mock('../../src/config/google', () => ({
  isGoogleConfigured: jest.fn(() => true),
  googleConfigError: jest.fn(() => null),
  googleConfig: { webClientId: 'web-id', iosClientId: '', androidClientId: '', scopes: [] },
}));

const { useGoogleAuthRequest, assertGoogleReady } = jest.requireMock('../../src/services/googleAuth');
const { isGoogleConfigured } = jest.requireMock('../../src/config/google');

let alertSpy: jest.SpyInstance;
let promptAsync: jest.Mock;

beforeEach(() => {
  __resetApp();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  promptAsync = jest.fn(async () => ({ type: 'dismiss' }));
  useGoogleAuthRequest.mockReturnValue([{ url: 'https://accounts.google.com' }, null, promptAsync]);
  assertGoogleReady.mockImplementation(() => undefined);
  isGoogleConfigured.mockReturnValue(true);
});

afterEach(() => {
  alertSpy.mockRestore();
});

describe('entry route', () => {
  it('sends a signed-in user to the tabs', async () => {
    await render(<Index />);
    expect(screen.getByTestId('redirect').props.children).toBe('redirect:/(tabs)');
  });

  it('sends a visitor to login', async () => {
    __setApp({ session: null });
    await render(<Index />);
    expect(screen.getByTestId('redirect').props.children).toBe('redirect:/(auth)/login');
  });
});

describe('LoginScreen', () => {
  beforeEach(() => __setApp({ session: null }));

  it('shows the brand, value props, and both sign-in paths', async () => {
    await render(<LoginScreen />);
    expect(screen.getByText('VitalTrack')).toBeTruthy();
    expect(screen.getByText('Welcome back')).toBeTruthy();
    expect(screen.getByText('Continue with Google')).toBeTruthy();
    expect(screen.getByText('Log in')).toBeTruthy();
    expect(screen.getByText('AI photo')).toBeTruthy();
    expect(screen.getByText('Barcode')).toBeTruthy();
    expect(screen.getByText('Sheets sync')).toBeTruthy();
  });

  it('redirects when a session already exists', async () => {
    __setApp({ session: { userId: 'u1', email: 'a@b.c', name: 'A', provider: 'local' } });
    await render(<LoginScreen />);
    expect(screen.getByTestId('redirect')).toBeTruthy();
  });

  it('logs in with the typed credentials and lands on the tabs', async () => {
    await render(<LoginScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('you@email.com'), 'me@example.com');
    await fireEvent.changeText(screen.getByPlaceholderText('••••••••'), 'secret123');
    await fireEvent.press(screen.getByText('Log in'));

    await waitFor(() => expect(__app().login).toHaveBeenCalledWith('me@example.com', 'secret123'));
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });

  it('surfaces a failed login and stays on the screen', async () => {
    __app().login.mockRejectedValueOnce(new Error('Incorrect email or password.'));
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByText('Log in'));

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Login failed', 'Incorrect email or password.')
    );
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('starts the Google prompt when config is ready', async () => {
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByText('Continue with Google'));
    await waitFor(() => expect(promptAsync).toHaveBeenCalled());
  });

  it('explains why Google is unavailable instead of prompting', async () => {
    isGoogleConfigured.mockReturnValue(false);
    assertGoogleReady.mockImplementation(() => {
      throw new Error('Add a Google Web client ID.');
    });
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByText('Add Google client ID first'));

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Google not ready', 'Add a Google Web client ID.')
    );
    expect(promptAsync).not.toHaveBeenCalled();
  });

  it('completes a Google sign-in returned by the auth session', async () => {
    useGoogleAuthRequest.mockReturnValue([
      { url: 'https://accounts.google.com' },
      {
        type: 'success',
        authentication: { accessToken: 'tok-1', refreshToken: 'ref-1', expiresIn: 3600 },
      },
      promptAsync,
    ]);
    await render(<LoginScreen />);

    await waitFor(() =>
      expect(__app().loginWithGoogle).toHaveBeenCalledWith('tok-1', 'ref-1', 3600)
    );
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });

  it('accepts an access token passed back as a url param', async () => {
    useGoogleAuthRequest.mockReturnValue([
      { url: 'https://accounts.google.com' },
      { type: 'success', params: { access_token: 'tok-params' } },
      promptAsync,
    ]);
    await render(<LoginScreen />);

    await waitFor(() =>
      expect(__app().loginWithGoogle).toHaveBeenCalledWith('tok-params', undefined, undefined)
    );
  });

  it('warns when Google returns no access token', async () => {
    useGoogleAuthRequest.mockReturnValue([
      { url: 'https://accounts.google.com' },
      { type: 'success', authentication: null },
      promptAsync,
    ]);
    await render(<LoginScreen />);

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith(
        'Google Sign-In',
        'No access token returned. Check OAuth client IDs.'
      )
    );
    expect(__app().loginWithGoogle).not.toHaveBeenCalled();
  });

  it('reports a rejected Google login', async () => {
    __app().loginWithGoogle.mockRejectedValueOnce(new Error('Could not load Google profile.'));
    useGoogleAuthRequest.mockReturnValue([
      { url: 'https://accounts.google.com' },
      { type: 'success', authentication: { accessToken: 'tok-1' } },
      promptAsync,
    ]);
    await render(<LoginScreen />);

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Google Sign-In failed', 'Could not load Google profile.')
    );
  });

  it('offers a route to registration', async () => {
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByText('Create a local account'));
    expect(router.push).toHaveBeenCalledWith('/(auth)/register');
  });
});

describe('RegisterScreen', () => {
  beforeEach(() => __setApp({ session: null }));

  it('creates the account from the form values', async () => {
    await render(<RegisterScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Your name'), 'Suhair');
    await fireEvent.changeText(screen.getByPlaceholderText('you@email.com'), 'me@example.com');
    await fireEvent.changeText(screen.getByPlaceholderText('At least 6 characters'), 'secret123');
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() =>
      expect(__app().register).toHaveBeenCalledWith('Suhair', 'me@example.com', 'secret123')
    );
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });

  it('shows the reason a registration was rejected', async () => {
    __app().register.mockRejectedValueOnce(new Error('Enter a valid email address.'));
    await render(<RegisterScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith(
        'Could not create account',
        'Enter a valid email address.'
      )
    );
  });

  it('goes back to login from the header', async () => {
    await render(<RegisterScreen />);
    await fireEvent.press(screen.getByLabelText('Go back'));
    expect(router.replace).toHaveBeenCalledWith('/(auth)/login');
  });

  it('redirects a signed-in user away', async () => {
    __setApp({ session: { userId: 'u1', email: 'a@b.c', name: 'A', provider: 'local' } });
    await render(<RegisterScreen />);
    expect(screen.getByTestId('redirect')).toBeTruthy();
  });
});
