import { getHelp } from '../api.js';
import { renderMarkdown } from '../markdown.js';

export async function renderHelp(app) {
  app.innerHTML = `
    <div class="header">
      <div class="buttons">
        <button type="button" class="btn btn-outline-secondary" id="help_back">Home</button>
      </div>
    </div>
    <div class="content"><div id="help_body">Loading...</div></div>`;
  document.getElementById('help_back').addEventListener('click', async () => {
    history.pushState({}, '', '/home');
    (await import('../router.js')).router();
  });
  const text = await getHelp();
  const body = document.getElementById('help_body');
  if (body) body.innerHTML = renderMarkdown(text);
}
