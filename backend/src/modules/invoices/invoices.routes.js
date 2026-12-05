// Módulo FUTURO: facturas.
// Flujo previsto:
//   1. POST /api/invoices (multipart) -> guarda imagen en storage (S3/R2/Supabase) y crea invoice 'uploaded'.
//   2. Worker OCR/LLM extrae líneas -> invoice_items (raw_description, price, quantity, unit) + match a products.
//   3. El usuario revisa (status 'needs_review') y confirma -> se crean price_entries con invoice_item_id.
import { Router } from 'express';
import { query } from '../../db/pool.js';

export const router = Router();

router.get('/', async (_req, res) => {
  const { rows } = await query('SELECT * FROM invoices ORDER BY created_at DESC LIMIT 100');
  res.json(rows);
});

router.post('/', (_req, res) => res.status(501).json({ error: 'Carga de facturas: disponible en una próxima fase' }));
