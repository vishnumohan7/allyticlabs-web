import { useId, useState } from 'react';
import { subscribeNewsletter } from '@/services/leads';

const EMAIL_RE = /^\S+@\S+\.\S+$/;

/** Pill-shaped email sign-up used in the footer and on the blog. */
export function NewsletterForm({ className = '' }) {
  const id = useId();
  const [status, setStatus] = useState({ state: 'idle', message: '' });

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const email = new FormData(form).get('email')?.toString().trim() ?? '';
    if (!EMAIL_RE.test(email)) {
      setStatus({ state: 'error', message: 'Please enter a valid email address.' });
      return;
    }
    setStatus({ state: 'loading', message: '' });
    try {
      const res = await subscribeNewsletter(email);
      form.reset();
      setStatus({ state: 'done', message: res?.mock ? "Thanks! You're on the list (demo mode — nothing was sent)." : "Thanks! You're on the list." });
    } catch (err) {
      setStatus({ state: 'error', message: err.message });
    }
  }

  return (
    <div className={className}>
      <form className="nl" onSubmit={onSubmit} noValidate>
        <label htmlFor={id} className="sr-only">Email address</label>
        <input id={id} name="email" type="email" autoComplete="email" placeholder="Your email" required />
        <button type="submit" disabled={status.state === 'loading'}>
          {status.state === 'loading' ? 'Subscribing…' : 'Subscribe'}
        </button>
      </form>
      <p className="nl-msg" role="status">{status.message}</p>
    </div>
  );
}
