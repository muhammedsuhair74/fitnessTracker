# Testing

The suite runs on [Jest](https://jestjs.io) with the `jest-expo` preset and
[React Native Testing Library](https://callstack.github.io/react-native-testing-library/).
No emulator, device, or network access is required.

## Commands

| Command | What it runs |
|---------|--------------|
| `npm test` | Every suite |
| `npm run test:watch` | Watch mode while developing |
| `npm run test:unit` | Pure logic and services (`__tests__/unit`) |
| `npm run test:ui` | Components and screens (`__tests__/ui`) |
| `npm run test:flow` | End-to-end state flows through `AppContext` (`__tests__/flow`) |
| `npm run test:coverage` | Suite plus a coverage summary |
| `npm run typecheck` | `tsc --noEmit` over app and test code |

Run a single file or a single test by name:

```bash
npx jest __tests__/ui/today-screen.test.tsx
npx jest -t "logs water straight from the hero card"
```

## Layout

```
__tests__/
  unit/     helpers, insights, storage, reminders, health, Open Food Facts, AI, Sheets
  ui/       the UI kit, MealCard, every screen, and the router layouts
  flow/     AppContext: auth, logging, isolation, fasting, Sheets sync
  app-mock.ts    typed handle on the AppContext manual mock
  test-utils.tsx fixtures (makeMeal, makeProfile, …) and a queued fetch mock
jest/
  setup.tsx  native module fakes, shared beforeEach reset
jest.config.js
```

## How the tests are wired

**Native modules are faked once**, in `jest/setup.tsx`: AsyncStorage, SecureStore,
Crypto, Notifications, Haptics, Camera, ImagePicker, Clipboard, Sharing,
FileSystem, AuthSession, LinearGradient, vector icons, charts, safe-area, and
`expo-router`. Each test starts from a clean AsyncStorage, an empty SecureStore
vault, and a reset router mock.

**Icons render as `testID="icon-<name>"`**, so an icon-only control can be
asserted on directly.

**`expo-router` is a mock, not a navigator.** `router.push` / `replace` / `back`
are jest mocks, `<Redirect>` renders `redirect:<href>` under
`testID="redirect"`, and `useLocalSearchParams` is driven by
`jest.requireMock('expo-router').__setParams({ mode: 'photo' })`.

**Screen tests drive a mocked context.** `jest.mock('../../src/context/AppContext')`
swaps in `src/context/__mocks__/AppContext.tsx`, whose actions are all jest
mocks. Push state with `__setApp({ meals, todaySummary })` and assert on calls
with `__app().addWater`, both imported from `__tests__/app-mock.ts`:

```tsx
jest.mock('../../src/context/AppContext');

it('logs water from the hero card', async () => {
  await render(<TodayScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Add 250 ml of water' }));
  expect(__app().addWater).toHaveBeenCalledWith(250);
});
```

**Flow tests use the real provider** and only fake the Sheets network layer, so
storage scoping, migrations, and daily rollups are exercised for real.

## Writing new tests

- `render` and `fireEvent` are **async** in React Native Testing Library v14 —
  always `await` them, or queries will run against an unmounted tree.
- Prefer `getByRole('button', { name })` over `getByText` for controls. Labels
  are on the components, and it keeps the assertion honest about what a screen
  reader sees.
- Reach for the fixtures in `test-utils.tsx` instead of hand-writing entities, and
  build daily totals with `summaryFrom` so a screen's numbers match the context's.
- Queue network responses with `queueFetch([{ json: … }])`.
- Wrap context actions that update state in `act` (the flow tests' `run` helper
  does this) before asserting.
- Timer-driven UI (the fasting screen) needs `jest.useFakeTimers()` plus
  `jest.advanceTimersByTime` inside `act`.
