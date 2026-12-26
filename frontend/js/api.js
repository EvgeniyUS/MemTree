let accessToken = null;

export function getAccessToken() {
  return accessToken;
}

function getCsrf() {
  const match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

async function raw(path, options) {
  const headers = {
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...options.headers,
  };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.method && options.method !== 'GET') headers['X-CSRFToken'] = getCsrf();
  return fetch(`/api${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

export async function refreshAccess() {
  const res = await raw('/token/refresh/', {method: 'POST', body: {}});
  if (!res.ok) {
    accessToken = null;
    return null;
  }
  const data = await res.json();
  accessToken = data.access || null;
  return accessToken;
}

export async function api(path, options = {}) {
  if (!accessToken) await refreshAccess();
  const res = await raw(path, options);
  if (res.status !== 401) return res;
  const refreshed = await refreshAccess();
  if (!refreshed) return res;
  return raw(path, options);
}

export async function login(username, password) {
  const res = await raw('/token/', {method: 'POST', body: {username, password}});
  if (!res.ok) return false;
  const data = await res.json();
  accessToken = data.access || null;
  return true;
}

export async function logout() {
  accessToken = null;
  try {
    await raw('/logout/', {method: 'POST'});
  } catch {}
  location.replace('/login');
}
