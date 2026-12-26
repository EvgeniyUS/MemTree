const app = document.getElementById('app');

const routes = {
  '/login': async () => (await import('./views/login.js')).renderLogin(app),
  '/home': async () => (await import('./views/home.js')).renderHome(app),
};

export function router() {
  const view = routes[location.pathname] || routes['/login'];
  view();
}
