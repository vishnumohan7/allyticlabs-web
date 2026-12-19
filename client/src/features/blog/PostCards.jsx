import { Link } from 'react-router';
import { formatDate, isoDate } from '@/lib/format';
import { Reveal } from '@/components/ui/Reveal';
import { Picture } from '@/components/ui/Picture';

export function PostDate({ post }) {
  return post.publishedAt ? <time dateTime={isoDate(post.publishedAt)}>{formatDate(post.publishedAt)}</time> : null;
}

/** Large horizontal card for the featured article (home page + top of the blog). Styles in global.css. */
export function FeaturedPost({ post, className = '', eager = false }) {
  return (
    <Reveal as={Link} to={`/blog/${post.slug}`} className={`post ${className}`.trim()}>
      <div className="im">
        <Picture src={post.img} sizes="(max-width: 900px) 100vw, 60vw" alt={post.imgAlt ?? ''} width="1200" height="700" loading={eager ? 'eager' : 'lazy'} decoding="async" />
      </div>
      <div className="bd">
        <span className="cat"><b>{post.category}</b> {post.isSample ? 'Sample' : <PostDate post={post} />}</span>
        <h3>{post.title}</h3>
        <p className="lead" style={{ fontSize: 16 }}>{post.excerpt}</p>
        <span className="arrow-link">Read article <span aria-hidden="true">↗</span></span>
      </div>
    </Reveal>
  );
}

/** Grid card for the blog index and "related articles". Styles in blog.css. */
export function PostCard({ post }) {
  return (
    <Reveal as={Link} to={`/blog/${post.slug}`} className="bcard">
      <div className="im">
        <Picture src={post.img} sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw" alt="" width="1200" height="700" loading="lazy" decoding="async" />
      </div>
      <div className="bd">
        <span className="post-meta">
          <b>{post.category}</b>
          {post.isSample ? <span className="smp">Sample</span> : <PostDate post={post} />}
        </span>
        <h3>{post.title}</h3>
        <p>{post.excerpt}</p>
        <span className="arrow-link">Read article <span aria-hidden="true">↗</span></span>
      </div>
    </Reveal>
  );
}
