// WebSocket connection. The backend accepts either a Django session (classic UI)
// or a JWT sent as the first message. Reconnects automatically while logged in.
import { getAccessToken, refreshAccess } from './api.js';

let socket = null;
let onMessage = null;
let onReady = null;
let intentionalClose = false;

export function connectWS(messageHandler, readyHandler) {
  if (socket && socket.readyState <= WebSocket.OPEN) return; // already connecting or open
  onMessage = messageHandler;
  onReady = readyHandler;
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
  socket = new WebSocket(`${protocol}://${location.host}/ws/`);
  socket.addEventListener('open', () => {
    socket.send(JSON.stringify({type: 'auth', token: getAccessToken()}));
  });
  socket.addEventListener('message', (event) => {
    const data = JSON.parse(event.data);
    if (data.type === 'auth' && data.ok) {
      document.body.classList.remove('disabled');
      if (onReady) onReady();
    } else {
      onMessage(data);
    }
  });
  socket.addEventListener('error', () => socket.close());
  socket.addEventListener('close', () => {
    socket = null;
    if (intentionalClose) {
      intentionalClose = false;
      return;
    }
    // gray out the page while disconnected (same as the classic UI)
    document.body.classList.add('disabled');
    if (!document.hidden) setTimeout(reconnect, 3000);
  });
}

async function reconnect() {
  if (await refreshAccess()) {
    connectWS(onMessage, onReady);
  }
}

export function closeWS() {
  if (!socket) return;
  intentionalClose = true;
  socket.close();
  socket = null;
}
