import { Outlet, useNavigation } from 'react-router';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { BackToTop } from '@/components/layout/BackToTop';
import { ScrollManager } from '@/components/layout/ScrollManager';
import '@/components/layout/layout.css';

/** Thin top bar shown while a lazy route chunk or its data is loading. */
function NavigationProgress() {
  const navigation = useNavigation();
  return navigation.state === 'loading' ? <div className="nav-progress" role="progressbar" aria-label="Loading page" /> : null;
}

export default function RootLayout() {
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
