import { Fragment } from 'react';
import { Link } from 'react-router';

/** Gradient hero used at the top of inner pages. Pass `crumbs` to render a breadcrumb trail first. */
export function PageHero({ crumbs, boxClassName = '', children }) {
  return (
    <section className="page-hero">
      <div className={`ph-box ${boxClassName}`.trim()}>
        <div className="wrap">
          {crumbs && <Breadcrumbs items={crumbs} />}
          {children}
        </div>
      </div>
    </section>
  );
}

/** items: [{ label, to? }] — an item without `to` is the current page. */
export function Breadcrumbs({ items }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <Link to="/">Home</Link>
      {items.map((c) => (
        <Fragment key={c.label}>
          <span aria-hidden="true">/</span>
          {c.to ? <Link to={c.to}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
        </Fragment>
      ))}
    </nav>
  );
}
