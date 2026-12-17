import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { NAV_LINKS } from '@/content/site';
import { useScrollFrame } from '@/hooks/useScrollFrame';
import { Logo } from '@/components/ui/Logo';
import { ICON_PATHS } from '@/components/ui/iconPaths';

const HOME_SECTIONS = NAV_LINKS.filter((l) => l.section).map((l) => l.section);

export function Header() {
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('');

  useScrollFrame(() => setScrolled(window.scrollY > 40));

  // On the home page, highlight the nav item for the section in the middle of the viewport.
  useEffect(() => {
    if (pathname !== '/') return undefined;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActiveSection(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    );
    HOME_SECTIONS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [pathname]);

  // Close the mobile menu with Escape.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const isActive = (link) =>
    pathname === '/' ? link.section === activeSection : Boolean(link.match && pathname.startsWith(link.match));

  const links = (onClick) =>
    NAV_LINKS.map((link) => (
      <Link
        key={link.label}
        to={link.to}
        className={isActive(link) ? 'active' : undefined}
        aria-current={isActive(link) && !link.section ? 'page' : undefined}
        onClick={onClick}
      >
        {link.label}
      </Link>
    ));

  return (
    <>
      <header className={`hdr${scrolled ? ' scrolled' : ''}`}>
        <div className="hdr-in">
          <Logo />
          <nav className="nav" aria-label="Main">{links()}</nav>
          <div className="hdr-cta">
            <Link to="/#contact" className="btn btn-contact">
              Contact us <span className="dot" aria-hidden="true">↗</span>
            </Link>
            <button
              type="button"
              className="burger"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mnav"
              onClick={() => setMenuOpen((o) => !o)}
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d={menuOpen ? ICON_PATHS.close : ICON_PATHS.menu} />
              </svg>
            </button>
          </div>
        </div>
      </header>
      <nav id="mnav" className={`mnav${menuOpen ? ' open' : ''}`} aria-label="Mobile">
        {links(() => setMenuOpen(false))}
      </nav>
    </>
  );
}
