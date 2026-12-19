import { Link } from 'react-router';
import { PROCESS_STEPS } from '@/content/site';
import { pad2 } from '@/lib/format';
import { useAutoAdvance } from '@/hooks/useAutoAdvance';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHead } from '@/components/ui/SectionHead';
import { Picture } from '@/components/ui/Picture';

export function Process() {
  const [active, setActive] = useAutoAdvance(PROCESS_STEPS.length, 6000);

  return (
    <section className="section" id="process">
      <div className="wrap">
        <SectionHead
          eyebrow="How it works"
          title="From first conversation to a product that scales."
          aside={<Reveal><Link to="/#contact" className="btn btn-ghost">Start your project</Link></Reveal>}
        />
        <div className="proc">
          <div className="steps" role="tablist" aria-label="Our process">
            {PROCESS_STEPS.map((s, i) => (
              <button
                key={s.title}
                type="button"
                role="tab"
                id={`step-tab-${i}`}
                aria-selected={i === active}
                aria-controls="step-panel"
                className={`step${i === active ? ' on' : ''}`}
                onClick={() => setActive(i)}
              >
                <span className="n">{pad2(i + 1)}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <span className="bar" />
              </button>
            ))}
          </div>
          <Reveal className="proc-media" id="step-panel" role="tabpanel" aria-labelledby={`step-tab-${active}`}>
            {PROCESS_STEPS.map((s, i) => (
              <Picture
                key={s.img}
                className={i === active ? 'on' : undefined}
                src={s.img}
                sizes="(max-width: 900px) 100vw, 50vw"
                alt={i === active ? s.alt : ''}
                width="960"
                height="720"
                loading="lazy"
                decoding="async"
              />
            ))}
          </Reveal>
        </div>
      </div>
    </section>
  );
}
