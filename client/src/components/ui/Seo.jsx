import { useLocation } from 'react-router';
import { COMPANY } from '@/content/site';
import { scriptSafeJson } from '@/app/hydration';
import { absoluteUrl, DEFAULT_DESCRIPTION, SITE_URL } from '@/lib/seo';

const SITE = COMPANY.name;
const DEFAULT_TITLE = `${SITE} — AI-powered IT services`;
const DEFAULT_IMAGE = '/brand/allyticlabs-app-icon.png';

/**
 * Per-page <head> tags. React 19 hoists them into <head>; the server render moves them there too,
 * so crawlers and link previews see the right tags without running JavaScript.
 *
 * @param {object} props
 * @param {string} [props.title]        Page title (site name is appended).
 * @param {string} [props.description]  Meta description (≈ 150 characters).
 * @param {string} [props.path]         Canonical path; defaults to the current pathname.
 * @param {string} [props.image]        Social preview image (bundled name, /uploads/… or URL).
 * @param {'website'|'article'} [props.type]
 * @param {boolean} [props.noindex]     Keep the page out of search results.
 * @param {object|object[]} [props.jsonLd] Structured data (schema.org).
 * @param {{ publishedTime?: string, modifiedTime?: string, section?: string }} [props.article]
 */
export function Seo({ title, description = DEFAULT_DESCRIPTION, path, image, type = 'website', noindex = false, jsonLd, article }) {
  const { pathname } = useLocation();
  const fullTitle = title ? `${title} — ${SITE}` : DEFAULT_TITLE;
  const canonical = SITE_URL + (path ?? (pathname.replace(/\/+$/, '') || '/'));
  const ogImage = absoluteUrl(image || DEFAULT_IMAGE);
  const largeImage = Boolean(image);

  return (
    <>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      {noindex ? <meta name="robots" content="noindex, follow" /> : <link rel="canonical" href={canonical} />}
      <meta property="og:site_name" content={SITE} />
      <meta property="og:type" content={type} />
      <meta property="og:title" content={title || DEFAULT_TITLE} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:locale" content="en_IN" />
      {article?.publishedTime && <meta property="article:published_time" content={article.publishedTime} />}
      {article?.modifiedTime && <meta property="article:modified_time" content={article.modifiedTime} />}
      {article?.section && <meta property="article:section" content={article.section} />}
      <meta name="twitter:card" content={largeImage ? 'summary_large_image' : 'summary'} />
      <meta name="twitter:title" content={title || DEFAULT_TITLE} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={ogImage} />
      {jsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptSafeJson(jsonLd) }} />
      )}
    </>
  );
}
