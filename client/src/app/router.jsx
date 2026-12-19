import { data, redirect } from 'react-router';
import RootLayout from './RootLayout';
import RouteError, { NotFound } from './RouteError';
import HomePage, { loader as homeLoader } from '@/features/home/HomePage';
import { getSolutions } from '@/services/content';

/** Maps a page module (default-exported component + optional `loader` / `action`) onto a lazy route. */
const page = (importer) => async () => {
  const mod = await importer();
  const route = { Component: mod.default, loader: mod.loader, action: mod.action };
  return Object.fromEntries(Object.entries(route).filter(([, v]) => v !== undefined));
};
const adminLayout = () => import('@/admin/AdminLayout');

// Public lazy pages, keyed by source path. The key doubles as the route's `handle.module`, which
// the server looks up in Vite's build manifest to add that page's CSS and JS to the rendered HTML
// (so server-rendered pages are styled before any script runs).
const publicPages = import.meta.glob([
  '/src/features/about/AboutPage.jsx',
  '/src/features/solutions/SolutionPage.jsx',
  '/src/features/blog/BlogPage.jsx',
  '/src/features/blog/PostPage.jsx',
]);
const publicPage = (module) => ({ lazy: page(publicPages[module]), handle: { module: module.slice(1) } });

// The home page ships in the main bundle (it's the landing page and LCP matters most there).
// Every other page is a lazy route: its JS + CSS chunk downloads on first navigation.
// Public routes are rendered on the server (src/entry-server.jsx) and hydrated in the browser;
// the admin area is browser-only.
export const routes = [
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
          { path: 'about', ...publicPage('/src/features/about/AboutPage.jsx') },
          { path: 'solutions', loader: () => redirect('/#solutions', 301) },
          { path: 'solutions/:slug', ...publicPage('/src/features/solutions/SolutionPage.jsx') },
          { path: 'blog', ...publicPage('/src/features/blog/BlogPage.jsx') },
          { path: 'blog/:slug', ...publicPage('/src/features/blog/PostPage.jsx') },
          // Thrown (not rendered) so the server answers with a real 404 status.
          { path: '*', loader: () => { throw data('Not found', { status: 404 }); }, Component: NotFound },
        ],
      },
    ],
  },
  // Admin area: its own layout and its own JS/CSS chunks, never downloaded by public visitors.
  { path: '/admin/login', lazy: page(() => import('@/admin/LoginPage')) },
  {
    id: 'admin',
    path: '/admin',
    lazy: () => adminLayout().then((m) => ({ Component: m.default, loader: m.loader, ErrorBoundary: m.AdminError })),
    children: [
      { path: 'logout', lazy: () => adminLayout().then((m) => ({ action: m.logoutAction })) },
      {
        // Errors render inside the admin layout (sidebar stays usable).
        lazy: () => adminLayout().then((m) => ({ ErrorBoundary: m.AdminError })),
        children: [
          { index: true, lazy: page(() => import('@/admin/Dashboard')) },
          { path: 'enquiries', lazy: page(() => import('@/admin/EnquiriesPage')) },
          { path: 'subscribers', lazy: page(() => import('@/admin/SubscribersPage')) },
          { path: ':resource', lazy: page(() => import('@/admin/ResourceList')) },
          { path: ':resource/:id', lazy: page(() => import('@/admin/ResourceEdit')) },
        ],
      },
    ],
  },
];
