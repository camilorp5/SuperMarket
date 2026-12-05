'use client';

import { useState } from 'react';
import Link from 'next/link';
import Status from '@/components/Status';
import { api } from '@/lib/api';
import { shortDate } from '@/lib/format';
import { useApi } from '@/lib/useApi';

const blank = { name: '', location: '', zone: '' };

export default function SupermarketsPage() {
  const stores = useApi(() => api.supermarkets.list(), []);
  const [form, setForm] = useState(blank);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState(null);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setError(null);
    try {
      if (editingId) await api.supermarkets.update(editingId, form);
      else await api.supermarkets.create(form);
      setForm(blank);
      setEditingId(null);
      stores.reload();
    } catch (err) {
      setError(err.message);
    }
  }

  function edit(s) {
    setEditingId(s.id);
    setForm({ name: s.name, location: s.location ?? '', zone: s.zone ?? '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function remove(s) {
    if (!confirm(`¿Eliminar "${s.name}" y todos sus precios registrados?`)) return;
    try {
      await api.supermarkets.remove(s.id);
      stores.reload();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1>Supermercados</h1>

      <form className="card" onSubmit={save}>
        <div className="field">
          <input placeholder="Nombre (D1, Ara, Éxito…)" value={form.name} onChange={set('name')} required />
        </div>
        <div className="grid2">
          <div className="field">
            <input placeholder="Sede / dirección (opcional)" value={form.location} onChange={set('location')} />
          </div>
          <div className="field">
            <input placeholder="Zona / barrio (opcional)" value={form.zone} onChange={set('zone')} />
          </div>
        </div>
        {error && <div className="alert error">{error}</div>}
        <div className="row">
          <button className="btn primary grow">{editingId ? 'Guardar cambios' : '+ Agregar supermercado'}</button>
          {editingId && (
            <button type="button" className="btn" onClick={() => { setEditingId(null); setForm(blank); }}>
              Cancelar
            </button>
          )}
        </div>
      </form>

      <Status loading={stores.loading} error={stores.error} empty={!stores.data?.length} emptyText="Aún no hay supermercados." onRetry={stores.reload} />

      {stores.data?.map((s) => (
        <div key={s.id} className="card row">
          <Link href={`/supermercados/${s.id}`} className="grow">
            <div className="strong">🏪 {s.name}</div>
            <div className="small muted">
              {[s.location, s.zone].filter(Boolean).join(' · ') || 'Sin ubicación'}
              {' · '}
              {s.product_count} productos
              {s.last_purchase_date ? ` · última compra ${shortDate(s.last_purchase_date)}` : ''}
            </div>
          </Link>
          <button className="btn small" onClick={() => edit(s)} aria-label="Editar">
            ✏️
          </button>
          <button className="btn small danger" onClick={() => remove(s)} aria-label="Eliminar">
            🗑
          </button>
        </div>
      ))}
    </>
  );
}
