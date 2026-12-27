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
    document.body.classList.add('disabled');
    setTimeout(reconnect, 3000);
  });
}

async function reconnect() {
  let token = null;
  try {
    token = await refreshAccess();
  } catch (error) {
    token = null;
  }
  if (token) {
    connectWS(onMessage, onReady);
  } else {
    setTimeout(reconnect, 3000);
  }
}

export function closeWS() {
  if (!socket) return;
  intentionalClose = true;
  socket.close();
  socket = null;
}
