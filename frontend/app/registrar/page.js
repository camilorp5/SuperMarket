'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Status from '@/components/Status';
import { api } from '@/lib/api';
import { money, productLabel, today } from '@/lib/format';
import { previewUnitPrice, UNIT_OPTIONS } from '@/lib/units';
import { useApi } from '@/lib/useApi';

const LAST_STORE_KEY = 'super:last-store';

const emptyForm = () => ({
  product_id: '',
  new_name: '',
  new_brand: '',
  new_category_id: '',
  price: '',
  quantity: '',
  unit: 'g',
  pack_size: '1',
  purchase_date: today(),
  is_promo: false,
  notes: '',
});

export default function RegisterPage() {
  const stores = useApi(() => api.supermarkets.list(), []);
  const products = useApi(() => api.products.list(), []);
  const categories = useApi(() => api.categories.list(), []);

  const [storeId, setStoreId] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [isNew, setIsNew] = useState(false);
  const [filter, setFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  // Recordar el último supermercado: normalmente se registran varias compras seguidas en la misma tienda.
  useEffect(() => {
    const saved = localStorage.getItem(LAST_STORE_KEY);
    if (saved) setStoreId(saved);
  }, []);
  useEffect(() => {
    if (storeId) localStorage.setItem(LAST_STORE_KEY, storeId);
  }, [storeId]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const preview = useMemo(
    () =>
      previewUnitPrice({
        price: parseFloat(form.price),
        quantity: parseFloat(String(form.quantity).replace(',', '.')),
        unit: form.unit,
        packSize: parseInt(form.pack_size, 10) || 1,
      }),
    [form.price, form.quantity, form.unit, form.pack_size],
  );

  const filteredProducts = useMemo(() => {
    const all = products.data ?? [];
    const f = filter.trim().toLowerCase();
    if (!f) return all;
    const norm = (s) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    return all.filter((p) => norm(`${p.canonical_name} ${p.brand} ${p.category_name}`).includes(norm(f)));
  }, [products.data, filter]);

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    if (!storeId) return setMsg({ type: 'error', text: 'Elige el supermercado' });
    if (!isNew && !form.product_id) return setMsg({ type: 'error', text: 'Elige un producto o crea uno nuevo' });
    if (isNew && !form.new_name.trim()) return setMsg({ type: 'error', text: 'Escribe el nombre del producto' });
    if (!preview) return setMsg({ type: 'error', text: 'Revisa precio y cantidad' });

    setSaving(true);
    try {
      const entry = await api.priceEntries.create({
        supermarket_id: Number(storeId),
        ...(isNew
          ? {
              new_product: {
                canonical_name: form.new_name.trim(),
                brand: form.new_brand.trim() || null,
                category_id: form.new_category_id ? Number(form.new_category_id) : null,
              },
            }
          : { product_id: Number(form.product_id) }),
        price: parseFloat(form.price),
        quantity: parseFloat(String(form.quantity).replace(',', '.')),
        unit: form.unit,
        pack_size: parseInt(form.pack_size, 10) || 1,
        purchase_date: form.purchase_date,
        is_promo: form.is_promo,
        notes: form.notes || null,
      });
      setMsg({
        type: 'ok',
        text: `Guardado: ${entry.canonical_name} a ${money(entry.price_per_standard)}/${entry.standard_unit}`,
        productId: entry.product_id,
      });
      setForm({ ...emptyForm(), purchase_date: form.purchase_date, unit: form.unit });
      setIsNew(false);
      setFilter('');
      if (isNew) products.reload();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  if (stores.data && !stores.data.length) {
    return (
      <>
        <h1>Registrar compra</h1>
        <div className="empty">
          <p>Primero crea al menos un supermercado.</p>
          <Link className="btn primary" href="/supermercados">
            Crear supermercado
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <h1>Registrar compra</h1>
      <Status error={stores.error || products.error} onRetry={() => { stores.reload(); products.reload(); }} />
      {msg && (
        <div className={`alert ${msg.type}`}>
          {msg.text}
          {msg.productId && (
            <>
              {' · '}
              <Link href={`/productos/${msg.productId}`} style={{ textDecoration: 'underline' }}>
                ver comparación
              </Link>
            </>
          )}
        </div>
      )}

      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="store">Supermercado</label>
          <select id="store" value={storeId} onChange={(e) => setStoreId(e.target.value)} required>
            <option value="">Elige…</option>
            {stores.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.location ? ` — ${s.location}` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <div className="row between">
            <label>Producto</label>
            <button type="button" className="btn small ghost" onClick={() => setIsNew((v) => !v)}>
              {isNew ? 'Elegir existente' : '+ Producto nuevo'}
            </button>
          </div>
          {isNew ? (
            <div className="card">
              <div className="field">
                <input placeholder="Nombre (ej. Salsa de tomate)" value={form.new_name} onChange={set('new_name')} />
              </div>
              <div className="grid2">
                <input placeholder="Marca (opcional)" value={form.new_brand} onChange={set('new_brand')} />
                <select value={form.new_category_id} onChange={set('new_category_id')} aria-label="Categoría">
                  <option value="">Categoría…</option>
                  {categories.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <>
              <input
                type="search"
                placeholder="Filtrar productos…"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                style={{ marginBottom: 6 }}
              />
              <select value={form.product_id} onChange={set('product_id')} size={Math.min(6, Math.max(3, filteredProducts.length + 1))}>
                <option value="">— Elige un producto —</option>
                {filteredProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {productLabel(p)}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        <div className="grid2">
          <div className="field">
            <label htmlFor="price">Precio pagado ($)</label>
            <input id="price" inputMode="decimal" type="number" min="0" step="any" value={form.price} onChange={set('price')} required />
          </div>
          <div className="field">
            <label htmlFor="date">Fecha</label>
            <input id="date" type="date" value={form.purchase_date} onChange={set('purchase_date')} required />
          </div>
        </div>

        <div className="grid3">
          <div className="field">
            <label htmlFor="qty">Contenido neto</label>
            <input id="qty" inputMode="decimal" placeholder="400" value={form.quantity} onChange={set('quantity')} required />
          </div>
          <div className="field">
            <label htmlFor="unit">Unidad</label>
            <select id="unit" value={form.unit} onChange={set('unit')}>
              {UNIT_OPTIONS.map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="pack">Pack ×</label>
            <input id="pack" type="number" inputMode="numeric" min="1" step="1" value={form.pack_size} onChange={set('pack_size')} />
          </div>
        </div>

        {preview && (
          <div className="preview">
            = {money(preview.price_per_standard)} / {preview.standard_unit}
            {preview.price_per_small != null && (
              <span className="small"> · {money(preview.price_per_small)} / {preview.small_label}</span>
            )}
          </div>
        )}

        <div className="field">
          <label className="check">
            <input type="checkbox" checked={form.is_promo} onChange={set('is_promo')} /> Precio en promoción
          </label>
        </div>
        <div className="field">
          <input placeholder="Notas (opcional)" value={form.notes} onChange={set('notes')} />
        </div>

        <button className="btn primary block" disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar precio'}
        </button>
      </form>
    </>
  );
}
