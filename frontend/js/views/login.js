import { login } from '../api.js';

export function renderLogin(app) {
  app.innerHTML = `
    <form id="login-form" class="mt-5" style="max-width: 320px; margin-inline: auto;">
      <h2 class="mb-4">Sign in</h2>
      <input name="username" class="form-control mb-2" placeholder="Username" autocomplete="username" required>
      <input name="password" class="form-control mb-2" type="password" placeholder="Password" autocomplete="current-password" required>
      <p id="login-error" class="text-danger" hidden>Invalid username or password</p>
      <button type="submit" class="btn btn-primary w-100">Sign in</button>
    </form>
    <p class="mt-3 text-center"><a href="/register" id="to-register">Registration</a></p>`;

  document.getElementById('to-register').addEventListener('click', async (e) => {
    e.preventDefault();
    history.pushState({}, '', '/register');
    (await import('../router.js')).router();
  });

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const ok = await login(data.username, data.password);
    if (!ok) {
      document.getElementById('login-error').hidden = false;
      return;
    }
    history.pushState({}, '', '/home');
    (await import('../router.js')).router();
  });
}
