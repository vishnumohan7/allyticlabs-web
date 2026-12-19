import { useRef } from 'react';
import { Link, useLoaderData } from 'react-router';
import { ABOUT_STATS, MANIFESTO, PILLARS, VALUES } from '@/content/about';
import { getTeam } from '@/services/content';
import { pad2 } from '@/lib/format';
import { useScrollFrame } from '@/hooks/useScrollFrame';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHead } from '@/components/ui/SectionHead';
import { LogoMark } from '@/components/ui/Logo';
import { Seo } from '@/components/ui/Seo';
import { breadcrumbLd } from '@/lib/seo';
import { StarIcon } from '@/components/ui/icons';
import './about.css';
import { Picture } from '@/components/ui/Picture';

const WORDS = MANIFESTO.split(' ');

// The team is the page's main content (hero orbit, grid, careers block), so it's awaited:
// the page appears complete instead of shifting in three places.
export async function loader() {
  return { team: await getTeam() };
}

function Orbit({ team }) {
  const outer = team.slice(0, 5);
  const inner = team.slice(5);
  const face = (member, i, n, distance) => (
    <div className="face" key={member.id} style={{ '--a': `${(360 / n) * i}deg`, '--d': distance }}>
      <span><Picture src={member.img} sizes="76px" alt="" width="76" height="76" decoding="async" /></span>
    </div>
  );
  return (
    <div className="orbit" aria-hidden="true">
      <div className="ring">{outer.map((m, i) => face(m, i, outer.length, 'var(--R)'))}</div>
      {inner.length > 0 && <div className="ring r2">{inner.map((m, i) => face(m, i, inner.length, 'calc(var(--R) * .56)'))}</div>}
      <div className="core"><LogoMark /></div>
    </div>
  );
}

/** Words light up one by one as the paragraph scrolls through the viewport. */
function Manifesto() {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  useScrollFrame(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (window.innerHeight * 0.85 - r.top) / (r.height + window.innerHeight * 0.35)));
    const lit = reduce ? WORDS.length : Math.round(p * WORDS.length);
    el.querySelectorAll('span').forEach((w, k) => w.classList.toggle('lit', k < lit));
  });
  return (
    <p className="manifesto" ref={ref}>
      {WORDS.map((w, k) => <span key={k}>{w} </span>)}
    </p>
  );
}

function Team({ team }) {
  const grid = useRef(null);
  const onMove = (e) => {
    const r = grid.current.getBoundingClientRect();
    grid.current.style.setProperty('--mx', `${e.clientX - r.left}px`);
    grid.current.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  const onLeave = () => {
    grid.current.style.setProperty('--mx', '-999px');
    grid.current.style.setProperty('--my', '-999px');
  };
  return (
    <div className="team" ref={grid} onPointerMove={onMove} onPointerLeave={onLeave}>
      {team.map((m, k) => {
        const delay = `${(k % 4) * 90}ms`;
        return (
          <Reveal as="article" className="tm" key={m.id} style={{ transitionDelay: delay }} tabIndex={0}>
            <div className="photo" style={{ transitionDelay: delay }}>
              <Picture src={m.img} sizes="(max-width: 700px) 50vw, 25vw" alt={`Portrait of ${m.name}`} width="600" height="750" loading="lazy" decoding="async" />
              <div className="bio">
                {m.bio}
                {m.linkedinUrl && (
                  <>
                    <br />
                    <a href={m.linkedinUrl} target="_blank" rel="noopener noreferrer" aria-label={`${m.name} on LinkedIn`}>LinkedIn ↗</a>
                  </>
                )}
              </div>
            </div>
            <div className="meta">
              <div><h3>{m.name}</h3><small>{m.role}</small></div>
              <span aria-hidden="true" />
            </div>
          </Reveal>
        );
      })}
    </div>
  );
}

export default function AboutPage() {
  const { team } = useLoaderData();
  return (
    <>
      <Seo
        title="About us"
        description="Meet the AllyticLabs team: engineers, designers and data scientists in Kochi building AI-powered software for growing businesses."
        image="about.jpg"
        jsonLd={breadcrumbLd([['Home', '/'], ['About us', '/about']])}
      />
      <PageHero crumbs={[{ label: 'About us' }]}>
        <div className="ph-grid">
          <div>
            <span className="pill" style={{ marginBottom: 22 }}>About ALLYTICLABS</span>
            <h1>The minds behind the machines</h1>
            <p className="lead">A team of engineers, designers and strategists in Kochi, India, turning ideas into intelligent software for businesses everywhere.</p>
            <div className="hero-btns start">
              <Link to="#team" className="btn btn-ink"><span className="dot"><StarIcon /></span>Meet the team</Link>
              <Link to="/#contact" className="btn btn-ghost">Work with us</Link>
            </div>
          </div>
          <Orbit team={team} />
        </div>
      </PageHero>

      <section className="section">
        <div className="wrap">
          <span className="eyebrow">Who we are</span>
          <Manifesto />
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="pillars">
            {PILLARS.map(([title, text], k) => (
              <Reveal className="pillar" delay={k} key={title}>
                <b>{pad2(k + 1)}</b>
                <h3>{title}</h3>
                <p>{text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section svc-bg" id="team" style={{ overflow: 'hidden' }}>
        <div className="wrap">
          <SectionHead
            eyebrow="Our people"
            title="The faces behind the work."
            aside={<Reveal as="p" className="lead" style={{ maxWidth: 380, fontSize: 16 }}>Hover over a profile to learn more. Placeholder profiles: add each team member&apos;s photo, name, role and bio.</Reveal>}
          />
          <Team team={team} />
        </div>
      </section>

      <section style={{ padding: '16px 0' }}>
        <div className="spot">
          <div className="wrap values-in">
            <SectionHead reveal={false} eyebrow="What drives us" title="Values we build on." />
            <div className="vals">
              {VALUES.map(([title, text], k) => (
                <Reveal className="val" delay={k % 3} key={title}>
                  <i aria-hidden="true">{pad2(k + 1)}</i>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <Reveal className="stats" style={{ margin: 0 }}>
            {ABOUT_STATS.map((s) => (
              <div className="stat" key={s.label}>
                <b className={s.placeholder ? 'ph' : undefined}>{s.value}</b>
                <span>{s.label}</span>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <Reveal className="join">
            <div>
              <span className="eyebrow">Careers</span>
              <h2>Want to be one of the faces?</h2>
              <p>We&apos;re always keen to meet curious engineers, designers and strategists who love building with AI.</p>
              <div className="hero-btns start">
                <Link to="/#contact" className="btn btn-ink plain">Get in touch</Link>
                <Link to="/#contact" className="btn btn-white">View openings</Link>
              </div>
            </div>
            <div className="mini-faces" aria-hidden="true">
              {team.slice(0, 4).map((m) => <Picture key={m.id} src={m.img} sizes="84px" alt="" width="84" height="84" loading="lazy" decoding="async" />)}
              <span className="plus">+</span>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
