import { router } from './router.js';
import { connectWS } from './ws.js';
import { loadAccess, getAccessToken } from './api.js';

window.addEventListener('popstate', router);

if (localStorage.getItem('refresh')) {
  const ok = await loadAccess();
  if (ok) {
    history.replaceState({}, '', '/home');
    connectWS(/* обработчик */);
  } else {
    history.replaceState({}, '', '/login');
  }
} else {
  history.replaceState({}, '', '/login');
}
router();