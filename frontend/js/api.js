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

export async function apiLogout() {
  accessToken = null;
  try {
    await raw('/logout/', {method: 'POST'});
  } catch {}
}

export async function json(res) {
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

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

export async function register(username, password1, password2) {
  await fetch('/api/csrf/');
  const res = await raw('/register/', {method: 'POST', body: {username, password1, password2}});
  if (res.status !== 201) {
    let errors = {};
    try { errors = (await res.json()).errors || {}; } catch {}
    return {ok: false, errors};
  }
  const data = await res.json();
  accessToken = data.access || null;
  return {ok: true};
}

export async function changePassword(old_password, new_password1, new_password2) {
  const res = await api('/password-change/', {method: 'POST', body: {old_password, new_password1, new_password2}});
  if (res.ok) return {ok: true};
  let errors = {};
  try { errors = (await res.json()).errors || {}; } catch {}
  return {ok: false, errors};
}

export async function deleteAccount(password) {
  const res = await api('/delete-account/', {method: 'POST', body: {password}});
  if (res.ok) { accessToken = null; return {ok: true}; }
  let errors = {};
  try { errors = (await res.json()).errors || {}; } catch {}
  return {ok: false, errors};
}

export async function getMe() {
  const res = await api('/me/');
  return res.ok ? await res.json() : null;
}

export async function getHelp() {
  const res = await api('/help/');
  if (!res.ok) throw new Error('Help is not available');
  const data = await res.json();
  if (!data.text) throw new Error('Help is not available');
  return data.text;
}

export async function exportItems() {
  const res = await api('/items/export-data/');
  if (!res.ok) throw new Error('Export failed');
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^";]+)"?/);
  return {blob: await res.blob(), filename: match ? match[1] : 'memtree_export.json'};
}

export async function importItems(file) {
  const send = () => {
    const form = new FormData();
    form.append('file', file);
    return fetch('/api/items/import-data/', {
      method: 'POST',
      headers: {
        ...(accessToken ? {Authorization: `Bearer ${accessToken}`} : {}),
        'X-CSRFToken': getCsrf(),
      },
      body: form,
    });
  };
  if (!accessToken) await refreshAccess();
  let res = await send();
  if (res.status === 401) {
    const refreshed = await refreshAccess();
    if (refreshed) res = await send();
  }
  return res;
}
