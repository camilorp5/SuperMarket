// =====================================================================
// Normalización de unidades y ranking precio–cantidad.
// Toda comparación se hace en la "unidad base" de cada dimensión:
//   masa -> g, volumen -> ml, conteo -> unidad
// y se presenta en la "unidad estándar" (kg, l, unidad) y por 100 g / 100 ml.
// =====================================================================

export const UNITS = Object.freeze({
  g: { dimension: 'mass', factor: 1 },
  kg: { dimension: 'mass', factor: 1000 },
  ml: { dimension: 'volume', factor: 1 },
  l: { dimension: 'volume', factor: 1000 },
  unidad: { dimension: 'count', factor: 1 },
});

export const UNIT_CODES = Object.freeze(Object.keys(UNITS));

export const DIMENSIONS = Object.freeze({
  mass: { baseUnit: 'g', standardUnit: 'kg', standardFactor: 1000, smallLabel: '100 g' },
  volume: { baseUnit: 'ml', standardUnit: 'l', standardFactor: 1000, smallLabel: '100 ml' },
  count: { baseUnit: 'unidad', standardUnit: 'unidad', standardFactor: 1, smallLabel: null },
});

const SMALL_FACTOR = 100;

/**
 * Calcula cantidades y precios normalizados de un registro de compra.
 * @param {{price:number, quantity:number, unit:string, packSize?:number}} input
 */
export function computeUnitPrice({ price, quantity, unit, packSize = 1 }) {
  const u = UNITS[unit];
  if (!u) throw new RangeError(`Unidad no soportada: ${unit}`);
  if (!(price >= 0)) throw new RangeError('El precio debe ser >= 0');
  if (!(quantity > 0)) throw new RangeError('La cantidad debe ser > 0');
  if (!(Number.isInteger(packSize) && packSize > 0)) throw new RangeError('pack_size debe ser entero > 0');

  const baseQuantity = quantity * packSize * u.factor;
  const pricePerBase = price / baseQuantity;
  return { dimension: u.dimension, baseQuantity, pricePerBase, ...standardPrices(u.dimension, pricePerBase) };
}

/** Precio por unidad estándar (kg/l/unidad) y por 100 g/ml a partir del precio por unidad base. */
export function standardPrices(dimension, pricePerBase) {
  const d = DIMENSIONS[dimension];
  return {
    baseUnit: d.baseUnit,
    standardUnit: d.standardUnit,
    pricePerStandard: round(pricePerBase * d.standardFactor, 2),
    smallLabel: d.smallLabel,
    pricePerSmall: d.smallLabel ? round(pricePerBase * SMALL_FACTOR, 2) : null,
  };
}

/** Añade al registro de BD los campos de precio estándar legibles para el cliente. */
export function decorateEntry(row) {
  const s = standardPrices(row.dimension, row.price_per_base);
  return {
    ...row,
    standard_unit: s.standardUnit,
    price_per_standard: s.pricePerStandard,
    small_label: s.smallLabel,
    price_per_small: s.pricePerSmall,
  };
}

/**
 * Ranking precio–cantidad. Sólo se comparan opciones de la misma dimensión
 * (no tiene sentido comparar $/kg con $/litro). Devuelve grupos ordenados de
 * más barato a más caro por unidad base, con:
 *   rank, is_best, diff_vs_best_pct (cuánto más caro que el mejor, en %).
 * @param {Array<{dimension:string, price_per_base:number}>} rows
 */
export function rankByUnitPrice(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.dimension)) groups.set(row.dimension, []);
    groups.get(row.dimension).push(row);
  }

  const order = ['mass', 'volume', 'count'];
  return [...groups.entries()]
    .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
    .map(([dimension, items]) => {
      const sorted = [...items].sort((a, b) => a.price_per_base - b.price_per_base);
      const best = sorted[0].price_per_base;
      let rank = 0;
      let prev = null;
      const ranked = sorted.map((row, i) => {
        if (row.price_per_base !== prev) rank = i + 1; // empates comparten puesto
        prev = row.price_per_base;
        return {
          ...decorateEntry(row),
          rank,
          is_best: row.price_per_base === best,
          diff_vs_best_pct: best > 0 ? round(((row.price_per_base - best) / best) * 100, 1) : 0,
        };
      });
      const d = DIMENSIONS[dimension];
      return { dimension, standard_unit: d.standardUnit, small_label: d.smallLabel, items: ranked };
    });
}

function round(n, decimals) {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}
