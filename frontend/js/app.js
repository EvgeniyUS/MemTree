import { router } from './router.js';
import { refreshAccess } from './api.js';

window.addEventListener('popstate', router);

await fetch('/api/csrf/');

if (await refreshAccess()) {
  history.replaceState({}, '', '/home');
} else {
  history.replaceState({}, '', '/login');
}
router();
