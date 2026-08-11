/**
 * Typed handle on the manual AppContext mock.
 *
 * Screen tests call `jest.mock('../../src/context/AppContext')`, which swaps in
 * `src/context/__mocks__/AppContext.tsx`. Importing the test-only helpers from
 * the real module path works at runtime but not for TypeScript, so they are
 * resolved through the mock registry here instead.
 */
import type * as AppContextMock from '../src/context/__mocks__/AppContext';

function mock(): typeof AppContextMock {
  return jest.requireMock('../src/context/AppContext');
}

/** Current context value, with every action as a jest mock. */
export function __app(): ReturnType<typeof AppContextMock.__app> {
  return mock().__app();
}

export function __setApp(patch: Record<string, unknown>): void {
  mock().__setApp(patch);
}

export function __resetApp(): void {
  mock().__resetApp();
}
