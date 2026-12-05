const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const copFine = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 2 });
const num = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 });

/** Precio en pesos; con decimales sólo si el valor es pequeño (p. ej. $/100 g muy baratos). */
export const money = (n) => (n == null ? '—' : Math.abs(n) < 100 ? copFine.format(n) : cop.format(n));

/** "400 g", "6 × 1 l" */
export function packLabel({ quantity, unit, pack_size }) {
  const q = `${num.format(quantity)} ${unit === 'unidad' ? (quantity === 1 ? 'unidad' : 'unidades') : unit}`;
  return pack_size > 1 ? `${pack_size} × ${q}` : q;
}

export const productLabel = (p) => (p.brand ? `${p.canonical_name} · ${p.brand}` : p.canonical_name);

export const DIMENSION_LABEL = { mass: 'Por peso', volume: 'Por volumen', count: 'Por unidad' };

export const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export function shortDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: '2-digit' });
}
