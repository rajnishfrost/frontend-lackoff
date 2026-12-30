import { lazy } from 'react';

// Every app uses the one Lackoff account, so people are managed in one place:
// Lackoff -> Accounts (each account's page shows its habits, family tree and
// Storage settings). Apps list only what is theirs alone.
//
// Products managed from lackoff.com/admin. Each product lists its own modules
// (shown under it in the left menu), so the screen depends on the product chosen.
// `permission` is what a role needs to open the module; `superAdminOnly` modules
// are for the one super admin (who opens everything).
// Add a product or module here; add its permission in backend utils/permissions.js.
export const ADMIN_APPS = [
  {
    key: 'lackoff',
    name: 'Lackoff',
    icon: '/lackoff.svg',
    sections: [
      { slug: 'analytics', label: 'Analytics', permission: 'lackoff.analytics.view', component: lazy(() => import('./sections/Analytics')) },
      { slug: 'accounts', label: 'Accounts', permission: 'lackoff.accounts.view', component: lazy(() => import('./sections/LackoffAccounts')) },
      { slug: 'roles', label: 'Roles & permissions', superAdminOnly: true, component: lazy(() => import('./sections/Roles')) },
      { slug: 'apps', label: 'Home page apps', permission: 'lackoff.apps.manage', component: lazy(() => import('./sections/LackoffApps')) },
    ],
  },
  {
    key: 'storage',
    name: 'Storage',
    icon: '/apps/storage.svg',
    sections: [
      { slug: 'system-storage', label: 'System storage', permission: 'storage.admin', component: lazy(() => import('./storage/SystemStorageManagement')) },
      { slug: 'shares', label: 'Shares', permission: 'storage.admin', component: lazy(() => import('./storage/StorageShares')) },
      { slug: 'roles', label: 'Storage roles', permission: 'storage.admin', component: lazy(() => import('./storage/RoleManagement')) },
    ],
  },
];

export const OVERVIEW_PERMISSIONS = ['lackoff.accounts.view', 'lackoff.analytics.view'];

export const Overview = lazy(() => import('./sections/Overview'));
