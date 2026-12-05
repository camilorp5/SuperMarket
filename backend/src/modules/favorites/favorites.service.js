import { query } from '../../db/pool.js';
import { notFound } from '../../lib/http.js';
import { decorateEntry } from '../../lib/units.js';

export async function list() {
  const { rows } = await query(`
    SELECT f.*, p.canonical_name, p.brand, p.image_url, c.name AS category_name,
           s.name AS supermarket_name,
           lp.price, lp.quantity, lp.unit, lp.pack_size, lp.dimension, lp.price_per_base, lp.purchase_date
    FROM favorites f
    JOIN products p ON p.id = f.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN supermarkets s ON s.id = f.supermarket_id
    -- Precio de referencia: el de la tienda marcada o, si es favorito general, el más barato.
    LEFT JOIN LATERAL (
      SELECT * FROM latest_prices x
      WHERE x.product_id = f.product_id AND (f.supermarket_id IS NULL OR x.supermarket_id = f.supermarket_id)
      ORDER BY x.price_per_base LIMIT 1
    ) lp ON true
    ORDER BY p.canonical_name, s.name NULLS FIRST`);
  return rows.map((r) => (r.dimension ? decorateEntry(r) : r));
}

/** Idempotente: si ya existe el favorito, lo devuelve. */
export async function create({ product_id, supermarket_id, note }) {
  const { rows } = await query(
    `INSERT INTO favorites (product_id, supermarket_id, note) VALUES ($1, $2, $3)
     ON CONFLICT (product_id, coalesce(supermarket_id, 0)) DO UPDATE SET note = COALESCE(EXCLUDED.note, favorites.note)
     RETURNING *`,
    [product_id, supermarket_id ?? null, note ?? null],
  );
  return rows[0];
}

export async function remove(id) {
  const { rowCount } = await query('DELETE FROM favorites WHERE id = $1', [id]);
  if (!rowCount) throw notFound('Favorito');
}
