import { Link, useLoaderData, useNavigation } from 'react-router';
import { imageUrl } from '@/lib/images';
import { content } from './api';
import { Pager, SearchInput } from './ListUi';
import { resourceFor } from './resources';
import { timeAgo } from './util';

const PAGE_SIZE = 25;

export async function loader({ params, request }) {
  const config = resourceFor(params);
  const url = new URL(request.url);
  const q = url.searchParams.get('q')?.trim() || undefined;
  const page = Math.max(1, Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1);
  const { data: items, meta } = await content.list(params.resource, { q, page, limit: PAGE_SIZE });
  return { resource: params.resource, config, items, meta, q: q ?? '' };
}

const Badge = ({ tone, children }) => <span className={`adm-badge ${tone}`}>{children}</span>;

/** Cell renderers by column key. */
const CELLS = {
  image: (item) => (item.img ? <img className="adm-thumb" src={imageUrl(item.img)} alt="" loading="lazy" /> : <span className="adm-thumb empty" />),
  status: (item) => {
    const scheduled = item.status === 'published' && item.publishedAt && new Date(item.publishedAt) > new Date();
    return scheduled ? <Badge tone="info">Scheduled</Badge> : item.status === 'published' ? <Badge tone="ok">Published</Badge> : <Badge tone="muted">Draft</Badge>;
  },
  isPublished: (item) => (item.isPublished ? <Badge tone="ok">Visible</Badge> : <Badge tone="muted">Hidden</Badge>),
  updatedAt: (item) => <span className="muted" title={item.updatedAt}>{timeAgo(item.updatedAt)}</span>,
  quote: (item) => <span className="muted clamp">“{item.quote}”</span>,
};
const HEADINGS = { image: '', title: 'Title', name: 'Name', authorName: 'Name', category: 'Category', role: 'Role', status: 'Status', isPublished: 'Visibility', sortOrder: 'Order', updatedAt: 'Updated', quote: 'Quote' };
const PRIMARY = new Set(['title', 'name', 'authorName']);

export default function ResourceList() {
  const { resource, config, items, meta, q } = useLoaderData();
  const navigation = useNavigation();
  const loading = navigation.state === 'loading' && navigation.location?.pathname === `/admin/${resource}`;

  return (
    <div className="adm-page">
      <title>{`${config.label} — Admin`}</title>
      <header className="adm-head">
        <div>
          <h1>{config.label}</h1>
          <p className="adm-sub">{meta.total} {meta.total === 1 ? config.singular : config.label.toLowerCase()}{q && ` matching “${q}”`}</p>
        </div>
        <Link className="adm-btn primary" to={`/admin/${resource}/new`}>+ New {config.singular}</Link>
      </header>

      <div className="adm-toolbar">
        <SearchInput q={q} placeholder={`Search ${config.label.toLowerCase()}…`} />
      </div>

      <div className={`adm-table-wrap${loading ? ' is-loading' : ''}`} aria-busy={loading}>
        {items.length ? (
          <table className="adm-table">
            <thead>
              <tr>{config.columns.map((c) => <th key={c} scope="col" className={`col-${c}`}>{HEADINGS[c] ?? c}</th>)}</tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  {config.columns.map((c) => (
                    <td key={c} className={`col-${c}`}>
                      {PRIMARY.has(c) ? (
                        <Link to={`/admin/${resource}/${item.id}`} className="adm-primary">
                          {item[c]}
                          {item.slug && <small>{item.slug}</small>}
                        </Link>
                      ) : CELLS[c] ? (
                        CELLS[c](item)
                      ) : (
                        item[c]
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="adm-empty">
            <p>{q ? `Nothing matches “${q}”.` : `No ${config.label.toLowerCase()} yet.`}</p>
            {!q && <Link className="adm-btn" to={`/admin/${resource}/new`}>Create the first {config.singular}</Link>}
          </div>
        )}
      </div>

      <Pager meta={meta} />
    </div>
  );
}
