import { useDeferredValue, useId, useMemo } from 'react';
import { useLoaderData, useSearchParams } from 'react-router';
import { getPosts } from '@/services/content';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { NewsletterForm } from '@/components/ui/NewsletterForm';
import { Seo } from '@/components/ui/Seo';
import { ICON_PATHS } from '@/components/ui/iconPaths';
import { StrokeIcon } from '@/components/ui/icons';
import { FeaturedPost, PostCard } from './PostCards';
import './blog.css';

export async function loader() {
  return { posts: await getPosts() };
}

export default function BlogPage() {
  const { posts } = useLoaderData();
  const searchId = useId();
  // Filters live in the URL (?category=…&q=…) so filtered views can be shared and survive reloads.
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || 'All';
  const query = params.get('q') || '';
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const categories = useMemo(() => ['All', ...new Set(posts.map((p) => p.category))], [posts]);
  const featured = posts.find((p) => p.featured) ?? posts[0];
  const showFeatured = category === 'All' && !deferredQuery;

  const results = useMemo(
    () =>
      posts.filter(
        (p) =>
          (category === 'All' || p.category === category) &&
          `${p.title} ${p.excerpt}`.toLowerCase().includes(deferredQuery) &&
          !(showFeatured && p === featured),
      ),
    [posts, category, deferredQuery, showFeatured, featured],
  );

  const setParam = (key, value) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (!value || value === 'All') next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );

  return (
    <>
      <Seo title="Blog" />
      <PageHero crumbs={[{ label: 'Blog' }]}>
        <h1 style={{ maxWidth: 900 }}>Insights &amp; articles</h1>
        <p className="lead">Ideas, guides and lessons from our work in AI, software and digital growth.</p>
      </PageHero>

      <section className="section" style={{ paddingTop: 72 }}>
        <div className="wrap">
          <div className="blog-tools">
            <div className="sol-tabs" role="group" aria-label="Filter articles by category">
              {categories.map((c) => (
                <button key={c} type="button" className={c === category ? 'on' : undefined} aria-pressed={c === category} onClick={() => setParam('category', c)}>
                  {c}
                </button>
              ))}
            </div>
            <label className="search" htmlFor={searchId}>
              <StrokeIcon d={ICON_PATHS.search} size={18} stroke="currentColor" width={2} />
              <span className="sr-only">Search articles</span>
              <input id={searchId} type="search" placeholder="Search articles" value={query} onChange={(e) => setParam('q', e.target.value)} />
            </label>
          </div>
          <p className="note">Posts marked Sample are placeholders that show the layout. Replace them with your own articles.</p>

          {showFeatured && featured && <FeaturedPost post={featured} className="feat" eager />}

          <div className="bgrid" aria-live="polite">
            {results.length ? (
              results.map((p) => <PostCard key={p.slug} post={p} />)
            ) : (
              <div className="empty">
                No articles match{deferredQuery ? <> “{query}”</> : ''}. Try another search or category.
              </div>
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
