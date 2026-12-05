import { query } from '../../db/pool.js';
import { Where } from '../../lib/sql.js';
import { decorateEntry, rankByUnitPrice } from '../../lib/units.js';
import { addProductSearch } from '../products/products.service.js';

const BASE = `
  SELECT lp.id AS price_entry_id, lp.product_id, lp.supermarket_id, lp.price, lp.quantity, lp.unit,
         lp.pack_size, lp.dimension, lp.base_quantity, lp.price_per_base, lp.purchase_date, lp.is_promo,
         p.canonical_name, p.brand, p.image_url, p.category_id, p.quality_rating, c.name AS category_name,
         s.name AS supermarket_name, s.location AS supermarket_location,
         EXISTS (SELECT 1 FROM favorites f WHERE f.product_id = lp.product_id
                 AND (f.supermarket_id = lp.supermarket_id OR f.supermarket_id IS NULL)) AS is_favorite
  FROM latest_prices lp
  JOIN products p ON p.id = lp.product_id
  JOIN supermarkets s ON s.id = lp.supermarket_id
  LEFT JOIN categories c ON c.id = p.category_id`;

/**
 * Compara opciones (producto × supermarket, último precio) y las ordena por
 * precio por unidad estándar. Filtros: búsqueda libre, categoría, producto y
 * lista de supermercados.
 */
export async function compare({ search, category_id, product_id, supermarket_ids }) {
  const where = new Where();
  if (product_id) where.add('lp.product_id = ?', product_id);
  if (category_id) where.add('p.category_id = ?', category_id);
  if (supermarket_ids?.length) where.add('lp.supermarket_id = ANY(?::int[])', supermarket_ids);
  if (search) addProductSearch(where, search);

  const { rows } = await query(`${BASE} ${where} LIMIT 500`, where.values);
  return { total: rows.length, groups: rankByUnitPrice(rows) };
}

/**
 * Recomendaciones:
 *  - best_by_category: la mejor opción precio–cantidad de cada categoría (por dimensión).
 *  - favorite_alerts: favoritos para los que existe una opción más barata por unidad
 *    en la misma categoría (otro producto u otra tienda).
 */
export async function recommendations({ supermarket_ids }) {
  const where = new Where();
  if (supermarket_ids?.length) where.add('lp.supermarket_id = ANY(?::int[])', supermarket_ids);
  const { rows } = await query(`${BASE} ${where}`, where.values);

  const byGroup = new Map();
  for (const r of rows) {
    const key = `${r.category_id ?? 'none'}:${r.dimension}`;
    if (!byGroup.has(key)) byGroup.set(key, []);
    byGroup.get(key).push(r);
  }

  const bestByCategory = [];
  const favoriteAlerts = [];
  for (const items of byGroup.values()) {
    const sorted = [...items].sort((a, b) => a.price_per_base - b.price_per_base);
    const best = sorted[0];
    bestByCategory.push({ ...decorateEntry(best), options_count: sorted.length });
    for (const fav of sorted.filter((r) => r.is_favorite && r.price_per_base > best.price_per_base)) {
      favoriteAlerts.push({
        favorite: decorateEntry(fav),
        better: decorateEntry(best),
        savings_pct: Math.round(((fav.price_per_base - best.price_per_base) / fav.price_per_base) * 1000) / 10,
      });
    }
  }

  bestByCategory.sort((a, b) => (a.category_name ?? '~').localeCompare(b.category_name ?? '~', 'es'));
  favoriteAlerts.sort((a, b) => b.savings_pct - a.savings_pct);
  return { best_by_category: bestByCategory, favorite_alerts: favoriteAlerts };
}
