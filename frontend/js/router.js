import { renderLogin } from './views/login.js';
import { renderHome } from './views/home.js';

const app = document.getElementById('app');

const routes = {
  '/login': () => renderLogin(app),
  '/home': () => renderHome(app),
};

export function router() {
  const view = routes[location.pathname] || routes['/login'];
  view();
}