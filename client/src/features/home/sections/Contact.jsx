import { useId, useState } from 'react';
import { COMPANY, SERVICE_OPTIONS } from '@/content/site';
import { submitEnquiry } from '@/services/leads';
import { Reveal } from '@/components/ui/Reveal';
import { ICON_PATHS } from '@/components/ui/iconPaths';
import { StarIcon, StrokeIcon } from '@/components/ui/icons';

const EMAIL_RE = /^\S+@\S+\.\S+$/;
const EMPTY = { name: '', email: '', phone: '', service: SERVICE_OPTIONS[0], message: '', website: '' };

// Same rules will be enforced server-side in Phase 2.
function validate(values) {
  const errors = {};
  if (!values.name.trim()) errors.name = 'Please enter your name.';
  if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Please enter a valid email.';
  if (!values.message.trim()) errors.message = 'A short description helps us prepare.';
  return errors;
}

function Field({ label, name, error, full, children }) {
  return (
    <label className={`f${full ? ' full' : ''}${error ? ' bad' : ''}`} htmlFor={name}>
      {label}
      {children}
      {error && <span className="err" id={`${name}-err`}>{error}</span>}
    </label>
  );
}

function ContactForm() {
  const uid = useId();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ state: 'idle', message: '' });
  const id = (name) => `${uid}-${name}`;

  const onChange = (e) => {
    const { name, value } = e.target;
    const next = { ...values, [name]: value };
    setValues(next);
    // Once a field has been flagged, re-check it as the user types so the error clears promptly.
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: validate(next)[name] }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length) {
      e.currentTarget.querySelector(`[name="${Object.keys(found)[0]}"]`)?.focus();
      return;
    }
    setStatus({ state: 'loading', message: '' });
    try {
      const res = await submitEnquiry({ ...values, name: values.name.trim(), email: values.email.trim(), message: values.message.trim() });
      setValues(EMPTY);
      setStatus({
        state: 'done',
        message: res?.mock
          ? "Thanks! (Demo mode: nothing was sent yet — this form connects to the API in Phase 2.)"
          : "Thanks! Your enquiry has been sent. Our team will get back to you within one working day.",
      });
    } catch (err) {
      setStatus({ state: 'error', message: err.message || 'Something went wrong. Please try again.' });
    }
  }

  const aria = (name) => ({
    id: id(name),
    name,
    value: values[name],
    onChange,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${id(name)}-err` : undefined,
  });

  return (
    <Reveal as="form" className="cf" delay={1} onSubmit={onSubmit} noValidate aria-label="Project enquiry">
      <Field label="Full name" name={id('name')} error={errors.name}>
        <input {...aria('name')} autoComplete="name" required />
      </Field>
      <Field label="Work email" name={id('email')} error={errors.email}>
        <input {...aria('email')} type="email" autoComplete="email" required />
      </Field>
      <Field label="Phone" name={id('phone')}>
        <input {...aria('phone')} type="tel" autoComplete="tel" />
      </Field>
      <Field label="Service" name={id('service')}>
        <select {...aria('service')}>
          {SERVICE_OPTIONS.map((o) => <option key={o}>{o}</option>)}
        </select>
      </Field>
      <Field label="Tell us about your project" name={id('message')} error={errors.message} full>
        <textarea {...aria('message')} rows={5} required />
      </Field>
      {/* Honeypot: hidden from people, often filled in by bots. The API will discard submissions that include it. */}
      <div className="hp" aria-hidden="true">
        <label htmlFor={id('website')}>Website</label>
        <input {...aria('website')} tabIndex={-1} autoComplete="off" />
      </div>
      <button className="btn btn-ink" type="submit" disabled={status.state === 'loading'}>
        <span className="dot"><StarIcon /></span>
        {status.state === 'loading' ? 'Sending…' : 'Send enquiry'}
      </button>
      <div role="status" aria-live="polite" style={{ display: 'contents' }}>
        {status.message && <div className={`form-msg${status.state === 'error' ? ' error' : ''}`}>{status.message}</div>}
      </div>
    </Reveal>
  );
}

export function Contact() {
  const cards = [
    { icon: ICON_PATHS.pin, label: 'Visit us', value: COMPANY.address },
    { icon: ICON_PATHS.phone, label: 'Call us', value: <a href={COMPANY.phoneHref}>{COMPANY.phone}</a> },
    { icon: ICON_PATHS.clock, label: 'Working hours', value: COMPANY.hours },
  ];
  return (
    <section className="section" id="contact" style={{ paddingTop: 0 }}>
      <div className="wrap contact">
        <div className="info">
          <Reveal as="span" className="eyebrow">Get in touch</Reveal>
          <Reveal as="h2" className="h2" delay={1}>Let&apos;s build something intelligent together.</Reveal>
          <Reveal as="p" className="lead" delay={2}>Tell us about your project and our team will get back to you.</Reveal>
          {cards.map((c) => (
            <Reveal className="info-card" key={c.label}>
              <span className="ic"><StrokeIcon d={c.icon} /></span>
              <div><small>{c.label}</small><b>{c.value}</b></div>
            </Reveal>
          ))}
        </div>
        <ContactForm />
      </div>
    </section>
  );
}
