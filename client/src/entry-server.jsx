// Server-side rendering entry (built with `vite build --ssr`, used by server.mjs).
// Runs the matched routes' loaders, waits for all their data, renders the page to HTML and
// returns it with the <head> tags the page asked for and the data the browser needs to hydrate.
import { AsyncLocalStorage } from 'node:async_hooks';
import { StrictMode } from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router';
import { routes } from './app/router';
import { applySettled, scriptSafeJson, serializeErrors, settleLoaderData } from './app/hydration';
import { configureServerRequests } from './services/http';

const requestContext = new AsyncLocalStorage();
let handler = null;

/** Called once at server start. `apiOrigin` is where the API can be reached from this server. */
export function setup({ apiOrigin }) {
  configureServerRequests({
    baseUrl: apiOrigin.replace(/\/$/, ''),
    headers: () => requestContext.getStore()?.headers ?? {},
  });
  handler = createStaticHandler(routes);
}

async function streamToString(stream) {
  let html = '';
  for await (const chunk of stream) html += chunk;
  return html;
}

// React 19 places hoisted elements (<title>, <meta>, <link>) at the very start of the output when
// rendering into a container rather than a whole document. They belong in <head>.
const HOISTED = /^(?:<title>[^<]*<\/title>|<meta\b[^>]*\/?>|<link\b[^>]*\/?>)/;
function splitHead(html) {
  let head = '';
  let rest = html;
  for (let m = rest.match(HOISTED); m; m = rest.match(HOISTED)) {
    head += m[0];
    rest = rest.slice(m[0].length);
  }
  return { head, body: rest };
}

/**
 * @param {Request} request  Fetch API request for the page.
 * @param {{ forwardedFor?: string }} options
 * @returns {Promise<{ redirect: Response } | { status: number, head: string, body: string, modules: string[] }>}
 */
export async function render(request, { forwardedFor } = {}) {
  if (!handler) throw new Error('entry-server: call setup() first');
  const headers = forwardedFor ? { 'X-Forwarded-For': forwardedFor } : {};

  return requestContext.run({ headers }, async () => {
    const context = await handler.query(request);
    if (context instanceof Response) return { redirect: context };

    // Settle deferred data first so the rendered HTML is complete (crawlers and no-JS visitors
    // get every section) and the browser can hydrate without refetching.
    const loaderData = await settleLoaderData(context.loaderData);
    applySettled(context.loaderData, loaderData);
    const hydrationData = { loaderData, actionData: context.actionData, errors: serializeErrors(context.errors) };

    const router = createStaticRouter(handler.dataRoutes, context);
    const { prelude } = await prerenderToNodeStream(
      <StrictMode>
        <StaticRouterProvider router={router} context={context} hydrate={false} />
      </StrictMode>,
    );
    const { head, body } = splitHead(await streamToString(prelude));
    const script = `<script>window.__staticRouterHydrationData=${scriptSafeJson(hydrationData)}</script>`;

    return {
      status: context.statusCode,
      head,
      body,
      script,
      // Source modules of the matched lazy routes, for <link rel="stylesheet|modulepreload"> tags.
      modules: context.matches.map((m) => m.route.handle?.module).filter(Boolean),
    };
  });
}
