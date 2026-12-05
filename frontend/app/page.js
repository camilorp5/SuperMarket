'use client';

import { useState } from 'react';
import Link from 'next/link';
import CategoryChips from '@/components/CategoryChips';
import PriceItem from '@/components/PriceItem';
import Ranking from '@/components/Ranking';
import Status from '@/components/Status';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { useApi, useDebounced } from '@/lib/useApi';

export default function ComparePage() {
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState(null);
  const [storeIds, setStoreIds] = useState([]);
  const q = useDebounced(search.trim());
  const filtering = Boolean(q || categoryId);

  const categories = useApi(() => api.categories.list(), []);
  const stores = useApi(() => api.supermarkets.list(), []);
  const result = useApi(
    () =>
      filtering
        ? api.comparisons.compare({ search: q, category_id: categoryId, supermarket_ids: storeIds })
        : api.comparisons.recommendations({ supermarket_ids: storeIds }),
    [q, categoryId, storeIds.join(','), filtering],
  );

  const toggleStore = (id) => setStoreIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  return (
    <>
      <div className="search">
        <input
          type="search"
          placeholder="Buscar: salsa de tomate, leche, arroz…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          enterKeyHint="search"
          aria-label="Buscar productos"
        />
      </div>

      <CategoryChips categories={categories.data} value={categoryId} onChange={setCategoryId} />

      {stores.data?.length > 1 && (
        <div className="chips" aria-label="Filtrar supermercados">
          {stores.data.map((s) => (
            <button key={s.id} className={`chip ${storeIds.includes(s.id) ? 'on' : ''}`} onClick={() => toggleStore(s.id)}>
              🏪 {s.name}
              {s.location ? ` (${s.location})` : ''}
            </button>
          ))}
        </div>
      )}

      {filtering ? (
        <>
          <Status
            loading={result.loading}
            error={result.error}
            empty={!result.data?.groups?.length}
            emptyText="No hay precios registrados que coincidan."
            onRetry={result.reload}
          />
          {result.data?.groups && !result.error && <Ranking groups={result.data.groups} />}
        </>
      ) : (
        <Recommendations data={result.data} loading={result.loading} error={result.error} onRetry={result.reload} />
      )}
    </>
  );
}

function Recommendations({ data, loading, error, onRetry }) {
  const best = data?.best_by_category ?? [];
  const alerts = data?.favorite_alerts ?? [];
  if (!loading && !error && !best.length) {
    return (
      <div className="empty">
        <p>Aún no hay precios registrados.</p>
        <Link className="btn primary" href="/registrar">
          + Registrar la primera compra
        </Link>
      </div>
    );
  }
  return (
    <>
      <Status loading={loading} error={error} empty={!best.length} onRetry={onRetry} />
      {alerts.length > 0 && (
        <>
          <h2>Tus favoritos tienen mejores opciones</h2>
          {alerts.map((a) => (
            <div key={`${a.favorite.price_entry_id}-${a.better.price_entry_id}`} className="card">
              <div className="small">
                <strong>{a.favorite.canonical_name}</strong>
                {a.favorite.brand ? ` ${a.favorite.brand}` : ''} en {a.favorite.supermarket_name}:{' '}
                {money(a.favorite.price_per_standard)}/{a.favorite.standard_unit}
              </div>
              <div className="small">
                → <strong>{a.better.canonical_name}{a.better.brand ? ` ${a.better.brand}` : ''}</strong> en{' '}
                {a.better.supermarket_name}: {money(a.better.price_per_standard)}/{a.better.standard_unit}{' '}
                <span className="badge good">ahorras {a.savings_pct}%</span>
              </div>
            </div>
          ))}
        </>
      )}
      {best.length > 0 && <h2>Mejor precio–cantidad por categoría</h2>}
      {best.map((row) => (
        <PriceItem key={`${row.category_id}-${row.dimension}`} row={row} highlight>
          <span className="badge good">{row.category_name ?? 'Sin categoría'}</span>
          <span className="badge">{row.options_count} opciones comparadas</span>
        </PriceItem>
      ))}
    </>
  );
}
