import { useEffect } from 'react';
import { preload } from 'react-dom';
import { Outlet, useNavigation } from 'react-router';
import displayFont from '@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2?url';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { BackToTop } from '@/components/layout/BackToTop';
import { ScrollManager } from '@/components/layout/ScrollManager';
import '@/components/layout/layout.css';
import { markHydrated } from './hydration';

/** Thin top bar shown while a lazy route chunk or its data is loading. */
function NavigationProgress() {
  const navigation = useNavigation();
  return navigation.state === 'loading' ? <div className="nav-progress" role="progressbar" aria-label="Loading page" /> : null;
}

export default function RootLayout() {
  // The hero headline's font: start downloading it with the HTML instead of after the CSS is parsed.
  preload(displayFont, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  // Effects run after commit, so the server HTML has been adopted by now; later renders are client-only.
  useEffect(markHydrated, []);
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <NavigationProgress />
      <ScrollManager />
      <Header />
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      <BackToTop />
    </>
  );
}
