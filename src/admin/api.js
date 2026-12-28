// Calls from lackoff.com/admin to each app's API, signed with the Lackoff
// session token. Every app asks Lackoff whether the caller is a super admin.
export const API_BASES = {
  lackoff: import.meta.env.VITE_API_URL || '/api',
  storage: import.meta.env.VITE_STORAGE_API_URL || 'https://api.storage.lackoff.com/api',
  myhabits: import.meta.env.VITE_MYHABITS_API_URL || 'https://api.myhabits.lackoff.com/api',
  familytrees: import.meta.env.VITE_FAMILYTREES_API_URL || 'https://api.familytrees.lackoff.com/api/v1',
};

const token = () => {
  try {
    return JSON.parse(localStorage.getItem('user'))?.token || '';
  } catch {
    return '';
  }
};

export async function adminFetch(app, path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API_BASES[app]}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token()}`,
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}
