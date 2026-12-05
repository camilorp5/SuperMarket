import { Router } from 'express';
import { z } from 'zod';
import { HttpError, idParam, validate } from '../../lib/http.js';
import * as service from './categories.service.js';

const body = z.object({
  name: z.string().trim().min(1).max(80),
  parent_id: z.number().int().positive().nullish(),
});

export const router = Router();

router.get('/', async (_req, res) => res.json(await service.list()));

router.post('/', validate({ body }), async (req, res) => res.status(201).json(await service.create(req.valid.body)));

router.get('/:id', validate({ params: idParam }), async (req, res) => res.json(await service.get(req.valid.params.id)));

router.put('/:id', validate({ params: idParam, body: body.partial() }), async (req, res) => {
  if (req.valid.body.parent_id === req.valid.params.id) throw new HttpError(400, 'Una categoría no puede ser su propio padre');
  res.json(await service.update(req.valid.params.id, req.valid.body));
});

router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  await service.remove(req.valid.params.id);
  res.status(204).end();
});
