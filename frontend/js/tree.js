import { state } from './state.js';
import { renderMarkdown, applyEmbeds, refreshEmbeds } from './markdown.js';
import { updateItem, listItems, searchItems } from './api.js';
import { errorAlert } from './ui.js';
import { maybeEditorIncoming } from './editor.js';
import { requestWidthCheck } from './widths.js';

export function handleMessage(data) {
  if (data.signal === 'deleted') {
    removeItem(data.id);
    refreshEmbeds(data.id, null);
  } else {
    createOrUpdate(data);
  }
}

function setAttributes(element, attrs) {
  for (const key in attrs) {
    if (Object.prototype.hasOwnProperty.call(attrs, key)) {
      element.setAttribute(key, attrs[key]);
    }
  }
}

function createOrUpdate(data) {
  let item = document.getElementById(data.id);
  if (!item) {
    item = document.createElement('li');
    setAttributes(item, {class: 'item', id: data.id});

    item.caret = document.createElement('span');
    item.caret.innerHTML = '>';
    item.caret.className = 'caret';
    item.caret.style.display = 'none';
    item.caret.addEventListener('click', function () {
      updateCollapsed(this.parentNode.id, !item.caret.collapsed);
    });

    item.text = document.createElement('div');
    setAttributes(item.text, {class: 'text'});

    item.counter = document.createElement('sup');
    item.counter.className = 'counter';

    item.ul = document.createElement('ul');
    item.ul.className = 'tree_ul';

    item.appendChild(item.caret);
    item.appendChild(item.text);
    item.appendChild(item.counter);
    item.appendChild(item.ul);

    item.text.addEventListener('click', () => selection(data.id));
  }
  state.items.set(data.id, data);
  item.rawText = data.text;

  appendToParent(item, data);
  item.caret.collapsed = data.collapsed;

  const created = new Date(data.created).toLocaleString();
  let modified = new Date(data.modified).toLocaleString();
  if (created === modified) modified = '-';

  item.text.setAttribute('title',
    `id: ${data.id}\n` +
    `path: ${data.path}\n` +
    `created: ${created}\n` +
    `modified: ${modified}\n` +
    `length: ${data.length}\n` +
    `rows: ${data.rows}\n` +
    `cols: ${data.cols}\n` +
    `alphabet: ${data.alphabet}`);

  item.text.innerHTML = renderMarkdown(applyEmbeds(data.text));
  refreshEmbeds(data.id, data.text);
  requestWidthCheck(item);

  if (data.children_count > 0) {
    item.caret.style.display = 'inline-block';
    item.counter.innerHTML = data.children_count;
    if (item.caret.collapsed) {
      item.caret.style.transform = 'rotate(0deg)';
      item.ul.innerHTML = '';
    } else {
      item.caret.style.transform = 'rotate(90deg)';
      loadChildren(data.id);
    }
  } else {
    item.caret.style.display = 'none';
    item.counter.innerHTML = '';
  }

  item.classList.remove('disabled');
  maybeEditorIncoming(data);
  return item;
}

function appendToParent(item, data) {
  if (data.parent) {
    const parent = document.getElementById(data.parent);
    if (parent) {
      if (parent.ul !== item.parentNode) parent.ul.appendChild(item);
    } else {
      item.remove();
    }
  } else {
    const root = document.getElementById('root_ul');
    if (root !== item.parentNode) root.appendChild(item);
  }
}

export function removeItem(id) {
  state.items.delete(id);
  const item = document.getElementById(id);
  if (item) item.remove();
}

async function loadChildren(parentId) {
  try {
    const data = await listItems(parentId);
    for (const itemData of data) createOrUpdate(itemData);
    buttonsUpdate();
    applySearchHighlight();
  } catch (error) {
    errorAlert(error);
  }
}

function updateCollapsed(id, collapsed) {
  updateItem(id, {collapsed: collapsed}).catch(error => errorAlert(error));
}

export function selection(item_id) {
  hideDropdowns();
  if (state.selectedId === item_id) {
    state.selectedId = null;
    state.checkedIds.push(item_id);
  } else if (state.checkedIds.includes(item_id)) {
    state.checkedIds = state.checkedIds.filter(val => val !== item_id);
  } else {
    state.selectedId = item_id;
  }
  buttonsUpdate();
}

export function clearSelection() {
  hideDropdowns();
  state.selectedId = null;
  state.checkedIds = [];
  buttonsUpdate();
}

export function buttonsUpdate() {
  const editButton = document.getElementById('edit_button');
  const actionButton = document.getElementById('action_button');
  const checkedCounter = document.getElementById('checked_counter');
  if (!editButton) return;
  editButton.disabled = !state.selectedId;
  actionButton.disabled = state.checkedIds.length === 0;
  checkedCounter.innerHTML = state.checkedIds.length > 0 ? state.checkedIds.length : '';
  bordersUpdate();
}

export function bordersUpdate() {
  for (const item of document.getElementsByClassName('item')) {
    if (item.id === state.selectedId) {
      item.text.style.border = '1px solid rgba(155, 255, 155, 0.5)';
      item.ul.classList.remove('disabled');
    } else if (state.checkedIds.includes(item.id)) {
      item.text.style.border = '1px solid rgba(255, 211, 0, 0.7)';
      item.ul.classList.add('disabled');
    } else {
      item.text.style.border = '1px solid rgba(0, 0, 0, 0.8)';
      item.ul.classList.remove('disabled');
    }
  }
}

let searchQuery = ''; 
let searchResults = null;

export async function search() {
  const input = document.getElementById('search_input');
  if (!input) return;
  try {
    if (input.value) {
      searchQuery = input.value;
      const results = await searchItems(input.value);
      document.getElementById('search_counter').innerHTML = results.length;
      searchResults = new Set(results.flatMap(item => item.path_list));
      applySearchHighlight();
    } else {
      clearSearchHighlight();
    }
  } catch (error) {
    errorAlert(error);
  }
}

export function clearSearchHighlight() {
  searchQuery = '';
  searchResults = null;
  document.getElementById('search_counter').innerHTML = '';
  for (const item of document.getElementsByClassName('item')) {
    item.text.style.background = 'transparent';
  }
}

export function restoreSearch() {
  const input = document.getElementById('search_input');
  if (!input || !searchQuery) return;
  input.value = searchQuery;
  applySearchHighlight();
}

function applySearchHighlight() {
  if (!searchResults) return;
  for (const item of document.getElementsByClassName('item')) {
    item.text.style.background = searchResults.has(item.id) ? 'rgba(155, 255, 155, 0.1)' : 'transparent';
  }
}

function hideDropdowns() {
  if (window.bootstrap) {
    for (const toggle of document.querySelectorAll('.dropdown-toggle')) {
      const dd = bootstrap.Dropdown.getInstance(toggle);
      if (dd) dd.hide();
    }
  }
}
