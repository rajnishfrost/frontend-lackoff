import { useEffect, useState } from 'react';
import useAdminData from '../useAdminData';
import { adminFetch } from '../api';
import { StateMessage } from '../ui';
import { formatDate } from '../format';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../config/access';
import FolderBrowser from '../storage/FolderBrowser';

// Every app uses the same Lackoff account, so an account's page is where its
// app data lives too: habits, family tree, and Storage settings (role, space,
// folder) that used to sit in separate per-app user lists.

const sameEmail = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();

const formatSize = (bytes) => {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${Math.round((bytes / 1024 ** i) * 10) / 10} ${units[i]}`;
};

function Facts({ rows }) {
  return (
    <dl className="admin-dl">
      {rows.map(([k, v]) => [<dt key={`${k}-t`}>{k}</dt>, <dd key={`${k}-d`}>{v}</dd>])}
    </dl>
  );
}

function AppCard({ title, icon, children }) {
  return (
    <section className="admin-card account-app">
      <h4 className="admin-card__title account-app__title">
        <img src={icon} alt="" /> {title}
      </h4>
      {children}
    </section>
  );
}

function HabitsCard({ user }) {
  const { data, error, loading, reload } = useAdminData('myhabits', '/admin/users');
  const row = data?.find?.((u) => sameEmail(u.email, user.email));
  return (
    <AppCard title="My Habits" icon="/apps/myhabits.svg">
      {!data ? (
        <StateMessage loading={loading} error={error} onRetry={reload} />
      ) : row ? (
        <Facts
          rows={[
            ['Habits', `${row.habits} (${row.activeHabits} active)`],
            ['Notes', row.notes],
            ['Last habit added', formatDate(row.lastHabitAdded)],
            ['Started using', formatDate(row.createdAt)],
          ]}
        />
      ) : (
        <p className="admin-muted">Has not used My Habits yet.</p>
      )}
    </AppCard>
  );
}

function TreeCard({ user }) {
  const { data, error, loading, reload } = useAdminData('familytrees', '/admin/users');
  const row = data?.find?.((u) => sameEmail(u.email, user.email));
  return (
    <AppCard title="Family Tree" icon="/apps/familytrees.svg">
      {!data ? (
        <StateMessage loading={loading} error={error} onRetry={reload} />
      ) : row ? (
        <Facts
          rows={[
            ['Tree', row.treeName || '—'],
            ['Members', row.members],
            ['Visibility', row.isPublic ? 'Public' : 'Private'],
            ['Started using', formatDate(row.createdAt)],
          ]}
        />
      ) : (
        <p className="admin-muted">Has not used Family Tree yet.</p>
      )}
    </AppCard>
  );
}

function StorageCard({ user }) {
  const [state, setState] = useState({ loading: true, error: null, profile: null, roles: [] });
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState(null);
  const [browsing, setBrowsing] = useState(false);

  const load = () =>
    Promise.all([adminFetch('storage', '/users'), adminFetch('storage', '/roles')])
      .then(([users, roles]) => {
        const profile = (users || []).find((u) => String(u.externalUserId) === String(user._id) || sameEmail(u.email, user.email)) || null;
        setState({ loading: false, error: null, profile, roles: (roles || []).filter((r) => r.name !== 'super_admin') });
        setForm(
          profile && {
            roleId: profile.role?._id || '',
            storageQuota: profile.storageQuota ?? '',
            storagePath: profile.storagePath || '',
            isActive: profile.isActive !== false,
          }
        );
      })
      .catch((error) => setState((s) => ({ ...s, loading: false, error })));

  useEffect(() => {
    load();
    // load only depends on the account shown
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user._id]);

  const save = async () => {
    setBusy('save');
    setMessage(null);
    try {
      const quota = form.storageQuota === '' ? null : Number(form.storageQuota);
      const res = await adminFetch('storage', `/users/${state.profile._id}`, {
        method: 'PUT',
        body: { roleId: form.roleId || undefined, storageQuota: quota, storagePath: form.storagePath, isActive: form.isActive },
      });
      setMessage({ ok: true, text: res.scan?.summary ? `Saved. ${res.scan.summary}` : 'Saved.' });
      await load();
    } catch (e) {
      setMessage({ ok: false, text: e.message });
    } finally {
      setBusy('');
    }
  };

  const scan = async () => {
    setBusy('scan');
    setMessage(null);
    try {
      const res = await adminFetch('storage', `/users/${state.profile._id}/scan`, { method: 'POST', body: {} });
      setMessage({ ok: !(res.errors || []).length, text: res.summary || 'Scan finished.' });
      await load();
    } catch (e) {
      setMessage({ ok: false, text: e.message });
    } finally {
      setBusy('');
    }
  };

  const { profile } = state;
  return (
    <AppCard title="Storage" icon="/apps/storage.svg">
      {state.loading || state.error ? (
        <StateMessage loading={state.loading} error={state.error} onRetry={load} />
      ) : !profile ? (
        <p className="admin-muted">No Storage space yet. It is set up the first time they open Storage.</p>
      ) : (
        <>
          <Facts
            rows={[
              ['Used', `${formatSize(profile.usedStorage)}${profile.storageQuota != null ? ` of ${profile.storageQuota} GB` : ''}`],
              ['Started using', formatDate(profile.createdAt)],
            ]}
          />
          <div className="account-app__form">
            <label>
              <span>Role</span>
              <select className="admin-select admin-select--sm" value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })}>
                {state.roles.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.displayName || r.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Space (GB)</span>
              <input
                className="admin-input"
                type="number"
                min="0"
                placeholder="Unlimited"
                value={form.storageQuota}
                onChange={(e) => setForm({ ...form, storageQuota: e.target.value })}
              />
            </label>
            <label className="account-app__wide">
              <span>Folder on the server</span>
              <span className="account-app__path">
                <input
                  className="admin-input"
                  value={form.storagePath}
                  placeholder="Default folder"
                  onChange={(e) => setForm({ ...form, storagePath: e.target.value })}
                />
                <button type="button" className="admin-btn admin-btn--ghost admin-btn--sm" onClick={() => setBrowsing(true)}>
                  Browse
                </button>
              </span>
            </label>
            <label className="account-app__check">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
              <span>Can use Storage</span>
            </label>
          </div>
          <div className="account-app__actions">
            <button className="admin-btn admin-btn--sm" disabled={!!busy} onClick={save}>
              {busy === 'save' ? 'Saving…' : 'Save'}
            </button>
            <button
              className="admin-btn admin-btn--ghost admin-btn--sm"
              disabled={!!busy}
              onClick={scan}
              title="Look through their folder on disk and add files Storage does not know about yet"
            >
              {busy === 'scan' ? 'Scanning…' : 'Scan folder'}
            </button>
            {message && <span className={message.ok ? 'admin-muted admin-small' : 'admin-warn admin-small'}>{message.text}</span>}
          </div>
          {browsing && (
            <FolderBrowser
              initialPath={form.storagePath || '/'}
              onSelect={(p) => setForm((f) => ({ ...f, storagePath: p }))}
              onClose={() => setBrowsing(false)}
            />
          )}
        </>
      )}
    </AppCard>
  );
}

/** The account's data in each app the admin is allowed to manage. */
export default function AccountApps({ user }) {
  const { user: me } = useAuth();
  const cards = [
    can(me, 'myhabits.admin') && <HabitsCard key="h" user={user} />,
    can(me, 'familytrees.admin') && <TreeCard key="t" user={user} />,
    can(me, 'storage.admin') && <StorageCard key="s" user={user} />,
  ].filter(Boolean);
  if (!cards.length) return null;
  return (
    <section className="account-apps">
      <h4 className="admin-card__title">In the apps</h4>
      <div className="account-apps__grid">{cards}</div>
    </section>
  );
}
