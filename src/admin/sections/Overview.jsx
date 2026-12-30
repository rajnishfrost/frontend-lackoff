import { Link } from 'react-router-dom';
import useAdminData from '../useAdminData';
import { Stat, StateMessage } from '../ui';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../config/access';

function AppCard({ app, title, icon, path, children }) {
  const query = useAdminData(app, '/admin/overview');
  return (
    <section className="admin-card">
      <header className="admin-card__head">
        <img src={icon} alt="" />
        <h2>{title}</h2>
        <Link to={path} className="admin-link">
          Manage →
        </Link>
      </header>
      {children(query)}
    </section>
  );
}

const statsOr = ({ data, error, loading, reload }, render) =>
  data ? <div className="admin-stats">{render(data)}</div> : <StateMessage loading={loading} error={error} onRetry={reload} />;

/** All apps at a glance. Storage has no totals endpoint, so it links straight to its users. */
export default function Overview() {
  const { user } = useAuth();
  return (
    <div className="admin-grid">
      {can(user, 'lackoff.accounts.view') && <AppCard app="lackoff" title="Lackoff accounts" icon="/lackoff.svg" path="/admin/lackoff/accounts">
        {(q) =>
          statsOr(q, (d) => (
            <>
              <Stat label="Accounts" value={d.total} />
              <Stat label="Verified" value={d.verified} />
              <Stat label="New in 30 days" value={d.newLast30} />
            </>
          ))
        }
      </AppCard>}
      {can(user, 'myhabits.admin') && <AppCard app="myhabits" title="My Habits" icon="/apps/myhabits.svg" path="/admin/lackoff/accounts">
        {(q) =>
          statsOr(q, (d) => (
            <>
              <Stat label="Users" value={d.users} />
              <Stat label="Active habits" value={d.activeHabits} />
              <Stat label="Done today" value={d.doneToday} />
            </>
          ))
        }
      </AppCard>}
      {can(user, 'familytrees.admin') && <AppCard app="familytrees" title="Family Tree" icon="/apps/familytrees.svg" path="/admin/lackoff/accounts">
        {(q) =>
          statsOr(q, (d) => (
            <>
              <Stat label="Users" value={d.users} />
              <Stat label="Tree members" value={d.members} />
              <Stat label="Public trees" value={d.publicTrees} />
            </>
          ))
        }
      </AppCard>}
      {can(user, 'storage.admin') && <section className="admin-card">
        <header className="admin-card__head">
          <img src="/apps/storage.svg" alt="" />
          <h2>Storage</h2>
          <Link to="/admin/storage/system-storage" className="admin-link">
            Manage →
          </Link>
        </header>
        <p className="admin-muted">The server's disks, shares and roles. Each person's space and folder are on their account page.</p>
      </section>}
    </div>
  );
}
