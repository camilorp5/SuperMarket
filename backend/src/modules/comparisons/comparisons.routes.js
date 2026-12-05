import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../lib/http.js';
import * as service from './comparisons.service.js';

// "1,3,4" -> [1, 3, 4]; vacío -> sin filtro
const idList = z
  .string()
  .regex(/^(\d+(,\d+)*)?$/)
  .transform((s) => (s ? s.split(',').map(Number) : undefined))
  .optional();

const compareQuery = z.object({
  search: z.string().trim().max(100).optional(),
  category_id: z.coerce.number().int().positive().optional(),
  product_id: z.coerce.number().int().positive().optional(),
  supermarket_ids: idList,
});

export const router = Router();

/** GET /api/comparisons?search=salsa de tomate&supermarket_ids=1,2 */
router.get('/', validate({ query: compareQuery }), async (req, res) => res.json(await service.compare(req.valid.query)));

/** GET /api/comparisons/recommendations?supermarket_ids=1 */
router.get('/recommendations', validate({ query: z.object({ supermarket_ids: idList }) }), async (req, res) =>
  res.json(await service.recommendations(req.valid.query)),
);
