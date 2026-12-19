import { Link } from 'react-router';
import { ABOUT_CHECKS, HOME_STATS, SERVICES, SPOTLIGHT_POINTS } from '@/content/site';
import { pad2 } from '@/lib/format';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHead } from '@/components/ui/SectionHead';
import { CountUp } from '@/components/ui/CountUp';
import { ICON_PATHS } from '@/components/ui/iconPaths';
import { StrokeIcon } from '@/components/ui/icons';
import { Picture } from '@/components/ui/Picture';

export function Stats() {
  return (
    <div className="wrap">
      <Reveal className="stats">
        {HOME_STATS.map((s) => (
          <div className="stat" key={s.label}>
            <b className={s.placeholder ? 'ph' : undefined}>{s.countTo ? <CountUp to={s.countTo} /> : s.value}</b>
            <span>{s.label}</span>
          </div>
        ))}
      </Reveal>
    </div>
  );
}

export function AboutIntro() {
  return (
    <section className="section" id="about">
      <div className="wrap about">
        <Reveal className="about-media">
          <Picture src="about.jpg" sizes="(max-width: 900px) 100vw, 50vw" alt="Abstract illustration of a glowing core connected to a network of nodes" width="1200" height="960" loading="lazy" decoding="async" />
          <div className="badge">
            <span className="ic"><StrokeIcon d={ICON_PATHS.shield} size={22} width={2} /></span>
            <div><b>Built on trust</b><small>Creativity + analytics</small></div>
          </div>
        </Reveal>
        <div className="about-c">
          <Reveal as="span" className="eyebrow">About AllyticLabs</Reveal>
          <Reveal as="h2" className="h2" delay={1}>Connect with the visionaries driving innovative IT solutions.</Reveal>
          <Reveal as="p" className="lead" delay={2}>
            Founded to redefine IT excellence, we deliver client-centric, transformative technology and grow through sustainable, long-term partnerships around the world.
          </Reveal>
          <Reveal as="ul" className="checks" delay={3}>
            {ABOUT_CHECKS.map((c) => <li key={c}><span className="tick" aria-hidden="true">✓</span>{c}</li>)}
          </Reveal>
          <Reveal className="actions" delay={3}>
            <Link to="/about#team" className="btn btn-ink plain">Meet the team</Link>
            <Link to="/#process" className="btn btn-ghost">How we work</Link>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function Services() {
  return (
    <section className="section svc-bg" id="services">
      <div className="wrap">
        <SectionHead center eyebrow="What we do" title="Services built for the age of intelligence." />
        <div className="svc-grid">
          {SERVICES.map((s, i) => (
            <Reveal as="article" className="svc" delay={i % 3} key={s.title}>
              <span className="num" aria-hidden="true">{pad2(i + 1)}</span>
              <span className="ic"><StrokeIcon d={s.icon} size={26} width={1.6} /></span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
              <Link to="/#contact" className="arrow-link">Discuss your project <span aria-hidden="true">↗</span></Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Spotlight() {
  return (
    <section style={{ padding: '16px 0' }}>
      <div className="spot">
        <div className="wrap spot-in">
          <div>
            <Reveal as="span" className="eyebrow">AI solutions</Reveal>
            <Reveal as="h2" className="h2" delay={1}>Turn your data into decisions, automatically.</Reveal>
            <Reveal as="p" className="lead" delay={2}>
              We design AI and machine learning systems that plug into how you already work, from forecasting and analytics dashboards to intelligent automation inside your apps.
            </Reveal>
            <Reveal as="ul" className="spot-list" delay={2}>
              {SPOTLIGHT_POINTS.map((p) => <li key={p}><span className="tick" aria-hidden="true">✓</span>{p}</li>)}
            </Reveal>
            <Reveal delay={3}><Link to="/#contact" className="btn btn-white">Talk to an AI specialist</Link></Reveal>
          </div>
          <Reveal className="spot-media" delay={2}>
            <Picture src="case-ai.jpg" sizes="(max-width: 900px) 100vw, 50vw" alt="Illustration of an AI analytics dashboard with a growth chart and progress rings" width="1200" height="800" loading="lazy" decoding="async" />
            <span className="live"><i />Live insights</span>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
