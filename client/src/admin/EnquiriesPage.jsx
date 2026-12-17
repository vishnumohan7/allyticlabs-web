import { data, useFetcher, useLoaderData } from 'react-router';
import { ApiError } from '@/services/http';
import { leads } from './api';
import { Pager, SearchInput, StatusTabs } from './ListUi';
import { formatDateTime, readListParams } from './util';

const STATUSES = [
  ['new', 'New'],
  ['contacted', 'Contacted'],
  ['closed', 'Closed'],
  ['spam', 'Spam'],
];

export async function loader({ request }) {
  const filters = readListParams(request, STATUSES.map(([v]) => v));
  const { data: items, meta } = await leads.enquiries({ ...filters, limit: 20 });
  return { items, meta, filters };
}

export async function action({ request }) {
  const { id, status } = await request.json();
  try {
    return { ok: true, item: await leads.setEnquiryStatus(id, status) };
  } catch (err) {
    if (err instanceof ApiError) return data({ ok: false, message: err.message }, { status: err.status || 400 });
    throw err;
  }
}

export default function EnquiriesPage() {
  const { items, meta, filters } = useLoaderData();
  return (
    <div className="adm-page">
      <title>Enquiries — Admin</title>
      <header className="adm-head">
        <div>
          <h1>Enquiries</h1>
          <p className="adm-sub">Messages sent through the website’s contact form.</p>
        </div>
      </header>
      <div className="adm-toolbar">
        <StatusTabs options={STATUSES} counts={meta.counts} current={filters.status} />
        <SearchInput q={filters.q} placeholder="Search name, email or message…" />
      </div>
      {items.length ? (
        <ul className="adm-enquiries">
          {items.map((e) => <Enquiry key={e.id} enquiry={e} />)}
        </ul>
      ) : (
        <div className="adm-empty"><p>{filters.q || filters.status ? 'No enquiries match these filters.' : 'No enquiries yet.'}</p></div>
      )}
      <Pager meta={meta} />
    </div>
  );
}

function Enquiry({ enquiry: e }) {
  const fetcher = useFetcher();
  // Optimistic: show the new status straight away; revert if the request fails.
  const status = fetcher.json?.status ?? (fetcher.data?.ok === false ? e.status : fetcher.data?.item?.status ?? e.status);
  return (
    <li className={`adm-enquiry st-${status}`}>
      <div className="top">
        <div>
          <b>{e.name}</b>
          <span className="muted"> · {e.service}</span>
          <div className="contact">
            <a href={`mailto:${e.email}?subject=${encodeURIComponent(`Re: your enquiry about ${e.service}`)}`}>{e.email}</a>
            {e.phone && <a href={`tel:${e.phone.replace(/[^\d+]/g, '')}`}>{e.phone}</a>}
          </div>
        </div>
        <div className="side">
          <time className="muted" dateTime={e.createdAt}>{formatDateTime(e.createdAt)}</time>
          <label>
            <span className="sr-only">Status for {e.name}</span>
            <select value={status} onChange={(ev) => fetcher.submit({ id: e.id, status: ev.target.value }, { method: 'post', encType: 'application/json' })}>
              {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>
      </div>
      <p className="msg">{e.message}</p>
      {fetcher.data?.ok === false && <p className="adm-error" role="alert">{fetcher.data.message}</p>}
    </li>
  );
}
