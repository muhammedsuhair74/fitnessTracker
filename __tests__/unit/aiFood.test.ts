import * as FileSystem from 'expo-file-system/legacy';
import { analyzeMealPhoto } from '../../src/services/aiFood';
import { queueFetch } from '../test-utils';

function completion(content: string) {
  return { json: { choices: [{ message: { content } }] } };
}

const goodPayload = JSON.stringify({
  name: '  Chicken salad  ',
  mealType: 'lunch',
  nutrients: { calories: 431.6, protein: 38.2, carbs: 12.4, fat: 18.9, fiber: 4.1 },
  confidence: 0.82,
  notes: '  Assumed olive oil dressing.  ',
});

describe('analyzeMealPhoto', () => {
  it('sends the image as base64 and normalizes the result', async () => {
    const fetchMock = queueFetch([completion(goodPayload)]);
    const result = await analyzeMealPhoto('file:///meal.jpg', 'sk-test');

    expect(FileSystem.readAsStringAsync).toHaveBeenCalledWith('file:///meal.jpg', {
      encoding: 'base64',
    });
    expect(result).toEqual({
      name: 'Chicken salad',
      mealType: 'lunch',
      nutrients: { calories: 432, protein: 38, carbs: 12, fat: 19, fiber: 4 },
      confidence: 0.82,
      notes: 'Assumed olive oil dressing.',
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sk-test');
    expect(String(init.body)).toContain('data:image/jpeg;base64,');
  });

  it('refuses to run without a token and never calls the network', async () => {
    const fetchMock = queueFetch([]);
    await expect(analyzeMealPhoto('file:///meal.jpg', '   ')).rejects.toThrow(
      'Add your AI API token in Settings first.'
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('parses JSON wrapped in a markdown fence', async () => {
    queueFetch([completion('Here you go:\n```json\n' + goodPayload + '\n```')]);
    const result = await analyzeMealPhoto('file:///meal.jpg', 'sk-test');
    expect(result.name).toBe('Chicken salad');
  });

  it('clamps negative macros and out-of-range confidence', async () => {
    queueFetch([
      completion(
        JSON.stringify({
          nutrients: { calories: -50, protein: 'abc', carbs: 10, fat: 5, fiber: 1 },
          confidence: 5,
        })
      ),
    ]);
    const result = await analyzeMealPhoto('file:///meal.jpg', 'sk-test');
    expect(result.nutrients.calories).toBe(0);
    expect(result.nutrients.protein).toBe(0);
    expect(result.confidence).toBe(1);
  });

  it('falls back to a default name, meal type, and notes', async () => {
    queueFetch([completion(JSON.stringify({ nutrients: { calories: 300 } }))]);
    const result = await analyzeMealPhoto('file:///meal.jpg', 'sk-test');
    expect(result.name).toBe('Meal from photo');
    expect(['breakfast', 'lunch', 'dinner', 'snack']).toContain(result.mealType);
    expect(result.notes).toBe('Estimated from photo.');
    expect(result.confidence).toBe(0.5);
  });

  it('explains a rejected API key', async () => {
    queueFetch([{ ok: false, status: 401, text: 'invalid key' }]);
    await expect(analyzeMealPhoto('file:///meal.jpg', 'sk-bad')).rejects.toThrow(
      'AI token rejected. Check your OpenAI API key in Settings.'
    );
  });

  it('includes the status code for other API failures', async () => {
    queueFetch([{ ok: false, status: 429, text: 'rate limited' }]);
    await expect(analyzeMealPhoto('file:///meal.jpg', 'sk-test')).rejects.toThrow(
      /AI request failed \(429\)/
    );
  });

  it('rejects an empty completion', async () => {
    queueFetch([{ json: { choices: [] } }]);
    await expect(analyzeMealPhoto('file:///meal.jpg', 'sk-test')).rejects.toThrow(
      'AI returned an empty response.'
    );
  });

  it('rejects a non-JSON completion', async () => {
    queueFetch([completion('I cannot tell what this is.')]);
    await expect(analyzeMealPhoto('file:///meal.jpg', 'sk-test')).rejects.toThrow(
      'AI response was not valid JSON'
    );
  });

  it('rejects a completion without nutrients', async () => {
    queueFetch([completion(JSON.stringify({ name: 'Soup' }))]);
    await expect(analyzeMealPhoto('file:///meal.jpg', 'sk-test')).rejects.toThrow(
      'AI could not estimate nutrients from this photo.'
    );
  });
});
