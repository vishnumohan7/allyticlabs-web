import { Link } from 'react-router';
import { imageUrl } from '@/lib/images';
import { formatDate } from '@/lib/format';
import { Reveal } from '@/components/ui/Reveal';

/** Large horizontal card for the featured article (home page + top of the blog). Styles in global.css. */
export function FeaturedPost({ post, className = '', eager = false }) {
  return (
    <Reveal as={Link} to={`/blog/${post.slug}`} className={`post ${className}`.trim()}>
      <div className="im">
        <img src={imageUrl(post.img)} alt={post.imgAlt ?? ''} width="1200" height="700" loading={eager ? 'eager' : 'lazy'} decoding="async" />
      </div>
      <div className="bd">
        <span className="cat"><b>{post.category}</b> {post.sample ? 'Sample' : formatDate(post.date)}</span>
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
        <img src={imageUrl(post.img)} alt="" width="1200" height="700" loading="lazy" decoding="async" />
      </div>
      <div className="bd">
        <span className="post-meta">
          <b>{post.category}</b>
          {post.sample ? <span className="smp">Sample</span> : formatDate(post.date)}
        </span>
        <h3>{post.title}</h3>
        <p>{post.excerpt}</p>
        <span className="arrow-link">Read article <span aria-hidden="true">↗</span></span>
      </div>
    </Reveal>
  );
}
