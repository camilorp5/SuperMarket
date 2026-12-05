'use client';

import { useState } from 'react';
import Link from 'next/link';
import CategoryChips from '@/components/CategoryChips';
import Status from '@/components/Status';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { useApi, useDebounced } from '@/lib/useApi';

const blank = { canonical_name: '', brand: '', category_id: '', image_url: '' };

export default function ProductsPage() {
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState(null);
  const q = useDebounced(search.trim());

  const categories = useApi(() => api.categories.list(), []);
  const products = useApi(() => api.products.list({ search: q, category_id: categoryId }), [q, categoryId]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function create(e) {
    e.preventDefault();
    setError(null);
    try {
      await api.products.create({
        canonical_name: form.canonical_name,
        brand: form.brand || null,
        category_id: form.category_id ? Number(form.category_id) : null,
        image_url: form.image_url || null,
      });
      setForm(blank);
      setShowForm(false);
      products.reload();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <div className="row between">
        <h1>Productos</h1>
        <div className="row">
          <Link className="btn small" href="/categorias">
            Categorías
          </Link>
          <button className="btn small primary" onClick={() => setShowForm((v) => !v)}>
            {showForm ? 'Cerrar' : '+ Nuevo'}
          </button>
        </div>
      </div>

      {showForm && (
        <form className="card" onSubmit={create}>
          <div className="field">
            <input placeholder="Nombre canónico (ej. Salsa de tomate)" value={form.canonical_name} onChange={set('canonical_name')} required />
          </div>
          <div className="grid2">
            <div className="field">
              <input placeholder="Marca" value={form.brand} onChange={set('brand')} />
            </div>
            <div className="field">
              <select value={form.category_id} onChange={set('category_id')} aria-label="Categoría">
                <option value="">Categoría…</option>
                {categories.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <input type="url" placeholder="URL de foto (opcional)" value={form.image_url} onChange={set('image_url')} />
          </div>
          {error && <div className="alert error">{error}</div>}
          <button className="btn primary block">Crear producto</button>
        </form>
      )}

      <div className="search">
        <input type="search" placeholder="Buscar producto, marca o categoría…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <CategoryChips categories={categories.data} value={categoryId} onChange={setCategoryId} />

      <Status loading={products.loading} error={products.error} empty={!products.data?.length} emptyText="No hay productos." onRetry={products.reload} />

      {products.data?.map((p) => (
        <Link key={p.id} href={`/productos/${p.id}`} className="card row" style={{ display: 'flex' }}>
          {p.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="thumb" src={p.image_url} alt="" />
          ) : (
            <div className="thumb">📦</div>
          )}
          <div className="grow">
            <div className="strong ellipsis">
              {p.is_favorite && <span style={{ color: 'var(--fav)' }}>★ </span>}
              {p.canonical_name}
              {p.brand && <span className="muted"> · {p.brand}</span>}
            </div>
            <div className="small muted">
              {p.category_name ?? 'Sin categoría'} · {p.store_count} {p.store_count === 1 ? 'tienda' : 'tiendas'}
            </div>
          </div>
          {p.best_price_per_standard != null && (
            <div className="right">
              <div className="strong">
                {money(p.best_price_per_standard)}
                <span className="small muted">/{p.best_standard_unit}</span>
              </div>
              <div className="small muted">{p.best_supermarket_name}</div>
            </div>
          )}
        </Link>
      ))}
    </>
  );
}
