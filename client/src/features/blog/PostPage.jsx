import { useRef, useState } from 'react';
import { data, Link, useLoaderData } from 'react-router';
import { getPost } from '@/services/content';
import { readTime } from '@/lib/format';
import { useScrollFrame } from '@/hooks/useScrollFrame';
import { Breadcrumbs } from '@/components/ui/PageHero';
import { SectionHead } from '@/components/ui/SectionHead';
import { Seo } from '@/components/ui/Seo';
import { articleLd, breadcrumbLd } from '@/lib/seo';
import { PostCard, PostDate } from './PostCards';
import './blog.css';
import { Picture } from '@/components/ui/Picture';

export async function loader({ params }) {
  const result = await getPost(params.slug);
  if (!result) throw data('Article not found', { status: 404 });
  return result;
}

function CopyLinkButton() {
  const [label, setLabel] = useState('Copy link');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href.split('#')[0]);
      setLabel('Link copied ✓');
    } catch {
      setLabel('Copy not available');
    }
  };
  return <button type="button" onClick={copy}>{label}</button>;
}

export default function PostPage() {
  const { post, related } = useLoaderData();
  // The API renders the Markdown body to sanitised HTML and lists its h2 headings for the contents.
  const sections = post.toc ?? [];
  const progress = useRef(null);
  const article = useRef(null);
  const toc = useRef(null);

  // Reading progress bar + table-of-contents highlight, updated once per frame via refs (no re-renders).
  useScrollFrame(() => {
    const art = article.current;
    if (!art) return;
    const r = art.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - window.innerHeight)));
    if (progress.current) progress.current.style.transform = `scaleX(${p})`;

    const links = toc.current?.querySelectorAll('a');
    if (!links?.length) return;
    let current = 0;
    sections.forEach((s, i) => {
      const h = document.getElementById(s.id);
      if (h && h.getBoundingClientRect().top < 160) current = i;
    });
    links.forEach((a, i) => a.classList.toggle('on', i === current));
  });

  const path = `/blog/${post.slug}`;
  return (
    <>
      <Seo
        title={post.title}
        description={post.excerpt}
        image={post.img}
        type="article"
        article={{ publishedTime: post.publishedAt ?? undefined, modifiedTime: post.updatedAt ?? undefined, section: post.category }}
        // Sample posts are placeholder text: keep them out of search results until replaced.
        noindex={post.isSample}
        jsonLd={[articleLd(post, path), breadcrumbLd([['Home', '/'], ['Blog', '/blog'], [post.title, path]])]}
      />
      <div className="read-prog" ref={progress} aria-hidden="true" />
      <section className="page-hero">
        <div className="ph-box art-box">
          <div className="wrap">
            <div className="art-hero">
              <Breadcrumbs items={[{ label: 'Blog', to: '/blog' }, { label: post.category }]} />
              <h1>{post.title}</h1>
              <div className="meta-row">
                <span>{post.category}</span><span aria-hidden="true">·</span>
                <span>{post.isSample ? 'Sample post' : <PostDate post={post} />}</span><span aria-hidden="true">·</span>
                <span>{readTime(post.readMinutes)}</span><span aria-hidden="true">·</span>
                <span>AllyticLabs team</span>
              </div>
            </div>
          </div>
        </div>
      </section>
      <div className="cover">
        <Picture src={post.img} sizes="(max-width: 1240px) 100vw, 1200px" alt={post.imgAlt ?? ''} width="1200" height="700" fetchPriority="high" />
      </div>

      <div className="art">
        <nav className="toc" ref={toc} aria-label="On this page">
          <span>On this page</span>
          {sections.map((s) => <Link key={s.id} to={`#${s.id}`}>{s.text}</Link>)}
        </nav>
        <article className="prose" ref={article}>
          {post.isSample && <p className="note">Placeholder article text to show the layout. Replace it with your published post.</p>}
          {/* Sanitised by the API (sanitize-html allow-list), so it is safe to inject. */}
          <div className="prose-body" dangerouslySetInnerHTML={{ __html: post.bodyHtml ?? '' }} />
          <div className="author">
            <span className="av" aria-hidden="true">A</span>
            <div><b>AllyticLabs team</b><small>AI, software and digital growth specialists in Kochi, India</small></div>
          </div>
          <div className="share">
            <b>Share</b>
            <CopyLinkButton />
            <Link className="btn btn-ink plain" to="/#contact">Talk to our team</Link>
          </div>
        </article>
      </div>

      <section className="section" style={{ paddingTop: 60 }}>
        <div className="wrap">
          <SectionHead
            reveal={false}
            eyebrow="Keep reading"
            title="Related articles."
            aside={<Link to="/blog" className="arrow-link">All articles <span aria-hidden="true">↗</span></Link>}
          />
          <div className="bgrid">
            {related.map((p) => <PostCard key={p.slug} post={p} />)}
          </div>
        </div>
      </section>
    </>
  );
}
