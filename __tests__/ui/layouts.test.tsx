import React from 'react';
import { render, screen } from '@testing-library/react-native';
import AuthLayout from '../../app/(auth)/_layout';
import TabsLayout from '../../app/(tabs)/_layout';
import { __resetApp, __setApp } from '../app-mock';

jest.mock('../../src/context/AppContext');

beforeEach(() => __resetApp());

describe('TabsLayout', () => {
  it('renders the five tabs in order for a signed-in user', async () => {
    await render(<TabsLayout />);
    for (const [name, title] of [
      ['index', 'Today'],
      ['meals', 'Meals'],
      ['progress', 'Progress'],
      ['wellness', 'Wellness'],
      ['settings', 'Settings'],
    ]) {
      expect(screen.getByTestId(`tab-${name}`)).toBeTruthy();
      expect(screen.getByText(title)).toBeTruthy();
    }
  });

  it('swaps to a filled icon for the focused tab', async () => {
    await render(<TabsLayout />);
    expect(screen.getByTestId('icon-sunny-outline')).toBeTruthy();
    expect(screen.getByTestId('icon-sunny')).toBeTruthy();
    expect(screen.getByTestId('icon-leaf-outline')).toBeTruthy();
    expect(screen.getByTestId('icon-leaf')).toBeTruthy();
  });

  it('sends a signed-out visitor to login instead of the tabs', async () => {
    __setApp({ session: null });
    await render(<TabsLayout />);
    expect(screen.getByTestId('redirect').props.children).toBe('redirect:/(auth)/login');
    expect(screen.queryByTestId('tab-index')).toBeNull();
  });
});

describe('AuthLayout', () => {
  it('mounts without a header', async () => {
    await expect(render(<AuthLayout />)).resolves.toBeTruthy();
  });
});
