import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHead } from '@/components/ui/SectionHead';
import { ChevronIcon } from '@/components/ui/icons';
import { Deferred } from '@/components/ui/Deferred';
import { Picture } from '@/components/ui/Picture';

const GAP = 20;

/** @param {{ items: Promise<Array> }} props  case studies from the API (streamed) */
export function CaseStudies({ items }) {
  const track = useRef(null);

  const scrollByCard = (dir) => {
    const el = track.current;
    const card = el?.querySelector('.case');
    if (card) el.scrollBy({ left: dir * (card.offsetWidth + GAP), behavior: 'smooth' });
  };

  // Click-and-drag scrolling for mouse users (touch already scrolls natively).
  useEffect(() => {
    const el = track.current;
    let down = false;
    let moved = false;
    let startX = 0;
    let startLeft = 0;

    const onDown = (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true;
      moved = false;
      startX = e.clientX;
      startLeft = el.scrollLeft;
    };
    const onMove = (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 5) {
        moved = true;
        el.classList.add('dragging');
      }
      if (moved) el.scrollLeft = startLeft - dx;
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      el.classList.remove('dragging');
    };
    // Swallow the click that ends a drag so it doesn't follow a link.
    const onClick = (e) => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
        moved = false;
      }
    };

    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    el.addEventListener('click', onClick, true);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      el.removeEventListener('click', onClick, true);
    };
  }, []);

  return (
    <section className="section" id="work" style={{ paddingTop: 0 }}>
      <div className="wrap">
        <SectionHead
          eyebrow="Case studies"
          title="Work our clients talk about."
          aside={
            <Reveal className="car-nav">
              <button type="button" className="car-btn" aria-label="Previous case study" onClick={() => scrollByCard(-1)}><ChevronIcon dir="left" /></button>
              <button type="button" className="car-btn" aria-label="Next case study" onClick={() => scrollByCard(1)}><ChevronIcon /></button>
            </Reveal>
          }
        />
      </div>
      <div className="car" ref={track}>
        <Deferred resolve={items} label="case studies" fallback={<CasePlaceholders />}>
          {(list) =>
            list.map((c, i) => (
              <Reveal as="article" className="case" delay={Math.min(i, 3)} key={c.slug}>
                <div className="im">
                  <Picture src={c.img} sizes="(max-width: 700px) 90vw, 600px" alt={c.imgAlt} width="1200" height="800" loading="lazy" decoding="async" draggable="false" />
                </div>
                <div className="bd">
                  <span className="eyebrow">{c.category}</span>
                  <h3>{c.title}</h3>
                  <p>{c.summary}</p>
                  <div className="meta">
                    <b className="ph">{c.result}</b>
                    <span className="arrow-link" title="Case study page coming soon">View case <span aria-hidden="true">↗</span></span>
                  </div>
                </div>
              </Reveal>
            ))
          }
        </Deferred>
        <Reveal as="article" className="case cta" delay={3}>
          <span className="eyebrow">Your project</span>
          <h3>Could be next.</h3>
          <p>Tell us what you&apos;re building and we&apos;ll show you how we&apos;d approach it.</p>
          <div><Link to="/#contact" className="btn btn-ink plain">Start a conversation</Link></div>
        </Reveal>
      </div>
    </section>
  );
}

/** Card-sized blanks so the carousel doesn't jump when the data arrives. */
function CasePlaceholders() {
  return [0, 1, 2].map((i) => <div key={i} className="case case-ph" aria-hidden="true" />);
}
