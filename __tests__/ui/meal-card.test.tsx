import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { MealCard, NutrientGuide } from '../../src/components/MealCard';
import { makeMeal } from '../test-utils';

describe('MealCard', () => {
  it('shows the name, calories, meal type, and macros', async () => {
    await render(
      <MealCard
        meal={makeMeal({
          name: 'Greek yogurt',
          mealType: 'breakfast',
          nutrients: { calories: 180, protein: 17, carbs: 12, fat: 5, fiber: 1 },
        })}
      />
    );
    expect(screen.getByText('Greek yogurt')).toBeTruthy();
    expect(screen.getByText('180 kcal')).toBeTruthy();
    expect(screen.getByText('Breakfast')).toBeTruthy();
    expect(screen.getByText('P 17g')).toBeTruthy();
    expect(screen.getByText('C 12g')).toBeTruthy();
    expect(screen.getByText('F 5g')).toBeTruthy();
    expect(screen.getByText('Fiber 1g')).toBeTruthy();
  });

  it('labels each logging source', async () => {
    const cases = [
      ['ai-photo', 'AI photo'],
      ['barcode', 'Barcode'],
      ['search', 'Search'],
      ['favorite', 'Favorite'],
      ['manual', 'Manual'],
    ] as const;
    for (const [source, label] of cases) {
      const view = await render(<MealCard meal={makeMeal({ source })} />);
      expect(screen.getByText(label)).toBeTruthy();
      await view.unmount();
    }
  });

  it('falls back to the manual source when a meal has none', async () => {
    const meal = makeMeal();
    delete (meal as { source?: string }).source;
    await render(<MealCard meal={meal} />);
    expect(screen.getByText('Manual')).toBeTruthy();
  });

  it('calls onPress when it is pressable', async () => {
    const onPress = jest.fn();
    await render(<MealCard meal={makeMeal({ name: 'Oats' })} onPress={onPress} />);
    await fireEvent.press(screen.getByText('Oats'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('stays inert without a handler', async () => {
    await render(<MealCard meal={makeMeal({ name: 'Oats' })} />);
    await expect(fireEvent.press(screen.getByText('Oats'))).resolves.toBeUndefined();
  });

  it('rounds fractional macro values', async () => {
    await render(
      <MealCard
        meal={makeMeal({ nutrients: { calories: 210, protein: 12.4, carbs: 30.6, fat: 4.5, fiber: 2.2 } })}
      />
    );
    expect(screen.getByText('P 12g')).toBeTruthy();
    expect(screen.getByText('C 31g')).toBeTruthy();
    expect(screen.getByText('Fiber 2g')).toBeTruthy();
  });
});

describe('NutrientGuide', () => {
  const targets = { calories: 600, protein: 40, carbs: 60, fat: 20, fiber: 8 };

  it('lists every nutrient with the overall percentage', async () => {
    await render(
      <NutrientGuide
        mealType="lunch"
        targets={targets}
        current={{ calories: 300, protein: 20, carbs: 30, fat: 10, fiber: 4 }}
      />
    );
    expect(screen.getByText('Lunch targets')).toBeTruthy();
    expect(screen.getByText('50%')).toBeTruthy();
    for (const label of ['Calories', 'Protein', 'Carbs', 'Fat', 'Fiber']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('reports an overshoot above 100 percent', async () => {
    await render(
      <NutrientGuide
        mealType="dinner"
        targets={targets}
        current={{ calories: 900, protein: 60, carbs: 80, fat: 30, fiber: 10 }}
      />
    );
    expect(screen.getByText('150%')).toBeTruthy();
  });

  it('survives zero targets', async () => {
    await render(
      <NutrientGuide
        mealType="snack"
        targets={{ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }}
        current={{ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }}
      />
    );
    expect(screen.getByText('Snack targets')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
  });
});
