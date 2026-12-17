import { data, useFetcher, useLoaderData } from 'react-router';
import { API_BASE, ApiError } from '@/services/http';
import { leads } from './api';
import { Pager, SearchInput, StatusTabs } from './ListUi';
import { formatDateTime, readListParams } from './util';

const STATUSES = [
  ['subscribed', 'Subscribed'],
  ['unsubscribed', 'Unsubscribed'],
];

export async function loader({ request }) {
  const filters = readListParams(request, STATUSES.map(([v]) => v));
  const { data: items, meta } = await leads.subscribers({ ...filters, limit: 50 });
  return { items, meta, filters };
}

export async function action({ request }) {
  const { id, status } = await request.json();
  try {
    return { ok: true, item: await leads.setSubscriberStatus(id, status) };
  } catch (err) {
    if (err instanceof ApiError) return data({ ok: false, message: err.message }, { status: err.status || 400 });
    throw err;
  }
}

export default function SubscribersPage() {
  const { items, meta, filters } = useLoaderData();
  return (
    <div className="adm-page">
      <title>Subscribers — Admin</title>
      <header className="adm-head">
        <div>
          <h1>Newsletter subscribers</h1>
          <p className="adm-sub">{meta.counts.subscribed ?? 0} subscribed</p>
        </div>
        <a className="adm-btn" href={`${API_BASE}/api/admin/subscribers/export.csv`} download>Export CSV</a>
      </header>
      <div className="adm-toolbar">
        <StatusTabs options={STATUSES} counts={meta.counts} current={filters.status} />
        <SearchInput q={filters.q} placeholder="Search email…" />
      </div>
      {items.length ? (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr><th scope="col">Email</th><th scope="col">Status</th><th scope="col">Signed up</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>{items.map((s) => <Subscriber key={s.id} subscriber={s} />)}</tbody>
          </table>
        </div>
      ) : (
        <div className="adm-empty"><p>{filters.q || filters.status ? 'No subscribers match these filters.' : 'No subscribers yet.'}</p></div>
      )}
      <Pager meta={meta} />
    </div>
  );
}

function Subscriber({ subscriber: s }) {
  const fetcher = useFetcher();
  const status = fetcher.json?.status ?? fetcher.data?.item?.status ?? s.status;
  const next = status === 'subscribed' ? 'unsubscribed' : 'subscribed';
  return (
    <tr>
      <td><a href={`mailto:${s.email}`}>{s.email}</a></td>
      <td><span className={`adm-badge ${status === 'subscribed' ? 'ok' : 'muted'}`}>{status === 'subscribed' ? 'Subscribed' : 'Unsubscribed'}</span></td>
      <td className="muted">{formatDateTime(s.createdAt)}</td>
      <td className="right">
        <button
          type="button"
          className="adm-link"
          disabled={fetcher.state !== 'idle'}
          onClick={() => fetcher.submit({ id: s.id, status: next }, { method: 'post', encType: 'application/json' })}
        >
          {status === 'subscribed' ? 'Unsubscribe' : 'Resubscribe'}
        </button>
        {fetcher.data?.ok === false && <span className="adm-error"> {fetcher.data.message}</span>}
      </td>
    </tr>
  );
}
