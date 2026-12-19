import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { INDUSTRIES, SOLUTION_FILTERS } from '@/content/solutions';
import { pad2 } from '@/lib/format';
import { useInView } from '@/hooks/useInView';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { Reveal } from '@/components/ui/Reveal';
import { ArrowUpRightIcon } from '@/components/ui/icons';
import './solutions-grid.css';
import { Picture } from '@/components/ui/Picture';
import { BANNER_ART } from '@/lib/art';

const EASE = 'cubic-bezier(.2,.7,.2,1)';
const OFFSCREEN = { top: 'translateY(-101%)', bottom: 'translateY(101%)', left: 'translateX(-101%)', right: 'translateX(101%)' };

/** Which edge of `el` is the pointer closest to? */
function nearestEdge(el, e) {
  const r = el.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  const d = { top: y, bottom: r.height - y, left: x, right: r.width - x };
  return Object.keys(d).reduce((a, k) => (d[k] < d[a] ? k : a), 'top');
}

function SolutionCard({ solution, index, hidden, register }) {
  const [viewRef, view] = useInView();
  const fx = useRef(null);
  const hovering = useRef(false);
  const [hover, setHover] = useState(false);
  const reduce = useReducedMotion();

  const setRef = useCallback(
    (el) => {
      viewRef.current = el;
      register(solution.slug, el);
    },
    [viewRef, register, solution.slug],
  );

  const onEnter = (e) => {
    if (e.pointerType !== 'mouse') return;
    const layer = fx.current;
    layer.style.transition = 'none';
    layer.style.transform = OFFSCREEN[nearestEdge(e.currentTarget, e)];
    void layer.offsetWidth; // commit the start position before animating in
    layer.style.transition = '';
    layer.style.transform = 'none';
    hovering.current = true;
    setHover(true);
  };

  const onLeave = (e) => {
    if (e.pointerType !== 'mouse') return;
    fx.current.style.transform = OFFSCREEN[nearestEdge(e.currentTarget, e)];
    hovering.current = false;
    setHover(false);
    e.currentTarget.style.setProperty('--rx', '0deg');
    e.currentTarget.style.setProperty('--ry', '0deg');
  };

  const onMove = (e) => {
    if (e.pointerType !== 'mouse' || reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.setProperty('--ry', `${(px * 10).toFixed(2)}deg`);
    e.currentTarget.style.setProperty('--rx', `${(-py * 10).toFixed(2)}deg`);
  };

  // After the overlay has slid out, drop the inline transform so :focus-visible styling still works.
  const onOverlayEnd = () => {
    if (hovering.current) return;
    const layer = fx.current;
    layer.style.transition = 'none';
    layer.style.transform = '';
    void layer.offsetWidth;
    layer.style.transition = '';
  };

  const cls = ['sc', view !== 'static' && 'rv', index % 3 ? `d${index % 3}` : '', view === 'in' && 'in', hover && 'on', hidden && 'hide'].filter(Boolean).join(' ');

  return (
    <Link
      ref={setRef}
      to={`/solutions/${solution.slug}`}
      className={cls}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onPointerMove={onMove}
    >
      <span className="fx" ref={fx} aria-hidden="true" onTransitionEnd={onOverlayEnd} />
      <div className="top">
        <span className="no" aria-hidden="true">{pad2(index + 1)}</span>
        <Picture className="thumb" src={solution.img} sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw" alt="" width="1200" height="800" loading="lazy" decoding="async" />
      </div>
      <h3>{solution.title}</h3>
      <p>{solution.summary}</p>
      <span className="go"><i><ArrowUpRightIcon /></i>Explore solution</span>
    </Link>
  );
}

export function SolutionsGrid({ solutions }) {
  const [filter, setFilter] = useState('all');
  const cards = useRef(new Map());
  const before = useRef(null);
  const reduce = useReducedMotion();

  const register = useCallback((slug, el) => {
    if (el) cards.current.set(slug, el);
    else cards.current.delete(slug);
  }, []);

  const choose = (key) => {
    if (key === filter) return;
    // FLIP step 1 (First): remember where every visible card is before the layout changes.
    if (!reduce) {
      before.current = new Map(
        [...cards.current].map(([slug, el]) => [slug, el.classList.contains('hide') ? null : el.getBoundingClientRect()]),
      );
    }
    setFilter(key);
  };

  // FLIP steps 2–4 (Last, Invert, Play): runs after React has applied the new filter, before paint.
  useLayoutEffect(() => {
    const first = before.current;
    if (!first) return;
    before.current = null;
    let k = 0;
    for (const s of solutions) {
      if (filter !== 'all' && !s.industries.includes(filter)) continue;
      const el = cards.current.get(s.slug);
      if (!el) continue;
      const from = first.get(s.slug);
      const to = el.getBoundingClientRect();
      if (!from) {
        el.animate([{ opacity: 0, transform: 'translateY(30px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 550, delay: k * 50, easing: EASE, fill: 'backwards' });
      } else if (from.left !== to.left || from.top !== to.top) {
        el.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'none' }], { duration: 600, easing: EASE });
      }
      k++;
    }
  }, [filter, solutions]);

  return (
    <>
      <Reveal className="sol-tabs" role="group" aria-label="Filter solutions by industry">
        {SOLUTION_FILTERS.map((key) => (
          <button key={key} type="button" className={key === filter ? 'on' : undefined} aria-pressed={key === filter} onClick={() => choose(key)}>
            {key === 'all' ? 'All solutions' : INDUSTRIES[key]}
          </button>
        ))}
      </Reveal>
      <div className="sol-grid" style={BANNER_ART}>
        {solutions.map((s, i) => (
          <SolutionCard
            key={s.slug}
            solution={s}
            index={i}
            hidden={filter !== 'all' && !s.industries.includes(filter)}
            register={register}
          />
        ))}
      </div>
    </>
  );
}
