'use client';

import Link from 'next/link';
import Status from '@/components/Status';
import { api } from '@/lib/api';
import { money, packLabel } from '@/lib/format';
import { useApi } from '@/lib/useApi';

export default function FavoritesPage() {
  const favs = useApi(() => api.favorites.list(), []);

  async function remove(id) {
    await api.favorites.remove(id);
    favs.reload();
  }

  return (
    <>
      <h1>Favoritos</h1>
      <p className="small muted">
        Marca con ☆ desde el catálogo de una tienda (favorito en esa tienda) o desde el detalle de un producto (favorito
        general).
      </p>
      <Status loading={favs.loading} error={favs.error} empty={!favs.data?.length} emptyText="Aún no tienes favoritos." onRetry={favs.reload} />

      {favs.data?.map((f) => (
        <div key={f.id} className="card row">
          <Link href={`/productos/${f.product_id}`} className="grow">
            <div className="strong ellipsis">
              {f.canonical_name}
              {f.brand && <span className="muted"> · {f.brand}</span>}
            </div>
            <div className="small muted">
              {f.supermarket_name ? `🏪 ${f.supermarket_name}` : 'Cualquier tienda'}
              {f.price != null && ` · ${money(f.price)} · ${packLabel(f)}`}
            </div>
          </Link>
          {f.price_per_standard != null && (
            <div className="right strong">
              {money(f.price_per_standard)}
              <span className="small muted">/{f.standard_unit}</span>
            </div>
          )}
          <button className="fav on" onClick={() => remove(f.id)} aria-label="Quitar de favoritos">
            ★
          </button>
        </div>
      ))}
    </>
  );
}
