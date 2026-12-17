import { Fragment } from 'react';

const COPIES = 4; // track is duplicated so the -50% translate loops seamlessly

/** Infinite horizontal marquee. Purely decorative (aria-hidden); pauses on hover via CSS. */
export function Ticker({ items, renderItem, reverse = false, className = '' }) {
  return (
    <div className={`ticker${reverse ? ' rev' : ''} ${className}`.trim()} aria-hidden="true">
      <div className="ticker-track">
        {Array.from({ length: COPIES }, (_, c) => (
          <Fragment key={c}>{items.map((item, i) => <Fragment key={i}>{renderItem(item)}</Fragment>)}</Fragment>
        ))}
      </div>
    </div>
  );
}
