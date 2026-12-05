import Link from 'next/link';
import { money, packLabel, shortDate } from '@/lib/format';

/**
 * Una opción (producto en un supermercado) con su precio normalizado.
 * `show` controla qué se muestra según el contexto (ranking, catálogo, producto).
 */
export default function PriceItem({ row, rank, highlight, show = { product: true, store: true }, children }) {
  return (
    <div className={`card item ${highlight ? 'best' : ''}`}>
      <div className="row">
        {rank != null && <div className="rank">{rank}</div>}
        {row.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="thumb" src={row.image_url} alt="" />
        ) : null}
        <div className="grow">
          {show.product && (
            <Link href={`/productos/${row.product_id}`} className="strong ellipsis" style={{ display: 'block' }}>
              {row.canonical_name}
              {row.brand ? <span className="muted"> · {row.brand}</span> : null}
            </Link>
          )}
          {show.store && <div className={show.product ? 'small muted' : 'strong'}>{row.supermarket_name}</div>}
          <div className="small muted">
            {money(row.price)} · {packLabel(row)} · {shortDate(row.purchase_date)}
          </div>
        </div>
        <div className="right">
          <div className="unit-price">
            {money(row.price_per_standard)}
            <span className="small muted">/{row.standard_unit}</span>
          </div>
          {row.price_per_small != null && (
            <div className="small muted">
              {money(row.price_per_small)}/{row.small_label}
            </div>
          )}
        </div>
      </div>
      {children && <div style={{ marginTop: 8 }}>{children}</div>}
    </div>
  );
}
