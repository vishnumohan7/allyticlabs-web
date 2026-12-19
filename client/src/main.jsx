import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { createBrowserRouter, matchRoutes } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from './app/router';
import { reviveHydrationData } from './app/hydration';
import { startAnalytics } from './lib/analytics';
import { reportError, startErrorReporting } from './lib/errorReporting';

import './styles/fonts.css';
import './styles/global.css';

startErrorReporting();

const container = document.getElementById('root');
// Errors that escape every error boundary (the route boundaries report their own).
const rootOptions = { onUncaughtError: (error, info) => reportError(error, { componentStack: info?.componentStack }) };
const app = (router) => (
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);

/**
 * React 19 doesn't adopt server-rendered <title>/<meta>/<link> tags when hydrating into a container;
 * it inserts its own. Remove the server copies (between the ssr-head markers) so nothing is duplicated.
 */
function removeServerHeadTags() {
  let inside = false;
  for (const node of [...document.head.childNodes]) {
    if (node.nodeType === Node.COMMENT_NODE && node.data === 'ssr-head') inside = true;
    else if (node.nodeType === Node.COMMENT_NODE && node.data === '/ssr-head') return node.remove();
    if (inside) node.remove();
  }
}

async function start() {
  const hydrationData = window.__staticRouterHydrationData;
  if (!hydrationData) {
    removeServerHeadTags();
    // Browser-only pages (the admin area) and the Vite dev server.
    const router = createBrowserRouter(routes);
    createRoot(container, rootOptions).render(app(router));
    startAnalytics(router);
    return;
  }

  // Server-rendered page: load the matched lazy route modules *before* hydrating, otherwise the
  // first render would show the loading fallback instead of the server's HTML.
  const matches = matchRoutes(routes, window.location) ?? [];
  await Promise.all(
    matches
      .filter((m) => typeof m.route.lazy === 'function')
      .map(async (m) => {
        const mod = await m.route.lazy();
        Object.assign(m.route, mod, { lazy: undefined });
      }),
  );
  reviveHydrationData(hydrationData);
  removeServerHeadTags();
  // createBrowserRouter reads window.__staticRouterHydrationData itself (and restores route errors).
  const router = createBrowserRouter(routes);
  // Hydration mismatches are reported by React's default handler (and fail the smoke test).
  // (RootLayout marks hydration as finished once the hydrated tree has committed.)
  hydrateRoot(container, app(router), rootOptions);
  startAnalytics(router);
}

start();
