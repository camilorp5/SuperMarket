import { z } from 'zod';

// Mensajes de validación en español.
z.config(z.locales.es());

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const notFound = (what = 'Recurso') => new HttpError(404, `${what} no encontrado`);

/** Valida body/query/params con zod y deja el resultado en req.valid. */
export function validate(schemas) {
  return (req, _res, next) => {
    req.valid = {};
    for (const key of ['params', 'query', 'body']) {
      if (!schemas[key]) continue;
      const result = schemas[key].safeParse(req[key] ?? {});
      if (!result.success) {
        throw new HttpError(400, 'Datos inválidos', z.flattenError(result.error).fieldErrors);
      }
      req.valid[key] = result.data;
    }
    next();
  };
}

export const idParam = z.object({ id: z.coerce.number().int().positive() });

/** Texto opcional: "" se guarda como null. */
export const optionalText = z
  .string()
  .trim()
  .max(500)
  .nullish()
  .transform((v) => (v ? v : null));

/** Traduce errores de PostgreSQL a respuestas HTTP comprensibles. */
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  if (err?.code === '23505') return res.status(409).json({ error: 'Ya existe un registro igual' });
  if (err?.code === '23503') return res.status(409).json({ error: 'Referencia inválida o registro en uso' });
  if (err?.code === '23514') return res.status(400).json({ error: 'Valor fuera de rango' });
  if (err instanceof RangeError) return res.status(400).json({ error: err.message });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido' });
  console.error(err);
  return res.status(500).json({ error: 'Error interno del servidor' });
}
