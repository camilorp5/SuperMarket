'use client';

/** Filtro horizontal de categorías (scroll lateral en el celular). */
export default function CategoryChips({ categories, value, onChange }) {
  if (!categories?.length) return null;
  return (
    <div className="chips" role="tablist">
      <button className={`chip ${!value ? 'on' : ''}`} onClick={() => onChange(null)}>
        Todas
      </button>
      {categories.map((c) => (
        <button key={c.id} className={`chip ${value === c.id ? 'on' : ''}`} onClick={() => onChange(value === c.id ? null : c.id)}>
          {c.name}
        </button>
      ))}
    </div>
  );
}
