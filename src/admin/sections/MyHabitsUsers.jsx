import { useState } from 'react';
import useAdminData from '../useAdminData';
import { SearchBox, Stat, StateMessage } from '../ui';
import { formatDate, matches } from '../format';

export default function MyHabitsUsers() {
  const overview = useAdminData('myhabits', '/admin/overview');
  const { data, error, loading, reload } = useAdminData('myhabits', '/admin/users');
  const [q, setQ] = useState('');
  const rows = (data || []).filter((u) => matches(u, q));

  return (
    <>
      {overview.data && (
        <div className="admin-stats admin-stats--row">
          <Stat label="Users" value={overview.data.users} />
          <Stat label="Habits" value={overview.data.habits} />
          <Stat label="Active habits" value={overview.data.activeHabits} />
          <Stat label="Done today" value={overview.data.doneToday} />
          <Stat label="Notes" value={overview.data.notes} />
        </div>
      )}
      <div className="admin-toolbar">
        <SearchBox value={q} onChange={setQ} />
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
                <th>Habits</th>
                <th>Active</th>
                <th>Notes</th>
                <th>Last habit added</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u._id}>
                  <td>{u.name}</td>
                  <td className="admin-muted">{u.email}</td>
                  <td>{u.habits}</td>
                  <td>{u.activeHabits}</td>
                  <td>{u.notes}</td>
                  <td className="admin-muted">{formatDate(u.lastHabitAdded)}</td>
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
