import { Reveal } from './Reveal';

/** Eyebrow + heading block used at the top of most sections, with optional right-hand content. */
export function SectionHead({ eyebrow, title, titleId, center = false, reveal = true, aside }) {
  return (
    <div className="sec-head" style={center ? { justifyContent: 'center' } : undefined}>
      <div className={`t${center ? ' center' : ''}`}>
        {reveal ? (
          <>
            <Reveal as="span" className="eyebrow">{eyebrow}</Reveal>
            <Reveal as="h2" delay={1} className="h2" id={titleId}>{title}</Reveal>
          </>
        ) : (
          <>
            <span className="eyebrow">{eyebrow}</span>
            <h2 className="h2" id={titleId}>{title}</h2>
          </>
        )}
      </div>
      {aside}
    </div>
  );
}
