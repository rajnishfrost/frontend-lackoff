import { lazy } from 'react';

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
      { slug: 'users', label: 'Users', permission: 'storage.admin', component: lazy(() => import('./storage/UserManagement')) },
      { slug: 'system-storage', label: 'System storage', permission: 'storage.admin', component: lazy(() => import('./storage/SystemStorageManagement')) },
      { slug: 'shares', label: 'Shares', permission: 'storage.admin', component: lazy(() => import('./storage/StorageShares')) },
      { slug: 'roles', label: 'Storage roles', permission: 'storage.admin', component: lazy(() => import('./storage/RoleManagement')) },
    ],
  },
  {
    key: 'myhabits',
    name: 'My Habits',
    icon: '/apps/myhabits.svg',
    sections: [{ slug: 'users', label: 'Users', permission: 'myhabits.admin', component: lazy(() => import('./sections/MyHabitsUsers')) }],
  },
  {
    key: 'familytrees',
    name: 'Family Tree',
    icon: '/apps/familytrees.svg',
    sections: [{ slug: 'users', label: 'Users & trees', permission: 'familytrees.admin', component: lazy(() => import('./sections/FamilyTreeUsers')) }],
  },
];

export const OVERVIEW_PERMISSIONS = ['lackoff.accounts.view', 'lackoff.analytics.view'];

export const Overview = lazy(() => import('./sections/Overview'));
