import { Suspense } from 'react';
import { Await, useAsyncError, useRevalidator } from 'react-router';

/**
 * Renders a loader promise with a reserved-height placeholder while it streams in,
 * and a compact "couldn't load — retry" message if it fails. One failing section
 * never takes down the rest of the page.
 *
 *   <Deferred resolve={promise} minHeight={420} label="case studies">{(data) => …}</Deferred>
 */
export function Deferred({ resolve, children, minHeight = 0, label = 'this section', fallback, compact = false }) {
  // Already-resolved data (server render, and hydrating its HTML): render it directly. Going through
  // Suspense would make the server stream the section and swap it in with an inline script.
  if (typeof resolve?.then !== 'function') return children(resolve);
  const placeholder = fallback ?? <div className="deferred-ph" style={{ minHeight }} aria-busy="true" />;
  return (
    <Suspense fallback={placeholder}>
      <Await resolve={resolve} errorElement={<LoadError label={label} minHeight={compact ? 0 : minHeight} compact={compact} />}>
        {children}
      </Await>
    </Suspense>
  );
}

function LoadError({ label, minHeight, compact }) {
  const error = useAsyncError();
  const revalidator = useRevalidator();
  const busy = revalidator.state === 'loading';
  return (
    <div className={`load-error${compact ? ' compact' : ''}`} role="alert" style={{ minHeight }}>
      <p>
        <b>We couldn't load {label}.</b>
        {!compact && <span> {error?.message || 'Please try again.'}</span>}
      </p>
      <button type="button" className="btn-retry" onClick={() => revalidator.revalidate()} disabled={busy}>
        {busy ? 'Retrying…' : 'Try again'}
      </button>
    </div>
  );
}
