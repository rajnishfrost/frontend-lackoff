import { useState } from 'react';
import useAdminData from '../useAdminData';
import { adminFetch } from '../api';
import { StateMessage } from '../ui';

/** App cards shown on the Lackoff home page: show or hide each one. */
export default function LackoffApps() {
  const { data, error, loading, reload } = useAdminData('lackoff', '/admin/apps');
  const [busy, setBusy] = useState(null);
  const [failed, setFailed] = useState('');

  const toggle = async (app) => {
    setBusy(app._id);
    setFailed('');
    try {
      await adminFetch('lackoff', `/apps/${app._id}`, { method: 'PUT', body: { isActive: !app.isActive } });
      await reload();
    } catch (e) {
      setFailed(e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <p className="admin-muted admin-intro">Apps listed on the lackoff.com home page. Hidden apps stay reachable by their own address.</p>
      {failed && <div className="admin-state admin-state--error">{failed}</div>}
      <StateMessage loading={loading} error={error} onRetry={reload} empty={data && !data.length && 'No apps yet.'} />
      {data?.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>App</th>
                <th>Link</th>
                <th>On home page</th>
              </tr>
            </thead>
            <tbody>
              {data.map((a) => (
                <tr key={a._id}>
                  <td className="admin-muted">{a.order}</td>
                  <td>{a.name}</td>
                  <td className="admin-muted">{a.url}</td>
                  <td>
                    <button
                      className={`admin-switch ${a.isActive ? 'is-on' : ''}`}
                      role="switch"
                      aria-checked={a.isActive}
                      aria-label={`Show ${a.name} on the home page`}
                      disabled={busy === a._id}
                      onClick={() => toggle(a)}
                    >
                      <span />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
