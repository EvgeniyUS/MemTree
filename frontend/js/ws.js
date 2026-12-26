import { getAccessToken, refreshAccess } from './api.js';

let socket = null;

export function connectWS(onMessage) {
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
  socket = new WebSocket(`${protocol}://${location.host}/ws/`);

  socket.addEventListener('open', () => {
    // первым сообщением аутентифицируемся JWT-токеном
    socket.send(JSON.stringify({ type: 'auth', token: getAccessToken() }));
  });

  socket.addEventListener('message', (e) => onMessage(JSON.parse(e.data)));

  socket.addEventListener('close', () => {
    // переподключаемся через 3 секунды, если вкладка активна;
    // перед этим обновляем access-токен
    if (!document.hidden) setTimeout(async () => {
      const token = await refreshAccess();
      if (token) connectWS(onMessage);
    }, 3000);
  });
}
