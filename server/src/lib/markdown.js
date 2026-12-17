import { Marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

/**
 * Article Markdown → sanitised HTML + table of contents. Rendering happens in the API (not the
 * browser), so the public site ships no Markdown parser. Output is sanitised even though only
 * signed-in staff can write it (defence in depth: a stolen account can't plant scripts).
 */

const slugify = (s) =>
  s.toLowerCase().replace(/<[^>]*>/g, '').replace(/&[a-z0-9#]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';

const SANITIZE = {
  allowedTags: ['h2', 'h3', 'h4', 'p', 'br', 'hr', 'strong', 'em', 'del', 'code', 'pre', 'blockquote', 'ul', 'ol', 'li', 'a', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
  allowedAttributes: { a: ['href', 'title', 'rel', 'target'], img: ['src', 'alt', 'title', 'width', 'height', 'loading', 'decoding'], h2: ['id'], h3: ['id'], h4: ['id'], th: ['align'], td: ['align'], code: ['class'] },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowProtocolRelative: false,
  transformTags: {
    // External links open in a new tab without giving the target page access to ours.
    a: (tagName, attribs) => {
      const external = /^https?:\/\//i.test(attribs.href ?? '');
      return { tagName, attribs: external ? { ...attribs, target: '_blank', rel: 'noopener noreferrer' } : attribs };
    },
    img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: 'lazy', decoding: 'async' } }),
  },
};

export function renderMarkdown(markdown = '') {
  const toc = [];
  const used = new Map();
  const uniqueId = (text) => {
    const base = slugify(text);
    const n = used.get(base) ?? 0;
    used.set(base, n + 1);
    return n ? `${base}-${n + 1}` : base;
  };

  const marked = new Marked({
    gfm: true,
    async: false,
    renderer: {
      // Markdown "#" is reserved for the page title, so article headings start at h2.
      heading({ tokens, depth, text }) {
        const level = Math.min(Math.max(depth, 2), 4);
        const inner = this.parser.parseInline(tokens);
        const id = uniqueId(text);
        if (level === 2) toc.push({ id, text: sanitizeHtml(inner, { allowedTags: [], allowedAttributes: {} }) });
        return `<h${level} id="${id}">${inner}</h${level}>\n`;
      },
    },
  });

  const html = sanitizeHtml(marked.parse(markdown), SANITIZE);
  return { html, toc };
}

/** ~200 words per minute, at least one minute. */
export function readingMinutes(markdown = '') {
  const words = markdown.replace(/[#>*_`~[\]()!-]/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** Small memo so popular articles are rendered once per edit, not once per request. */
export function createMarkdownCache(max = 200) {
  const cache = new Map();
  return (key, markdown) => {
    const hit = cache.get(key);
    if (hit) return hit;
    const result = renderMarkdown(markdown);
    cache.set(key, result);
    if (cache.size > max) cache.delete(cache.keys().next().value);
    return result;
  };
}
