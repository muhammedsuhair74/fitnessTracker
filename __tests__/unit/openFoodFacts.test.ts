import { lookupBarcode, searchFoods } from '../../src/services/openFoodFacts';
import { queueFetch } from '../test-utils';

const nutella = {
  code: '3017620422003',
  product_name: 'Nutella',
  brands: 'Ferrero',
  image_front_small_url: 'https://img/nutella.jpg',
  nutriments: {
    'energy-kcal_100g': 539,
    proteins_100g: 6.3,
    carbohydrates_100g: 57.5,
    fat_100g: 30.9,
    fiber_100g: 0,
  },
};

describe('lookupBarcode', () => {
  it('maps an Open Food Facts product to a catalog food', async () => {
    const fetchMock = queueFetch([{ json: { status: 1, product: nutella } }]);
    const food = await lookupBarcode('3017620422003');

    expect(food).toEqual({
      name: 'Nutella',
      barcode: '3017620422003',
      brand: 'Ferrero',
      nutrients: { calories: 539, protein: 6, carbs: 58, fat: 31, fiber: 0 },
      imageUrl: 'https://img/nutella.jpg',
    });
    expect(fetchMock.mock.calls[0][0]).toContain('/api/v2/product/3017620422003.json');
  });

  it('prefers per-serving values when available', async () => {
    queueFetch([
      {
        json: {
          status: 1,
          product: {
            ...nutella,
            nutriments: {
              ...nutella.nutriments,
              'energy-kcal_serving': 200,
              proteins_serving: 2,
            },
          },
        },
      },
    ]);
    const food = await lookupBarcode('3017620422003');
    expect(food.nutrients.calories).toBe(200);
    expect(food.nutrients.protein).toBe(2);
  });

  it('rejects an empty code without calling the network', async () => {
    const fetchMock = queueFetch([]);
    await expect(lookupBarcode('   ')).rejects.toThrow('Enter a barcode.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('trims and url-encodes the code', async () => {
    const fetchMock = queueFetch([{ json: { status: 1, product: nutella } }]);
    await lookupBarcode('  3017620422003  ');
    expect(fetchMock.mock.calls[0][0]).toContain('product/3017620422003.json');
  });

  it('surfaces a friendly error on HTTP failure', async () => {
    queueFetch([{ ok: false, status: 503 }]);
    await expect(lookupBarcode('123')).rejects.toThrow('Barcode lookup failed. Try again.');
  });

  it('reports products that are not in the database', async () => {
    queueFetch([{ json: { status: 0 } }]);
    await expect(lookupBarcode('123')).rejects.toThrow('Product not found in Open Food Facts.');
  });

  it('reports products without usable nutrition', async () => {
    queueFetch([
      {
        json: {
          status: 1,
          product: { code: '1', product_name: 'Mystery box', nutriments: {} },
        },
      },
    ]);
    await expect(lookupBarcode('1')).rejects.toThrow(
      'Product found, but nutrition data is missing.'
    );
  });
});

describe('searchFoods', () => {
  it('returns mapped results', async () => {
    queueFetch([{ json: { products: [nutella, nutella] } }]);
    const results = await searchFoods('nutella');
    expect(results).toHaveLength(2);
    expect(results[0].name).toBe('Nutella');
  });

  it('skips products missing a name or nutrition', async () => {
    queueFetch([
      {
        json: {
          products: [
            nutella,
            { code: '2', nutriments: { 'energy-kcal_100g': 100 } },
            { code: '3', product_name: 'Empty', nutriments: {} },
          ],
        },
      },
    ]);
    const results = await searchFoods('nutella');
    expect(results.map((r) => r.name)).toEqual(['Nutella']);
  });

  it('short-circuits queries under two characters', async () => {
    const fetchMock = queueFetch([]);
    expect(await searchFoods('a')).toEqual([]);
    expect(await searchFoods('  ')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('handles a response with no products array', async () => {
    queueFetch([{ json: {} }]);
    expect(await searchFoods('oats')).toEqual([]);
  });

  it('throws a friendly error when the search endpoint fails', async () => {
    queueFetch([{ ok: false, status: 500 }]);
    await expect(searchFoods('oats')).rejects.toThrow('Food search failed.');
  });

  it('falls back to brand name when product_name is missing', async () => {
    queueFetch([
      {
        json: {
          products: [
            { code: '9', brands: 'StoreBrand', nutriments: { 'energy-kcal_100g': 250 } },
          ],
        },
      },
    ]);
    const results = await searchFoods('store');
    expect(results[0].name).toBe('StoreBrand');
  });
});
