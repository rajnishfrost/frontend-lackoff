import { useState } from 'react';
import useAdminData from '../useAdminData';
import { adminFetch } from '../api';
import { StateMessage } from '../ui';
import { APP_LABELS } from '../format';

const EMPTY = { name: '', description: '', apps: [], permissions: [], isDefault: false };

const toggleIn = (list, key) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

/** Create a role or change one: its name, the apps it opens and its admin permissions. */
function RoleEditor({ initial, catalog, onCancel, onSaved }) {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isNew = !initial._id;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const body = { name: form.name, description: form.description, apps: form.apps, permissions: form.permissions };
      if (!initial.isDefault && form.isDefault) body.isDefault = true;
      await adminFetch('lackoff', isNew ? '/admin/roles' : `/admin/roles/${initial._id}`, {
        method: isNew ? 'POST' : 'PUT',
        body,
      });
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <form className="admin-card role-editor" onSubmit={save}>
      <h3 className="role-editor__title">{isNew ? 'New role' : `Edit ${initial.name}`}</h3>

      <label className="admin-field">
        <span>Name</span>
        <input
          className="admin-input"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="e.g. Support team"
          maxLength={60}
          required
          autoFocus
        />
      </label>
      <label className="admin-field">
        <span>Description</span>
        <input
          className="admin-input"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Who gets this role"
          maxLength={300}
        />
      </label>

      <fieldset className="admin-fieldset">
        <legend>Apps this role can open</legend>
        <p className="admin-muted admin-hint">Lackoff itself (login and profile) is always open.</p>
        <div className="admin-checks">
          {catalog.apps.map((a) => (
            <label key={a.key} className="admin-check">
              <input type="checkbox" checked={form.apps.includes(a.key)} onChange={() => setForm({ ...form, apps: toggleIn(form.apps, a.key) })} />
              <img src={`/apps/${a.key}.svg`} alt="" />
              <span>{a.name}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="admin-fieldset">
        <legend>Admin permissions</legend>
        <p className="admin-muted admin-hint">Any permission opens lackoff.com/admin, showing only the modules allowed here.</p>
        {catalog.groups.map((g) => (
          <div key={g.app} className="perm-group">
            <div className="perm-group__name">{g.name}</div>
            {g.permissions.map((p) => (
              <label key={p.key} className="admin-check admin-check--row">
                <input
                  type="checkbox"
                  checked={form.permissions.includes(p.key)}
                  onChange={() => setForm({ ...form, permissions: toggleIn(form.permissions, p.key) })}
                />
                <span>{p.label}</span>
              </label>
            ))}
          </div>
        ))}
      </fieldset>

      {!initial.isDefault && (
        <label className="admin-check admin-check--row">
          <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} />
          <span>Default role: every account without another role gets it, new sign-ups too</span>
        </label>
      )}

      {error && <div className="admin-error">{error}</div>}
      <div className="admin-actions">
        <button type="button" className="admin-btn admin-btn--ghost" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="admin-btn" disabled={saving}>
          {saving ? 'Saving…' : isNew ? 'Create role' : 'Save'}
        </button>
      </div>
    </form>
  );
}

/** Roles & permissions: which apps each role opens and what it can do in the admin panel. */
export default function Roles() {
  const roles = useAdminData('lackoff', '/admin/roles');
  const catalog = useAdminData('lackoff', '/admin/permissions');
  const [editing, setEditing] = useState(null);
  const [failed, setFailed] = useState('');

  const permLabel = Object.fromEntries((catalog.data?.groups || []).flatMap((g) => g.permissions.map((p) => [p.key, p.label])));

  const remove = async (role) => {
    const who = role.userCount ? ` Its ${role.userCount} account(s) will get the default role.` : '';
    if (!window.confirm(`Delete the role "${role.name}"?${who}`)) return;
    setFailed('');
    try {
      await adminFetch('lackoff', `/admin/roles/${role._id}`, { method: 'DELETE' });
      roles.reload();
    } catch (e) {
      setFailed(e.message);
    }
  };

  const loading = roles.loading || catalog.loading;
  const error = roles.error || catalog.error;

  return (
    <>
      <div className="admin-toolbar">
        <p className="admin-muted admin-intro">
          A role decides which apps an account can open and which admin modules it can use. Only the super admin makes
          roles and gives them to accounts (under Accounts).
        </p>
        {!editing && catalog.data && (
          <button className="admin-btn admin-toolbar__end" onClick={() => setEditing(EMPTY)}>
            + New role
          </button>
        )}
      </div>
      {failed && <div className="admin-error">{failed}</div>}
      {editing && catalog.data && (
        <RoleEditor
          key={editing._id || 'new'}
          initial={editing}
          catalog={catalog.data}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            roles.reload();
          }}
        />
      )}
      <StateMessage loading={loading} error={error} onRetry={() => (roles.reload(), catalog.reload())} />
      {roles.data && (
        <div className="role-list">
          <article className="admin-card role-card">
            <header className="role-card__head">
              <h3>Super admin</h3>
              <span className="admin-badge">Built in</span>
            </header>
            <p className="admin-muted">
              One account for Lackoff and every app: every permission, and the only one who makes and gives out roles. Set
              by SUPER_ADMIN_EMAIL in the server settings.
            </p>
          </article>
          {roles.data.map((r) => (
            <article key={r._id} className="admin-card role-card">
              <header className="role-card__head">
                <h3>{r.name}</h3>
                {r.isDefault && <span className="admin-badge">Default</span>}
                <span className="admin-muted role-card__count">
                  {r.userCount} account{r.userCount === 1 ? '' : 's'}
                </span>
              </header>
              {r.description && <p className="admin-muted">{r.description}</p>}
              <div className="role-card__row">
                <span className="role-card__label">Apps</span>
                <div className="admin-chips">
                  {r.apps.length ? r.apps.map((k) => <span key={k} className="admin-chip">{APP_LABELS[k] || k}</span>) : <span className="admin-muted">Lackoff only</span>}
                </div>
              </div>
              <div className="role-card__row">
                <span className="role-card__label">Admin</span>
                <div className="admin-chips">
                  {r.permissions.length ? (
                    r.permissions.map((k) => <span key={k} className="admin-chip admin-chip--soft">{permLabel[k] || k}</span>)
                  ) : (
                    <span className="admin-muted">No admin access</span>
                  )}
                </div>
              </div>
              <div className="admin-actions">
                {!r.isDefault && (
                  <button className="admin-btn admin-btn--ghost" onClick={() => remove(r)}>
                    Delete
                  </button>
                )}
                <button className="admin-btn admin-btn--ghost" onClick={() => setEditing({ ...EMPTY, ...r })} disabled={!catalog.data}>
                  Edit
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
