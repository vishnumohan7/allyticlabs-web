import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

/** Status tabs with counts, kept in the URL (?status=…). */
export function StatusTabs({ options, counts, current }) {
  const [params] = useSearchParams();
  const href = (status) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    if (status) next.set('status', status);
    else next.delete('status');
    const s = next.toString();
    return s ? `?${s}` : '.';
  };
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return (
    <div className="adm-tabs" role="navigation" aria-label="Filter by status">
      {[['', 'All', total], ...options.map(([v, l]) => [v, l, counts[v] ?? 0])].map(([v, label, n]) => (
        <Link key={v || 'all'} to={href(v)} aria-current={current === v ? 'page' : undefined} className={current === v ? 'on' : undefined}>
          {label} <span>{n}</span>
        </Link>
      ))}
    </div>
  );
}

/** Debounced search input bound to ?q=. */
export function SearchInput({ q, placeholder }) {
  const [, setParams] = useSearchParams();
  const [text, setText] = useState(q);
  const [shown, setShown] = useState(q);
  if (q !== shown) {
    setShown(q);
    setText(q);
  }
  useEffect(() => {
    if (text.trim() === q) return undefined;
    const t = setTimeout(
      () =>
        setParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            next.delete('page');
            if (text.trim()) next.set('q', text.trim());
            else next.delete('q');
            return next;
          },
          { replace: true },
        ),
      300,
    );
    return () => clearTimeout(t);
  }, [text, q, setParams]);
  return (
    <label className="adm-search">
      <span className="sr-only">{placeholder}</span>
      <input type="search" placeholder={placeholder} value={text} maxLength={100} onChange={(e) => setText(e.target.value)} />
    </label>
  );
}

export function Pager({ meta }) {
  const [params] = useSearchParams();
  if (meta.pages <= 1) return null;
  const link = (n) => {
    const next = new URLSearchParams(params);
    if (n > 1) next.set('page', String(n));
    else next.delete('page');
    return `?${next.toString()}`;
  };
  return (
    <nav className="adm-pager" aria-label="Pages">
      {meta.page > 1 ? <Link to={link(meta.page - 1)}>← Previous</Link> : <span />}
      <span>Page {meta.page} of {meta.pages}</span>
      {meta.page < meta.pages ? <Link to={link(meta.page + 1)}>Next →</Link> : <span />}
    </nav>
  );
}
