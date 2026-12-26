// HTTP layer. Access token lives in memory only; refresh token arrives in an httpOnly cookie
// (set by the backend on login/refresh). CSRF token is re-read from the cookie before every
// mutation, because the backend rotates it together with the session.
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
    ...(accessToken ? {Authorization: `Bearer ${accessToken}`} : {}),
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
  if (!document.cookie.includes('mt_refresh')) {
    accessToken = null;
    return null;
  }
  const res = await raw('/token/refresh/', {method: 'POST', body: {}});
  if (!res.ok) {
    accessToken = null;
    return null;
  }
  const data = await res.json();
  accessToken = data.access || null;
  return accessToken;
}

// Single request wrapper: silently refreshes the access token once on 401.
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

// Logs out: blacklists the refresh token server-side and clears cookies.
export async function apiLogout() {
  accessToken = null;
  try {
    await raw('/logout/', {method: 'POST'});
  } catch {}
}

// Helpers shared by all CRUD calls: parse JSON, throw readable errors on failure.
export async function json(res) {
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// Items CRUD. Mutations are asynchronous on the backend (Celery), so responses
// carry no object: the frontend learns about changes through WebSocket events.
export const listItems = (parentId) => api(`/items/?parent=${parentId}`, {method: 'GET'}).then(json);
export const searchItems = (term) => api(`/items/?search=${encodeURIComponent(term)}`, {method: 'GET'}).then(json);
export const retrieveItem = (id) => api(`/items/${id}/`, {method: 'GET'}).then(json);
export const createItem = (data) => api('/items/', {method: 'POST', body: data});
export const updateItem = (id, data) => api(`/items/${id}/`, {method: 'PUT', body: data});
export const deleteItem = (id) => api(`/items/${id}/`, {method: 'DELETE'});
export const bulkDelete = (itemsIds) => api('/items/bulk-delete/', {method: 'DELETE', body: {items_ids: itemsIds}});
export const deleteChildren = (id) => api(`/items/${id}/delete-children/`, {method: 'DELETE'});
export const bulkMove = ({parent, itemsIds}) => api('/items/bulk-move/', {method: 'PUT', body: {parent: parent, items_ids: itemsIds}});
export const moveChildren = (id, parent) => api(`/items/${id}/move-children/`, {method: 'PUT', body: {parent: parent}});
