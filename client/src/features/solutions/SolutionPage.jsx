import { data, Link, useLoaderData } from 'react-router';
import { DELIVERY_FLOW, INDUSTRIES, SOLUTION_FAQ } from '@/content/solutions';
import { getSolution } from '@/services/content';
import { pad2 } from '@/lib/format';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHead } from '@/components/ui/SectionHead';
import { CtaBanner } from '@/components/ui/CtaBanner';
import { Seo } from '@/components/ui/Seo';
import { breadcrumbLd, serviceLd } from '@/lib/seo';
import { StarIcon } from '@/components/ui/icons';
import './solution-page.css';
import { Picture } from '@/components/ui/Picture';

export async function loader({ params }) {
  const result = await getSolution(params.slug);
  if (!result) throw data('Solution not found', { status: 404 });
  return result;
}

export default function SolutionPage() {
  const { solution: s, index, prev, next, related } = useLoaderData();

  return (
    <>
      <Seo
        title={s.title}
        description={s.summary}
        image={s.img}
        jsonLd={[serviceLd(s, `/solutions/${s.slug}`), breadcrumbLd([['Home', '/'], ['Solutions', '/#solutions'], [s.title, `/solutions/${s.slug}`]])]}
      />
      <PageHero crumbs={[{ label: 'Solutions', to: '/#solutions' }, { label: s.title }]}>
        <div className="ph-grid">
          <div>
            <span className="pill" style={{ marginBottom: 22 }}>Solution {pad2(index + 1)}</span>
            <h1>{s.title}</h1>
            <p className="lead">{s.summary}</p>
            <div className="hero-btns start">
              <Link to="/#contact" className="btn btn-ink"><span className="dot"><StarIcon /></span>Discuss this solution</Link>
              <Link to="#capabilities" className="btn btn-ghost">See capabilities</Link>
            </div>
          </div>
          {/* Above the fold: load eagerly with high priority (LCP image). */}
          <Picture className="ph-img" src={s.img} sizes="(max-width: 900px) 100vw, 50vw" alt={`Illustration for ${s.title}`} width="1200" height="800" fetchPriority="high" />
        </div>
      </PageHero>

      <section className="section">
        <div className="wrap two">
          <div>
            <Reveal as="span" className="eyebrow">Overview</Reveal>
            <Reveal as="h2" className="h2" delay={1} style={{ marginTop: 14 }}>The challenge we solve.</Reveal>
          </div>
          <div>
            <Reveal as="p" className="lead overview-lead">{s.intro}</Reveal>
            <Reveal className="tags overview-tags">
              {s.industries.map((k) => <span key={k}>{INDUSTRIES[k]}</span>)}
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section svc-bg" id="capabilities">
        <div className="wrap">
          <SectionHead eyebrow="Key capabilities" title="What's included." />
          <div className="cap-grid">
            {s.capabilities.map(({ title, text }, k) => (
              <Reveal className="cap" delay={k % 2} key={title}>
                <span className="ic">{pad2(k + 1)}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <SectionHead eyebrow="How we deliver" title="A proven, step-by-step approach." />
          <div className="flow">
            {DELIVERY_FLOW.map(([title, text], k) => (
              <Reveal delay={k % 3} key={title}>
                <b>{pad2(k + 1)} STEP</b>
                <h3>{title}</h3>
                <p>{text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap two">
          <div>
            <Reveal as="span" className="eyebrow">Use cases</Reveal>
            <Reveal as="h2" className="h2" delay={1} style={{ margin: '14px 0 36px' }}>Where it makes a difference.</Reveal>
            <div className="uses">
              {s.useCases.map(({ title, text }) => (
                <Reveal className="use" key={title}><h3>{title}</h3><p>{text}</p></Reveal>
              ))}
            </div>
          </div>
          <Reveal className="deliv-card" delay={1}>
            <span className="eyebrow">What you get</span>
            <ul className="deliv">
              {s.deliverables.map((d) => <li key={d}><span className="tick" aria-hidden="true">✓</span>{d}</li>)}
            </ul>
            <Link to="/#contact" className="btn btn-ink plain">Request a proposal</Link>
          </Reveal>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap two">
          <div>
            <Reveal as="span" className="eyebrow">FAQ</Reveal>
            <Reveal as="h2" className="h2" delay={1} style={{ marginTop: 14 }}>Common questions.</Reveal>
          </div>
          <Reveal className="faq">
            {SOLUTION_FAQ.map(([q, a], k) => (
              <details key={q} open={k === 0}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <CtaBanner compact title="Let's build it for your business." text="Book a strategy call and we'll map out the right approach for your goals." />
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <nav className="pn" aria-label="More solutions">
            <Link to={`/solutions/${prev.slug}`}><small>← Previous solution</small><b>{prev.title}</b></Link>
            <Link className="r" to={`/solutions/${next.slug}`}><small>Next solution →</small><b>{next.title}</b></Link>
          </nav>
          <SectionHead
            reveal={false}
            eyebrow="Explore more"
            title="Other solutions."
            aside={<Link to="/#solutions" className="arrow-link">All solutions <span aria-hidden="true">↗</span></Link>}
          />
          <div className="mini">
            {related.map((x) => (
              <Link key={x.slug} to={`/solutions/${x.slug}`}>
                <Picture src={x.img} sizes="(max-width: 900px) 100vw, 33vw" alt="" width="1200" height="800" loading="lazy" decoding="async" />
                <div><h3>{x.title}</h3><p>{x.summary}</p></div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
