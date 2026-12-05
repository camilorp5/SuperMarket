// Vista previa local (instantánea, sin red) del precio por unidad estándar.
// La fuente de verdad es backend/src/lib/units.js: si cambias la lógica allá, refléjala aquí.
export const UNIT_OPTIONS = [
  { value: 'g', label: 'g' },
  { value: 'kg', label: 'kg' },
  { value: 'ml', label: 'ml' },
  { value: 'l', label: 'l' },
  { value: 'unidad', label: 'unidad(es)' },
];

const UNITS = {
  g: ['mass', 1], kg: ['mass', 1000], ml: ['volume', 1], l: ['volume', 1000], unidad: ['count', 1],
};
const STANDARD = {
  mass: { unit: 'kg', factor: 1000, small: '100 g' },
  volume: { unit: 'l', factor: 1000, small: '100 ml' },
  count: { unit: 'unidad', factor: 1, small: null },
};

export function previewUnitPrice({ price, quantity, unit, packSize = 1 }) {
  const u = UNITS[unit];
  if (!u || !(price >= 0) || !(quantity > 0) || !(packSize > 0)) return null;
  const [dimension, factor] = u;
  const perBase = price / (quantity * packSize * factor);
  const s = STANDARD[dimension];
  return {
    price_per_standard: perBase * s.factor,
    standard_unit: s.unit,
    price_per_small: s.small ? perBase * 100 : null,
    small_label: s.small,
  };
}
