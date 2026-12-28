// Plain helpers shared by the admin sections.

export const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const PLATFORM_LABELS = {
  lackoff: 'Lackoff',
  storage: 'Storage',
  my_habit: 'My Habits',
  family_tree: 'Family Tree',
};

/** Case-insensitive name/email filter. */
export const matches = (row, q) => {
  const s = q.trim().toLowerCase();
  return !s || `${row.name || ''} ${row.email || ''}`.toLowerCase().includes(s);
};

// App keys used by roles and analytics.
export const APP_LABELS = {
  lackoff: 'Lackoff',
  myhabits: 'My Habits',
  storage: 'Storage',
  familytrees: 'Family Tree',
};

export const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '—';

/** "3 mins ago", "2 days ago". */
export const timeAgo = (value) => {
  if (!value) return '—';
  const s = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (s < 60) return 'just now';
  const steps = [
    ['min', 60],
    ['hour', 3600],
    ['day', 86400],
    ['month', 2592000],
    ['year', 31536000],
  ];
  let [label, size] = steps[0];
  for (const [l, sz] of steps) if (s >= sz) [label, size] = [l, sz];
  const n = Math.floor(s / size);
  return `${n} ${label}${n === 1 ? '' : 's'} ago`;
};
