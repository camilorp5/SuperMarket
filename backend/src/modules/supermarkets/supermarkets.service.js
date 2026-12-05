import { query } from '../../db/pool.js';
import { notFound } from '../../lib/http.js';
import { buildUpdate, Where } from '../../lib/sql.js';
import { decorateEntry } from '../../lib/units.js';

const COLUMNS = ['name', 'location', 'zone', 'notes'];

export async function list() {
  const { rows } = await query(`
    SELECT s.*,
      (SELECT count(DISTINCT product_id)::int FROM price_entries pe WHERE pe.supermarket_id = s.id) AS product_count,
      (SELECT max(purchase_date) FROM price_entries pe WHERE pe.supermarket_id = s.id) AS last_purchase_date
    FROM supermarkets s
    ORDER BY s.name, s.location NULLS FIRST`);
  return rows;
}

export async function get(id) {
  const { rows } = await query('SELECT * FROM supermarkets WHERE id = $1', [id]);
  if (!rows[0]) throw notFound('Supermercado');
  return rows[0];
}

export async function create(data) {
  const { rows } = await query(
    `INSERT INTO supermarkets (name, location, zone, notes) VALUES ($1, $2, $3, $4) RETURNING *`,
    [data.name, data.location, data.zone, data.notes],
  );
  return rows[0];
}

export async function update(id, data) {
  const { sets, values } = buildUpdate(data, COLUMNS, 2);
  if (!sets) return get(id);
  const { rows } = await query(`UPDATE supermarkets SET ${sets} WHERE id = $1 RETURNING *`, [id, ...values]);
  if (!rows[0]) throw notFound('Supermercado');
  return rows[0];
}

export async function remove(id) {
  const { rowCount } = await query('DELETE FROM supermarkets WHERE id = $1', [id]);
  if (!rowCount) throw notFound('Supermercado');
}

/**
 * Catálogo de un supermercado: último precio de cada producto en esa tienda,
 * si es favorito, la mejor alternativa en otra tienda y si es la mejor opción
 * precio–cantidad de su categoría dentro de esta tienda.
 */
export async function catalog(supermarketId, { category_id, search }) {
  await get(supermarketId);
  const where = new Where().add('lp.supermarket_id = ?', supermarketId);
  if (category_id) where.add('p.category_id = ?', category_id);
  if (search) {
    where.add(
      `(normalize_text(p.canonical_name) LIKE '%' || normalize_text(?) || '%'
        OR normalize_text(p.brand) LIKE '%' || normalize_text(?) || '%'
        OR normalize_text(c.name) LIKE '%' || normalize_text(?) || '%')`,
      search,
    );
  }

  const { rows } = await query(
    `SELECT
       lp.id AS price_entry_id, lp.product_id, lp.supermarket_id, lp.price, lp.quantity, lp.unit,
       lp.pack_size, lp.dimension, lp.base_quantity, lp.price_per_base, lp.purchase_date, lp.is_promo,
       p.canonical_name, p.brand, p.image_url, p.category_id, c.name AS category_name,
       EXISTS (SELECT 1 FROM favorites f WHERE f.product_id = p.id
               AND (f.supermarket_id = lp.supermarket_id OR f.supermarket_id IS NULL)) AS is_favorite,
       other.price_per_base AS best_other_price_per_base,
       other.supermarket_id AS best_other_supermarket_id,
       os.name AS best_other_supermarket_name
     FROM latest_prices lp
     JOIN products p ON p.id = lp.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN LATERAL (
       SELECT o.price_per_base, o.supermarket_id FROM latest_prices o
       WHERE o.product_id = lp.product_id AND o.supermarket_id <> lp.supermarket_id AND o.dimension = lp.dimension
       ORDER BY o.price_per_base LIMIT 1
     ) other ON true
     LEFT JOIN supermarkets os ON os.id = other.supermarket_id
     ${where}
     ORDER BY c.name NULLS LAST, p.canonical_name, p.brand`,
    where.values,
  );

  // Mejor opción por (categoría, dimensión) dentro de esta tienda.
  const bestInGroup = new Map();
  for (const r of rows) {
    const key = `${r.category_id ?? 'none'}:${r.dimension}`;
    bestInGroup.set(key, Math.min(bestInGroup.get(key) ?? Infinity, r.price_per_base));
  }

  return rows.map((r) => ({
    ...decorateEntry(r),
    is_best_in_category: r.price_per_base === bestInGroup.get(`${r.category_id ?? 'none'}:${r.dimension}`),
    cheaper_elsewhere: r.best_other_price_per_base != null && r.best_other_price_per_base < r.price_per_base,
    best_other_price_per_standard:
      r.best_other_price_per_base != null ? decorateEntry({ dimension: r.dimension, price_per_base: r.best_other_price_per_base }).price_per_standard : null,
  }));
}
