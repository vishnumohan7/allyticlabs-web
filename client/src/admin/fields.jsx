import { useEffect, useId, useRef, useState } from 'react';
import { imageUrl } from '@/lib/images';
import { ApiError } from '@/services/http';
import { previewMarkdown, uploadImage } from './api';
import { fromLocalInput, toLocalInput } from './util';

const MAX_UPLOAD_MB = 10;

/** Label, help text, character counter and error message around one input. */
function Shell({ field, id, error, count, children, as = 'label' }) {
  const Tag = as;
  const labelProps = as === 'label' ? { htmlFor: id } : {};
  return (
    <div className={`adm-field w-${field.width ?? 'full'}${error ? ' has-error' : ''}`}>
      <Tag className="adm-label" {...labelProps} id={`${id}-label`}>
        {field.label}
        {field.required && <span className="req" aria-hidden="true"> *</span>}
        {field.max && count !== undefined && <span className={`count${count > field.max ? ' over' : ''}`}>{count}/{field.max}</span>}
      </Tag>
      {children}
      {field.help && <p className="adm-help" id={`${id}-help`}>{field.help}</p>}
      {error && <p className="adm-error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}

const describedBy = (id, field, error) => [field.help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

/**
 * Renders the input for one field definition from resources.js.
 * `errors` is the API's `{ path: message }` map (paths like "capabilities.0.title").
 */
export function Field({ field, value, onChange, errors, idPrefix }) {
  const id = `${idPrefix}-${field.name}`;
  const error = errors[field.name];
  const common = {
    id,
    name: field.name,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy(id, field, error),
    required: field.required,
  };

  switch (field.type) {
    case 'text':
    case 'url':
      return (
        <Shell field={field} id={id} error={error} count={value?.length ?? 0}>
          <input {...common} type={field.type} value={value ?? ''} placeholder={field.placeholder} list={field.suggestions ? `${id}-list` : undefined} onChange={(e) => onChange(e.target.value)} />
          {field.suggestions && <datalist id={`${id}-list`}>{field.suggestions.map((s) => <option key={s} value={s} />)}</datalist>}
        </Shell>
      );
    case 'slug':
      return (
        <Shell field={field} id={id} error={error}>
          <div className="adm-affix">
            {field.prefix && <span aria-hidden="true">{field.prefix}</span>}
            <input {...common} value={value ?? ''} spellCheck={false} autoCapitalize="off" onChange={(e) => onChange(e.target.value, { touched: true })} />
          </div>
        </Shell>
      );
    case 'textarea':
      return (
        <Shell field={field} id={id} error={error} count={value?.length ?? 0}>
          <textarea {...common} rows={field.rows ?? 3} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
        </Shell>
      );
    case 'number':
      return (
        <Shell field={field} id={id} error={error}>
          <input {...common} type="number" inputMode="numeric" min={0} step={1} value={value ?? 0} onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))} />
        </Shell>
      );
    case 'select':
      return (
        <Shell field={field} id={id} error={error}>
          <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
            {field.options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </Shell>
      );
    case 'datetime':
      return (
        <Shell field={field} id={id} error={error}>
          <input {...common} type="datetime-local" value={toLocalInput(value)} onChange={(e) => onChange(fromLocalInput(e.target.value))} />
        </Shell>
      );
    case 'checkbox':
      return (
        <div className={`adm-field adm-check w-${field.width ?? 'full'}`}>
          <label htmlFor={id}>
            <input {...common} type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
            <span><b>{field.label}</b>{field.help && <small id={`${id}-help`}>{field.help}</small>}</span>
          </label>
        </div>
      );
    case 'checkboxes':
      return (
        <Shell field={field} id={id} error={error} as="span">
          <div className="adm-chips" role="group" aria-labelledby={`${id}-label`}>
            {field.options.map(([v, label]) => {
              const on = value?.includes(v);
              return (
                <label key={v} className={on ? 'on' : undefined}>
                  <input type="checkbox" checked={on} onChange={() => onChange(on ? value.filter((x) => x !== v) : [...(value ?? []), v])} />
                  {label}
                </label>
              );
            })}
          </div>
        </Shell>
      );
    case 'image':
      return <ImageField field={field} id={id} value={value} onChange={onChange} error={error} />;
    case 'markdown':
      return <MarkdownField field={field} id={id} value={value} onChange={onChange} error={error} common={common} />;
    case 'pairs':
      return <ListField field={field} id={id} value={value ?? []} onChange={onChange} errors={errors} pairs />;
    case 'strings':
      return <ListField field={field} id={id} value={value ?? []} onChange={onChange} errors={errors} />;
    default:
      throw new Error(`Unknown field type: ${field.type}`);
  }
}

/* ---------- Image upload ---------- */

function ImageField({ field, id, value, onChange, error }) {
  const input = useRef(null);
  const [state, setState] = useState({ busy: false, message: '' });
  const [dragging, setDragging] = useState(false);

  async function upload(file) {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      setState({ busy: false, message: 'Please choose a JPG, PNG, WebP, AVIF or GIF image.' });
      return;
    }
    if (file.size > MAX_UPLOAD_MB * 1048576) {
      setState({ busy: false, message: `That image is over ${MAX_UPLOAD_MB} MB. Please choose a smaller one.` });
      return;
    }
    setState({ busy: true, message: '' });
    try {
      const result = await uploadImage(file);
      onChange(result.url);
      setState({ busy: false, message: `Uploaded (${result.width}×${result.height}, ${Math.round(result.bytes / 1024)} KB WebP).` });
    } catch (err) {
      setState({ busy: false, message: err instanceof ApiError ? err.message : 'Upload failed. Please try again.' });
    }
  }

  return (
    <Shell field={field} id={id} error={error} as="span">
      <div
        className={`adm-image${dragging ? ' dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          upload(e.dataTransfer.files?.[0]);
        }}
      >
        <div className="thumb" style={{ aspectRatio: field.aspect ?? '3 / 2' }}>
          {value ? <img src={imageUrl(value)} alt="" /> : <span>No image</span>}
          {state.busy && <div className="busy" aria-hidden="true" />}
        </div>
        <div className="actions">
          <input ref={input} id={id} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" hidden onChange={(e) => upload(e.target.files?.[0]).finally(() => (e.target.value = ''))} />
          <button type="button" className="adm-btn" onClick={() => input.current?.click()} disabled={state.busy} aria-describedby={`${id}-label`}>
            {state.busy ? 'Uploading…' : value ? 'Replace image' : 'Upload image'}
          </button>
          {value && !state.busy && (
            <button type="button" className="adm-btn ghost" onClick={() => onChange('')}>Remove</button>
          )}
          <p className="adm-help">Drop an image here or upload one (max {MAX_UPLOAD_MB} MB). It’s resized and converted to WebP automatically.</p>
          <p className="adm-help" role="status" aria-live="polite">{state.message}</p>
        </div>
      </div>
    </Shell>
  );
}

/* ---------- Markdown editor ---------- */

const TOOLS = [
  { label: 'Heading', title: 'Section heading', before: '\n## ', after: '', placeholder: 'Heading' },
  { label: 'B', title: 'Bold', before: '**', after: '**', placeholder: 'bold text' },
  { label: 'I', title: 'Italic', before: '_', after: '_', placeholder: 'italic text' },
  { label: 'Link', title: 'Link', before: '[', after: '](https://)', placeholder: 'link text' },
  { label: 'List', title: 'Bulleted list', before: '\n- ', after: '', placeholder: 'item' },
  { label: 'Quote', title: 'Callout', before: '\n> ', after: '', placeholder: 'quote' },
];

function MarkdownField({ field, id, value = '', onChange, error, common }) {
  const [tab, setTab] = useState('write');
  const [preview, setPreview] = useState({ html: '', loading: false, error: '' });
  const area = useRef(null);
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;

  // Renders the preview with the API's renderer, so it matches the live site exactly.
  useEffect(() => {
    if (tab !== 'preview') return undefined;
    const controller = new AbortController();
    previewMarkdown(value, controller.signal)
      .then((r) => setPreview({ html: r.html, loading: false, error: '' }))
      .catch((err) => !controller.signal.aborted && setPreview({ html: '', loading: false, error: err.message || 'Preview failed.' }));
    return () => controller.abort();
  }, [tab, value]);

  const showPreview = () => {
    setPreview((p) => ({ ...p, loading: true }));
    setTab('preview');
  };

  const apply = (tool) => {
    const el = area.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b } = el;
    const selected = value.slice(a, b) || tool.placeholder;
    const next = value.slice(0, a) + tool.before + selected + tool.after + value.slice(b);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const start = a + tool.before.length;
      el.setSelectionRange(start, start + selected.length);
    });
  };

  return (
    <Shell field={field} id={id} error={error} as="span">
      <div className="adm-md">
        <div className="adm-md-bar">
          <div role="tablist" aria-label="Editor mode">
            <button type="button" role="tab" aria-selected={tab === 'write'} onClick={() => setTab('write')}>Write</button>
            <button type="button" role="tab" aria-selected={tab === 'preview'} onClick={showPreview}>Preview</button>
          </div>
          {tab === 'write' && (
            <div className="tools" role="toolbar" aria-label="Formatting">
              {TOOLS.map((t) => (
                <button key={t.title} type="button" title={t.title} aria-label={t.title} onClick={() => apply(t)}>{t.label}</button>
              ))}
            </div>
          )}
        </div>
        {tab === 'write' ? (
          <textarea {...common} ref={area} aria-labelledby={`${id}-label`} rows={22} value={value} spellCheck onChange={(e) => onChange(e.target.value)} />
        ) : (
          <div className="adm-md-preview prose">
            {preview.loading ? <p className="adm-help">Rendering preview…</p> : preview.error ? <p className="adm-error">{preview.error}</p> : <div dangerouslySetInnerHTML={{ __html: preview.html }} />}
          </div>
        )}
        <p className="adm-help">
          {words} words · about {Math.max(1, Math.round(words / 200))} min read · Markdown: <code>## Heading</code>, <code>**bold**</code>, <code>_italic_</code>, <code>- list</code>, <code>&gt; callout</code>, <code>[link](https://…)</code>. Each <code>##</code> heading appears in the article’s contents.
        </p>
      </div>
    </Shell>
  );
}

/* ---------- Repeatable lists ---------- */

function ListField({ field, id, value, onChange, errors, pairs = false }) {
  const baseId = useId();
  const blank = pairs ? { title: '', text: '' } : '';
  const update = (i, next) => onChange(value.map((v, k) => (k === i ? next : v)));
  const move = (i, d) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  const listError = errors[field.name];

  return (
    <Shell field={field} id={id} error={listError} as="span">
      <ol className="adm-list" aria-labelledby={`${id}-label`}>
        {value.map((item, i) => {
          const err = (key) => errors[`${field.name}.${i}${key ? `.${key}` : ''}`];
          return (
            <li key={i}>
              <span className="n" aria-hidden="true">{i + 1}</span>
              <div className="inputs">
                {pairs ? (
                  <>
                    <input aria-label={`${field.itemLabel} ${i + 1} title`} placeholder="Title" value={item.title} aria-invalid={err('title') ? true : undefined} onChange={(e) => update(i, { ...item, title: e.target.value })} />
                    {err('title') && <p className="adm-error">{err('title')}</p>}
                    <textarea aria-label={`${field.itemLabel} ${i + 1} description`} placeholder="Description" rows={2} value={item.text} aria-invalid={err('text') ? true : undefined} onChange={(e) => update(i, { ...item, text: e.target.value })} />
                    {err('text') && <p className="adm-error">{err('text')}</p>}
                  </>
                ) : (
                  <>
                    <input id={`${baseId}-${i}`} aria-label={`${field.itemLabel} ${i + 1}`} value={item} aria-invalid={err() ? true : undefined} onChange={(e) => update(i, e.target.value)} />
                    {err() && <p className="adm-error">{err()}</p>}
                  </>
                )}
              </div>
              <div className="row-actions">
                <button type="button" aria-label={`Move ${field.itemLabel} ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button type="button" aria-label={`Move ${field.itemLabel} ${i + 1} down`} disabled={i === value.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button type="button" aria-label={`Remove ${field.itemLabel} ${i + 1}`} onClick={() => onChange(value.filter((_, k) => k !== i))}>✕</button>
              </div>
            </li>
          );
        })}
      </ol>
      {value.length < field.max && (
        <button type="button" className="adm-btn ghost small" onClick={() => onChange([...value, blank])}>+ Add {field.itemLabel}</button>
      )}
    </Shell>
  );
}
