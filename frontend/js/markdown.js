export function renderMarkdown(text) {
  const container = document.createElement('div');
  container.innerHTML = DOMPurify.sanitize(marked.parse(text || '', {breaks: true, gfm: true}));
  if (window.hljs) {
    container.querySelectorAll('pre code').forEach(el => hljs.highlightElement(el));
  }
  return container.innerHTML;
}
