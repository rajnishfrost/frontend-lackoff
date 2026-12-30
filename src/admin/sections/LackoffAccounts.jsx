import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import useAdminData from '../useAdminData';
import { adminFetch } from '../api';
import { SearchBox, StateMessage } from '../ui';
import { APP_LABELS, PLATFORM_LABELS, formatDate, matches, timeAgo } from '../format';
import { useAuth } from '../../context/AuthContext';
import UserDetail from './UserDetail';

const APP_ICONS = { lackoff: '/lackoff.svg', myhabits: '/apps/myhabits.svg', storage: '/apps/storage.svg', familytrees: '/apps/familytrees.svg' };
const APP_ORDER = ['storage', 'myhabits', 'familytrees', 'lackoff'];

const sourceOf = (u) => u.signupSource?.utmSource || u.signupSource?.referrerHost || '';
const placeOf = (u) => [u.signupSource?.city, u.signupSource?.country].filter(Boolean).join(', ');

/** Role picker on an account row. The default role is stored as "no role". */
function RoleSelect({ user, roles, onChanged }) {
  const [busy, setBusy] = useState(false);
  const defaultRole = roles.find((r) => r.isDefault);
  const value = user.role || defaultRole?._id || '';

  const change = async (roleId) => {
    setBusy(true);
    try {
      await adminFetch('lackoff', `/admin/users/${user._id}/role`, { method: 'PUT', body: { roleId } });
      onChanged(user._id, roleId === defaultRole?._id ? null : roleId);
    } catch (e) {
      window.alert(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <select className="admin-select admin-select--sm" value={value} disabled={busy} onChange={(e) => change(e.target.value)} aria-label={`Role of ${user.name}`}>
      {roles.map((r) => (
        <option key={r._id} value={r._id}>
          {r.name}
        </option>
      ))}
    </select>
  );
}

/** Every Lackoff account (the single sign-in used by all apps). */
export default function LackoffAccounts() {
  const { id } = useParams();
  if (id) return <UserDetail id={id} />;
  return <AccountList />;
}

function AccountList() {
  const { user: me } = useAuth();
  const { data, error, loading, reload } = useAdminData('lackoff', '/admin/users');
  const roles = useAdminData('lackoff', '/admin/roles');
  const [changed, setChanged] = useState({});
  const [q, setQ] = useState('');
  const [platform, setPlatform] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [usesFilter, setUsesFilter] = useState('');
  const canManage = !!me?.isSuperAdmin; // only the super admin gives out roles
  const roleList = roles.data || [];
  const defaultRole = roleList.find((r) => r.isDefault);
  const roleName = Object.fromEntries(roleList.map((r) => [r._id, r.name]));

  const all = (data || []).map((u) => (u._id in changed ? { ...u, role: changed[u._id] } : u));
  const roleOf = (u) => (u.isSuperAdmin ? 'super-admin' : u.role || defaultRole?._id || '');
  const rows = all.filter(
    (u) =>
      matches(u, q) &&
      (!platform || u.signup_platform === platform) &&
      (!roleFilter || roleOf(u) === roleFilter) &&
      (!usesFilter || (u.appsUsed || []).includes(usesFilter))
  );

  return (
    <>
      <div className="admin-toolbar">
        <SearchBox value={q} onChange={setQ} />
        <select className="admin-select" value={platform} onChange={(e) => setPlatform(e.target.value)} aria-label="Signed up from">
          <option value="">Signed up from: all apps</option>
          {Object.entries(PLATFORM_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select className="admin-select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Role">
          <option value="">All roles</option>
          <option value="super-admin">Super admin</option>
          {roleList.map((r) => (
            <option key={r._id} value={r._id}>
              {r.name}
            </option>
          ))}
        </select>
        <select className="admin-select" value={usesFilter} onChange={(e) => setUsesFilter(e.target.value)} aria-label="Uses app">
          <option value="">Uses: any app</option>
          {APP_ORDER.filter((k) => k !== 'lackoff').map((k) => (
            <option key={k} value={k}>
              Uses {APP_LABELS[k]}
            </option>
          ))}
        </select>
        {data && <span className="admin-count">{rows.length} of {data.length}</span>}
      </div>
      <StateMessage loading={loading} error={error} onRetry={reload} empty={data && !rows.length && 'No accounts match.'} />
      {rows.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Signed up from</th>
                <th>Apps used</th>
                <th>Came from</th>
                <th>Place</th>
                <th>Log-ins</th>
                <th>Last log-in</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u._id}>
                  <td>
                    <Link to={`/admin/lackoff/accounts/${u._id}`} className="admin-row-link">
                      <strong>{u.name}</strong>
                      <span className="admin-muted">{u.email}</span>
                    </Link>
                    {!u.isEmailVerified && <span className="admin-warn admin-small"> · not verified</span>}
                  </td>
                  <td>
                    {u.isSuperAdmin ? (
                      <span className="admin-badge admin-badge--flat">Super admin</span>
                    ) : canManage && roleList.length ? (
                      <RoleSelect user={u} roles={roleList} onChanged={(uid, rid) => setChanged((c) => ({ ...c, [uid]: rid }))} />
                    ) : (
                      roleName[u.role] || defaultRole?.name || '—'
                    )}
                  </td>
                  <td>
                    {PLATFORM_LABELS[u.signup_platform] || u.signup_platform}
                    <span className="admin-muted admin-cap admin-small"> · {u.signup_way}</span>
                  </td>
                  <td>
                    {(u.appsUsed || []).filter((k) => k !== 'lackoff').length ? (
                      <span className="admin-apps-used">
                        {APP_ORDER.filter((k) => k !== 'lackoff' && u.appsUsed.includes(k)).map((k) => (
                          <img key={k} src={APP_ICONS[k]} alt={APP_LABELS[k]} title={APP_LABELS[k]} />
                        ))}
                      </span>
                    ) : (
                      <span className="admin-muted">—</span>
                    )}
                  </td>
                  <td className="admin-muted">{sourceOf(u) || (u.signupSource ? 'Direct' : '—')}</td>
                  <td className="admin-muted">{placeOf(u) || '—'}</td>
                  <td>{u.loginCount || 0}</td>
                  <td className="admin-muted">
                    {u.lastLoginAt ? (
                      <>
                        {timeAgo(u.lastLoginAt)}
                        {u.lastLoginPlatform && <> · {APP_LABELS[u.lastLoginPlatform] || u.lastLoginPlatform}</>}
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="admin-muted">{formatDate(u.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
