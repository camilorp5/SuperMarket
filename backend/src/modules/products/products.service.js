import { query } from '../../db/pool.js';
import { notFound } from '../../lib/http.js';
import { buildUpdate, Where } from '../../lib/sql.js';
import { decorateEntry, rankByUnitPrice } from '../../lib/units.js';

const COLUMNS = ['canonical_name', 'brand', 'category_id', 'barcode', 'image_url', 'nutrition_info', 'quality_rating', 'notes'];

/** Condición de búsqueda reutilizable (nombre, marca o categoría, sin tildes). */
export function addProductSearch(where, search) {
  return where.add(
    `(normalize_text(p.canonical_name) LIKE '%' || normalize_text(?) || '%'
      OR normalize_text(p.brand) LIKE '%' || normalize_text(?) || '%'
      OR normalize_text(c.name) LIKE '%' || normalize_text(?) || '%')`,
    search,
  );
}

export async function list({ search, category_id }) {
  const where = new Where();
  if (category_id) where.add('p.category_id = ?', category_id);
  if (search) addProductSearch(where, search);

  const { rows } = await query(
    `SELECT p.*, c.name AS category_name,
       best.price_per_base AS best_price_per_base, best.dimension AS best_dimension,
       best.supermarket_id AS best_supermarket_id, s.name AS best_supermarket_name,
       (SELECT count(*)::int FROM latest_prices lp WHERE lp.product_id = p.id) AS store_count,
       EXISTS (SELECT 1 FROM favorites f WHERE f.product_id = p.id) AS is_favorite
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN LATERAL (
       SELECT lp.price_per_base, lp.dimension, lp.supermarket_id FROM latest_prices lp
       WHERE lp.product_id = p.id ORDER BY lp.price_per_base LIMIT 1
     ) best ON true
     LEFT JOIN supermarkets s ON s.id = best.supermarket_id
     ${where}
     ORDER BY p.canonical_name, p.brand NULLS FIRST
     LIMIT 200`,
    where.values,
  );
  return rows.map((r) => ({
    ...r,
    best_price_per_standard: r.best_dimension
      ? decorateEntry({ dimension: r.best_dimension, price_per_base: r.best_price_per_base }).price_per_standard
      : null,
    best_standard_unit: r.best_dimension ? decorateEntry({ dimension: r.best_dimension, price_per_base: 0 }).standard_unit : null,
  }));
}

export async function get(id) {
  const { rows } = await query(
    `SELECT p.*, c.name AS category_name FROM products p
     LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = $1`,
    [id],
  );
  if (!rows[0]) throw notFound('Producto');
  return rows[0];
}

/** Detalle: producto + ranking de supermercados (último precio) + historial + favoritos. */
export async function detail(id) {
  const product = await get(id);
  const [latest, history, favorites] = await Promise.all([
    query(
      `SELECT lp.*, s.name AS supermarket_name, s.location AS supermarket_location
       FROM latest_prices lp JOIN supermarkets s ON s.id = lp.supermarket_id
       WHERE lp.product_id = $1`,
      [id],
    ),
    query(
      `SELECT pe.*, s.name AS supermarket_name FROM price_entries pe
       JOIN supermarkets s ON s.id = pe.supermarket_id
       WHERE pe.product_id = $1 ORDER BY pe.purchase_date DESC, pe.created_at DESC LIMIT 50`,
      [id],
    ),
    query('SELECT * FROM favorites WHERE product_id = $1', [id]),
  ]);
  return {
    ...product,
    ranking: rankByUnitPrice(latest.rows),
    history: history.rows.map(decorateEntry),
    favorites: favorites.rows,
  };
}

export async function create(data, db = { query }) {
  const values = COLUMNS.map((c) => data[c] ?? null);
  const { rows } = await db.query(
    `INSERT INTO products (${COLUMNS.join(', ')})
     VALUES (${COLUMNS.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    values,
  );
  return rows[0];
}

/** Busca un producto por nombre+marca (sin tildes/mayúsculas) o lo crea. */
export async function findOrCreate(data, db = { query }) {
  const { rows } = await db.query(
    `SELECT * FROM products
     WHERE normalize_text(canonical_name) = normalize_text($1) AND normalize_text(brand) = normalize_text($2)`,
    [data.canonical_name, data.brand ?? null],
  );
  return rows[0] ?? create(data, db);
}

export async function update(id, data) {
  const { sets, values } = buildUpdate(data, COLUMNS, 2);
  if (!sets) return get(id);
  const { rows } = await query(`UPDATE products SET ${sets} WHERE id = $1 RETURNING *`, [id, ...values]);
  if (!rows[0]) throw notFound('Producto');
  return rows[0];
}

export async function remove(id) {
  const { rowCount } = await query('DELETE FROM products WHERE id = $1', [id]);
  if (!rowCount) throw notFound('Producto');
}
