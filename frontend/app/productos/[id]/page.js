'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Ranking from '@/components/Ranking';
import Status from '@/components/Status';
import { api } from '@/lib/api';
import { money, packLabel, shortDate } from '@/lib/format';
import { useApi } from '@/lib/useApi';

export default function ProductDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const product = useApi(() => api.products.get(id), [id]);
  const categories = useApi(() => api.categories.list(), []);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState(null);
  const p = product.data;

  const generalFav = p?.favorites.find((f) => f.supermarket_id == null);

  async function toggleGeneralFav() {
    if (generalFav) await api.favorites.remove(generalFav.id);
    else await api.favorites.create({ product_id: p.id });
    product.reload();
  }

  async function saveEdit(e) {
    e.preventDefault();
    setError(null);
    try {
      await api.products.update(p.id, {
        canonical_name: editing.canonical_name,
        brand: editing.brand || null,
        category_id: editing.category_id ? Number(editing.category_id) : null,
        image_url: editing.image_url || null,
        quality_rating: editing.quality_rating ? Number(editing.quality_rating) : null,
      });
      setEditing(null);
      product.reload();
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeEntry(entryId) {
    if (!confirm('¿Eliminar este registro de precio?')) return;
    await api.priceEntries.remove(entryId);
    product.reload();
  }

  async function removeProduct() {
    if (!confirm('¿Eliminar el producto y todo su historial de precios?')) return;
    await api.products.remove(p.id);
    router.push('/productos');
  }

  if (!p) return <Status loading={product.loading} error={product.error} empty onRetry={product.reload} />;

  return (
    <>
      <div className="row">
        {p.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="thumb" src={p.image_url} alt="" style={{ width: 64, height: 64 }} />
        ) : (
          <div className="thumb">📦</div>
        )}
        <div className="grow">
          <h1 style={{ margin: 0 }}>{p.canonical_name}</h1>
          <div className="muted">
            {[p.brand, p.category_name].filter(Boolean).join(' · ') || 'Sin marca ni categoría'}
            {p.quality_rating ? ` · ${'★'.repeat(p.quality_rating)}` : ''}
          </div>
        </div>
        <button className={`fav ${generalFav ? 'on' : ''}`} onClick={toggleGeneralFav} aria-label="Favorito">
          {generalFav ? '★' : '☆'}
        </button>
      </div>

      <div className="row" style={{ margin: '12px 0' }}>
        <Link className="btn small primary" href="/registrar">
          + Registrar precio
        </Link>
        <button
          className="btn small"
          onClick={() =>
            setEditing({
              canonical_name: p.canonical_name,
              brand: p.brand ?? '',
              category_id: p.category_id ?? '',
              image_url: p.image_url ?? '',
              quality_rating: p.quality_rating ?? '',
            })
          }
        >
          Editar
        </button>
        <button className="btn small danger" onClick={removeProduct}>
          Eliminar
        </button>
      </div>

      {editing && (
        <form className="card" onSubmit={saveEdit}>
          <div className="field">
            <label>Nombre</label>
            <input value={editing.canonical_name} onChange={(e) => setEditing({ ...editing, canonical_name: e.target.value })} required />
          </div>
          <div className="grid2">
            <div className="field">
              <label>Marca</label>
              <input value={editing.brand} onChange={(e) => setEditing({ ...editing, brand: e.target.value })} />
            </div>
            <div className="field">
              <label>Categoría</label>
              <select value={editing.category_id} onChange={(e) => setEditing({ ...editing, category_id: e.target.value })}>
                <option value="">—</option>
                {categories.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid2">
            <div className="field">
              <label>URL de foto</label>
              <input type="url" value={editing.image_url} onChange={(e) => setEditing({ ...editing, image_url: e.target.value })} />
            </div>
            <div className="field">
              <label>Calidad percibida</label>
              <select value={editing.quality_rating} onChange={(e) => setEditing({ ...editing, quality_rating: e.target.value })}>
                <option value="">Sin calificar</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {'★'.repeat(n)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {error && <div className="alert error">{error}</div>}
          <div className="row">
            <button className="btn primary grow">Guardar</button>
            <button type="button" className="btn" onClick={() => setEditing(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      <h2>Comparación por supermercado (último precio)</h2>
      {p.ranking.length ? (
        <Ranking groups={p.ranking} show={{ product: false, store: true }} />
      ) : (
        <p className="empty">Sin precios registrados todavía.</p>
      )}

      {p.history.length > 0 && (
        <>
          <h2>Historial</h2>
          <div className="card" style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Tienda</th>
                  <th>Precio</th>
                  <th>Contenido</th>
                  <th className="right">$/{p.history[0].standard_unit}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {p.history.map((h) => (
                  <tr key={h.id}>
                    <td>{shortDate(h.purchase_date)}</td>
                    <td>{h.supermarket_name}</td>
                    <td>{money(h.price)}</td>
                    <td>{packLabel(h)}</td>
                    <td className="right strong">{money(h.price_per_standard)}</td>
                    <td>
                      <button className="btn small ghost danger" onClick={() => removeEntry(h.id)} aria-label="Eliminar registro">
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
