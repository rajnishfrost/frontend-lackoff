import { envUrl } from './envUrl';

// Apps in the Lackoff family, shown in the 9-dots launcher.
// Add a new app here when it goes live; the current app is hidden automatically.
export const CURRENT_APP = 'lackoff';

// Other apps open through the Lackoff login page, which hands over the current
// Lackoff session, so every app is signed in as the same account.
const via = (platform) => envUrl(`https://lackoff.com/login?platform=${platform}`);

export const APPS = [
  { key: 'lackoff', name: 'Lackoff', url: envUrl('https://lackoff.com'), icon: '/lackoff.svg' },
  { key: 'myhabits', name: 'My Habits', url: via('myhabits'), icon: '/apps/myhabits.svg' },
  { key: 'storage', name: 'Storage', url: via('storage'), icon: '/apps/storage.svg' },
  { key: 'familytrees', name: 'Family Tree', url: via('familytrees'), icon: '/apps/familytrees.svg' },
];
