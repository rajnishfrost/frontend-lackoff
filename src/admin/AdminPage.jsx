import { Suspense, useEffect } from 'react';
import { NavLink, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { can, canUseAdmin } from '../config/access';
import { ADMIN_APPS, OVERVIEW_PERMISSIONS, Overview } from './config';
import './storage/storageTheme.css';
import './Admin.css';

/** lackoff.com/admin: one admin panel for every Lackoff product. */
export default function AdminPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { app: appKey, section: sectionSlug } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate(`/login?platform=lackoff&redirect=${encodeURIComponent(window.location.pathname)}`, { replace: true });
    }
  }, [isLoading, isAuthenticated, navigate]);

  if (isLoading || !isAuthenticated) return <div className="admin" aria-busy="true" />;

  if (!canUseAdmin(user)) {
    return (
      <div className="admin admin--denied">
        <h1>No access</h1>
        <p>Your role does not include the admin panel.</p>
        <button className="admin-btn" onClick={() => navigate('/')}>
          Go to home
        </button>
      </div>
    );
  }

  // Only the products and modules this account's role allows.
  const apps = ADMIN_APPS.map((a) => ({ ...a, sections: a.sections.filter((s) => (s.superAdminOnly ? user.isSuperAdmin : can(user, s.permission))) })).filter(
    (a) => a.sections.length
  );
  const showOverview = OVERVIEW_PERMISSIONS.some((p) => can(user, p));
  const firstPath = apps[0] && `/admin/${apps[0].key}/${apps[0].sections[0].slug}`;

  const app = appKey ? apps.find((a) => a.key === appKey) : null;
  if (appKey && !app) return <Navigate to="/admin" replace />;
  if (!app && !showOverview) return <Navigate to={firstPath} replace />;
  const section = app && (app.sections.find((s) => s.slug === sectionSlug) || null);
  if (app && !section) return <Navigate to={`/admin/${app.key}/${app.sections[0].slug}`} replace />;
  const Section = section ? section.component : Overview;

  return (
    <div className="admin">
      <aside className="admin-nav" aria-label="Products">
        <h1 className="admin-nav__title">Admin</h1>
        {showOverview && (
          <NavLink end to="/admin" className="admin-nav__item">
            <span className="admin-nav__dot" aria-hidden="true">◎</span>
            <span>Overview</span>
          </NavLink>
        )}
        <div className="admin-nav__label">Products</div>
        {apps.map((a) => (
          <div key={a.key} className="admin-nav__group">
            <NavLink to={`/admin/${a.key}`} className={() => `admin-nav__item ${a.key === appKey ? 'active' : ''}`}>
              <img src={a.icon} alt="" />
              <span>{a.name}</span>
            </NavLink>
            {a.key === appKey && a.sections.length > 1 && (
              <div className="admin-nav__sub">
                {a.sections.map((s) => (
                  <NavLink key={s.slug} to={`/admin/${a.key}/${s.slug}`} className="admin-nav__subitem">
                    {s.label}
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        ))}
      </aside>

      <section className="admin-main">
        <header className="admin-main__head">
          <h2>
            {app ? (
              <>
                {app.name}
                <span className="admin-main__crumb"> / {section.label}</span>
              </>
            ) : (
              'Overview'
            )}
          </h2>
          {app && app.sections.length > 1 && (
            <nav className="admin-tabs" aria-label={`${app.name} modules`}>
              {app.sections.map((s) => (
                <NavLink key={s.slug} to={`/admin/${app.key}/${s.slug}`} className="admin-tab">
                  {s.label}
                </NavLink>
              ))}
            </nav>
          )}
        </header>
        <div className={`admin-body ${app?.key === 'storage' ? 'admin-body--storage' : ''}`}>
          <Suspense fallback={<div className="admin-state">Loading…</div>}>
            <Section key={`${appKey}/${sectionSlug}`} />
          </Suspense>
        </div>
      </section>
    </div>
  );
}
