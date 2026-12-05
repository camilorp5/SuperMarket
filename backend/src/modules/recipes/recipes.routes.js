// Módulo FUTURO: recetas / platos.
// Idea: cada ingrediente apunta a un producto o a una categoría; la lista de compras
// se arma eligiendo, por ingrediente, la mejor opción precio–cantidad (ver comparisons.service).
import { Router } from 'express';
import { query } from '../../db/pool.js';

export const router = Router();

router.get('/', async (_req, res) => {
  const { rows } = await query(`
    SELECT r.*, COALESCE(json_agg(ri ORDER BY ri.id) FILTER (WHERE ri.id IS NOT NULL), '[]') AS ingredients
    FROM recipes r LEFT JOIN recipe_ingredients ri ON ri.recipe_id = r.id
    GROUP BY r.id ORDER BY r.name`);
  res.json(rows);
});

router.post('/', (_req, res) => res.status(501).json({ error: 'Recetas: disponible en una próxima fase' }));
