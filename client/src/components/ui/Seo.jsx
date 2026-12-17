const SITE = 'AllyticLabs';
const DEFAULT_TITLE = `${SITE} — AI-powered IT services`;

/**
 * Per-page document title. React 19 hoists <title> into <head> automatically.
 * (The default description/OG tags live in index.html; per-page meta comes with prerendering in Phase 5.)
 */
export function Seo({ title }) {
  return <title>{title ? `${title} — ${SITE}` : DEFAULT_TITLE}</title>;
}
