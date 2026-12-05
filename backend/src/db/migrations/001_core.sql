-- =====================================================================
-- 001 · Núcleo del MVP: supermercados, categorías, productos, precios, favoritos
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS unaccent;

-- Función inmutable para búsquedas sin tildes ni mayúsculas ("Salsa" = "salsá").
CREATE OR REPLACE FUNCTION normalize_text(t TEXT) RETURNS TEXT
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  AS $$ SELECT lower(public.unaccent('public.unaccent', coalesce(t, ''))) $$;

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER
  LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $$;

-- ---------------------------------------------------------------------
-- Supermercados
-- ---------------------------------------------------------------------
CREATE TABLE supermarkets (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        TEXT NOT NULL,
  location    TEXT,            -- dirección o sede (opcional)
  zone        TEXT,            -- barrio / zona (opcional)
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Misma cadena puede tener varias sedes: unicidad por (nombre, ubicación).
CREATE UNIQUE INDEX supermarkets_name_location_uq
  ON supermarkets (normalize_text(name), normalize_text(location));
CREATE TRIGGER supermarkets_updated_at BEFORE UPDATE ON supermarkets
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------
-- Categorías (jerarquía opcional vía parent_id: "Despensa" > "Salsas de tomate")
-- ---------------------------------------------------------------------
CREATE TABLE categories (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  parent_id   INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- Productos base (canónicos, independientes del supermercado)
-- ---------------------------------------------------------------------
CREATE TABLE products (
  id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  canonical_name  TEXT NOT NULL,             -- "Salsa de tomate"
  brand           TEXT,                      -- "Fruco"
  category_id     INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  barcode         TEXT,                      -- EAN/UPC, útil para facturas y escaneo futuro
  image_url       TEXT,                      -- foto del producto (fase futura: subida a storage)
  -- Campos preparados para calidad / nutrición (fase futura)
  nutrition_info  JSONB,                     -- { "per": "100g", "kcal": 120, "sugar_g": 8, ... }
  quality_rating  SMALLINT CHECK (quality_rating BETWEEN 1 AND 5),
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX products_name_brand_uq
  ON products (normalize_text(canonical_name), normalize_text(brand));
CREATE UNIQUE INDEX products_barcode_uq ON products (barcode) WHERE barcode IS NOT NULL;
CREATE INDEX products_category_idx ON products (category_id);
CREATE TRIGGER products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------
-- Registros de precio / compra (un producto, en un supermercado, en una fecha)
-- ---------------------------------------------------------------------
CREATE TABLE price_entries (
  id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id      INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  supermarket_id  INTEGER NOT NULL REFERENCES supermarkets(id) ON DELETE CASCADE,
  price           NUMERIC(12,2) NOT NULL CHECK (price >= 0),          -- precio pagado por el empaque
  quantity        NUMERIC(12,3) NOT NULL CHECK (quantity > 0),        -- contenido neto de 1 empaque
  unit            TEXT NOT NULL CHECK (unit IN ('g','kg','ml','l','unidad')),
  pack_size       INTEGER NOT NULL DEFAULT 1 CHECK (pack_size > 0),   -- p. ej. "pack x6"
  -- Valores normalizados (calculados en la API con src/lib/units.js)
  dimension       TEXT NOT NULL CHECK (dimension IN ('mass','volume','count')),
  base_quantity   NUMERIC(16,4) NOT NULL CHECK (base_quantity > 0),   -- en g, ml o unidades
  price_per_base  NUMERIC(18,8) NOT NULL,                             -- precio por g, ml o unidad
  purchase_date   DATE NOT NULL DEFAULT CURRENT_DATE,
  is_promo        BOOLEAN NOT NULL DEFAULT false,
  notes           TEXT,
  invoice_item_id INTEGER,                                            -- FK agregada en 002 (facturas)
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Para obtener rápidamente el último precio por (producto, supermercado).
CREATE INDEX price_entries_latest_idx
  ON price_entries (product_id, supermarket_id, purchase_date DESC, created_at DESC);
CREATE INDEX price_entries_supermarket_idx ON price_entries (supermarket_id);

-- ---------------------------------------------------------------------
-- Favoritos / preferidos. supermarket_id NULL = favorito general.
-- ---------------------------------------------------------------------
CREATE TABLE favorites (
  id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id      INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  supermarket_id  INTEGER REFERENCES supermarkets(id) ON DELETE CASCADE,
  note            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX favorites_product_store_uq
  ON favorites (product_id, coalesce(supermarket_id, 0));

-- Vista: último precio conocido de cada producto en cada supermercado.
CREATE VIEW latest_prices AS
SELECT DISTINCT ON (pe.product_id, pe.supermarket_id) pe.*
FROM price_entries pe
ORDER BY pe.product_id, pe.supermarket_id, pe.purchase_date DESC, pe.created_at DESC;
