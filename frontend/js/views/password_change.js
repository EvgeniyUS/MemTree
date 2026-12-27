import { changePassword } from '../api.js';

function showFieldErrors(errors) {
  let shownInline = false;
  for (const [field, msgs] of Object.entries(errors)) {
    const el = document.querySelector(`.field-error[data-for="${field}"]`);
    if (el) {
      el.textContent = Array.isArray(msgs) ? msgs.join(' ') : String(msgs);
      el.hidden = false;
      shownInline = true;
    }
  }
  if (!shownInline) {
    const general = document.getElementById('password-error');
    general.textContent = Object.values(errors).flat().join(' ') || 'Password change failed';
    general.hidden = false;
  }
}

export function renderPasswordChange(app) {
  app.innerHTML = `
    <form id="password-form" class="mt-5" style="max-width: 320px; margin-inline: auto;">
      <h2 class="mb-4">Password change</h2>
      <input name="old_password" class="form-control mb-1" type="password" placeholder="Old password" autocomplete="current-password" required>
      <p class="field-error text-danger mb-2" data-for="old_password" hidden></p>
      <input name="new_password1" class="form-control mb-1" type="password" placeholder="New password" autocomplete="new-password" required>
      <p class="field-error text-danger mb-2" data-for="new_password1" hidden></p>
      <input name="new_password2" class="form-control mb-1" type="password" placeholder="Confirm new password" autocomplete="new-password" required>
      <p class="field-error text-danger mb-2" data-for="new_password2" hidden></p>
      <p class="text-danger" id="password-error" hidden></p>
      <button type="submit" class="btn btn-primary w-100">Change password</button>
      <button type="button" class="btn btn-secondary w-100 mt-2" id="pc-back">Back</button>
    </form>`;

  document.getElementById('password-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    for (const p of document.querySelectorAll('.field-error')) p.hidden = true;
    document.getElementById('password-error').hidden = true;
    const res = await changePassword(data.old_password, data.new_password1, data.new_password2);
    if (!res.ok) { showFieldErrors(res.errors); return; }
    history.pushState({}, '', '/home');
    (await import('../router.js')).router();
  });

  document.getElementById('pc-back').addEventListener('click', async () => {
    history.pushState({}, '', '/home');
    (await import('../router.js')).router();
  });
}
