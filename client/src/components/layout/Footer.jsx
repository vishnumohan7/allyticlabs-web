import { Link, useRouteLoaderData } from 'react-router';
import { COMPANY, FOOTER_COMPANY_LINKS, LEGAL_LINKS } from '@/content/site';
import { Logo } from '@/components/ui/Logo';
import { SocialIcon } from '@/components/ui/icons';
import { NewsletterForm } from '@/components/ui/NewsletterForm';
import { Deferred } from '@/components/ui/Deferred';

const YEAR = new Date().getFullYear();

// Pages that don't exist yet (`to: null`) render as inert placeholder links.
function FooterLink({ to, label }) {
  return to ? <Link to={to}>{label}</Link> : <a href="#" onClick={(e) => e.preventDefault()}>{label}</a>;
}

export function Footer() {
  // Root loader data; undefined when the root route itself errored.
  const solutions = useRouteLoaderData('root')?.solutions;
  return (
    <footer>
      <div className="ft">
        <div className="wrap">
          <div className="ft-top">
            <div>
              <Logo />
              <p className="ft-about">{COMPANY.tagline}</p>
              <div className="socials">
                {COMPANY.socials.map((s) => (
                  <a key={s.label} href={s.href} aria-label={s.label} target="_blank" rel="noopener noreferrer">
                    <SocialIcon name={s.icon} />
                  </a>
                ))}
              </div>
            </div>
            <div>
              <h4>Solutions</h4>
              {solutions && (
                <Deferred resolve={solutions} label="solutions" compact fallback={<ul aria-busy="true" />}>
                  {(list) => (
                    <ul>
                      {list.slice(0, 5).map((s) => (
                        <li key={s.slug}><Link to={`/solutions/${s.slug}`}>{s.title}</Link></li>
                      ))}
                    </ul>
                  )}
                </Deferred>
              )}
            </div>
            <div>
              <h4>Company</h4>
              <ul>
                {FOOTER_COMPANY_LINKS.map((l) => <li key={l.label}><FooterLink {...l} /></li>)}
              </ul>
            </div>
            <div>
              <h4>Newsletter</h4>
              <p className="ft-nl-copy">Trends, tips and insights on AI and digital growth. Subscribe and get 20% off your first project.</p>
              <NewsletterForm />
            </div>
          </div>
          <div className="big" aria-hidden="true">ALLYTICLABS</div>
          <div className="ft-bot">
            <span>© {YEAR} {COMPANY.name}. All rights reserved.</span>
            <span>
              {LEGAL_LINKS.map((l, i) => (
                <span key={l.label}>{i > 0 && ' · '}<FooterLink {...l} /></span>
              ))}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
