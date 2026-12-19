// Site URL helpers and schema.org (JSON-LD) builders for <Seo>.
import { COMPANY } from '@/content/site';
import { imageUrl } from '@/lib/images';

const SITE = COMPANY.name;
export const DEFAULT_DESCRIPTION = 'AllyticLabs builds AI, software, web and mobile solutions for growing businesses. Based in Kochi, India.';

/** Public origin of the website, used for canonical and social-preview URLs (set per deployment). */
export const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://allyticlabs.com').replace(/\/$/, '');

/** Absolute URL for a path, bundled image name or uploaded image. */
export const absoluteUrl = (pathOrImage) => {
  const url = pathOrImage.startsWith('/') && !pathOrImage.startsWith('/uploads/') ? pathOrImage : imageUrl(pathOrImage);
  return /^https?:\/\//.test(url) ? url : SITE_URL + url;
};

/* ---------- schema.org builders ---------- */

const ORG_ID = `${SITE_URL}/#organization`;

export const organizationLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': ORG_ID,
  name: SITE,
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/brand/allyticlabs-app-icon.png`,
  description: DEFAULT_DESCRIPTION,
  telephone: COMPANY.phone,
  address: { '@type': 'PostalAddress', streetAddress: COMPANY.address, addressLocality: 'Kochi', addressRegion: 'Kerala', addressCountry: 'IN' },
  sameAs: COMPANY.socials.map((s) => s.href).filter((href) => /^https?:\/\//.test(href)),
});

export const websiteLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE,
  url: `${SITE_URL}/`,
  publisher: { '@id': ORG_ID },
});

export const breadcrumbLd = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE_URL + path })),
});

export const articleLd = (post, path) => ({
  '@context': 'https://schema.org',
  '@type': 'BlogPosting',
  headline: post.title,
  description: post.excerpt,
  image: post.img ? [absoluteUrl(post.img)] : undefined,
  datePublished: post.publishedAt,
  dateModified: post.updatedAt || post.publishedAt,
  articleSection: post.category,
  author: post.author ? { '@type': 'Person', name: post.author } : { '@id': ORG_ID },
  publisher: { '@id': ORG_ID },
  mainEntityOfPage: SITE_URL + path,
});

export const serviceLd = (solution, path) => ({
  '@context': 'https://schema.org',
  '@type': 'Service',
  name: solution.title,
  description: solution.summary || solution.tagline,
  image: solution.img ? absoluteUrl(solution.img) : undefined,
  provider: { '@id': ORG_ID },
  areaServed: 'Worldwide',
  url: SITE_URL + path,
});
