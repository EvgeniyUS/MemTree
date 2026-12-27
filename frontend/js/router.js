const app = document.getElementById('app');

const routes = {
  '/login': async () => (await import('./views/login.js')).renderLogin(app),
  '/home': async () => (await import('./views/home.js')).renderHome(app),
  '/register': async () => (await import('./views/register.js')).renderRegister(app),
  '/password-change': async () => (await import('./views/password_change.js')).renderPasswordChange(app),
  '/help': async () => (await import('./views/help.js')).renderHelp(app),
};

export function router() {
  const view = routes[location.pathname] || routes['/login'];
  view();
}
