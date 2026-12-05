import { DIMENSION_LABEL } from '@/lib/format';
import PriceItem from './PriceItem';

/** Muestra los grupos devueltos por el API (rankByUnitPrice), uno por dimensión. */
export default function Ranking({ groups, show }) {
  return groups.map((g) => (
    <section key={g.dimension}>
      {groups.length > 1 && (
        <h2>
          {DIMENSION_LABEL[g.dimension]} (precio por {g.standard_unit})
        </h2>
      )}
      {g.items.map((row) => (
        <PriceItem key={row.price_entry_id ?? row.id} row={row} rank={row.rank} highlight={row.is_best} show={show}>
          {(row.is_best || row.diff_vs_best_pct > 0 || row.is_favorite || row.is_promo) && (
            <div>
              {row.is_best && <span className="badge good">Mejor precio–cantidad</span>}
              {!row.is_best && row.diff_vs_best_pct > 0 && (
                <span className="badge warn">+{row.diff_vs_best_pct}% vs. mejor</span>
              )}
              {row.is_favorite && <span className="badge">★ Favorito</span>}
              {row.is_promo && <span className="badge">Promo</span>}
            </div>
          )}
        </PriceItem>
      ))}
    </section>
  ));
}
