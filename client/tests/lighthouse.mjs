// Lighthouse budget: runs Lighthouse (mobile and desktop) against the production build, server-
// rendered by the real web server and API, and fails if any page misses the budget.
// Usage: npm run build && npm run test:lighthouse
// Optional: LH_REPORTS=/some/dir to save HTML reports; LH_PAGES=/,/about to limit the pages.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import { startStack } from './stack.mjs';

// The Phase 5 budget. Scores are 0–1; CLS is the raw layout-shift value.
const BUDGET = {
  performance: 0.95,
  accessibility: 1,
  'best-practices': 0.95,
  seo: 1,
  cls: 0.05,
};
const PAGES = process.env.LH_PAGES?.split(',') ?? ['/', '/about', '/solutions/ai-document-processing', '/blog', '/blog/ai-ml-mobile-apps'];
const REPORTS = process.env.LH_REPORTS;
if (REPORTS) mkdirSync(REPORTS, { recursive: true });

const { base, stop } = await startStack({ port: 4189, apiPort: 5069 });
const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-first-run', '--disable-extensions'] });
const failures = [];
const pct = (score) => Math.round(score * 100);

try {
  for (const [device, config] of [['mobile', undefined], ['desktop', desktopConfig]]) {
    console.log(`\n${device}`);
    for (const path of PAGES) {
      const result = await lighthouse(
        base + path,
        { port: chrome.port, logLevel: 'error', output: REPORTS ? 'html' : 'json', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'] },
        config,
      );
      const { categories, audits } = result.lhr;
      const cls = audits['cumulative-layout-shift'].numericValue;
      const lcp = audits['largest-contentful-paint'].numericValue;
      const misses = [];
      for (const key of ['performance', 'accessibility', 'best-practices', 'seo']) {
        if (categories[key].score < BUDGET[key]) {
          // Name the failing audits so the fix is obvious from the CI log.
          const failed = categories[key].auditRefs
            .filter((ref) => ref.weight > 0 && audits[ref.id].score !== null && audits[ref.id].score < 1)
            .map((ref) => ref.id)
            .slice(0, 6);
          misses.push(`${key} ${pct(categories[key].score)} < ${pct(BUDGET[key])} (${failed.join(', ')})`);
        }
      }
      if (cls >= BUDGET.cls) misses.push(`CLS ${cls.toFixed(3)} ≥ ${BUDGET.cls}`);

      const scores = ['performance', 'accessibility', 'best-practices', 'seo'].map((k) => pct(categories[k].score)).join(' / ');
      console.log(`  ${misses.length ? '✗' : '✓'} ${path.padEnd(36)} ${scores}  LCP ${(lcp / 1000).toFixed(2)} s  CLS ${cls.toFixed(3)}`);
      for (const m of misses) console.log(`      ${m}`);
      if (misses.length) failures.push(`${device} ${path}`);
      if (REPORTS) writeFileSync(join(REPORTS, `${device}${path === '/' ? '_home' : path.replace(/\W+/g, '_')}.html`), result.report);
    }
  }
} finally {
  chrome.kill();
  stop();
}

console.log('\nScores: performance / accessibility / best practices / SEO');
console.log(failures.length ? `${failures.length} page(s) over budget: ${failures.join(', ')}` : 'All pages within budget');
process.exit(failures.length ? 1 : 0);
