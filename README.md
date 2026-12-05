# Comparador de Súper

Registra tus compras y compara **precio por kilo, litro o unidad** entre supermercados (D1, Ara, Éxito…).
La app se va alimentando registro a registro y te dice cuál es la mejor relación **precio–cantidad**.

| Parte | Tecnología | Despliegue |
|---|---|---|
| `frontend/` | Next.js 16 (App Router), React 19, CSS plano, mobile-first | Vercel |
| `backend/` | Node.js + Express 5, `pg`, validación con zod | Render (Web Service) |
| Base de datos | PostgreSQL 16 | Render (PostgreSQL) |

---

## 1. Modelo de datos

```
supermarkets ─┐                         ┌─ categories (parent_id → categories)
              │                         │
              ├──< price_entries >── products ──< favorites >── supermarkets (nullable)
              │        │                 │
              │        └─ invoice_item_id ─> invoice_items >── invoices ──> supermarkets   (fase futura)
              │                          │
              │                          └──< recipe_ingredients >── recipes              (fase futura)
```

**Núcleo del MVP** ([001_core.sql](backend/src/db/migrations/001_core.sql))

| Tabla | Campos clave | Notas |
|---|---|---|
| `supermarkets` | `name`, `location`, `zone`, `notes` | Único por (nombre, sede), sin importar tildes ni mayúsculas |
| `categories` | `name`, `slug`, `parent_id` | Jerarquía opcional (Despensa › Salsas de tomate) |
| `products` | `canonical_name`, `brand`, `category_id`, `barcode`, `image_url`, `nutrition_info` (JSONB), `quality_rating` (1–5) | Producto base, independiente de la tienda. Único por (nombre, marca). Foto, nutrición y calidad quedan preparados |
| `price_entries` | `product_id`, `supermarket_id`, `price`, `quantity`, `unit`, `pack_size`, `purchase_date`, `is_promo` + **`dimension`, `base_quantity`, `price_per_base`** | Cada compra o precio observado. Los tres últimos se calculan al guardar |
| `favorites` | `product_id`, `supermarket_id` (NULL = cualquier tienda), `note` | Favoritos por tienda o generales |
| vista `latest_prices` | — | Último precio de cada (producto, supermercado); es la base de todas las comparaciones |

**Preparado para el futuro** ([002_future_modules.sql](backend/src/db/migrations/002_future_modules.sql))

- `invoices` (imagen, texto OCR, `status`) y `invoice_items` (descripción cruda, producto emparejado, confianza). Al confirmar un ítem se crea un `price_entry` con `invoice_item_id`.
- `recipes` y `recipe_ingredients`. Un ingrediente apunta a un **producto** o a una **categoría**, así la lista de compras puede escoger la opción más barata de la categoría.

## 2. Cálculo de precio por unidad estándar y ranking

Toda la lógica está en [backend/src/lib/units.js](backend/src/lib/units.js) y está cubierta por tests.

| Unidad | Dimensión | Factor → unidad base | Se muestra en |
|---|---|---|---|
| `g`, `kg` | masa | 1, 1000 → **g** | $/kg y $/100 g |
| `ml`, `l` | volumen | 1, 1000 → **ml** | $/l y $/100 ml |
| `unidad` | conteo | 1 → **unidad** | $/unidad |

```
base_quantity  = quantity × pack_size × factor(unit)
price_per_base = price / base_quantity            (se guarda en BD e indexa)
$/kg o $/l     = price_per_base × 1000
$/100 g o ml   = price_per_base × 100
```

Ejemplo: leche Ara, pack de 6 × 1 l a $23.900 → 6000 ml → **$3.983/l**.

**Ranking precio–cantidad** (`rankByUnitPrice`):
1. Se toma el **último precio** de cada producto en cada tienda (`latest_prices`).
2. Se agrupa por dimensión. No se mezclan $/kg con $/l.
3. Se ordena por `price_per_base` de menor a mayor. Cada opción recibe `rank` (los empates comparten puesto), `is_best` y `diff_vs_best_pct` (cuánto más cara es que la mejor).

**Recomendaciones**: la mejor opción de cada categoría, más alertas cuando un favorito tiene una alternativa más barata por unidad en la misma categoría, con el % de ahorro.

## 3. Endpoints (`/api`)

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/health` | Health check (usado por Render) |
| GET | `/api/units` | Unidades y dimensiones soportadas |
| GET, POST | `/api/supermarkets` | Listar (con nº de productos y última compra) / crear |
| GET, PUT, DELETE | `/api/supermarkets/:id` | Ver / editar / eliminar |
| GET | `/api/supermarkets/:id/catalog?search=&category_id=` | Catálogo de la tienda: último precio, favorito, `is_best_in_category`, `cheaper_elsewhere` y la tienda más barata |
| GET, POST | `/api/categories` | Listar / crear (genera el `slug`) |
| PUT, DELETE | `/api/categories/:id` | Editar / eliminar |
| GET, POST | `/api/products?search=&category_id=` | Listar (con el mejor precio actual) / crear |
| GET | `/api/products/:id` | Detalle: ranking por tienda + historial + favoritos |
| PUT, DELETE | `/api/products/:id` | Editar / eliminar |
| GET | `/api/price-entries?product_id=&supermarket_id=&from=&to=&limit=` | Historial de precios |
| POST | `/api/price-entries` | Registrar un precio. Acepta `product_id` **o** `new_product` (reutiliza uno igual si ya existe) |
| POST | `/api/price-entries/preview` | Calcular sin guardar |
| GET, PUT, DELETE | `/api/price-entries/:id` | Ver / editar (recalcula) / eliminar |
| GET | `/api/comparisons?search=&category_id=&product_id=&supermarket_ids=1,2` | Ranking precio–cantidad agrupado por dimensión |
| GET | `/api/comparisons/recommendations?supermarket_ids=` | Mejor opción por categoría + alertas de favoritos |
| GET, POST | `/api/favorites` | Listar (con precio de referencia) / marcar (idempotente) |
| DELETE | `/api/favorites/:id` | Quitar favorito |
| GET, POST | `/api/invoices`, `/api/recipes` | Fase futura: GET lista, POST responde `501` |

Ejemplo para registrar un precio:

```bash
curl -X POST http://localhost:4000/api/price-entries -H 'Content-Type: application/json' -d '{
  "supermarket_id": 1,
  "new_product": { "canonical_name": "Salsa de tomate", "brand": "Fruco", "category_id": 1 },
  "price": 4990, "quantity": 400, "unit": "g", "pack_size": 1, "purchase_date": "2026-12-05"
}'
```

## 4. Estructura de carpetas

```
backend/
  src/
    server.js              # arranque + apagado limpio
    app.js                 # Express, CORS (admite comodín), montaje de módulos
    config/env.js
    db/
      pool.js              # pg Pool (NUMERIC → number, DATE → 'YYYY-MM-DD')
      migrate.js           # runner de migraciones SQL (tabla schema_migrations)
      seed.js              # datos de ejemplo
      migrations/*.sql
    lib/
      units.js             # ★ normalización de unidades y ranking
      http.js              # HttpError, validate(zod), errorHandler
      sql.js               # helpers WHERE / UPDATE
    modules/
      supermarkets/  categories/  products/  priceEntries/
      comparisons/   favorites/
      invoices/  recipes/  # fase futura (rutas mínimas)
  test/                    # node --test
frontend/
  app/
    page.js                # Comparar: búsqueda, filtros, ranking y recomendaciones
    registrar/             # formulario rápido con vista previa de $/kg
    supermercados/[id]/    # catálogo por tienda con alertas
    productos/[id]/        # ranking por tienda, historial, edición
    categorias/  favoritos/
  components/              # Nav, PriceItem, Ranking, CategoryChips, Status
  lib/                     # api.js (cliente), format.js, units.js (preview), useApi.js
```

## 5. Correr en local

Requisitos: Node 20+ y Docker (o un PostgreSQL propio).

```bash
# 1. Base de datos (si el puerto 5432 está ocupado: DB_PORT=5433 docker compose up -d)
docker compose up -d

# 2. Backend
cd backend
cp .env.example .env          # ajusta DATABASE_URL si cambiaste el puerto
npm install
npm run seed                  # aplica migraciones e inserta datos de ejemplo (opcional)
npm run dev                   # http://localhost:4000
npm test

# 3. Frontend (otra terminal)
cd frontend
cp .env.example .env.local    # NEXT_PUBLIC_API_URL=http://localhost:4000
npm install
npm run dev                   # http://localhost:3000
```

Para probar desde el celular en la misma red, abre `http://<IP-de-tu-PC>:3000`. Agrega ese origen a `CORS_ORIGINS` y usa la IP también en `NEXT_PUBLIC_API_URL`.

## 6. Desplegar

### Backend + base de datos en Render
1. Sube el repositorio a GitHub.
2. En Render: **New → Blueprint** y elige el repositorio. Se usa [render.yaml](render.yaml), que crea `supermarket-db` (PostgreSQL) y `supermarket-api` (Web Service, `rootDir: backend`).
3. Cuando lo pida, define `CORS_ORIGINS` con la URL de Vercel, p. ej. `https://comparador-super.vercel.app`. Para aceptar también los previews: `https://comparador-super.vercel.app,https://comparador-super-*-tu-equipo.vercel.app`.
4. Al arrancar, `npm run start:prod` aplica las migraciones pendientes. Verifica con `https://<tu-api>.onrender.com/health`.

Si lo haces a mano, sin Blueprint: crea una PostgreSQL y un Web Service con root `backend`, build `npm ci`, start `npm run start:prod` y las variables `DATABASE_URL` (Internal URL), `DATABASE_SSL=false` y `CORS_ORIGINS`. Si usas la *External* URL, pon `DATABASE_SSL=true`.

> El plan gratuito de Render duerme el servicio tras un rato de inactividad. La primera consulta puede tardar unos 30–60 s.

### Frontend en Vercel
1. **Add New → Project** e importa el repositorio.
2. **Root Directory:** `frontend`. Vercel detecta Next.js solo.
3. Variable de entorno `NEXT_PUBLIC_API_URL = https://<tu-api>.onrender.com`, sin barra final, en Production y Preview.
4. Deploy. Si después cambias la URL del API, vuelve a desplegar: las variables `NEXT_PUBLIC_*` se incrustan en el build.

## 7. Próximas fases (la base ya está lista)

- **Facturas**: subir una foto a un storage (S3/R2/Supabase). Un worker de OCR o LLM llena `invoice_items` y los empareja con `products` (por `barcode` o por nombre normalizado). El usuario revisa y confirma, y eso crea los `price_entries`.
- **Foto y nutrición**: subir la imagen en lugar de pegar una URL y rellenar `nutrition_info` (JSONB). Un ranking podría ponderar precio y `quality_rating`.
- **Recetas**: CRUD sobre `recipes`/`recipe_ingredients` y un endpoint de lista de compras que use `comparisons` para elegir la opción más barata de cada ingrediente o categoría.
- **Multiusuario**: añadir `users` y `user_id` en `price_entries` y `favorites`, con autenticación (Auth.js, Clerk o Supabase Auth).
