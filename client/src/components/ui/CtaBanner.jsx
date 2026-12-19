import { Link } from 'react-router';
import { COMPANY } from '@/content/site';
import { StarIcon } from './icons';
import { Reveal } from './Reveal';
import { BANNER_ART } from '@/lib/art';

/** Dark image banner with a "book a call" call to action. */
export function CtaBanner({ title, text, pill, checks, compact = false, titleId }) {
  return (
    <Reveal as="section" className={`banner${compact ? ' compact' : ''}`} aria-labelledby={titleId} style={BANNER_ART}>
      <div className="banner-in">
        {pill && (
          <span className="pill" style={{ background: 'rgba(255,255,255,.12)', color: '#fff' }}>
            <i /> {pill}
          </span>
        )}
        <h2 id={titleId}>{title}</h2>
        <p>{text}</p>
        <div className="hero-btns">
          <Link to="/#contact" className="btn btn-ink btn-on-dark">
            <span className="dot"><StarIcon /></span>Book a strategy call
          </Link>
          <a href={COMPANY.phoneHref} className="btn btn-ghost btn-ghost-dark">Call {COMPANY.phone}</a>
        </div>
        {checks && (
          <div className="checks2">
            {checks.map((c) => <span key={c}>✓ {c}</span>)}
          </div>
        )}
      </div>
    </Reveal>
  );
}
