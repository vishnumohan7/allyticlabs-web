import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLoaderData, useNavigation, useSearchParams } from 'react-router';
import { getFeaturedPost, getPosts } from '@/services/content';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { NewsletterForm } from '@/components/ui/NewsletterForm';
import { Seo } from '@/components/ui/Seo';
import { ICON_PATHS } from '@/components/ui/iconPaths';
import { StrokeIcon } from '@/components/ui/icons';
import { FeaturedPost, PostCard } from './PostCards';
import './blog.css';

const SEARCH_DEBOUNCE_MS = 300;

/** Filters live in the URL (?category=…&q=…&page=…) so views can be shared, bookmarked and reloaded. */
function readFilters(searchParams) {
  const page = Number.parseInt(searchParams.get('page') ?? '', 10);
  return {
    category: searchParams.get('category')?.slice(0, 60) || '',
    q: searchParams.get('q')?.trim().slice(0, 100) || '',
    page: Number.isFinite(page) && page > 1 ? Math.min(page, 1000) : 1,
  };
}

// Filtering, search and pagination run on the server. The list is awaited (it *is* the page),
// so while new results load the current ones stay on screen, dimmed.
export async function loader({ request }) {
  const filters = readFilters(new URL(request.url).searchParams);
  const showFeatured = !filters.category && !filters.q && filters.page === 1;
  const [result, featured] = await Promise.all([getPosts(filters), showFeatured ? getFeaturedPost() : null]);
  return { ...result, featured, filters };
}

const blogQuery = ({ category, page }) => {
  const s = new URLSearchParams();
  if (category) s.set('category', category);
  if (page > 1) s.set('page', String(page));
  const str = s.toString();
  return str ? `?${str}` : '';
};

const withParams = (prev, changes) => {
  const next = new URLSearchParams(prev);
  for (const [key, value] of Object.entries(changes)) {
    if (!value || value === 1) next.delete(key);
    else next.set(key, String(value));
  }
  return next;
};

export default function BlogPage() {
  const { posts, featured, categories, page, pages, total, filters } = useLoaderData();
  const [params, setParams] = useSearchParams();
  const navigation = useNavigation();
  const loading = navigation.state === 'loading' && navigation.location?.pathname === '/blog';

  // Don't repeat the featured article in the grid underneath it.
  const grid = featured ? posts.filter((p) => p.slug !== featured.slug) : posts;
  const pageHref = (n) => {
    const s = withParams(params, { page: n }).toString();
    return `${s ? `?${s}` : '/blog'}#articles`;
  };

  return (
    <>
      <Seo
        title={[filters.category, 'Blog', page > 1 && `page ${page}`].filter(Boolean).join(' — ')}
        description="Practical articles on AI, machine learning, software, web and mobile development from the AllyticLabs team."
        // Category and page views are real listings; free-text search results are not worth indexing.
        path={`/blog${blogQuery(filters)}`}
        noindex={Boolean(filters.q)}
      />
      <PageHero crumbs={[{ label: 'Blog' }]}>
        <h1 style={{ maxWidth: 900 }}>Insights &amp; articles</h1>
        <p className="lead">Ideas, guides and lessons from our work in AI, software and digital growth.</p>
      </PageHero>

      <section className="section" id="articles" style={{ paddingTop: 72 }}>
        <div className="wrap">
          <div className="blog-tools">
            <div className="sol-tabs" role="group" aria-label="Filter articles by category">
              {['', ...categories].map((c) => {
                const on = c === filters.category;
                return (
                  <button
                    key={c || 'all'}
                    type="button"
                    className={on ? 'on' : undefined}
                    aria-pressed={on}
                    // Each category is its own history entry, so Back undoes a filter.
                    onClick={() => setParams((prev) => withParams(prev, { category: c, page: 1 }), { preventScrollReset: true })}
                  >
                    {c || 'All'}
                  </button>
                );
              })}
            </div>
            <SearchBox
              value={filters.q}
              // Typing replaces the current entry instead of adding one per keystroke.
              onSearch={(q) => setParams((prev) => withParams(prev, { q: q.trim(), page: 1 }), { replace: true, preventScrollReset: true })}
            />
          </div>
          <p className="note">Posts marked Sample are placeholders that show the layout. Replace them with your own articles.</p>

          <div className={`blog-results${loading ? ' is-loading' : ''}`} aria-busy={loading}>
            <h2 className="sr-only">Articles</h2>
            {featured && <FeaturedPost post={featured} className="feat" eager />}

            <p className="sr-only" aria-live="polite">
              {total === 1 ? '1 article' : `${total} articles`}
              {filters.q ? ` matching “${filters.q}”` : ''}
              {filters.category ? ` in ${filters.category}` : ''}
            </p>
            <div className="bgrid">
              {grid.length ? (
                grid.map((p) => <PostCard key={p.slug} post={p} />)
              ) : !featured ? (
                <div className="empty">
                  No articles match{filters.q ? <> “{filters.q}”</> : ''}{filters.category ? <> in {filters.category}</> : ''}. Try another search or category.
                </div>
              ) : null}
            </div>

            {pages > 1 && (
              <nav className="pager" aria-label="Blog pages">
                {page > 1 ? <Link to={pageHref(page - 1)} rel="prev">← Newer</Link> : <span aria-hidden="true" />}
                <span>Page {page} of {pages}</span>
                {page < pages ? <Link to={pageHref(page + 1)} rel="next">Older →</Link> : <span aria-hidden="true" />}
              </nav>
            )}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <Reveal className="subscribe-band">
            <div>
              <h2>Get new articles in your inbox.</h2>
              <p>Subscribe and get 20% off your first project.</p>
            </div>
            <NewsletterForm className="nl-wrap" />
          </Reveal>
        </div>
      </section>
    </>
  );
}

/**
 * Search input with its own state so typing stays instant; the URL (and therefore the API
 * request) is updated once typing pauses. Follows the URL when it changes elsewhere
 * (back button, category reset, shared link).
 */
function SearchBox({ value, onSearch }) {
  const id = useId();
  const [text, setText] = useState(value);
  const [synced, setSynced] = useState(value);
  const [submitted, setSubmitted] = useState(value);
  // Adopt the URL value only when it changed for another reason than our own search,
  // so results arriving mid-typing never overwrite what the user is still typing.
  if (value !== synced) {
    setSynced(value);
    if (value !== submitted) {
      setSubmitted(value);
      setText(value);
    }
  }

  const onSearchRef = useRef(onSearch);
  useEffect(() => {
    onSearchRef.current = onSearch;
  });

  const submit = (raw) => {
    const q = raw.trim();
    setSubmitted(q);
    onSearchRef.current(q);
  };

  useEffect(() => {
    if (text.trim() === submitted) return undefined;
    const t = setTimeout(() => {
      const q = text.trim();
      setSubmitted(q);
      onSearchRef.current(q);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [text, submitted]);

  return (
    <label className="search" htmlFor={id}>
      <StrokeIcon d={ICON_PATHS.search} size={18} stroke="currentColor" width={2} />
      <span className="sr-only">Search articles</span>
      <input
        id={id}
        type="search"
        placeholder="Search articles"
        maxLength={100}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit(text)}
      />
    </label>
  );
}
