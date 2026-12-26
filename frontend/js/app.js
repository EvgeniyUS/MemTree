// Entry point: read the CSRF cookie, silently restore the session, route to /home or /login.
import { router } from './router.js';
import { refreshAccess } from './api.js';

window.addEventListener('popstate', router);

// CSRF cookie is required for mutations through the cookie auth
await fetch('/api/csrf/');

if (await refreshAccess()) {
  history.replaceState({}, '', '/home');
} else {
  history.replaceState({}, '', '/login');
}
router();
