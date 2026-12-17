import { Link, useLoaderData } from 'react-router';
import { leads, stats } from './api';
import { useAdminUser } from './session';
import { timeAgo } from './util';

export async function loader() {
  const counts = await stats();
  // Lead numbers are only returned for administrators.
  const recent = counts.enquiries ? (await leads.enquiries({ status: 'new', limit: 5 })).data : null;
  return { counts, recent };
}

export default function Dashboard() {
  const { counts, recent } = useLoaderData();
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
