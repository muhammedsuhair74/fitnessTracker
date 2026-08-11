import type { CatalogFood, MealNutrients } from '../types';

const USER_AGENT = 'VitalTrack/1.0 (health tracker; local app)';

function num(v: unknown): number {
  const n = typeof v === 'string' ? Number(v) : Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
}

function nutrientsFromProduct(p: Record<string, unknown>): MealNutrients {
  const n = (p.nutriments ?? {}) as Record<string, unknown>;
  return {
    calories: num(n['energy-kcal_serving'] ?? n['energy-kcal_100g'] ?? n['energy-kcal']),
    protein: num(n.proteins_serving ?? n.proteins_100g),
    carbs: num(n.carbohydrates_serving ?? n.carbohydrates_100g),
    fat: num(n.fat_serving ?? n.fat_100g),
    fiber: num(n.fiber_serving ?? n.fiber_100g),
  };
}

function mapProduct(p: Record<string, unknown>): CatalogFood | null {
  const name =
    (p.product_name as string) ||
    (p.generic_name as string) ||
    (p.brands as string);
  if (!name) return null;
  const nutrients = nutrientsFromProduct(p);
  if (nutrients.calories <= 0 && nutrients.protein <= 0) return null;
  return {
    name: name.trim(),
    barcode: (p.code as string) || undefined,
    brand: (p.brands as string) || undefined,
    nutrients,
    imageUrl: (p.image_front_small_url as string) || (p.image_url as string) || undefined,
  };
}

export async function lookupBarcode(code: string): Promise<CatalogFood> {
  const cleaned = code.trim();
  if (!cleaned) throw new Error('Enter a barcode.');

  const res = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleaned)}.json`,
    { headers: { 'User-Agent': USER_AGENT } }
  );
  if (!res.ok) throw new Error('Barcode lookup failed. Try again.');
  const data = await res.json();
  if (data.status !== 1 || !data.product) {
    throw new Error('Product not found in Open Food Facts.');
  }
  const mapped = mapProduct(data.product);
  if (!mapped) throw new Error('Product found, but nutrition data is missing.');
  return mapped;
}

export async function searchFoods(query: string): Promise<CatalogFood[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const url =
    `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}` +
    `&search_simple=1&action=process&json=1&page_size=20`;

  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error('Food search failed.');
  const data = await res.json();
  const products = (data.products ?? []) as Record<string, unknown>[];
  return products.map(mapProduct).filter((x): x is CatalogFood => Boolean(x));
}
