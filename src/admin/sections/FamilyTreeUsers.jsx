import { useState } from 'react';
import useAdminData from '../useAdminData';
import { SearchBox, Stat, StateMessage } from '../ui';
import { formatDate, matches } from '../format';

export default function FamilyTreeUsers() {
  const overview = useAdminData('familytrees', '/admin/overview');
  const { data, error, loading, reload } = useAdminData('familytrees', '/admin/users');
  const [q, setQ] = useState('');
  const rows = (data || []).filter((u) => matches(u, q) || (u.treeName || '').toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      {overview.data && (
        <div className="admin-stats admin-stats--row">
          <Stat label="Users" value={overview.data.users} />
          <Stat label="Tree members" value={overview.data.members} />
          <Stat label="Public trees" value={overview.data.publicTrees} />
          <Stat label="Private trees" value={overview.data.privateTrees} />
          <Stat label="Link requests" value={overview.data.linkRequests} />
        </div>
      )}
      <div className="admin-toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Search by name, email or tree" />
        {data && <span className="admin-count">{rows.length} of {data.length}</span>}
      </div>
      <StateMessage loading={loading} error={error} onRetry={reload} empty={data && !rows.length && 'No users match.'} />
      {rows.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Tree</th>
                <th>Members</th>
                <th>Visibility</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u._id}>
                  <td>{u.name}</td>
                  <td className="admin-muted">{u.email}</td>
                  <td>{u.treeName || <span className="admin-muted">—</span>}</td>
                  <td>{u.members}</td>
                  <td>{u.isPublic ? 'Public' : 'Private'}</td>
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
