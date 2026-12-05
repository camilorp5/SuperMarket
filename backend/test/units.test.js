import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeUnitPrice, rankByUnitPrice } from '../src/lib/units.js';

test('convierte kg a g y calcula precio por kg y por 100 g', () => {
  const r = computeUnitPrice({ price: 11900, quantity: 1, unit: 'kg' });
  assert.equal(r.dimension, 'mass');
  assert.equal(r.baseQuantity, 1000);
  assert.equal(r.pricePerStandard, 11900);
  assert.equal(r.pricePerSmall, 1190);
  assert.equal(r.smallLabel, '100 g');
});

test('tiene en cuenta packs (6 x 1 l)', () => {
  const r = computeUnitPrice({ price: 23900, quantity: 1, unit: 'l', packSize: 6 });
  assert.equal(r.dimension, 'volume');
  assert.equal(r.baseQuantity, 6000);
  assert.equal(r.pricePerStandard, 3983.33);
});

test('unidades: precio por unidad, sin precio por 100', () => {
  const r = computeUnitPrice({ price: 9900, quantity: 4, unit: 'unidad', packSize: 2 });
  assert.equal(r.pricePerStandard, 1237.5);
  assert.equal(r.pricePerSmall, null);
});

test('rechaza datos inválidos', () => {
  assert.throws(() => computeUnitPrice({ price: 100, quantity: 0, unit: 'g' }), RangeError);
  assert.throws(() => computeUnitPrice({ price: 100, quantity: 1, unit: 'lb' }), RangeError);
  assert.throws(() => computeUnitPrice({ price: -1, quantity: 1, unit: 'g' }), RangeError);
});

test('ranking agrupa por dimensión, ordena y marca la mejor opción', () => {
  const row = (id, dimension, price, quantity, unit) => ({
    id, dimension, price_per_base: computeUnitPrice({ price, quantity, unit }).pricePerBase,
  });
  const groups = rankByUnitPrice([
    row(1, 'mass', 4990, 400, 'g'),    // 12.475 $/g
    row(2, 'volume', 4800, 1, 'l'),
    row(3, 'mass', 11900, 1, 'kg'),    // 11.9 $/g  <- mejor
    row(4, 'mass', 5290, 400, 'g'),    // 13.225 $/g
  ]);
  assert.deepEqual(groups.map((g) => g.dimension), ['mass', 'volume']);
  const mass = groups[0].items;
  assert.deepEqual(mass.map((i) => i.id), [3, 1, 4]);
  assert.deepEqual(mass.map((i) => i.rank), [1, 2, 3]);
  assert.equal(mass[0].is_best, true);
  assert.equal(mass[1].is_best, false);
  assert.equal(mass[1].diff_vs_best_pct, 4.8);
  assert.equal(mass[0].price_per_standard, 11900);
});

test('empates comparten el primer puesto', () => {
  const groups = rankByUnitPrice([
    { id: 1, dimension: 'count', price_per_base: 100 },
    { id: 2, dimension: 'count', price_per_base: 100 },
    { id: 3, dimension: 'count', price_per_base: 150 },
  ]);
  assert.deepEqual(groups[0].items.map((i) => [i.rank, i.is_best]), [[1, true], [1, true], [3, false]]);
});
