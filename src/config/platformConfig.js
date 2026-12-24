import { envUrl } from './envUrl';

export const PLATFORMS = {
  lackoff: {
    key: 'lackoff',
    signupValue: 'lackoff',
    redirectUrl: '/',
    isExternal: false,
  },
  myhabits: {
    key: 'myhabits',
    signupValue: 'my_habit',
    redirectUrl: envUrl('https://myhabits.lackoff.com'),
    isExternal: true,
  },
  storage: {
    key: 'storage',
    signupValue: 'storage',
    redirectUrl: envUrl('https://storage.lackoff.com'),
    isExternal: true,
  },
  familytrees: {
    key: 'familytrees',
    signupValue: 'family_tree',
    redirectUrl: envUrl('https://familytrees.lackoff.com'),
    isExternal: true,
  },
};

export const DEFAULT_PLATFORM = 'lackoff';

export function resolvePlatform(platformParam) {
  if (!platformParam) return PLATFORMS[DEFAULT_PLATFORM];
  const normalized = platformParam.toLowerCase().trim();
  return PLATFORMS[normalized] || PLATFORMS[DEFAULT_PLATFORM];
}
