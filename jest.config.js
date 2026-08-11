/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest/setup.tsx'],
  testMatch: ['<rootDir>/__tests__/**/*.test.{ts,tsx}'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    'app/**/*.tsx',
    '!**/node_modules/**',
    '!src/theme/**',
  ],
  coverageReporters: ['text-summary', 'lcov'],
  clearMocks: true,
  resetMocks: false,
  restoreMocks: false,
};
