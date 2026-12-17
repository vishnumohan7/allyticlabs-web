import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { Seo } from '@/components/ui/Seo';

/** Error boundary for all page routes. Header and footer stay visible around it. */
export default function RouteError() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;

  if (import.meta.env.DEV) console.error(error);
  return (
    <section className="route-status">
      <Seo title="Something went wrong" />
      <div className="box">
        <span className="eyebrow">Error</span>
        <h1>Something went wrong.</h1>
        <p className="lead">Please try again. If the problem continues, contact us and we&apos;ll look into it.</p>
        <div className="hero-btns">
          <button type="button" className="btn btn-ink plain" onClick={() => window.location.reload()}>Reload page</button>
          <Link to="/" className="btn btn-ghost">Go home</Link>
        </div>
      </div>
    </section>
  );
}

export function NotFound() {
  return (
    <section className="route-status">
      <Seo title="Page not found" />
      <div className="box">
        <span className="eyebrow">404</span>
        <h1>Page not found.</h1>
        <p className="lead">The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
        <div className="hero-btns">
          <Link to="/" className="btn btn-ink plain">Go home</Link>
          <Link to="/blog" className="btn btn-ghost">Read the blog</Link>
        </div>
      </div>
    </section>
  );
}
