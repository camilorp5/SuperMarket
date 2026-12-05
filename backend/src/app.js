import cors from 'cors';
import express from 'express';
import { pool } from './db/pool.js';
import { errorHandler } from './lib/http.js';
import { DIMENSIONS, UNITS } from './lib/units.js';
import { router as categories } from './modules/categories/categories.routes.js';
import { router as comparisons } from './modules/comparisons/comparisons.routes.js';
import { router as favorites } from './modules/favorites/favorites.routes.js';
import { router as invoices } from './modules/invoices/invoices.routes.js';
import { router as priceEntries } from './modules/priceEntries/priceEntries.routes.js';
import { router as products } from './modules/products/products.routes.js';
import { router as recipes } from './modules/recipes/recipes.routes.js';
import { router as supermarkets } from './modules/supermarkets/supermarkets.routes.js';

/** Convierte "https://*.vercel.app" en una RegExp; el resto se compara literal. */
export function buildOriginMatcher(origins) {
  const matchers = origins.map((o) =>
    o.includes('*') ? new RegExp(`^${o.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^.]+')}$`) : o,
  );
  return (origin) => matchers.some((m) => (typeof m === 'string' ? m === origin : m.test(origin)));
}

export function createApp({ corsOrigins }) {
  const app = express();
  const isAllowed = buildOriginMatcher(corsOrigins);

  app.disable('x-powered-by');
  app.use(
    cors({
      // Sin Origin (curl, health checks de Render) se permite.
      origin: (origin, cb) => cb(null, !origin || isAllowed(origin)),
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  });

  app.get('/api/units', (_req, res) => res.json({ units: UNITS, dimensions: DIMENSIONS }));
  app.use('/api/supermarkets', supermarkets);
  app.use('/api/categories', categories);
  app.use('/api/products', products);
  app.use('/api/price-entries', priceEntries);
  app.use('/api/comparisons', comparisons);
  app.use('/api/favorites', favorites);
  app.use('/api/invoices', invoices);
  app.use('/api/recipes', recipes);

  app.use((_req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));
  app.use(errorHandler);
  return app;
}
