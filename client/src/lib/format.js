export const slugify = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Publish dates are calendar dates stored at UTC midnight, so format them in UTC
// to avoid showing the previous day in time zones west of Greenwich.
const dateFmt = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

/** "2024-07-09" or "2024-07-09T00:00:00.000Z" -> "July 9, 2024". */
export function formatDate(iso) {
  if (!iso) return '';
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00Z` : iso);
  return Number.isNaN(date.getTime()) ? '' : dateFmt.format(date);
}

/** ISO date part for <time dateTime>. */
export const isoDate = (iso) => (iso ? String(iso).slice(0, 10) : undefined);

export const readTime = (minutes) => (minutes ? `${minutes} min read` : '');

export const pad2 = (n) => String(n).padStart(2, '0');
