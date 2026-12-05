/** Estados comunes de carga / error / vacío. Devuelve null si hay datos que mostrar. */
export default function Status({ loading, error, empty, emptyText = 'Sin resultados', onRetry }) {
  if (error) {
    return (
      <div className="alert error">
        {error.message || 'No se pudo conectar con el servidor'}
        {onRetry && (
          <button className="btn small ghost" onClick={onRetry}>
            Reintentar
          </button>
        )}
      </div>
    );
  }
  if (loading && empty) return <p className="empty">Cargando…</p>;
  if (empty) return <p className="empty">{emptyText}</p>;
  return null;
}
