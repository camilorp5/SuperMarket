import { Router } from 'express';
import { z } from 'zod';
import { idParam, optionalText, validate } from '../../lib/http.js';
import * as service from './favorites.service.js';

const body = z.object({
  product_id: z.number().int().positive(),
  supermarket_id: z.number().int().positive().nullish(), // null = favorito en cualquier tienda
  note: optionalText,
});

export const router = Router();

router.get('/', async (_req, res) => res.json(await service.list()));

router.post('/', validate({ body }), async (req, res) => res.status(201).json(await service.create(req.valid.body)));

router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  await service.remove(req.valid.params.id);
  res.status(204).end();
});
