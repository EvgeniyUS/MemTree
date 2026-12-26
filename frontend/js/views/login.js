import { login } from '../api.js';
import { router } from '../router.js';

export function renderLogin(app) {
  app.innerHTML = `
    <form id="login-form">
      <h2>Вход</h2>
      <input name="username" placeholder="Логин" required>
      <input name="password" type="password" placeholder="Пароль" required>
      <p id="login-error" hidden></p>
      <button>Войти</button>
    </form>`;

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const ok = await login(data.username, data.password);
    if (!ok) {
      const err = document.getElementById('login-error');
      err.textContent = 'Неверный логин или пароль';
      err.hidden = false;
      return;
    }
    history.pushState({}, '', '/home');
    router();
  });
}