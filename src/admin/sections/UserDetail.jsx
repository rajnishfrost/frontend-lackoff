import { useState } from 'react';
import { Link } from 'react-router-dom';
import useAdminData from '../useAdminData';
import { Stat, StateMessage } from '../ui';
import { APP_LABELS, PLATFORM_LABELS, formatDate, formatDateTime, timeAgo } from '../format';
import { photoAPI } from '../../services/api';
import AccountApps from './AccountApps';

const EVENT_LABELS = {
  page_view: 'Opened page',
  app_open: 'Opened app',
  login: 'Logged in',
  signup: 'Signed up',
  action: 'Action',
};

const describe = (e) => {
  if (e.type === 'page_view') return e.title ? `${e.path} · ${e.title}` : e.path;
  if (e.type === 'app_open') return `Went to ${APP_LABELS[e.name] || e.name || APP_LABELS[e.app]}`;
  if (e.type === 'login' || e.type === 'signup') return `${e.method === 'google' ? 'With Google' : 'With email'} for ${APP_LABELS[e.app] || e.app}`;
  return e.name;
};

/** One account: where it came from, what it uses most and everything it did. */
export default function UserDetail({ id }) {
  const { data, error, loading, reload } = useAdminData('lackoff', `/admin/users/${id}`);
  const [appFilter, setAppFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  if (!data) {
    return (
      <>
        <Link to="/admin/lackoff/accounts" className="admin-link">
          ← All accounts
        </Link>
        <StateMessage loading={loading} error={error} onRetry={reload} />
      </>
    );
  }

  const { user, apps, places, devices, recent } = data;
  const src = user.signupSource || {};
  const events = recent.filter((e) => (!appFilter || e.app === appFilter) && (!typeFilter || e.type === typeFilter));
  const usedApps = apps.filter((a) => a.key !== 'lackoff' || a.pageViews || a.logins);

  return (
    <div className="user-detail">
      <Link to="/admin/lackoff/accounts" className="admin-link">
        ← All accounts
      </Link>

      <header className="user-detail__head">
        <div className="user-detail__avatar" aria-hidden="true">
          {user.hasPhoto ? <img src={photoAPI.url(user._id, user.profileUpdatedAt)} alt="" /> : (user.name || '?').slice(0, 1).toUpperCase()}
        </div>
        <div>
          <h3>{user.name}</h3>
          <p className="admin-muted">{user.email}</p>
        </div>
        <span className="admin-badge admin-badge--flat">{user.access?.role?.name || '—'}</span>
      </header>

      <div className="admin-stats admin-stats--row">
        <Stat label="Log-ins" value={user.loginCount || 0} />
        <Stat label="Uses most" value={data.mostUsedApp ? APP_LABELS[data.mostUsedApp] : '—'} />
        <Stat label="Last log-in" value={user.lastLoginAt ? timeAgo(user.lastLoginAt) : '—'} />
        <Stat label="Last seen" value={user.lastSeenAt ? timeAgo(user.lastSeenAt) : '—'} />
        <Stat label="Joined" value={formatDate(user.createdAt)} />
      </div>

      <div className="admin-grid admin-grid--2">
        <section className="admin-card">
          <h4 className="admin-card__title">How they signed up</h4>
          <dl className="admin-dl">
            <dt>App</dt>
            <dd>{PLATFORM_LABELS[user.signup_platform] || user.signup_platform}</dd>
            <dt>Way</dt>
            <dd className="admin-cap">{user.signup_way}</dd>
            <dt>Came from</dt>
            <dd>{src.utmSource || src.referrerHost || (user.signupSource ? 'Direct' : 'Not recorded (joined before tracking)')}</dd>
            {src.utmCampaign && (
              <>
                <dt>Campaign</dt>
                <dd>{[src.utmCampaign, src.utmMedium].filter(Boolean).join(' · ')}</dd>
              </>
            )}
            {src.landingPath && (
              <>
                <dt>First page</dt>
                <dd>{src.landingPath}</dd>
              </>
            )}
            <dt>Place</dt>
            <dd>{[src.city, src.region, src.country].filter(Boolean).join(', ') || '—'}</dd>
            <dt>Device</dt>
            <dd className="admin-cap">{[src.device, src.browser, src.os].filter(Boolean).join(' · ') || '—'}</dd>
          </dl>
        </section>

        <section className="admin-card">
          <h4 className="admin-card__title">Apps used</h4>
          {usedApps.length ? (
            <table className="admin-table admin-table--plain">
              <thead>
                <tr>
                  <th>App</th>
                  <th>Pages</th>
                  <th>Log-ins</th>
                  <th>Last used</th>
                </tr>
              </thead>
              <tbody>
                {usedApps.map((a) => (
                  <tr key={a.key}>
                    <td>{APP_LABELS[a.key] || a.key}</td>
                    <td>{a.pageViews}</td>
                    <td>{a.logins}</td>
                    <td className="admin-muted">{timeAgo(a.last)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="admin-muted">No activity recorded yet.</p>
          )}
          <p className="admin-muted admin-small">Can open: {user.access?.apps?.map((k) => APP_LABELS[k]).join(', ') || 'Lackoff only'}</p>
        </section>

        <section className="admin-card">
          <h4 className="admin-card__title">Places</h4>
          {places.length ? (
            <ul className="admin-plain-list">
              {places.map((p) => (
                <li key={`${p.country}-${p.city}`}>
                  <span>{[p.city, p.country].filter(Boolean).join(', ')}</span>
                  <span className="admin-muted">{timeAgo(p.last)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="admin-muted">No places recorded yet.</p>
          )}
        </section>

        <section className="admin-card">
          <h4 className="admin-card__title">Devices</h4>
          {devices.length ? (
            <ul className="admin-plain-list">
              {devices.map((d) => (
                <li key={`${d.device}-${d.browser}-${d.os}`}>
                  <span className="admin-cap">{[d.device, d.browser, d.os].filter(Boolean).join(' · ')}</span>
                  <span className="admin-muted">{timeAgo(d.last)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="admin-muted">No devices recorded yet.</p>
          )}
        </section>
      </div>

      <AccountApps user={user} />

      <section className="user-detail__activity">
        <div className="admin-toolbar">
          <h4 className="admin-card__title">Activity</h4>
          <select className="admin-select" value={appFilter} onChange={(e) => setAppFilter(e.target.value)} aria-label="App">
            <option value="">All apps</option>
            {Object.entries(APP_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select className="admin-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="What">
            <option value="">Everything</option>
            {Object.entries(EVENT_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <span className="admin-count">Latest {events.length}</span>
        </div>
        {events.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>App</th>
                  <th>What</th>
                  <th>Details</th>
                  <th>Place</th>
                  <th>Device</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e._id}>
                    <td className="admin-muted">{formatDateTime(e.createdAt)}</td>
                    <td>{APP_LABELS[e.app] || e.app}</td>
                    <td>{EVENT_LABELS[e.type] || e.type}</td>
                    <td className="admin-ellipsis" title={describe(e)}>
                      {describe(e)}
                      {e.referrerHost && <span className="admin-muted"> · from {e.referrerHost}</span>}
                    </td>
                    <td className="admin-muted">{[e.city, e.country].filter(Boolean).join(', ') || '—'}</td>
                    <td className="admin-muted admin-cap">{[e.device, e.browser].filter(Boolean).join(' · ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="admin-state">Nothing recorded yet. Activity is saved from now on.</div>
        )}
      </section>
    </div>
  );
}
