import { data, Form, redirect, useActionData, useNavigation, useSearchParams } from 'react-router';
import { LogoMark } from '@/components/ui/Logo';
import { ApiError } from '@/services/http';
import { auth } from './api';
import { safeNext } from './util';
import './admin.css';

export async function loader({ request }) {
  // Already signed in? Skip the form.
  if (await auth.me().catch(() => null)) throw redirect(safeNext(new URL(request.url).searchParams.get('next')));
  return null;
}

export async function action({ request }) {
  const form = await request.formData();
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('password') ?? '');
  try {
    await auth.login(email, password);
  } catch (err) {
    if (err instanceof ApiError) return data({ message: err.message, fields: err.fieldErrors, email }, { status: err.status || 400 });
    throw err;
  }
  return redirect(safeNext(new URL(request.url).searchParams.get('next')));
}

export default function LoginPage() {
  const result = useActionData();
  const navigation = useNavigation();
  const [params] = useSearchParams();
  const busy = navigation.state !== 'idle';
  const expired = params.has('next');

  return (
    <main className="adm-login">
      <title>Sign in — AllyticLabs Admin</title>
      <meta name="robots" content="noindex, nofollow" />
      <Form method="post" className="adm-login-card" noValidate aria-labelledby="login-title">
        <div className="adm-brand"><LogoMark /><span>AllyticLabs <small>Admin</small></span></div>
        <h1 id="login-title">Sign in</h1>
        {expired && !result && <p className="adm-help">Please sign in to continue.</p>}
        {result?.message && <p className="adm-alert" role="alert">{result.message}</p>}
        <div className={`adm-field${result?.fields?.email ? ' has-error' : ''}`}>
          <label className="adm-label" htmlFor="login-email">Email</label>
          <input id="login-email" name="email" type="email" autoComplete="username" required autoFocus defaultValue={result?.email} />
          {result?.fields?.email && <p className="adm-error">{result.fields.email}</p>}
        </div>
        <div className={`adm-field${result?.fields?.password ? ' has-error' : ''}`}>
          <label className="adm-label" htmlFor="login-password">Password</label>
          <input id="login-password" name="password" type="password" autoComplete="current-password" required />
          {result?.fields?.password && <p className="adm-error">{result.fields.password}</p>}
        </div>
        <button type="submit" className="adm-btn primary wide" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <a className="adm-link" href="/">← Back to the website</a>
      </Form>
    </main>
  );
}
