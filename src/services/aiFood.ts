import * as FileSystem from 'expo-file-system/legacy';
import type { AiFoodAnalysis, MealType } from '../types';

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';

function guessMealType(): MealType {
  const hour = new Date().getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snack';
}

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('AI response was not valid JSON');
  return JSON.parse(raw.slice(start, end + 1));
}

export async function analyzeMealPhoto(
  photoUri: string,
  apiToken: string
): Promise<AiFoodAnalysis> {
  if (!apiToken.trim()) {
    throw new Error('Add your AI API token in Settings first.');
  }

  const base64 = await FileSystem.readAsStringAsync(photoUri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const prompt = `You are a nutrition expert. Analyze this meal photo and estimate nutrients.
Return ONLY JSON with this shape:
{
  "name": "short meal name",
  "mealType": "breakfast|lunch|dinner|snack",
  "nutrients": {
    "calories": number,
    "protein": number,
    "carbs": number,
    "fat": number,
    "fiber": number
  },
  "confidence": number between 0 and 1,
  "notes": "one short sentence about assumptions"
}
Use grams for macros. Be realistic. Prefer lower confidence when the photo is unclear.`;

  const response = await fetch(OPENAI_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0.2,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            {
              type: 'image_url',
              image_url: {
                url: `data:image/jpeg;base64,${base64}`,
              },
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    if (response.status === 401) {
      throw new Error('AI token rejected. Check your OpenAI API key in Settings.');
    }
    throw new Error(`AI request failed (${response.status}): ${errText.slice(0, 180)}`);
  }

  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  if (!content || typeof content !== 'string') {
    throw new Error('AI returned an empty response.');
  }

  const parsed = extractJson(content) as Partial<AiFoodAnalysis>;
  const nutrients = parsed.nutrients;

  if (!nutrients) {
    throw new Error('AI could not estimate nutrients from this photo.');
  }

  return {
    name: parsed.name?.trim() || 'Meal from photo',
    mealType: (parsed.mealType as MealType) || guessMealType(),
    nutrients: {
      calories: Math.max(0, Math.round(Number(nutrients.calories) || 0)),
      protein: Math.max(0, Math.round(Number(nutrients.protein) || 0)),
      carbs: Math.max(0, Math.round(Number(nutrients.carbs) || 0)),
      fat: Math.max(0, Math.round(Number(nutrients.fat) || 0)),
      fiber: Math.max(0, Math.round(Number(nutrients.fiber) || 0)),
    },
    confidence: Math.min(1, Math.max(0, Number(parsed.confidence) || 0.5)),
    notes: parsed.notes?.trim() || 'Estimated from photo.',
  };
}
