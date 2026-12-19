// Admin data layer. Every call goes through `adminRequest`, which turns an expired or missing
// session (401) into a redirect to the sign-in page, so loaders and actions stay simple.
import { redirect } from 'react-router';
import { ApiError, request } from '@/services/http';
import { clearContentCache } from '@/services/content';

export const loginPath = (next) => `/admin/login${next && next !== '/admin' ? `?next=${encodeURIComponent(next)}` : ''}`;

async function adminRequest(path, options) {
  try {
    return await request(path, options);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && !path.startsWith('/auth/login')) {
      throw redirect(loginPath(window.location.pathname + window.location.search));
    }
    throw err;
  }
}

/** Writes also invalidate the public site's content cache (same tab shows fresh data). */
const write = async (path, options) => {
  const res = await adminRequest(path, options);
  clearContentCache();
  return res;
};

const qs = (params = {}) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
  return s ? `?${s}` : '';
};

export const auth = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }).then((r) => r.data),
  logout: () => request('/auth/logout', { method: 'POST' }),
  /** The signed-in user, or null. */
  me: () => request('/auth/me').then((r) => r.data ?? null),
};

export const stats = () => adminRequest('/admin/stats').then((r) => r.data);
export const analytics = (days = 30) => adminRequest(`/admin/analytics?days=${days}`).then((r) => r.data);

/** CRUD for posts, solutions, case-studies, testimonials, team. */
export const content = {
  list: (resource, params) => adminRequest(`/admin/${resource}${qs(params)}`),
  get: (resource, id) => adminRequest(`/admin/${resource}/${id}`).then((r) => r.data),
  create: (resource, body) => write(`/admin/${resource}`, { method: 'POST', body }).then((r) => r.data),
  update: (resource, id, body) => write(`/admin/${resource}/${id}`, { method: 'PUT', body }).then((r) => r.data),
  remove: (resource, id) => write(`/admin/${resource}/${id}`, { method: 'DELETE' }),
};

export const leads = {
  enquiries: (params) => adminRequest(`/admin/enquiries${qs(params)}`),
  setEnquiryStatus: (id, status) => adminRequest(`/admin/enquiries/${id}`, { method: 'PATCH', body: { status } }).then((r) => r.data),
  subscribers: (params) => adminRequest(`/admin/subscribers${qs(params)}`),
  setSubscriberStatus: (id, status) => adminRequest(`/admin/subscribers/${id}`, { method: 'PATCH', body: { status } }).then((r) => r.data),
};

/** Uploads an image; resolves to { url, width, height, bytes }. Uploads can take a while on slow links. */
export function uploadImage(file) {
  const body = new FormData();
  body.append('file', file);
  return adminRequest('/admin/uploads', { method: 'POST', body, timeout: 120_000 }).then((r) => r.data);
}

export const previewMarkdown = (markdown, signal) =>
  adminRequest('/admin/markdown/preview', { method: 'POST', body: { markdown }, signal }).then((r) => r.data);
