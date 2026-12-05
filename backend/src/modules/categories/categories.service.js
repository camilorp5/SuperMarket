import { query } from '../../db/pool.js';
import { notFound } from '../../lib/http.js';

export function slugify(text) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function list() {
  const { rows } = await query(`
    SELECT c.*, (SELECT count(*)::int FROM products p WHERE p.category_id = c.id) AS product_count
    FROM categories c ORDER BY c.name`);
  return rows;
}

export async function get(id) {
  const { rows } = await query('SELECT * FROM categories WHERE id = $1', [id]);
  if (!rows[0]) throw notFound('Categoría');
  return rows[0];
}

export async function create({ name, parent_id }) {
  const { rows } = await query(
    'INSERT INTO categories (name, slug, parent_id) VALUES ($1, $2, $3) RETURNING *',
    [name, slugify(name), parent_id ?? null],
  );
  return rows[0];
}

export async function update(id, { name, parent_id }) {
  const current = await get(id);
  const newName = name ?? current.name;
  const { rows } = await query(
    'UPDATE categories SET name = $2, slug = $3, parent_id = $4 WHERE id = $1 RETURNING *',
    [id, newName, slugify(newName), parent_id === undefined ? current.parent_id : parent_id],
  );
  return rows[0];
}

export async function remove(id) {
  const { rowCount } = await query('DELETE FROM categories WHERE id = $1', [id]);
  if (!rowCount) throw notFound('Categoría');
}
