import { useEffect, useId, useRef, useState } from 'react';
import { data, Link, redirect, useActionData, useBlocker, useFetcher, useLoaderData, useNavigation, useSearchParams, useSubmit } from 'react-router';
import { ApiError } from '@/services/http';
import { content } from './api';
import { Field } from './fields';
import { resourceFor } from './resources';
import { slugify } from './util';

export async function loader({ params }) {
  const config = resourceFor(params);
  const isNew = params.id === 'new';
  if (!isNew && !/^\d+$/.test(params.id)) throw data('Not found', { status: 404 });
  const item = isNew ? { ...config.empty } : await content.get(params.resource, params.id).catch((err) => {
    if (err instanceof ApiError && err.status === 404) throw data('Not found', { status: 404 });
    throw err;
  });
  return { resource: params.resource, config, item, isNew };
}

/** Only the fields the form edits are sent (never id, timestamps…). */
const toPayload = (config, values) => Object.fromEntries(config.fields.map((f) => [f.name, values[f.name] ?? config.empty[f.name]]));

export async function action({ request, params }) {
  const { resource, id } = params;
  try {
    if (request.method === 'DELETE') {
      await content.remove(resource, id);
      return redirect(`/admin/${resource}?deleted=1`);
    }
    const values = await request.json();
    if (id === 'new') {
      const created = await content.create(resource, values);
      return redirect(`/admin/${resource}/${created.id}?created=1`);
    }
    const item = await content.update(resource, id, values);
    return { ok: true, item, savedAt: Date.now() };
  } catch (err) {
    if (err instanceof ApiError) {
      // Field errors from the API keyed by path ("capabilities.0.title"); the first message per field wins.
      const errors = {};
      for (const d of err.details ?? []) errors[d.field] ??= d.message;
      return data({ ok: false, message: err.message, errors }, { status: err.status || 400 });
    }
    throw err; // includes the redirect to sign-in when the session expired
  }
}

export default function ResourceEdit() {
  const { item } = useLoaderData();
  // Re-mount the form when a different item (or a newer saved version) arrives.
  return <EditForm key={`${item.id ?? 'new'}:${item.updatedAt ?? ''}`} />;
}

function EditForm() {
  const { resource, config, item, isNew } = useLoaderData();
  const result = useActionData();
  const submit = useSubmit();
  const navigation = useNavigation();
  const remover = useFetcher();
  const [params] = useSearchParams();
  const idPrefix = useId();
  const form = useRef(null);

  const [values, setValues] = useState(item);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const saving = navigation.state === 'submitting' && navigation.formMethod !== 'DELETE';
  const deleting = remover.state !== 'idle';
  const errors = result && !result.ok ? result.errors : {};
  const dirty = JSON.stringify(toPayload(config, values)) !== JSON.stringify(toPayload(config, item));

  const slugField = config.fields.find((f) => f.type === 'slug');
  const setField = (field, value, meta) => {
    setValues((prev) => {
      const next = { ...prev, [field.name]: value };
      // New items: the slug follows the title until it's edited by hand.
      if (slugField && !slugTouched && field.name === slugField.from) next[slugField.name] = slugify(value).slice(0, 80);
      return next;
    });
    if (meta?.touched) setSlugTouched(true);
  };

  const save = () => submit(toPayload(config, values), { method: 'post', encType: 'application/json' });

  // Move focus to the first invalid field after a failed save.
  useEffect(() => {
    if (result && !result.ok) form.current?.querySelector('[aria-invalid="true"], .has-error input, .has-error textarea')?.focus();
  }, [result]);

  // Cmd/Ctrl+S saves.
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Warn before leaving with unsaved changes (in-app navigation and closing the tab).
  const blocker = useBlocker(({ currentLocation, nextLocation, historyAction }) => dirty && !saving && historyAction !== 'REPLACE' && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm('You have unsaved changes. Leave without saving?')) blocker.proceed();
    else blocker.reset();
  }, [blocker]);
  useEffect(() => {
    if (!dirty) return undefined;
    const onUnload = (e) => e.preventDefault();
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

  const onDelete = () => {
    if (window.confirm(`Delete this ${config.singular}? This can’t be undone.`)) remover.submit(null, { method: 'delete' });
  };

  const title = isNew ? `New ${config.singular}` : config.titleOf(item) || `Untitled ${config.singular}`;
  const publicUrl = !isNew && config.publicUrl(item);
  const status = saving
    ? 'Saving…'
    : result && !result.ok
      ? result.message
      : dirty
        ? 'Unsaved changes'
        : result?.ok || params.has('created')
          ? 'All changes saved ✓'
          : '';

  return (
    <div className="adm-page">
      <title>{`${title} — Admin`}</title>
      <nav className="adm-crumbs" aria-label="Breadcrumb">
        <Link to={`/admin/${resource}`}>{config.label}</Link> <span aria-hidden="true">/</span> <span>{isNew ? 'New' : 'Edit'}</span>
      </nav>
      <header className="adm-head">
        <h1>{title}</h1>
        {publicUrl && <a className="adm-link" href={publicUrl} target="_blank" rel="noreferrer">View on website ↗</a>}
      </header>

      <form
        ref={form}
        className="adm-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="adm-grid">
          {config.fields.map((field) => (
            <Field key={field.name} field={field} value={values[field.name]} errors={errors} idPrefix={idPrefix} onChange={(v, meta) => setField(field, v, meta)} />
          ))}
        </div>

        <div className="adm-savebar">
          <p className={`adm-status${result && !result.ok && !saving ? ' error' : ''}`} role="status" aria-live="polite">{status}</p>
          {!isNew && (
            <button type="button" className="adm-btn danger" onClick={onDelete} disabled={deleting || saving}>
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          )}
          <Link className="adm-btn ghost" to={`/admin/${resource}`}>{dirty ? 'Cancel' : 'Back'}</Link>
          <button type="submit" className="adm-btn primary" disabled={saving || (!dirty && !isNew)} title="Save (⌘S / Ctrl+S)">
            {saving ? 'Saving…' : isNew ? `Create ${config.singular}` : 'Save changes'}
          </button>
        </div>
      </form>
      {remover.data?.message && <p className="adm-alert" role="alert">{remover.data.message}</p>}
    </div>
  );
}
