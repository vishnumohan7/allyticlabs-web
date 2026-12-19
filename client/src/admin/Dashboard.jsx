import { Link, useLoaderData, useNavigation } from 'react-router';
import { analytics, leads, stats } from './api';
import { useAdminUser } from './session';
import { timeAgo } from './util';

const RANGES = [7, 30, 90];

export async function loader({ request }) {
  const days = Number(new URL(request.url).searchParams.get('days'));
  const range = RANGES.includes(days) ? days : 30;
  const [counts, traffic] = await Promise.all([
    stats(),
    // Analytics is extra: if it fails, the rest of the dashboard still works.
    analytics(range).catch(() => null),
  ]);
  // Lead numbers are only returned for administrators.
  const recent = counts.enquiries ? (await leads.enquiries({ status: 'new', limit: 5 })).data : null;
  return { counts, recent, traffic, range };
}

/* ---------- Traffic & Core Web Vitals ---------- */

const VITAL_INFO = {
  LCP: { label: 'Largest Contentful Paint', hint: 'Main content visible · good ≤ 2.5 s' },
  INP: { label: 'Interaction to Next Paint', hint: 'Response to taps and clicks · good ≤ 200 ms' },
  CLS: { label: 'Cumulative Layout Shift', hint: 'Visual stability · good ≤ 0.1' },
  FCP: { label: 'First Contentful Paint', hint: 'First text or image · good ≤ 1.8 s' },
  TTFB: { label: 'Time to First Byte', hint: 'Server response · good ≤ 0.8 s' },
};
const RATING_LABEL = { good: 'Good', 'needs-improvement': 'Needs improvement', poor: 'Poor' };

const formatVital = (name, value) => {
  if (value === null) return '—';
  if (name === 'CLS') return value.toFixed(2);
  if (name === 'INP' || value < 1000) return `${Math.round(value)} ms`;
  return `${(value / 1000).toFixed(1)} s`;
};
const shortDay = (day) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const plural = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;

function RankedList({ title, rows, label, empty }) {
  const max = Math.max(1, ...rows.map((r) => r.views));
  return (
    <div className="adm-ranked">
      <h3>{title}</h3>
      {rows.length ? (
        <ol>
          {rows.map((r) => (
            <li key={label(r)} style={{ '--share': `${(r.views / max) * 100}%` }}>
              <span>{label(r)}</span>
              <b>{r.views.toLocaleString('en')}</b>
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted">{empty}</p>
      )}
    </div>
  );
}

function Traffic({ traffic, range }) {
  const navigation = useNavigation();
  const busy = navigation.state === 'loading' && navigation.location?.pathname === '/admin';
  if (!traffic) {
    return (
      <section className="adm-panel">
        <h2>Traffic</h2>
        <p className="muted">Traffic figures couldn’t be loaded. Reload the page to try again.</p>
      </section>
    );
  }
  const max = Math.max(1, ...traffic.daily.map((d) => d.views));
  const { devices } = traffic;
  const deviceTotal = devices.mobile + devices.tablet + devices.desktop;
  const pct = (n) => (deviceTotal ? `${Math.round((n / deviceTotal) * 100)}%` : '—');

  return (
    <>
      <section className={`adm-panel adm-traffic${busy ? ' is-loading' : ''}`} aria-labelledby="traffic-title">
        <div className="adm-panel-head">
          <h2 id="traffic-title">Traffic</h2>
          <nav className="adm-range" aria-label="Period">
            {RANGES.map((d) => (
              <Link key={d} to={d === 30 ? '/admin' : `/admin?days=${d}`} aria-current={d === range ? 'true' : undefined} preventScrollReset>
                {d} days
              </Link>
            ))}
          </nav>
        </div>
        <div className="adm-traffic-sum">
          <div><b>{traffic.totalViews.toLocaleString('en')}</b><span>page views</span></div>
          <div><b>{pct(devices.mobile)}</b><span>mobile</span></div>
          <div><b>{pct(devices.tablet)}</b><span>tablet</span></div>
          <div><b>{pct(devices.desktop)}</b><span>desktop</span></div>
        </div>
        <div
          className="adm-bars"
          role="img"
          aria-label={`Page views per day over the last ${range} days: ${plural(traffic.totalViews, 'view')} in total, busiest day ${max === 1 && !traffic.totalViews ? 'none' : plural(max, 'view')}.`}
        >
          {traffic.daily.map((d) => (
            <span key={d.day} style={{ height: `${Math.max(2, (d.views / max) * 100)}%` }} className={d.views ? undefined : 'zero'} title={`${shortDay(d.day)}: ${plural(d.views, 'view')}`} />
          ))}
        </div>
        <div className="adm-bars-axis muted" aria-hidden="true">
          <span>{shortDay(traffic.daily[0].day)}</span>
          <span>{shortDay(traffic.daily.at(-1).day)}</span>
        </div>
        <div className="adm-ranked-grid">
          <RankedList title="Top pages" rows={traffic.topPages} label={(r) => r.path} empty="No visits yet." />
          <RankedList title="Referrers" rows={traffic.referrers} label={(r) => r.host} empty="No visits from other sites yet." />
        </div>
        <p className="adm-note muted">Anonymous and cookie-free: no IP addresses or visitor IDs are stored, and visitors with Do Not Track or Global Privacy Control aren’t counted.</p>
      </section>

      <section className="adm-panel" aria-labelledby="vitals-title">
        <div className="adm-panel-head">
          <h2 id="vitals-title">Core Web Vitals</h2>
          <span className="muted">75th percentile of real visits · last {range} days</span>
        </div>
        <ul className="adm-vitals">
          {traffic.vitals.map((v) => (
            <li key={v.name} className={v.rating ?? 'none'}>
              <span className="name" title={VITAL_INFO[v.name].label}>{v.name}</span>
              <b>{formatVital(v.name, v.p75)}</b>
              <span className="rating">{v.rating ? RATING_LABEL[v.rating] : 'No data yet'}</span>
              <small className="muted">{VITAL_INFO[v.name].hint}</small>
              <small className="muted">{plural(v.samples, 'sample')}</small>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export default function Dashboard() {
  const { counts, recent, traffic, range } = useLoaderData();
  const user = useAdminUser();

  const cards = [
    { to: '/admin/posts', label: 'Published posts', value: counts.posts.published, note: counts.posts.draft ? `${counts.posts.draft} draft${counts.posts.draft === 1 ? '' : 's'}` : 'No drafts' },
    { to: '/admin/solutions', label: 'Solutions', value: counts.solutions },
    { to: '/admin/case-studies', label: 'Case studies', value: counts.caseStudies },
    { to: '/admin/team', label: 'Team members', value: counts.team },
    ...(counts.enquiries
      ? [
          { to: '/admin/enquiries?status=new', label: 'New enquiries', value: counts.enquiries.new, note: `${counts.enquiries.total} in total`, accent: counts.enquiries.new > 0 },
          { to: '/admin/subscribers', label: 'Subscribers', value: counts.subscribers },
        ]
      : []),
  ];

  return (
    <div className="adm-page">
      <title>Dashboard — Admin</title>
      <header className="adm-head">
        <div>
          <h1>Welcome back, {user.name.split(' ')[0]}</h1>
          <p className="adm-sub">Manage the website’s content{counts.enquiries ? ' and incoming leads' : ''}.</p>
        </div>
        <Link className="adm-btn primary" to="/admin/posts/new">+ New post</Link>
      </header>

      <div className="adm-cards">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className={`adm-stat${c.accent ? ' accent' : ''}`}>
            <span>{c.label}</span>
            <b>{c.value}</b>
            {c.note && <small>{c.note}</small>}
          </Link>
        ))}
      </div>

      <Traffic traffic={traffic} range={range} />

      {recent && (
        <section className="adm-panel" aria-labelledby="recent-title">
          <div className="adm-panel-head">
            <h2 id="recent-title">New enquiries</h2>
            <Link to="/admin/enquiries" className="adm-link">View all →</Link>
          </div>
          {recent.length ? (
            <ul className="adm-recent">
              {recent.map((e) => (
                <li key={e.id}>
                  <div><b>{e.name}</b> <span className="muted">· {e.service}</span></div>
                  <p>{e.message.length > 140 ? `${e.message.slice(0, 140)}…` : e.message}</p>
                  <small className="muted">{timeAgo(e.createdAt)} · <a href={`mailto:${e.email}`}>{e.email}</a></small>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No new enquiries. You’re all caught up.</p>
          )}
        </section>
      )}
    </div>
  );
}
