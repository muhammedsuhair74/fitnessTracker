import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import {
  ActionTile,
  Badge,
  Body,
  Button,
  Card,
  CardHeader,
  Chip,
  Divider,
  EmptyState,
  Field,
  GradientCard,
  IconButton,
  ListRow,
  MetricRow,
  ProgressBar,
  Ring,
  Screen,
  ScreenHeader,
  SectionLabel,
  StatPill,
  styles,
  Subtitle,
  Title,
} from '../../src/components/ui';

describe('layout primitives', () => {
  it('renders titles, subtitles, and section labels', async () => {
    await render(
      <Screen>
        <Title>Today</Title>
        <Subtitle>Your daily view</Subtitle>
        <SectionLabel>Quick add</SectionLabel>
        <Divider />
      </Screen>
    );
    expect(screen.getByText('Today')).toBeTruthy();
    expect(screen.getByText('Your daily view')).toBeTruthy();
    expect(screen.getByText('Quick add')).toBeTruthy();
  });

  it('fires the section label action', async () => {
    const onPress = jest.fn();
    await render(<SectionLabel action={{ label: 'See all', onPress }}>Meals</SectionLabel>);
    await fireEvent.press(screen.getByText('See all'));
    expect(onPress).toHaveBeenCalled();
  });

  it('renders scrollable body content', async () => {
    await render(
      <Body>
        <Text>Inside body</Text>
      </Body>
    );
    expect(screen.getByText('Inside body')).toBeTruthy();
  });
});

describe('ScreenHeader', () => {
  it('shows the title and subtitle', async () => {
    await render(<ScreenHeader title="Water" subtitle="Stay hydrated" />);
    expect(screen.getByText('Water')).toBeTruthy();
    expect(screen.getByText('Stay hydrated')).toBeTruthy();
  });

  it('navigates back by default', async () => {
    await render(<ScreenHeader title="Water" />);
    await fireEvent.press(screen.getByLabelText('Go back'));
    expect(router.back).toHaveBeenCalled();
  });

  it('uses a custom back handler when given', async () => {
    const onBack = jest.fn();
    await render(<ScreenHeader title="Water" onBack={onBack} />);
    await fireEvent.press(screen.getByLabelText('Go back'));
    expect(onBack).toHaveBeenCalled();
    expect(router.back).not.toHaveBeenCalled();
  });

  it('can hide the back button', async () => {
    await render(<ScreenHeader title="Water" back={false} />);
    expect(screen.queryByLabelText('Go back')).toBeNull();
  });

  it('renders a right slot', async () => {
    await render(<ScreenHeader title="Water" right={<Text>Right</Text>} />);
    expect(screen.getByText('Right')).toBeTruthy();
  });
});

describe('Card', () => {
  it('renders children in every variant', async () => {
    for (const variant of ['elevated', 'outline', 'tinted', 'sunken'] as const) {
      const view = await render(
        <Card variant={variant} tone="water">
          <Text>{`card-${variant}`}</Text>
        </Card>
      );
      expect(screen.getByText(`card-${variant}`)).toBeTruthy();
      await view.unmount();
    }
  });

  it('is pressable only when given a handler', async () => {
    const onPress = jest.fn();
    await render(
      <Card onPress={onPress}>
        <Text>Tap me</Text>
      </Card>
    );
    await fireEvent.press(screen.getByText('Tap me'));
    expect(onPress).toHaveBeenCalled();
  });

  it('renders a gradient card', async () => {
    await render(
      <GradientCard>
        <Text>Hero</Text>
      </GradientCard>
    );
    expect(screen.getByText('Hero')).toBeTruthy();
  });

  it('renders a card header with meta and a chevron action', async () => {
    const onPress = jest.fn();
    await render(
      <CardHeader title="Macros" meta="1200 / 2200 kcal" icon="pie-chart-outline" onPress={onPress} />
    );
    expect(screen.getByText('Macros')).toBeTruthy();
    expect(screen.getByText('1200 / 2200 kcal')).toBeTruthy();
    await fireEvent.press(screen.getByText('Macros'));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('Button', () => {
  it('calls onPress with the label visible', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save meal" onPress={onPress} />);
    await fireEvent.press(screen.getByText('Save meal'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does nothing while disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByText('Save'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('hides the label and blocks presses while loading', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} loading />);
    expect(screen.queryByText('Save')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('stays announced as a busy button while loading', async () => {
    await render(<Button label="Save" onPress={jest.fn()} loading />);
    expect(screen.getByRole('button', { name: 'Save', busy: true })).toBeTruthy();
  });

  it('renders every variant and size', async () => {
    for (const variant of ['primary', 'secondary', 'ghost', 'danger', 'tonal'] as const) {
      for (const size of ['sm', 'md', 'lg'] as const) {
        const view = await render(
          <Button label={`${variant}-${size}`} onPress={jest.fn()} variant={variant} size={size} />
        );
        expect(screen.getByText(`${variant}-${size}`)).toBeTruthy();
        await view.unmount();
      }
    }
  });

  it('supports leading and trailing icons', async () => {
    await render(
      <Button label="Sync" onPress={jest.fn()} icon="sync-outline" iconRight="chevron-forward" />
    );
    expect(screen.getByText('Sync')).toBeTruthy();
    expect(screen.getByTestId('icon-sync-outline')).toBeTruthy();
    expect(screen.getByTestId('icon-chevron-forward')).toBeTruthy();
  });
});

describe('Field', () => {
  it('reports typed text', async () => {
    const onChangeText = jest.fn();
    await render(<Field label="Calories" placeholder="0" onChangeText={onChangeText} suffix="kcal" />);
    await fireEvent.changeText(screen.getByPlaceholderText('0'), '450');
    expect(onChangeText).toHaveBeenCalledWith('450');
    expect(screen.getByText('Calories')).toBeTruthy();
    expect(screen.getByText('kcal')).toBeTruthy();
  });

  it('shows a hint', async () => {
    await render(<Field label="Password" hint="At least 6 characters" placeholder="pw" />);
    expect(screen.getByText('At least 6 characters')).toBeTruthy();
  });

  it('keeps the caller focus and blur handlers working', async () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    await render(<Field placeholder="email" onFocus={onFocus} onBlur={onBlur} />);
    const input = screen.getByPlaceholderText('email');
    await fireEvent(input, 'focus');
    await fireEvent(input, 'blur');
    expect(onFocus).toHaveBeenCalled();
    expect(onBlur).toHaveBeenCalled();
  });

  // Anything that resizes or re-elevates the row on focus makes Android reshuffle
  // focus mid keyboard animation, which walks the caret down the form.
  it('changes only paint properties when focused', async () => {
    const focusStyle = StyleSheet.flatten(styles.inputShellFocused);
    expect(focusStyle).toEqual({
      borderColor: expect.any(String),
      backgroundColor: expect.any(String),
    });
  });

  it('keeps the row height identical focused and unfocused', async () => {
    const base = StyleSheet.flatten(styles.inputShell);
    const focusStyle: Record<string, unknown> = StyleSheet.flatten(styles.inputShellFocused);
    for (const key of ['minHeight', 'height', 'paddingVertical', 'borderWidth', 'margin']) {
      expect(focusStyle[key]).toBeUndefined();
    }
    expect(base.minHeight).toBeGreaterThan(0);
  });
});

describe('chips, badges, and icon buttons', () => {
  it('selects a chip', async () => {
    const onPress = jest.fn();
    await render(<Chip label="Lunch" onPress={onPress} />);
    await fireEvent.press(screen.getByText('Lunch'));
    expect(onPress).toHaveBeenCalled();
  });

  it('marks a selected chip as selected for screen readers', async () => {
    await render(<Chip label="Lunch" selected />);
    expect(screen.getByRole('button', { name: 'Lunch', selected: true })).toBeTruthy();
  });

  it('renders a badge', async () => {
    await render(<Badge label="Google" tone="water" />);
    expect(screen.getByText('Google')).toBeTruthy();
  });

  it('exposes an accessible label on icon buttons', async () => {
    const onPress = jest.fn();
    await render(<IconButton icon="trash-outline" onPress={onPress} label="Remove entry" />);
    await fireEvent.press(screen.getByLabelText('Remove entry'));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('data visualisation', () => {
  it('renders a progress bar without dividing by zero', async () => {
    await expect(render(<ProgressBar value={10} max={0} />)).resolves.toBeTruthy();
  });

  it('renders a gradient progress bar', async () => {
    await expect(
      render(<ProgressBar value={5} max={10} gradientColors={['#000', '#fff']} />)
    ).resolves.toBeTruthy();
  });

  it('renders ring content and tolerates a zero goal', async () => {
    await render(
      <Ring value={500} max={0}>
        <Text>0%</Text>
      </Ring>
    );
    expect(screen.getByText('0%')).toBeTruthy();
  });

  it('shows a stat pill value with its unit', async () => {
    await render(<StatPill label="In" value="1200" unit="kcal" icon="restaurant-outline" />);
    expect(screen.getByText('In')).toBeTruthy();
    expect(screen.getByText('1200')).toBeTruthy();
    expect(screen.getByText('kcal')).toBeTruthy();
  });

  it('rounds metric values and shows the goal', async () => {
    await render(<MetricRow label="Protein" value={41.6} goal={120} unit="g" />);
    expect(screen.getByText('Protein')).toBeTruthy();
    expect(screen.getByText(/42/)).toBeTruthy();
    expect(screen.getByText(/120/)).toBeTruthy();
  });

  it('handles a metric row with a zero goal', async () => {
    await expect(render(<MetricRow label="Fiber" value={5} goal={0} />)).resolves.toBeTruthy();
  });
});

describe('lists and empty states', () => {
  it('renders a list row and navigates on press', async () => {
    const onPress = jest.fn();
    await render(
      <ListRow icon="flag-outline" title="Goals" subtitle="Daily targets" onPress={onPress} />
    );
    expect(screen.getByText('Goals')).toBeTruthy();
    expect(screen.getByText('Daily targets')).toBeTruthy();
    await fireEvent.press(screen.getByText('Goals'));
    expect(onPress).toHaveBeenCalled();
  });

  it('renders a danger row and a custom right slot', async () => {
    await render(<ListRow title="Delete" danger right={<Text>Now</Text>} />);
    expect(screen.getByText('Delete')).toBeTruthy();
    expect(screen.getByText('Now')).toBeTruthy();
  });

  it('renders an action tile', async () => {
    const onPress = jest.fn();
    await render(<ActionTile icon="camera-outline" label="Photo meal" onPress={onPress} />);
    await fireEvent.press(screen.getByText('Photo meal'));
    expect(onPress).toHaveBeenCalled();
  });

  it('renders an empty state with a call to action', async () => {
    const onPress = jest.fn();
    await render(
      <EmptyState
        title="Nothing logged yet"
        message="Add a meal to start"
        action={{ label: 'Add a meal', onPress }}
      />
    );
    expect(screen.getByText('Nothing logged yet')).toBeTruthy();
    expect(screen.getByText('Add a meal to start')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add a meal'));
    expect(onPress).toHaveBeenCalled();
  });
});
