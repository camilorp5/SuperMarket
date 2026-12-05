// Datos de ejemplo para probar la app en local: `npm run seed` (idempotente a nivel de catálogo).
import { pool } from './pool.js';
import { migrate } from './migrate.js';
import * as categories from '../modules/categories/categories.service.js';
import * as priceEntries from '../modules/priceEntries/priceEntries.service.js';
import * as products from '../modules/products/products.service.js';

async function upsertSupermarket(name, zone) {
  const { rows } = await pool.query(
    `INSERT INTO supermarkets (name, zone) VALUES ($1, $2)
     ON CONFLICT (normalize_text(name), normalize_text(location)) DO UPDATE SET zone = EXCLUDED.zone
     RETURNING id`,
    [name, zone],
  );
  return rows[0].id;
}

async function upsertCategory(name) {
  const { rows } = await pool.query('SELECT id FROM categories WHERE slug = $1', [categories.slugify(name)]);
  return rows[0]?.id ?? (await categories.create({ name })).id;
}

async function main() {
  await migrate();
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM price_entries');
  if (rows[0].n > 0) {
    console.log('Ya hay registros de precio; no se insertan datos de ejemplo.');
    return;
  }

  const d1 = await upsertSupermarket('D1', 'Centro');
  const ara = await upsertSupermarket('Ara', 'Centro');
  const exito = await upsertSupermarket('Éxito', 'Norte');

  const salsas = await upsertCategory('Salsas de tomate');
  const lacteos = await upsertCategory('Lácteos');
  const granos = await upsertCategory('Granos');
  const aseo = await upsertCategory('Aseo');

  const p = async (canonical_name, brand, category_id) =>
    (await products.findOrCreate({ canonical_name, brand, category_id })).id;

  const fruco = await p('Salsa de tomate', 'Fruco', salsas);
  const sanJorge = await p('Salsa de tomate', 'San Jorge', salsas);
  const leche = await p('Leche entera', 'Alpina', lacteos);
  const arroz = await p('Arroz blanco', 'Diana', granos);
  const papel = await p('Papel higiénico doble hoja', 'Familia', aseo);

  const today = new Date().toISOString().slice(0, 10);
  const entries = [
    [fruco, d1, 4990, 400, 'g', 1],
    [fruco, exito, 11900, 1, 'kg', 1],
    [fruco, ara, 5290, 400, 'g', 1],
    [sanJorge, d1, 3990, 380, 'g', 1],
    [sanJorge, ara, 6490, 600, 'g', 1],
    [leche, d1, 4350, 1100, 'ml', 1],
    [leche, ara, 23900, 1, 'l', 6],
    [leche, exito, 4800, 1, 'l', 1],
    [arroz, d1, 4590, 1, 'kg', 1],
    [arroz, exito, 21900, 5, 'kg', 1],
    [papel, ara, 15900, 12, 'unidad', 1],
    [papel, exito, 9900, 4, 'unidad', 2],
  ];
  for (const [product_id, supermarket_id, price, quantity, unit, pack_size] of entries) {
    await priceEntries.create({
      product_id, supermarket_id, price, quantity, unit, pack_size, purchase_date: today, is_promo: false,
    });
  }
  await pool.query('INSERT INTO favorites (product_id, supermarket_id) VALUES ($1, $2)', [fruco, d1]);
  console.log(`✔ Datos de ejemplo insertados (${entries.length} registros de precio)`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
