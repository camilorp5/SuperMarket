-- =====================================================================
-- 002 · Estructuras preparadas para fases futuras (sin lógica aún)
--   - Facturas: subir/fotografiar factura y extraer ítems
--   - Recetas / platos: ingredientes -> lista de compras
-- =====================================================================

-- ---------------------------------------------------------------------
-- Facturas
-- ---------------------------------------------------------------------
CREATE TABLE invoices (
  id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  supermarket_id  INTEGER REFERENCES supermarkets(id) ON DELETE SET NULL,
  purchase_date   DATE,
  total           NUMERIC(12,2),
  image_url       TEXT,                      -- foto/PDF de la factura en storage
  raw_text        TEXT,                      -- texto OCR crudo
  status          TEXT NOT NULL DEFAULT 'uploaded'
                  CHECK (status IN ('uploaded','processing','needs_review','done','failed')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE invoice_items (
  id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  invoice_id      INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  raw_description TEXT NOT NULL,             -- "SALSA TOM FRUCO 400G"
  product_id      INTEGER REFERENCES products(id) ON DELETE SET NULL,  -- emparejado (manual o automático)
  price           NUMERIC(12,2),
  quantity        NUMERIC(12,3),
  unit            TEXT CHECK (unit IN ('g','kg','ml','l','unidad')),
  match_confidence NUMERIC(4,3),            -- 0..1 para el emparejamiento automático
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX invoice_items_invoice_idx ON invoice_items (invoice_id);

-- Un ítem de factura confirmado se convierte en un price_entry.
ALTER TABLE price_entries
  ADD CONSTRAINT price_entries_invoice_item_fk
  FOREIGN KEY (invoice_item_id) REFERENCES invoice_items(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------------
-- Recetas / platos
-- ---------------------------------------------------------------------
CREATE TABLE recipes (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT,
  servings    SMALLINT CHECK (servings > 0),
  image_url   TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Un ingrediente puede apuntar a un producto concreto o, más genérico, a una categoría
-- ("cualquier salsa de tomate"), para que la lista de compras elija la mejor opción.
CREATE TABLE recipe_ingredients (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  recipe_id   INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  product_id  INTEGER REFERENCES products(id) ON DELETE SET NULL,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  label       TEXT NOT NULL,                 -- "2 tazas de arroz"
  quantity    NUMERIC(12,3),
  unit        TEXT CHECK (unit IN ('g','kg','ml','l','unidad')),
  CHECK (product_id IS NOT NULL OR category_id IS NOT NULL OR label IS NOT NULL)
);
CREATE INDEX recipe_ingredients_recipe_idx ON recipe_ingredients (recipe_id);
