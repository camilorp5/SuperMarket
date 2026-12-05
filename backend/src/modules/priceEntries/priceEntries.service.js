import { query, withTransaction } from '../../db/pool.js';
import { HttpError, notFound } from '../../lib/http.js';
import { Where } from '../../lib/sql.js';
import { computeUnitPrice, decorateEntry } from '../../lib/units.js';
import * as products from '../products/products.service.js';

const SELECT = `
  SELECT pe.*, p.canonical_name, p.brand, s.name AS supermarket_name
  FROM price_entries pe
  JOIN products p ON p.id = pe.product_id
  JOIN supermarkets s ON s.id = pe.supermarket_id`;

export async function list({ product_id, supermarket_id, from, to, limit }) {
  const where = new Where();
  if (product_id) where.add('pe.product_id = ?', product_id);
  if (supermarket_id) where.add('pe.supermarket_id = ?', supermarket_id);
  if (from) where.add('pe.purchase_date >= ?', from);
  if (to) where.add('pe.purchase_date <= ?', to);
  where.values.push(limit);
  const { rows } = await query(
    `${SELECT} ${where} ORDER BY pe.purchase_date DESC, pe.created_at DESC LIMIT $${where.values.length}`,
    where.values,
  );
  return rows.map(decorateEntry);
}

export async function get(id) {
  const { rows } = await query(`${SELECT} WHERE pe.id = $1`, [id]);
  if (!rows[0]) throw notFound('Registro de precio');
  return decorateEntry(rows[0]);
}

/** Vista previa del cálculo sin guardar (útil para el formulario). */
export function preview({ price, quantity, unit, pack_size }) {
  return computeUnitPrice({ price, quantity, unit, packSize: pack_size });
}

/**
 * Crea un registro de precio. Acepta `product_id` o `new_product`
 * (se reutiliza si ya existe uno con el mismo nombre y marca).
 */
export async function create(data) {
  const calc = computeUnitPrice({ price: data.price, quantity: data.quantity, unit: data.unit, packSize: data.pack_size });

  const id = await withTransaction(async (client) => {
    let productId = data.product_id;
    if (!productId) {
      if (!data.new_product) throw new HttpError(400, 'Indica product_id o new_product');
      productId = (await products.findOrCreate(data.new_product, client)).id;
    }
    const { rows } = await client.query(
      `INSERT INTO price_entries
         (product_id, supermarket_id, price, quantity, unit, pack_size,
          dimension, base_quantity, price_per_base, purchase_date, is_promo, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,COALESCE($10::date, CURRENT_DATE),$11,$12)
       RETURNING id`,
      [
        productId, data.supermarket_id, data.price, data.quantity, data.unit, data.pack_size,
        calc.dimension, calc.baseQuantity, calc.pricePerBase, data.purchase_date ?? null,
        data.is_promo, data.notes ?? null,
      ],
    );
    return rows[0].id;
  });
  return get(id);
}

export async function update(id, data) {
  const current = await get(id);
  const merged = { ...current, ...data };
  const calc = computeUnitPrice({
    price: merged.price, quantity: merged.quantity, unit: merged.unit, packSize: merged.pack_size,
  });
  await query(
    `UPDATE price_entries SET
       product_id = $2, supermarket_id = $3, price = $4, quantity = $5, unit = $6, pack_size = $7,
       dimension = $8, base_quantity = $9, price_per_base = $10, purchase_date = $11,
       is_promo = $12, notes = $13
     WHERE id = $1`,
    [
      id, merged.product_id, merged.supermarket_id, merged.price, merged.quantity, merged.unit, merged.pack_size,
      calc.dimension, calc.baseQuantity, calc.pricePerBase, merged.purchase_date, merged.is_promo, merged.notes,
    ],
  );
  return get(id);
}

export async function remove(id) {
  const { rowCount } = await query('DELETE FROM price_entries WHERE id = $1', [id]);
  if (!rowCount) throw notFound('Registro de precio');
}
