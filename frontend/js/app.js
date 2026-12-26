import { router } from './router.js';
import { connectWS } from './ws.js';
import { refreshAccess } from './api.js';

window.addEventListener('popstate', router);

// CSRF cookie is required for every mutation through the cookie auth
await fetch('/api/csrf/');

if (await refreshAccess()) {
  history.replaceState({}, '', '/home');
  connectWS(() => {
    // обработчик сообщений появится по мере роста view-слоя
  });
} else {
  history.replaceState({}, '', '/login');
}
router();
