import { state } from '../state.js';
import { listItems, searchItems, createItem, deleteItem, deleteChildren, bulkDelete, bulkMove, moveChildren, apiLogout, deleteAccount, getMe, getHelp, exportItems, importItems } from '../api.js';
import { handleMessage, clearSelection, buttonsUpdate, searchHighlight, clearSearchHighlight } from '../tree.js';
import { openEditor, openCreateEditor } from '../editor.js';
import { connectWS, closeWS } from '../ws.js';
import { errorAlert, confirmDialog } from '../ui.js';

export function renderHome(app) {
  app.innerHTML = `
    <div class="header">
      <div class="buttons">
        <input id="search_input" class="form-control" placeholder="Search" type="search">
        <sup id="search_counter" class="badge text-success user-select-none"></sup>
        <div class="btn-group">
          <button type="button" class="btn btn-outline-secondary dropdown-toggle"
                  data-bs-toggle="dropdown" aria-expanded="false" id="menu_button">Menu</button>
          <ul class="dropdown-menu dropdown-menu-dark dropdown-menu-end">
            <a class="dropdown-item" href="/api/items/export-data/" download id="menu_export">Export</a>
            <a class="dropdown-item" style="cursor: pointer" id="menu_import">Import</a>
            <a class="dropdown-item" style="cursor: pointer" id="menu_admin" hidden>Admin</a>
            <hr class="dropdown-divider">
            <a class="dropdown-item" style="cursor: pointer" id="menu_password">Password change</a>
            <a class="dropdown-item" style="cursor: pointer" id="menu_help">Help</a>
            <hr class="dropdown-divider">
            <a class="dropdown-item" style="cursor: pointer" id="menu_logout">Log Out</a>
            <hr class="dropdown-divider">
            <a class="dropdown-item" style="cursor: pointer; color: red" id="menu_delete_account">Delete Account</a>
          </ul>
        </div>
      </div>
    </div>

    <div class="content">
      <ul id="root_ul" class="tree_ul"></ul>
    </div>

    <input type="file" id="import_file" accept="application/json,.json" hidden>

    <div class="footer">
      <div class="buttons">
        <button id="add_button" class="btn btn-success" title="Add to selected item">Add</button>
        <button id="edit_button" type="button" class="btn btn-primary" title="Edit selected item" disabled>Edit</button>
        <div class="btn-group">
          <button type="button" class="btn btn-warning dropdown-toggle"
                  data-bs-toggle="dropdown" aria-expanded="false" id="action_button" disabled>Action</button>
          <span class="z-3 position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger user-select-none"
                id="checked_counter"></span>
          <ul class="dropdown-menu dropdown-menu-dark dropdown-menu-end">
            <a class="dropdown-item" style="cursor: pointer; color: red" id="action_delete">Delete</a>
            <a class="dropdown-item" style="cursor: pointer; color: red" id="action_delete_nested">Delete nested</a>
            <hr class="dropdown-divider">
            <a class="dropdown-item" style="cursor: pointer" id="action_move">Move</a>
            <a class="dropdown-item" style="cursor: pointer" id="action_move_nested">Move nested</a>
            <hr class="dropdown-divider">
            <a class="dropdown-item" style="cursor: pointer" id="action_clear">Clear selection</a>
          </ul>
        </div>
      </div>
    </div>`;

  const rootUl = document.getElementById('root_ul');
  rootUl.innerHTML = '';

  // ---- WebSocket ----
  connectWS(handleMessage, async () => {
    try {
      const data = await listItems(null);
      for (const itemData of data) handleMessage(itemData);
      buttonsUpdate();
    } catch (error) {
      errorAlert(error);
    }
  });

  // ---- search ----
  const searchInput = document.getElementById('search_input');
  searchInput.addEventListener('change', async () => {
    const value = searchInput.value;
    try {
      if (value) {
        searchHighlight(await searchItems(value));
      } else {
        clearSearchHighlight();
      }
    } catch (error) {
      errorAlert(error);
    }
  });

  // ---- user menu ----
  document.getElementById('menu_logout').addEventListener('click', () => {
    confirmDialog({
      content: 'Are you sure you want to log out?',
      buttons: [
        {text: 'Log out', btnClass: 'btn-warning', action: doLogout},
        {text: 'Cancel', btnClass: 'btn-light'},
      ],
    });
  });
  async function doLogout() {
    closeWS();
    await apiLogout();
    history.replaceState({}, '', '/login');
    (await import('../router.js')).router();
  }

  // ---- footer buttons ----
  document.getElementById('add_button').addEventListener('click', () => {
    hideDropdowns();
    openCreateEditor(state.selectedId);
  });
  document.getElementById('edit_button').addEventListener('click', () => {
    hideDropdowns();
    if (state.selectedId) openEditor(state.selectedId);
  });

  const confirmOr = (text, action, label = 'Yes', type = '') => {
    if (state.checkedIds.length === 0) return;
    confirmDialog({
      content: text,
      type: type,
      buttons: [
        {text: label, btnClass: type === 'red' ? 'btn-danger' : 'btn-warning', action: () => runBulk(action)},
        {text: 'Cancel', btnClass: 'btn-light'},
      ],
    });
  };
  const runBulk = (action) => {
    hideDropdowns();
    for (const id of state.checkedIds) action(id);
    state.checkedIds = [];
    buttonsUpdate();
  };

  document.getElementById('action_delete').addEventListener('click', () =>
    confirmOr(`Delete all selected (${state.checkedIds.length}) elements?`, () => bulkDelete(state.checkedIds).catch(errorAlert), 'Delete', 'red'));
  document.getElementById('action_delete_nested').addEventListener('click', () =>
    confirmOr(`Delete all children from selected (${state.checkedIds.length}) elements?`, (id) => deleteChildren(id).catch(errorAlert), 'Delete', 'red'));
  document.getElementById('action_move').addEventListener('click', () => {
    if (state.checkedIds.length === 0) return;
    hideDropdowns();
    bulkMove({parent: state.selectedId, itemsIds: state.checkedIds}).catch(errorAlert);
    state.checkedIds = [];
    buttonsUpdate();
  });
  document.getElementById('action_move_nested').addEventListener('click', () =>
    confirmOr(`Move all children of selected (${state.checkedIds.length}) elements?`, (id) => moveChildren(id, state.selectedId).catch(errorAlert), 'Move', ''));
  document.getElementById('action_clear').addEventListener('click', clearSelection);

  const navTo = async (path) => {
    hideDropdowns();
    closeWS();
    history.pushState({}, '', path);
    (await import('../router.js')).router();
  };
document.getElementById('menu_help').addEventListener('click', async () => {
    hideDropdowns();
    try {
      const text = await getHelp();
      await createItem({parent: null, text: text});
    } catch (error) {
      errorAlert(error);
    }
  });
  document.getElementById('menu_password').addEventListener('click', () => navTo('/password-change'));
  document.getElementById('menu_admin').addEventListener('click', () => { closeWS(); window.location.href = '/admin/'; });
  document.getElementById('menu_export').addEventListener('click', async (event) => {
    event.preventDefault();
    hideDropdowns();
    try {
      const {blob, filename} = await exportItems();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      errorAlert(error);
    }
  });
  document.getElementById('menu_import').addEventListener('click', () => {
    hideDropdowns();
    document.getElementById('import_file').click();
  });
  document.getElementById('import_file').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      const res = await importItems(file);
      if (!res.ok) {
        let message = 'Import failed';
        try {
          const data = await res.json();
          if (data.error) message = String(data.error);
        } catch {}
        errorAlert(message);
      }
    } catch (error) {
      errorAlert(error);
    }
  });
  document.getElementById('menu_delete_account').addEventListener('click', () => {
    hideDropdowns();
    confirmDialog({
      content: 'ATTENTION! Remove account with all items?',
      type: 'red',
      inputs: [{name: 'password', type: 'password', placeholder: 'Confirm password'}],
      buttons: [
        {text: 'Delete Account', btnClass: 'btn-danger', action: async (values) => {
          const res = await deleteAccount(values.password);
          if (!res.ok) {
            errorAlert(Object.values(res.errors).flat().join(' ') || 'Account deletion failed');
            return;
          }
          closeWS();
          history.pushState({}, '', '/login');
          (await import('../router.js')).router();
        }},
        {text: 'Cancel', btnClass: 'btn-light'},
      ],
    });
  });

  getMe().then((me) => {
    if (!me) return;
    const adminLink = document.getElementById('menu_admin');
    if (adminLink) adminLink.hidden = !me.is_staff;
    const menuBtn = document.getElementById('menu_button');
    if (menuBtn) menuBtn.textContent = me.username;
  });
}

function hideDropdowns() {
  if (window.bootstrap) {
    for (const toggle of document.querySelectorAll('.dropdown-toggle')) {
      const dd = bootstrap.Dropdown.getInstance(toggle);
      if (dd) dd.hide();
    }
  }
}
