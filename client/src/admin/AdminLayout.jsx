import { Form, isRouteErrorResponse, Link, NavLink, Outlet, redirect, useNavigation, useRouteError } from 'react-router';
import { LogoMark } from '@/components/ui/Logo';
import { ScrollManager } from '@/components/layout/ScrollManager';
import { auth, loginPath } from './api';
import { NAV } from './resources';
import { useAdminUser } from './session';
import './admin.css';

/** Every admin page needs a signed-in user; anyone else goes to the sign-in page. */
export async function loader({ request }) {
  const user = await auth.me();
  if (!user) {
    const url = new URL(request.url);
    throw redirect(loginPath(url.pathname + url.search));
  }
  return { user };
}

export async function logoutAction() {
  await auth.logout().catch(() => {});
  return redirect('/admin/login');
}

export default function AdminLayout() {
  const user = useAdminUser();
  const navigation = useNavigation();
  const links = NAV.filter((l) => !l.admin || user.role === 'admin');

  return (
    <div className="adm">
      <meta name="robots" content="noindex, nofollow" />
      <a className="skip-link" href="#adm-main">Skip to content</a>
      {navigation.state === 'loading' && <div className="nav-progress" role="progressbar" aria-label="Loading" />}
      <ScrollManager />
      <aside className="adm-side">
        <Link to="/admin" className="adm-brand">
          <LogoMark />
          <span>AllyticLabs <small>Admin</small></span>
        </Link>
        <nav aria-label="Admin">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}>{l.label}</NavLink>
          ))}
        </nav>
        <div className="adm-user">
          <span className="av" aria-hidden="true">{user.name[0]}</span>
          <div>
            <b>{user.name}</b>
            <small>{user.role === 'admin' ? 'Administrator' : 'Editor'}</small>
          </div>
          <Form method="post" action="/admin/logout">
            <button type="submit" className="adm-link">Sign out</button>
          </Form>
        </div>
        <a href="/" className="adm-link site" target="_blank" rel="noreferrer">View website ↗</a>
      </aside>
      <main id="adm-main" className="adm-main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}

/** Errors inside the admin area keep the sidebar visible. */
export function AdminError() {
  const error = useRouteError();
  const status = isRouteErrorResponse(error) ? error.status : error?.status;
  const title = status === 404 ? 'Not found' : status === 403 ? 'No access' : 'Something went wrong';
  const message =
    status === 404
      ? 'This page or item doesn’t exist (it may have been deleted).'
      : status === 403
        ? 'Your account doesn’t have permission to view this. Ask an administrator if you need access.'
        : error?.name === 'ApiError'
          ? error.message
          : 'An unexpected error occurred. Please reload the page.';
  if (import.meta.env.DEV && !status) console.error(error);
  return (
    <div className="adm-page">
      <title>{`${title} — Admin`}</title>
      <div className="adm-empty">
        <h1>{title}</h1>
        <p>{message}</p>
        <Link className="adm-btn" to="/admin">Back to dashboard</Link>
      </div>
    </div>
  );
}
