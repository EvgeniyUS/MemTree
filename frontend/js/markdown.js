import { api } from './api.js';
import { requestWidthCheck } from './widths.js';

export function renderMarkdown(text) {
  const container = document.createElement('div');
  container.innerHTML = DOMPurify.sanitize(marked.parse(text || '', {breaks: true, gfm: true}));
  if (window.hljs) {
    container.querySelectorAll('pre code').forEach(el => hljs.highlightElement(el));
  }
  return container.innerHTML;
}

const EMBED_CACHE = {};

export function applyEmbeds(text) {
  const missing = new Set();
  const result = text.replace(/\{\{([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\}\}/g, function (marker, id) {
    if (id in EMBED_CACHE) {
      const cached = EMBED_CACHE[id];
      return cached === null ? marker : cached;
    }
    missing.add(id);
    return marker;
  });
  for (const id of missing) embedFetch(id);
  return result;
}

function embedFetch(id) {
  EMBED_CACHE[id] = null;
  api(`/items/${id}/`).then(async res => {
    if (res.ok) {
      const data = await res.json();
      refreshEmbeds(id, data.text);
    } else if (res.status === 404) {
      refreshEmbeds(id, `~~${id}~~`);
    }
  });
}

export function refreshEmbeds(id, text) {
  if (!id) return;
  if (text === null || text === undefined) {
    delete EMBED_CACHE[id];
  } else {
    EMBED_CACHE[id] = text;
  }
  const marker = `{{${id}}}`;
  for (const item of document.querySelectorAll('.item')) {
    if (item.rawText && item.rawText.includes(marker)) {
      item.text.innerHTML = renderMarkdown(applyEmbeds(item.rawText));
      requestWidthCheck(item);
    }
  }
}
