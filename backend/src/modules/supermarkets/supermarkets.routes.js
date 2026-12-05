import { Router } from 'express';
import { z } from 'zod';
import { idParam, optionalText, validate } from '../../lib/http.js';
import * as service from './supermarkets.service.js';

const body = z.object({
  name: z.string().trim().min(1).max(120),
  location: optionalText,
  zone: optionalText,
  notes: optionalText,
});

const catalogQuery = z.object({
  category_id: z.coerce.number().int().positive().optional(),
  search: z.string().trim().max(100).optional(),
});

export const router = Router();

router.get('/', async (_req, res) => res.json(await service.list()));

router.post('/', validate({ body }), async (req, res) => res.status(201).json(await service.create(req.valid.body)));

router.get('/:id', validate({ params: idParam }), async (req, res) => res.json(await service.get(req.valid.params.id)));

router.put('/:id', validate({ params: idParam, body: body.partial() }), async (req, res) =>
  res.json(await service.update(req.valid.params.id, req.valid.body)),
);

router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  await service.remove(req.valid.params.id);
  res.status(204).end();
});

router.get('/:id/catalog', validate({ params: idParam, query: catalogQuery }), async (req, res) =>
  res.json(await service.catalog(req.valid.params.id, req.valid.query)),
);
