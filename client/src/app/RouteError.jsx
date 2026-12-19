import { useEffect } from 'react';
import { isRouteErrorResponse, Link, useRevalidator, useRouteError } from 'react-router';
import { Seo } from '@/components/ui/Seo';
import { reportError } from '@/lib/errorReporting';

/** Error boundary for all page routes. Header and footer stay visible around it. */
export default function RouteError() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;

  return <ErrorScreen error={error} />;
}

function ErrorScreen({ error }) {
  const revalidator = useRevalidator();
  const busy = revalidator.state === 'loading';
  // ApiError messages are written for users ("Could not reach the server…"); anything else is a bug.
  const apiMessage = error?.name === 'ApiError' ? error.message : null;
  if (import.meta.env.DEV && !apiMessage) console.error(error);
  // ApiErrors (network down, 5xx) are reported by the API itself; anything else is a front-end bug.
  useEffect(() => {
    if (!apiMessage) reportError(error, { route: window.location.pathname });
  }, [error, apiMessage]);
  return (
    <section className="route-status">
      <Seo title="Something went wrong" noindex />
      <div className="box">
        <span className="eyebrow">Error</span>
        <h1>Something went wrong.</h1>
        <p className="lead">{apiMessage || 'Please try again.'} If the problem continues, contact us and we&apos;ll look into it.</p>
        <div className="hero-btns">
          <button type="button" className="btn btn-ink plain" onClick={() => revalidator.revalidate()} disabled={busy}>
            {busy ? 'Trying again…' : 'Try again'}
          </button>
          <Link to="/" className="btn btn-ghost">Go home</Link>
        </div>
      </div>
    </section>
  );
}

export function NotFound() {
  return (
    <section className="route-status">
      <Seo title="Page not found" noindex />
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
