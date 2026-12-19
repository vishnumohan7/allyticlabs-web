import { and, count, desc, gte, isNotNull, lt, sql } from 'drizzle-orm';
import { pageViews, webVitals } from '../../db/schema.js';

export const VITALS = ['LCP', 'INP', 'CLS', 'FCP', 'TTFB'];
export const DEVICES = ['mobile', 'tablet', 'desktop'];

// Google's "good" / "poor" boundaries (ms; CLS is unitless). The 75th percentile decides the rating.
export const VITAL_THRESHOLDS = {
  LCP: [2500, 4000],
  INP: [200, 500],
  CLS: [0.1, 0.25],
  FCP: [1800, 3000],
  TTFB: [800, 1800],
};
export const rateVital = (name, value) => {
  const [good, poor] = VITAL_THRESHOLDS[name];
  return value <= good ? 'good' : value <= poor ? 'needs-improvement' : 'poor';
};

/** Raw rows are kept for about 13 months (year-on-year comparisons), then deleted. */
export const RETENTION_DAYS = 400;

const dayKey = (d) => d.toISOString().slice(0, 10);

export function createAnalyticsService(db) {
  return {
    recordPageView: ({ path, referrerHost, device }) => db.insert(pageViews).values({ path, referrerHost, device }),

    recordVitals: ({ path, device, metrics }) =>
      db.insert(webVitals).values(metrics.map(({ name, value }) => ({ name, value, path, device }))),

    /** Deletes rows older than the retention period. Returns the number of rows removed. */
    async prune(now = new Date()) {
      const cutoff = new Date(now.getTime() - RETENTION_DAYS * 86_400_000);
      const [views, vitals] = await Promise.all([
        db.delete(pageViews).where(lt(pageViews.createdAt, cutoff)).returning({ id: pageViews.id }),
        db.delete(webVitals).where(lt(webVitals.createdAt, cutoff)).returning({ id: webVitals.id }),
      ]);
      return views.length + vitals.length;
    },

    /** Summary for the admin dashboard over the last `days` days (UTC days). */
    async summary({ days = 30, now = new Date() } = {}) {
      const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days - 1)));
      const inRange = gte(pageViews.createdAt, since);
      const day = sql`to_char(${pageViews.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;
      const views = count();
      // percentile_cont gives the 75th percentile, the figure Core Web Vitals are judged on.
      const p75 = sql`percentile_cont(0.75) within group (order by ${webVitals.value})`.mapWith(Number);

      const [daily, pages, referrers, devices, vitals] = await Promise.all([
        db.select({ day, views }).from(pageViews).where(inRange).groupBy(day),
        db.select({ path: pageViews.path, views }).from(pageViews).where(inRange).groupBy(pageViews.path).orderBy(desc(views), pageViews.path).limit(10),
        db
          .select({ host: pageViews.referrerHost, views })
          .from(pageViews)
          .where(and(inRange, isNotNull(pageViews.referrerHost)))
          .groupBy(pageViews.referrerHost)
          .orderBy(desc(views), pageViews.referrerHost)
          .limit(10),
        db.select({ device: pageViews.device, views }).from(pageViews).where(inRange).groupBy(pageViews.device),
        db
          .select({ name: webVitals.name, p75, samples: count() })
          .from(webVitals)
          .where(gte(webVitals.createdAt, since))
          .groupBy(webVitals.name),
      ]);

      // Every day in the range, including days without visits.
      const byDay = new Map(daily.map((r) => [r.day, r.views]));
      const series = Array.from({ length: days }, (_, i) => {
        const key = dayKey(new Date(since.getTime() + i * 86_400_000));
        return { day: key, views: byDay.get(key) ?? 0 };
      });
      const vitalsByName = new Map(vitals.map((v) => [v.name, v]));

      return {
        days,
        since: since.toISOString(),
        totalViews: series.reduce((sum, d) => sum + d.views, 0),
        daily: series,
        topPages: pages,
        referrers,
        devices: Object.fromEntries(DEVICES.map((d) => [d, devices.find((r) => r.device === d)?.views ?? 0])),
        vitals: VITALS.map((name) => {
          const v = vitalsByName.get(name);
          if (!v) return { name, p75: null, samples: 0, rating: null };
          const value = name === 'CLS' ? Math.round(v.p75 * 1000) / 1000 : Math.round(v.p75);
          return { name, p75: value, samples: v.samples, rating: rateVital(name, value) };
        }),
      };
    },
  };
}
