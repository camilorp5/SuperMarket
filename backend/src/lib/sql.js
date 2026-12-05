/** Construye "SET a = $1, b = $2" sólo con los campos presentes (para PATCH/PUT parciales). */
export function buildUpdate(data, allowed, startIndex = 1) {
  const sets = [];
  const values = [];
  for (const col of allowed) {
    if (data[col] === undefined) continue;
    values.push(data[col]);
    sets.push(`${col} = $${startIndex + values.length - 1}`);
  }
  return { sets: sets.join(', '), values };
}

/** Pequeño acumulador de condiciones WHERE con parámetros posicionales. */
export class Where {
  constructor() {
    this.parts = [];
    this.values = [];
  }
  add(sqlWithPlaceholder, value) {
    this.values.push(value);
    this.parts.push(sqlWithPlaceholder.replaceAll('?', `$${this.values.length}`));
    return this;
  }
  raw(sql) {
    this.parts.push(sql);
    return this;
  }
  toString() {
    return this.parts.length ? `WHERE ${this.parts.join(' AND ')}` : '';
  }
}
