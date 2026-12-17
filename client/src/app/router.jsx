import { createBrowserRouter, redirect } from 'react-router';
import RootLayout from './RootLayout';
import RouteError, { NotFound } from './RouteError';
import HomePage, { loader as homeLoader } from '@/features/home/HomePage';
import { getSolutions } from '@/services/content';

/** Maps a page module (default-exported component + optional `loader`) onto a lazy route. */
const page = (importer) => async () => {
  const mod = await importer();
  return { Component: mod.default, loader: mod.loader };
};

// The home page ships in the main bundle (it's the landing page and LCP matters most there).
// Every other page is a lazy route: its JS + CSS chunk downloads on first navigation.
export const router = createBrowserRouter([
  {
    id: 'root',
    path: '/',
    Component: RootLayout,
    // Site-wide data (footer solution links). Returned un-awaited so it never blocks a page,
    // and re-run only on an explicit retry (same URL), not on every navigation.
    loader: () => ({ solutions: getSolutions() }),
    shouldRevalidate: ({ currentUrl, nextUrl, formMethod }) => !formMethod && currentUrl.href === nextUrl.href,
    HydrateFallback: () => null,
    children: [
      {
        // Pathless layout route so errors render inside the header/footer shell.
        ErrorBoundary: RouteError,
        children: [
          { index: true, Component: HomePage, loader: homeLoader },
          { path: 'about', lazy: page(() => import('@/features/about/AboutPage')) },
          { path: 'solutions', loader: () => redirect('/#solutions') },
          { path: 'solutions/:slug', lazy: page(() => import('@/features/solutions/SolutionPage')) },
          { path: 'blog', lazy: page(() => import('@/features/blog/BlogPage')) },
          { path: 'blog/:slug', lazy: page(() => import('@/features/blog/PostPage')) },
          { path: '*', Component: NotFound },
        ],
      },
    ],
  },
]);
