import { slugify } from '@/lib/format';

export { slugify };

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const dateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export const formatDateTime = (iso) => (iso ? dateTime.format(new Date(iso)) : '—');

/** "5 min ago", "yesterday", or a date for anything older than a week. */
export function timeAgo(iso) {
  if (!iso) return '—';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 172800) return 'yesterday';
  if (s < 604800) return `${Math.floor(s / 86400)} days ago`;
  return dateOnly.format(new Date(iso));
}

/** ISO string ⇄ value of <input type="datetime-local"> (local time, minutes precision). */
export function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const fromLocalInput = (value) => (value ? new Date(value).toISOString() : null);

/** Only paths inside the admin area are valid "next" targets (prevents open redirects). */
export const safeNext = (next) => (next && next.startsWith('/admin') && !next.startsWith('//') ? next : '/admin');

/** status/q/page from a list URL; unknown statuses are ignored. */
export function readListParams(request, statuses) {
  const url = new URL(request.url);
  const status = url.searchParams.get('status');
  return {
    status: statuses.includes(status) ? status : '',
    q: url.searchParams.get('q')?.trim() ?? '',
    page: Math.max(1, Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1),
  };
}
