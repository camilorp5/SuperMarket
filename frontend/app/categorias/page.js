'use client';

import { useState } from 'react';
import Status from '@/components/Status';
import { api } from '@/lib/api';
import { useApi } from '@/lib/useApi';

export default function CategoriesPage() {
  const categories = useApi(() => api.categories.list(), []);
  const [name, setName] = useState('');
  const [error, setError] = useState(null);

  async function run(action) {
    setError(null);
    try {
      await action();
      categories.reload();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1>Categorías</h1>
      <form
        className="card row"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api.categories.create({ name });
            setName('');
          });
        }}
      >
        <input className="grow" placeholder="Nueva categoría (ej. Salsas de tomate)" value={name} onChange={(e) => setName(e.target.value)} required />
        <button className="btn primary">Agregar</button>
      </form>
      {error && <div className="alert error">{error}</div>}

      <Status loading={categories.loading} error={categories.error} empty={!categories.data?.length} emptyText="Sin categorías." onRetry={categories.reload} />

      {categories.data?.map((c) => (
        <div key={c.id} className="card row">
          <div className="grow">
            <div className="strong">{c.name}</div>
            <div className="small muted">{c.product_count} productos</div>
          </div>
          <button
            className="btn small"
            onClick={() => {
              const newName = prompt('Nuevo nombre', c.name);
              if (newName && newName !== c.name) run(() => api.categories.update(c.id, { name: newName }));
            }}
          >
            ✏️
          </button>
          <button
            className="btn small danger"
            onClick={() => confirm(`¿Eliminar "${c.name}"? Los productos quedarán sin categoría.`) && run(() => api.categories.remove(c.id))}
          >
            🗑
          </button>
        </div>
      ))}
    </>
  );
}
