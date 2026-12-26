let accessToken = localStorage.getItem('refresh') ? null : undefined;
// undefined — не залогинены, null — залогинены, но access ещё не получен

export function getAccessToken() {
  return accessToken;
}

async function raw(path, options) {
  return fetch(`/api${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
}

export async function loadAccess() {
  const res = await fetch('/api/token/refresh/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh: localStorage.getItem('refresh') }),
  });
  if (!res.ok) { logout(); return false; }
  const data = await res.json();
  accessToken = data.access;
  return true;
}

export async function api(path, options = {}) {
  if (accessToken === null) await loadAccess();
  const res = await raw(path, options);
  if (res.status !== 401) return res;

  const refreshed = await loadAccess();
  if (!refreshed) return res;
  return raw(path, options);
}

export async function login(username, password) {
  const res = await fetch('/api/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) return false;
  const data = await res.json();
  localStorage.setItem('refresh', data.refresh);
  accessToken = data.access;
  return true;
}

export function logout() {
  localStorage.removeItem('refresh');
  accessToken = undefined;
}