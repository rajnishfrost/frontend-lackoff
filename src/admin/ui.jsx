// Small building blocks shared by the admin sections.

export function Stat({ label, value }) {
  return (
    <div className="admin-stat">
      <span className="admin-stat__value">{value ?? '—'}</span>
      <span className="admin-stat__label">{label}</span>
    </div>
  );
}

export function StateMessage({ loading, error, empty, onRetry }) {
  if (loading) return <div className="admin-state">Loading…</div>;
  if (error) {
    return (
      <div className="admin-state admin-state--error">
        <p>{error.status === 403 ? 'This account is not a super admin for this app.' : error.message}</p>
        {onRetry && (
          <button className="admin-btn" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  }
  if (empty) return <div className="admin-state">{empty}</div>;
  return null;
}

export function SearchBox({ value, onChange, placeholder = 'Search by name or email' }) {
  return (
    <input
      className="admin-search"
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
    />
  );
}

