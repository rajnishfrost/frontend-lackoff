// What the signed-in account may open, from its Lackoff role (see /auth/me).

/** Lackoff itself is open to everyone; other apps need to be in the role. */
export const canOpenApp = (user, key) =>
  !user || !key || key === 'lackoff' || user.isSuperAdmin || !Array.isArray(user.apps) || user.apps.includes(key);

/** Has this permission (super admins have every one). */
export const can = (user, permission) => !!user && (user.isSuperAdmin || (user.permissions || []).includes(permission));

/** Any admin permission opens lackoff.com/admin. */
export const canUseAdmin = (user) => !!user && (user.isSuperAdmin || (user.permissions || []).length > 0);

// https://storage.lackoff.com (or its local address) -> 'storage'
const HOST_KEYS = { myhabits: 'myhabits', storage: 'storage', familytrees: 'familytrees' };
const LOCAL_PORTS = { 3001: 'myhabits', 3002: 'storage', 3003: 'familytrees' };
export const appKeyFromUrl = (url) => {
  try {
    const u = new URL(url);
    return HOST_KEYS[u.hostname.split('.')[0]] || LOCAL_PORTS[u.port] || null;
  } catch {
    return null;
  }
};
