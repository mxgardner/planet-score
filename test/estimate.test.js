import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeProduct,
  classify,
  estimate,
  formatBadge,
  formatKg,
  gradeFor,
  materialOptions,
  parsePrice,
  DEFLATOR,
} from '../src/lib/estimate.js';
import { CATEGORIES } from '../src/lib/categories.js';
import { FACTORS } from '../src/lib/factors.js';

test('every category and material variant has an emission factor', () => {
  const ids = new Set();
  for (const c of CATEGORIES) {
    assert.ok(!ids.has(c.id), `duplicate category id ${c.id}`);
    ids.add(c.id);
    assert.ok(FACTORS[c.naics], `${c.id}: missing factor for ${c.naics}`);
    for (const [material, code] of Object.entries(c.materials ?? {})) {
      assert.ok(FACTORS[code], `${c.id}/${material}: missing factor for ${code}`);
    }
  }
  for (const c of CATEGORIES) {
    for (const material of Object.keys(c.materials ?? {})) {
      assert.ok(ids.has(material), `${c.id}: unknown material ${material}`);
    }
  }
});

test('parsePrice handles Amazon price formats', () => {
  assert.equal(parsePrice('$24.99'), 24.99);
  assert.equal(parsePrice('$1,299.00'), 1299);
  assert.equal(parsePrice('$12.99 - $24.99'), 12.99);
  assert.equal(parsePrice('  19.5 '), 19.5);
  assert.equal(parsePrice(42), 42);
  assert.equal(parsePrice(''), null);
  assert.equal(parsePrice('Currently unavailable.'), null);
  assert.equal(parsePrice('$0.00'), null);
  assert.equal(parsePrice(undefined), null);
});

const cases = [
  {
    name: 'stainless water bottle → drinkware refined to metal',
    title: 'Hydro Flask Wide Mouth Stainless Steel Water Bottle with Flex Cap 32 oz',
    breadcrumbs: ['Home & Kitchen', 'Kitchen & Dining', 'Storage & Organization', 'Travel & To-Go Food Containers', 'Water Bottles'],
    category: 'drinkware-storage', material: 'metal', source: 'breadcrumb',
  },
  {
    name: 'cast iron skillet → cookware refined to cast iron',
    title: 'Lodge 10.25 Inch Cast Iron Skillet',
    breadcrumbs: ['Home & Kitchen', 'Kitchen & Dining', 'Cookware', 'Pots & Pans', 'Skillets'],
    category: 'cookware', material: 'cast-iron',
  },
  {
    name: 'laptop',
    title: 'Apple 2024 MacBook Air 13-inch Laptop with M3 chip',
    breadcrumbs: ['Electronics', 'Computers & Accessories', 'Computers & Tablets', 'Laptops', 'Traditional Laptops'],
    category: 'computers',
  },
  {
    name: 'phone case is not a phone',
    title: 'Apple iPhone 15 Pro Case with MagSafe',
    breadcrumbs: ['Cell Phones & Accessories', 'Cases, Holsters & Sleeves', 'Basic Cases'],
    category: 'phone-accessories',
  },
  {
    name: 'jeans',
    title: "Levi's Men's 505 Regular Fit Jeans",
    breadcrumbs: ['Clothing, Shoes & Jewelry', 'Men', 'Clothing', 'Jeans'],
    category: 'apparel',
  },
  {
    name: 'specific title beats vague breadcrumb',
    title: 'Purina ONE Natural Dry Dog Food, SmartBlend Lamb & Rice Formula 31.1 lb. Bag',
    breadcrumbs: ['Pet Supplies', 'Dogs', 'Food', 'Dry'],
    category: 'pet-food', source: 'title',
  },
  {
    name: 'books fall back to department',
    title: 'Atomic Habits: An Easy & Proven Way to Build Good Habits',
    breadcrumbs: ['Books', 'Self-Help', 'Personal Transformation'],
    category: 'books', source: 'department',
  },
  {
    name: 'first-named material wins',
    title: 'Glass Water Bottles with Silicone Sleeve',
    breadcrumbs: [],
    category: 'drinkware-storage', material: 'glass', source: 'title',
  },
  {
    name: 'material-only title',
    title: 'Bamboo Organizer Tray',
    breadcrumbs: [],
    category: 'wood', source: 'material',
  },
  {
    name: 'unknown product → general merchandise',
    title: 'Zorblax 3000',
    breadcrumbs: [],
    category: 'general', source: 'fallback',
  },
  {
    name: 'words are matched whole, not as substrings',
    title: 'Adjustable Laptop Stand',
    breadcrumbs: [],
    category: 'computers',
  },
  {
    name: 'dresser is furniture, not a dress',
    title: '6 Drawer Dresser for Bedroom',
    breadcrumbs: [],
    category: 'furniture',
  },
];

for (const c of cases) {
  test(`classify: ${c.name}`, () => {
    const r = classify({ title: c.title, breadcrumbs: c.breadcrumbs });
    assert.equal(r.categoryId, c.category);
    if (c.source) assert.equal(r.source, c.source);
    if (c.material) {
      const e = estimate({ price: 10, categoryId: r.categoryId, materialId: r.materialId });
      assert.equal(e.materialId, c.material);
    }
  });
}

test('estimate uses deflated price × factor', () => {
  const e = estimate({ price: 100, categoryId: 'computers' });
  assert.equal(e.naics, '334111');
  assert.ok(Math.abs(e.kg - 100 * DEFLATOR * FACTORS['334111'].factor) < 1e-9);
  assert.equal(e.grade, 'A');
  assert.ok(e.miles > 0 && e.phoneCharges > e.miles);
});

test('unknown category falls back to general merchandise', () => {
  const e = estimate({ price: 10, categoryId: 'nope' });
  assert.equal(e.categoryId, 'general');
});

test('material variant only applies when the category supports it', () => {
  assert.equal(estimate({ price: 10, categoryId: 'apparel', materialId: 'metal' }).materialId, null);
  assert.equal(estimate({ price: 10, categoryId: 'furniture', materialId: 'metal' }).naics, '337124');
  assert.deepEqual(materialOptions('apparel'), []);
  assert.ok(materialOptions('cookware').some((m) => m.id === 'cast-iron'));
});

test('analyzeProduct honours user override and reports missing price', () => {
  const product = { title: 'Cast Iron Skillet', breadcrumbs: [], priceText: '$20.00' };
  const auto = analyzeProduct(product);
  assert.equal(auto.categoryId, 'cookware');
  const overridden = analyzeProduct(product, { categoryId: 'toys' });
  assert.equal(overridden.categoryId, 'toys');
  assert.equal(overridden.classification.source, 'user');
  assert.equal(overridden.auto.categoryId, 'cookware');
  const noPrice = analyzeProduct({ ...product, priceText: '' });
  assert.equal(noPrice.ok, false);
  assert.equal(noPrice.reason, 'no-price');
});

test('grades are monotonic', () => {
  assert.equal(gradeFor(0.05).grade, 'A');
  assert.equal(gradeFor(0.2).grade, 'B');
  assert.equal(gradeFor(0.3).grade, 'C');
  assert.equal(gradeFor(0.5).grade, 'D');
  assert.equal(gradeFor(3).grade, 'E');
});

test('formatting', () => {
  assert.equal(formatKg(0.05), '50 g');
  assert.equal(formatKg(1.234), '1.23 kg');
  assert.equal(formatKg(12.34), '12.3 kg');
  assert.equal(formatKg(1234), '1.2 t');
  assert.equal(formatBadge(3.21), '3.2');
  assert.equal(formatBadge(42.4), '42');
  assert.equal(formatBadge(1500), '1.5t');
  assert.equal(formatBadge(25000), '25t');
  for (const kg of [0.01, 9.94, 9.96, 99, 999, 999.6, 9949, 9999, 99999, 999499, 5e6]) {
    assert.ok(formatBadge(kg).length <= 4, `${kg} → ${formatBadge(kg)}`);
  }
});
