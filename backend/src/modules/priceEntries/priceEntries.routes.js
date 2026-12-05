import { Router } from 'express';
import { z } from 'zod';
import { idParam, optionalText, validate } from '../../lib/http.js';
import { UNIT_CODES } from '../../lib/units.js';
import { productBody } from '../products/products.routes.js';
import * as service from './priceEntries.service.js';

const isoDate = z.iso.date();

const measure = {
  price: z.number().nonnegative().max(100_000_000),
  quantity: z.number().positive().max(1_000_000),
  unit: z.enum(UNIT_CODES),
  pack_size: z.number().int().positive().max(1000).default(1),
};

const createBody = z
  .object({
    product_id: z.number().int().positive().optional(),
    new_product: productBody.optional(),
    supermarket_id: z.number().int().positive(),
    ...measure,
    purchase_date: isoDate.optional(),
    is_promo: z.boolean().default(false),
    notes: optionalText,
  })
  .refine((b) => b.product_id || b.new_product, { message: 'Indica product_id o new_product', path: ['product_id'] });

const updateBody = z.object({
  product_id: z.number().int().positive(),
  supermarket_id: z.number().int().positive(),
  price: measure.price,
  quantity: measure.quantity,
  unit: measure.unit,
  pack_size: z.number().int().positive().max(1000),
  purchase_date: isoDate,
  is_promo: z.boolean(),
  notes: optionalText,
}).partial();

const listQuery = z.object({
  product_id: z.coerce.number().int().positive().optional(),
  supermarket_id: z.coerce.number().int().positive().optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

export const router = Router();

router.get('/', validate({ query: listQuery }), async (req, res) => res.json(await service.list(req.valid.query)));

router.post('/preview', validate({ body: z.object(measure) }), (req, res) => res.json(service.preview(req.valid.body)));

router.post('/', validate({ body: createBody }), async (req, res) =>
  res.status(201).json(await service.create(req.valid.body)),
);

router.get('/:id', validate({ params: idParam }), async (req, res) => res.json(await service.get(req.valid.params.id)));

router.put('/:id', validate({ params: idParam, body: updateBody }), async (req, res) =>
  res.json(await service.update(req.valid.params.id, req.valid.body)),
);

router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  await service.remove(req.valid.params.id);
  res.status(204).end();
});
