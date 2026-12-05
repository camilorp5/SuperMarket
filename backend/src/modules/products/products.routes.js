import { Router } from 'express';
import { z } from 'zod';
import { idParam, optionalText, validate } from '../../lib/http.js';
import * as service from './products.service.js';

export const productBody = z.object({
  canonical_name: z.string().trim().min(1).max(160),
  brand: optionalText,
  category_id: z.number().int().positive().nullish(),
  barcode: optionalText,
  image_url: z.url().nullish().or(z.literal('').transform(() => null)),
  // Preparado para fases futuras (nutrición / calidad percibida)
  nutrition_info: z.record(z.string(), z.unknown()).nullish(),
  quality_rating: z.number().int().min(1).max(5).nullish(),
  notes: optionalText,
});

const listQuery = z.object({
  search: z.string().trim().max(100).optional(),
  category_id: z.coerce.number().int().positive().optional(),
});

export const router = Router();

router.get('/', validate({ query: listQuery }), async (req, res) => res.json(await service.list(req.valid.query)));

router.post('/', validate({ body: productBody }), async (req, res) =>
  res.status(201).json(await service.create(req.valid.body)),
);

router.get('/:id', validate({ params: idParam }), async (req, res) => res.json(await service.detail(req.valid.params.id)));

router.put('/:id', validate({ params: idParam, body: productBody.partial() }), async (req, res) =>
  res.json(await service.update(req.valid.params.id, req.valid.body)),
);

router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  await service.remove(req.valid.params.id);
  res.status(204).end();
});
