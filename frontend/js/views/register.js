import { register } from '../api.js';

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
    const general = document.getElementById('register-error');
    general.textContent = Object.values(errors).flat().join(' ') || 'Registration failed';
    general.hidden = false;
  }
}

export function renderRegister(app) {
  app.innerHTML = `
    <form id="register-form" class="mt-5" style="max-width: 320px; margin-inline: auto;">
      <h2 class="mb-4">Registration</h2>
      <input name="username" class="form-control mb-1" placeholder="Username" autocomplete="username" required>
      <p class="field-error text-danger mb-2" data-for="username" hidden></p>
      <input name="password1" class="form-control mb-1" type="password" placeholder="Password" autocomplete="new-password" required>
      <p class="field-error text-danger mb-2" data-for="password1" hidden></p>
      <input name="password2" class="form-control mb-1" type="password" placeholder="Confirm password" autocomplete="new-password" required>
      <p class="field-error text-danger mb-2" data-for="password2" hidden></p>
      <p class="text-danger" id="register-error" hidden></p>
      <button type="submit" class="btn btn-primary w-100">Register</button>
    </form>
    <p class="mt-3 text-center">Already have an account? <a href="/login" id="to-login">Sign in</a></p>`;

  document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    for (const p of document.querySelectorAll('.field-error')) p.hidden = true;
    document.getElementById('register-error').hidden = true;
    const res = await register(data.username, data.password1, data.password2);
    if (!res.ok) { showFieldErrors(res.errors); return; }
    history.pushState({}, '', '/home');
    (await import('../router.js')).router();
  });

  document.getElementById('to-login').addEventListener('click', async (e) => {
    e.preventDefault();
    history.pushState({}, '', '/login');
    (await import('../router.js')).router();
  });
}
