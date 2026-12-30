import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '../api';
import { SearchBox, StateMessage } from '../ui';
import { formatDateTime, timeAgo } from '../format';

// Every share in Storage: what was shared, by whom, with whom, since when -
// yours included - and taking access away. Revoked shares stay listed (under
// "Revoked") as the record of who had access, and can be restored.

const STATUS_TABS = [
  { key: 'active', label: 'Active' },
  { key: 'revoked', label: 'Revoked' },
  { key: 'paused', label: 'In trash' },
  { key: 'all', label: 'All' },
];

const KIND = {
  folder: 'Folder',
  file: 'File',
  'system-folder': 'Server folder',
  'system-file': 'Server file',
};

const STATUS_LABEL = {
  active: 'Active',
  expired: 'Expired',
  revoked: 'Revoked',
  paused: 'In trash',
  inactive: 'Off',
};

function useDebounced(value, ms) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function StorageShares() {
  const [status, setStatus] = useState('active');
  const [by, setBy] = useState('all');
  const [type, setType] = useState('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const search = useDebounced(q, 300);

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null); // share id being changed

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ status, by, type, q: search, page: String(page) });
      setData(await adminFetch('storage', `/admin/shares?${params}`));
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [status, by, type, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  // A new filter starts from page 1.
  const filter = (set) => (value) => {
    set(value);
    setPage(1);
  };

  const act = async (share, path, body, question) => {
    if (question && !window.confirm(question)) return;
    setBusy(share._id);
    try {
      await adminFetch('storage', `/admin/shares/${share._id}/${path}`, { method: 'POST', body });
      await load();
    } catch (e) {
      window.alert(e.message);
    } finally {
      setBusy(null);
    }
  };

  const revoke = (s) =>
    act(
      s,
      'revoke',
      undefined,
      `Take away access to "${s.itemName}"?\n\n${
        s.shareType === 'public' ? 'The public link will stop working.' : `${s.sharedWith.length} ${s.sharedWith.length === 1 ? 'person' : 'people'} will lose access.`
      } You can restore it later from Revoked.`
    );
  const restore = (s) => act(s, 'restore', undefined, `Give access to "${s.itemName}" back to everyone on this share?`);
  const removeUser = (s, email) => act(s, 'remove-user', { email }, `Remove ${email} from "${s.itemName}"?`);

  const counts = data?.counts || {};
  const rows = data?.shares || [];
  const from = data ? (data.page - 1) * data.pageSize + 1 : 0;
  const to = data ? from + rows.length - 1 : 0;

  return (
    <>
      <p className="admin-intro admin-muted">
        Everything shared in Storage, by everyone, you included. Revoking stops access straight away; the share stays listed under Revoked so you
        keep a record, and you can restore it.
      </p>

      <div className="admin-toolbar">
        <div className="admin-segmented" role="tablist" aria-label="Status">
          {STATUS_TABS.map((t) => (
            <button key={t.key} role="tab" aria-selected={status === t.key} className={status === t.key ? 'is-on' : ''} onClick={() => filter(setStatus)(t.key)}>
              {t.label}
              {counts[t.key] != null && <span className="admin-shares__n"> {counts[t.key]}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="admin-toolbar">
        <SearchBox value={q} onChange={filter(setQ)} placeholder="Search item, folder path or email" />
        <select className="admin-select" value={by} onChange={(e) => filter(setBy)(e.target.value)} aria-label="Shared by">
          <option value="all">Shared by: everyone</option>
          <option value="me">Shared by me{counts.mine != null ? ` (${counts.mine})` : ''}</option>
          {(data?.sharers || [])
            .filter((s) => s.email !== data?.me?.email?.toLowerCase())
            .map((s) => (
              <option key={s.email} value={s.email}>
                {s.name ? `${s.name} · ${s.email}` : s.email} ({s.count})
              </option>
            ))}
        </select>
        <select className="admin-select" value={type} onChange={(e) => filter(setType)(e.target.value)} aria-label="Type">
          <option value="all">Folders and files</option>
          <option value="folder">Folders only</option>
          <option value="file">Files only</option>
        </select>
        {data && data.total > 0 && (
          <span className="admin-count">
            {from}–{to} of {data.total}
          </span>
        )}
      </div>

      <StateMessage
        loading={loading && !data}
        error={error}
        onRetry={load}
        empty={data && !rows.length && (search || by !== 'all' || type !== 'all' ? 'No shares match these filters.' : 'Nothing here.')}
      />

      {rows.length > 0 && (
        <div className={`admin-table-wrap ${loading ? 'admin-shares--loading' : ''}`}>
          <table className="admin-table admin-shares">
            <thead>
              <tr>
                <th>Shared item</th>
                <th>Shared by</th>
                <th>Shared with</th>
                <th>Shared on</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s._id}>
                  <td className="admin-shares__item">
                    <strong>{s.itemName}</strong>
                    <span className="admin-muted admin-small">
                      {KIND[s.itemType] || s.itemType}
                      {s.itemPath && <> · {s.itemPath}</>}
                    </span>
                  </td>
                  <td>
                    <strong>{s.sharedBy.name || '—'}</strong>
                    {s.mine && <span className="admin-badge">You</span>}
                    <span className="admin-muted admin-small admin-block">{s.sharedBy.email}</span>
                  </td>
                  <td className="admin-shares__with">
                    {s.shareType === 'public' ? (
                      <span className="admin-chip">Anyone with the link</span>
                    ) : s.sharedWith.length ? (
                      <div className="admin-chips">
                        {s.sharedWith.map((w) => (
                          <span key={w.email} className="admin-chip admin-chip--soft admin-shares__person">
                            {w.email}
                            <span className="admin-muted"> · {w.accessType === 'download' ? 'can download' : 'view'}</span>
                            {s.status === 'active' && (
                              <button
                                className="admin-shares__x"
                                disabled={busy === s._id}
                                onClick={() => removeUser(s, w.email)}
                                title={`Remove ${w.email}`}
                                aria-label={`Remove ${w.email} from ${s.itemName}`}
                              >
                                ×
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="admin-muted">nobody</span>
                    )}
                  </td>
                  <td>
                    {formatDateTime(s.createdAt)}
                    <span className="admin-muted admin-small admin-block">{timeAgo(s.createdAt)}</span>
                  </td>
                  <td>
                    <span className={`admin-shares__status admin-shares__status--${s.status}`}>{STATUS_LABEL[s.status] || s.status}</span>
                    {s.revokedAt && (
                      <span className="admin-muted admin-small admin-block">
                        {s.revokedByEmail ? `by ${s.revokedByEmail}, ` : ''}
                        {timeAgo(s.revokedAt)}
                      </span>
                    )}
                  </td>
                  <td className="admin-shares__actions">
                    {s.status === 'active' || s.status === 'expired' ? (
                      <button className="admin-btn admin-btn--danger admin-btn--sm" disabled={busy === s._id} onClick={() => revoke(s)}>
                        Revoke
                      </button>
                    ) : s.status === 'revoked' ? (
                      <button className="admin-btn admin-btn--ghost admin-btn--sm" disabled={busy === s._id} onClick={() => restore(s)}>
                        Restore
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.pages > 1 && (
        <div className="admin-pager">
          <button className="admin-btn admin-btn--ghost admin-btn--sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
            ← Previous
          </button>
          <span className="admin-muted">
            Page {data.page} of {data.pages}
          </span>
          <button className="admin-btn admin-btn--ghost admin-btn--sm" disabled={page >= data.pages || loading} onClick={() => setPage((p) => p + 1)}>
            Next →
          </button>
        </div>
      )}
    </>
  );
}
