'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import CategoryChips from '@/components/CategoryChips';
import PriceItem from '@/components/PriceItem';
import Status from '@/components/Status';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { useApi, useDebounced } from '@/lib/useApi';

/** Catálogo de una tienda: lo que hay registrado aquí, con alertas si es más barato en otra. */
export default function StoreCatalogPage() {
  const { id } = useParams();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState(null);
  const [onlyFavs, setOnlyFavs] = useState(false);
  const q = useDebounced(search.trim());

  const store = useApi(() => api.supermarkets.get(id), [id]);
  const categories = useApi(() => api.categories.list(), []);
  const catalog = useApi(() => api.supermarkets.catalog(id, { search: q, category_id: categoryId }), [id, q, categoryId]);

  const rows = (catalog.data ?? []).filter((r) => !onlyFavs || r.is_favorite);

  // Agrupar por categoría para recorrer el catálogo como en los pasillos.
  const byCategory = rows.reduce((acc, r) => {
    const key = r.category_name ?? 'Sin categoría';
    (acc[key] ??= []).push(r);
    return acc;
  }, {});

  async function toggleFavorite(row) {
    if (row.is_favorite) {
      const favs = await api.favorites.list();
      const fav = favs.find((f) => f.product_id === row.product_id && f.supermarket_id === Number(id));
      if (fav) await api.favorites.remove(fav.id);
      else alert('Este producto está marcado como favorito general; quítalo desde Favoritos.');
    } else {
      await api.favorites.create({ product_id: row.product_id, supermarket_id: Number(id) });
    }
    catalog.reload();
  }

  return (
    <>
      <h1>
        🏪 {store.data?.name ?? '…'}
        {store.data?.location && <span className="muted small"> · {store.data.location}</span>}
      </h1>

      <div className="search">
        <input type="search" placeholder="Buscar en esta tienda…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <CategoryChips categories={categories.data} value={categoryId} onChange={setCategoryId} />
      <div className="chips">
        <button className={`chip ${onlyFavs ? 'on' : ''}`} onClick={() => setOnlyFavs((v) => !v)}>
          ★ Sólo favoritos
        </button>
      </div>

      <Status
        loading={catalog.loading}
        error={store.error || catalog.error}
        empty={!rows.length}
        emptyText="No hay precios registrados en esta tienda con esos filtros."
        onRetry={catalog.reload}
      />

      {Object.entries(byCategory).map(([cat, items]) => (
        <section key={cat}>
          <h2>{cat}</h2>
          {items.map((r) => (
            <PriceItem key={r.price_entry_id} row={r} highlight={r.is_best_in_category && items.length > 1} show={{ product: true, store: false }}>
              <div className="row between">
                <div>
                  {r.is_best_in_category && items.length > 1 && <span className="badge good">Mejor opción aquí</span>}
                  {r.cheaper_elsewhere ? (
                    <span className="badge warn">
                      Más barato en {r.best_other_supermarket_name}: {money(r.best_other_price_per_standard)}/{r.standard_unit}
                    </span>
                  ) : r.best_other_supermarket_name ? (
                    <span className="badge good">Más barato que en otras tiendas</span>
                  ) : null}
                  {r.is_promo && <span className="badge">Promo</span>}
                </div>
                <button className={`fav ${r.is_favorite ? 'on' : ''}`} onClick={() => toggleFavorite(r)} aria-label="Favorito">
                  {r.is_favorite ? '★' : '☆'}
                </button>
              </div>
            </PriceItem>
          ))}
        </section>
      ))}
    </>
  );
}
