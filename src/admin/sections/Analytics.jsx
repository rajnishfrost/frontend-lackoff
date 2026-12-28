import { useMemo, useState } from 'react';
import useAdminData from '../useAdminData';
import { Stat, StateMessage } from '../ui';
import { APP_LABELS } from '../format';
import DailyChart from './DailyChart';

const RANGES = [
  { key: 'today', label: 'Today', days: 1 },
  { key: '7d', label: '7 days', days: 7 },
  { key: '30d', label: '30 days', days: 30 },
  { key: 'custom', label: 'Custom' },
];

const MEASURES = [
  { key: 'visitors', label: 'Visitors' },
  { key: 'pageViews', label: 'Page views' },
  { key: 'signups', label: 'Sign-ups' },
  { key: 'logins', label: 'Log-ins' },
];

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// Start and end of the chosen days, in the admin's own time zone.
const rangeTimes = (range, custom) => {
  const now = new Date();
  if (range.key === 'custom') {
    const from = custom.from ? new Date(`${custom.from}T00:00:00`) : startOfDay(now);
    const to = custom.to ? new Date(`${custom.to}T23:59:59.999`) : now;
    return { from, to: to > now ? now : to };
  }
  const from = startOfDay(now);
  from.setDate(from.getDate() - (range.days - 1));
  return { from, to: now };
};

/** Ranked list with a thin bar per row. Click a row to filter by it, when allowed. */
function BarList({ title, rows, empty = 'Nothing yet.', onPick, picked }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="admin-card bar-list">
      <h4 className="admin-card__title">{title}</h4>
      {rows.length ? (
        <ul>
          {rows.map((r) => {
            const content = (
              <>
                <span className="bar-list__label" title={r.label}>
                  {r.label}
                  {r.sub && <span className="admin-muted"> · {r.sub}</span>}
                </span>
                <span className="bar-list__value">{r.count.toLocaleString()}</span>
                <span className="bar-list__bar" style={{ width: `${(r.count / max) * 100}%` }} aria-hidden="true" />
              </>
            );
            return (
              <li key={r.id ?? r.label} className={picked && picked === r.id ? 'is-picked' : ''}>
                {onPick ? (
                  <button type="button" onClick={() => onPick(r.id)} title={`Show only ${r.label}`}>
                    {content}
                  </button>
                ) : (
                  <div>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="admin-muted">{empty}</p>
      )}
    </section>
  );
}

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : 'Unknown');

/** Where visitors come from, how many sign up and log in, and what they use. */
export default function Analytics() {
  const [rangeKey, setRangeKey] = useState('30d');
  const [custom, setCustom] = useState(() => {
    const t = new Date();
    const f = new Date(t);
    f.setDate(f.getDate() - 13);
    return { from: isoDay(f), to: isoDay(t) };
  });
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [app, setApp] = useState('');
  const [measure, setMeasure] = useState('visitors');

  const range = RANGES.find((r) => r.key === rangeKey);
  // Re-computed only when a filter changes, so "now" doesn't refetch on every render.
  const path = useMemo(() => {
    const { from, to } = rangeTimes(range, custom);
    const q = new URLSearchParams({ from: from.toISOString(), to: to.toISOString(), tz: TZ });
    if (country) q.set('country', country);
    if (city) q.set('city', city);
    if (app) q.set('app', app);
    return `/admin/analytics?${q}`;
  }, [range, custom, country, city, app]);

  const { data, error, loading, reload } = useAdminData('lackoff', path);
  const t = data?.totals;
  const countryName = data?.filters.countries.find((c) => c.code === country)?.name || country;
  const filtered = country || city || app;

  return (
    <div className="analytics">
      <div className="admin-toolbar analytics__filters">
        <div className="admin-segmented" role="group" aria-label="Time range">
          {RANGES.map((r) => (
            <button key={r.key} type="button" className={r.key === rangeKey ? 'is-on' : ''} aria-pressed={r.key === rangeKey} onClick={() => setRangeKey(r.key)}>
              {r.label}
            </button>
          ))}
        </div>
        {rangeKey === 'custom' && (
          <div className="analytics__dates">
            <input
              type="date"
              className="admin-select"
              value={custom.from}
              max={custom.to || isoDay(new Date())}
              onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))}
              aria-label="From"
            />
            <span className="admin-muted">to</span>
            <input
              type="date"
              className="admin-select"
              value={custom.to}
              min={custom.from}
              max={isoDay(new Date())}
              onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))}
              aria-label="To"
            />
          </div>
        )}
        <select
          className="admin-select"
          value={country}
          onChange={(e) => {
            setCountry(e.target.value);
            setCity('');
          }}
          aria-label="Country"
        >
          <option value="">All countries</option>
          {country && !data?.filters.countries.some((c) => c.code === country) && <option value={country}>{countryName}</option>}
          {data?.filters.countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        <select className="admin-select" value={city} onChange={(e) => setCity(e.target.value)} disabled={!country} aria-label="City" title={country ? '' : 'Pick a country first'}>
          <option value="">{country ? 'All cities' : 'City (pick a country)'}</option>
          {city && !data?.filters.cities.includes(city) && <option value={city}>{city}</option>}
          {data?.filters.cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select className="admin-select" value={app} onChange={(e) => setApp(e.target.value)} aria-label="App">
          <option value="">All apps</option>
          {Object.entries(APP_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        {filtered && (
          <button
            type="button"
            className="admin-link-btn"
            onClick={() => {
              setCountry('');
              setCity('');
              setApp('');
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      {!data && <StateMessage loading={loading} error={error} onRetry={reload} />}
      {data && (
        <div className={loading ? 'analytics__body is-loading' : 'analytics__body'} aria-busy={loading}>
          {error && <StateMessage error={error} onRetry={reload} />}
          <div className="admin-stats admin-stats--row">
            <Stat label="Visitors" value={t.visitors.toLocaleString()} />
            <Stat label="Page views" value={t.pageViews.toLocaleString()} />
            <Stat label="Sign-ups" value={t.signups.toLocaleString()} />
            <Stat label="Log-ins" value={t.logins.toLocaleString()} />
            <Stat label="Accounts active" value={t.activeUsers.toLocaleString()} />
            <Stat label="Accounts in total" value={t.totalUsers.toLocaleString()} />
          </div>

          <section className="admin-card">
            <div className="admin-segmented admin-segmented--sm" role="group" aria-label="Measure">
              {MEASURES.map((m) => (
                <button key={m.key} type="button" className={m.key === measure ? 'is-on' : ''} aria-pressed={m.key === measure} onClick={() => setMeasure(m.key)}>
                  {m.label}
                </button>
              ))}
            </div>
            <DailyChart days={data.daily} measure={measure} label={MEASURES.find((m) => m.key === measure).label} />
          </section>

          <div className="admin-grid analytics__grid">
            <BarList
              title="Where visitors come from"
              rows={data.sources.map((s) => ({ id: s.key, label: s.key || 'Direct / unknown', count: s.count }))}
              empty="No visits recorded in this range."
            />
            <BarList
              title="Countries"
              rows={data.countries.map((c) => ({ id: c.code, label: c.name || 'Unknown', count: c.count }))}
              onPick={(code) => {
                if (!code) return;
                setCountry(code === country ? '' : code);
                setCity('');
              }}
              picked={country}
            />
            <BarList
              title={country ? `Cities in ${countryName}` : 'Cities'}
              rows={data.cities.map((c) => ({ id: `${c.code}|${c.city}`, label: c.city, sub: country ? '' : c.country, count: c.count }))}
              onPick={(id) => {
                const [code, name] = id.split('|');
                setCountry(code);
                setCity(name === city ? '' : name);
              }}
              picked={city ? `${country}|${city}` : ''}
            />
            <BarList
              title="Signed up from"
              rows={data.signupsByApp.map((r) => ({ id: r.key, label: APP_LABELS[r.key] || r.key, count: r.count }))}
              empty="No sign-ups in this range."
            />
            <BarList
              title="Logged in to"
              rows={data.loginsByApp.map((r) => ({ id: r.key, label: APP_LABELS[r.key] || r.key, count: r.count }))}
              empty="No log-ins in this range."
            />
            <BarList
              title="Apps used (page views)"
              rows={data.appUsage.map((r) => ({
                id: r.key,
                label: APP_LABELS[r.key] || r.key,
                sub: `${r.users} account${r.users === 1 ? '' : 's'}`,
                count: r.views,
              }))}
              onPick={(k) => setApp(k === app ? '' : k)}
              picked={app}
            />
            <BarList
              title="Sign-up and log-in way"
              rows={[
                ...data.signupMethods.map((r) => ({ id: `s-${r.key}`, label: `Sign-up · ${cap(r.key)}`, count: r.count })),
                ...data.loginMethods.map((r) => ({ id: `l-${r.key}`, label: `Log-in · ${cap(r.key)}`, count: r.count })),
              ]}
            />
            <BarList title="Devices" rows={data.devices.map((r) => ({ id: r.key, label: cap(r.key), count: r.count }))} />
            <BarList title="Browsers" rows={data.browsers.map((r) => ({ id: r.key, label: r.key || 'Unknown', count: r.count }))} />
            <BarList title="Operating systems" rows={data.os.map((r) => ({ id: r.key, label: r.key || 'Unknown', count: r.count }))} />
            <BarList
              title="Most opened pages"
              rows={data.topPages.map((r) => ({ id: `${r.app}${r.path}`, label: r.path || '/', sub: APP_LABELS[r.app] || r.app, count: r.count }))}
            />
          </div>
          <p className="admin-muted admin-small">
            Visitors are browsers, counted once per range. Places come from the visitor's internet address (the address itself is
            not saved). Visits are recorded from today; sign-ups count every account made in the range.
          </p>
        </div>
      )}
    </div>
  );
}
