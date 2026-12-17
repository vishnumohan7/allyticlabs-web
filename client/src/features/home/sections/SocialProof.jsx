import { INDUSTRY_ROWS, TESTIMONIALS } from '@/content/site';
import { useAutoAdvance } from '@/hooks/useAutoAdvance';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHead } from '@/components/ui/SectionHead';
import { Ticker } from '@/components/ui/Ticker';

export function Industries() {
  return (
    <section className="ind" aria-labelledby="ind-title">
      <div className="wrap" style={{ marginBottom: 48 }}>
        <SectionHead
          eyebrow="Industries we serve"
          title="Expertise across every sector we touch."
          titleId="ind-title"
          aside={<Reveal as="p">Deep analysis of technology, innovation and business expansion, tailored to how your industry works.</Reveal>}
        />
        {/* Screen-reader friendly list; the tickers below are decorative duplicates. */}
        <ul className="sr-only">{INDUSTRY_ROWS.flat().map((name) => <li key={name}>{name}</li>)}</ul>
      </div>
      {INDUSTRY_ROWS.map((row, i) => (
        <Ticker key={i} reverse={i % 2 === 1} items={row} renderItem={(name) => <span className="tag"><i />{name}</span>} />
      ))}
    </section>
  );
}

export function Testimonials() {
  const [active, setActive] = useAutoAdvance(TESTIMONIALS.length, 7000);
  const t = TESTIMONIALS[active];

  return (
    <section className="section">
      <div className="wrap">
        <SectionHead center eyebrow="Client stories" title="Words from our clients." />
        <div className="tst">
          {/* key re-mounts the slide so the fade-in animation replays */}
          <figure className="tst-slide" key={active} style={{ margin: 0 }}>
            <div className="qmark" aria-hidden="true">“</div>
            <blockquote>{t.quote}</blockquote>
            <figcaption className="who">
              <span className="av" aria-hidden="true">{t.name[0]}</span>
              <div><b>{t.name}</b><small>{t.role}</small></div>
            </figcaption>
          </figure>
          <div className="dots">
            {TESTIMONIALS.map((item, i) => (
              <button
                key={item.name}
                type="button"
                className={i === active ? 'on' : undefined}
                aria-label={`Show testimonial ${i + 1}`}
                aria-current={i === active ? 'true' : undefined}
                onClick={() => setActive(i)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
