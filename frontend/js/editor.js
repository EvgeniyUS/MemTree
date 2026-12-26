// Note editor. Iteration 1: a plain textarea with Save / Save&Close / Cancel and the
// version-conflict banner. Iteration 2 will swap the textarea for EasyMDE, the rest stays.
import { state } from './state.js';
import { createItem, updateItem } from './api.js';
import { errorAlert } from './ui.js';

let EDITOR_ITEM_ID = null;
let EDITOR_ORIGINAL_TEXT = null;
let EDITOR_MODIFIED = null;
let EDITOR_PARENT = null;
let EDITOR_INCOMING_TEXT = null;
let EDITOR_MODE = null;

export function buildEditor() {
  const overlay = document.createElement('div');
  overlay.id = 'editor_overlay';
  overlay.innerHTML = `
    <div id="editor_container">
      <div id="editor_banner" hidden>
        <span>Item was changed in another session.</span>
        <button type="button" class="btn btn-success btn-sm" id="editor_reload">Load actual version</button>
        <button type="button" class="btn btn-warning btn-sm" id="editor_save_new">Save mine as new item</button>
        <button type="button" class="btn btn-outline-secondary btn-sm" id="editor_dismiss">Dismiss</button>
      </div>
      <div id="editor_toolbar">
        <span id="editor_title"></span>
        <span id="editor_actions">
          <button type="button" class="btn btn-outline-success btn-sm" id="editor_save">Save</button>
          <button type="button" class="btn btn-success btn-sm" id="editor_save_close">Save &amp; Close</button>
          <button type="button" class="btn btn-info btn-sm" id="editor_cancel">Cancel</button>
        </span>
      </div>
      <textarea id="editor_textarea"></textarea>
    </div>`;
  document.body.appendChild(overlay);

  overlay.querySelector('#editor_save').addEventListener('click', () => saveEditor(true));
  overlay.querySelector('#editor_save_close').addEventListener('click', () => saveEditor(false));
  overlay.querySelector('#editor_cancel').addEventListener('click', closeEditor);
  overlay.querySelector('#editor_reload').addEventListener('click', editorReloadIncoming);
  overlay.querySelector('#editor_save_new').addEventListener('click', editorSaveAsNew);
  overlay.querySelector('#editor_dismiss').addEventListener('click', hideEditorBanner);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && overlay.style.display !== 'none') {
      if (EDITOR_INCOMING_TEXT !== null) hideEditorBanner();
      else closeEditor();
    }
  });

  const editorTitle = overlay.querySelector('#editor_title');
  editorTitle.addEventListener('click', () => {
    if (EDITOR_ITEM_ID === null) return;
    navigator.clipboard.writeText(EDITOR_ITEM_ID).then(() => {
      editorTitle.innerHTML = 'copied!';
      setTimeout(() => {
        if (EDITOR_ITEM_ID !== null) editorTitle.innerHTML = EDITOR_ITEM_ID;
      }, 1000);
    }).catch(() => {});
  });
}

export function openEditor(itemId) {
  const item = document.getElementById(itemId);
  if (!item) return;
  const data = state.items.get(itemId);
  EDITOR_ITEM_ID = itemId;
  EDITOR_ORIGINAL_TEXT = data.text;
  EDITOR_MODIFIED = data.modified;
  EDITOR_PARENT = data.parent;
  EDITOR_INCOMING_TEXT = null;
  EDITOR_MODE = 'edit';
  if (!document.getElementById('editor_overlay')) buildEditor();
  document.getElementById('editor_title').innerHTML = EDITOR_ITEM_ID;
  document.getElementById('editor_textarea').value = EDITOR_ORIGINAL_TEXT;
  document.getElementById('editor_overlay').style.display = 'flex';
  document.getElementById('editor_textarea').focus();
}

export function openCreateEditor(parentId) {
  EDITOR_MODE = 'create';
  EDITOR_ITEM_ID = null;
  EDITOR_ORIGINAL_TEXT = '';
  EDITOR_MODIFIED = null;
  EDITOR_PARENT = parentId;
  EDITOR_INCOMING_TEXT = null;
  if (!document.getElementById('editor_overlay')) buildEditor();
  document.getElementById('editor_title').innerHTML = 'new item';
  document.getElementById('editor_textarea').value = '';
  document.getElementById('editor_overlay').style.display = 'flex';
  document.getElementById('editor_textarea').focus();
}

export function closeEditor() {
  const overlay = document.getElementById('editor_overlay');
  if (overlay) overlay.style.display = 'none';
  EDITOR_ITEM_ID = null;
  EDITOR_ORIGINAL_TEXT = null;
  EDITOR_MODIFIED = null;
  EDITOR_PARENT = null;
  EDITOR_INCOMING_TEXT = null;
  EDITOR_MODE = null;
  hideEditorBanner();
}

async function saveEditor(keepOpen) {
  const textarea = document.getElementById('editor_textarea');
  if (!textarea) return;
  const text = textarea.value;
  try {
    if (EDITOR_MODE === 'create') {
      await createItem({parent: EDITOR_PARENT, text: text});
      closeEditor();
      return;
    }
    if (EDITOR_ITEM_ID) {
      await updateItem(EDITOR_ITEM_ID, {text: text});
      EDITOR_ORIGINAL_TEXT = text; // echo of our own save
      if (keepOpen) {
        hideEditorBanner();
        return;
      }
    }
    closeEditor();
  } catch (error) {
    errorAlert(error);
  }
}

// WS update of the note being edited (classic logic):
// - if the user made no changes of their own, silently show the incoming version;
// - otherwise raise the conflict banner.
export function editorOnIncoming(data) {
  const incoming = data.text;
  if (incoming === EDITOR_ORIGINAL_TEXT) return;
  const textarea = document.getElementById('editor_textarea');
  if (textarea && textarea.value === EDITOR_ORIGINAL_TEXT) {
    textarea.value = incoming;
    EDITOR_ORIGINAL_TEXT = incoming;
    EDITOR_MODIFIED = data.modified;
    EDITOR_INCOMING_TEXT = null;
    hideEditorBanner();
    return;
  }
  EDITOR_INCOMING_TEXT = incoming;
  EDITOR_MODIFIED = data.modified;
  showEditorBanner();
}

function editorReloadIncoming() {
  if (EDITOR_INCOMING_TEXT !== null) {
    const textarea = document.getElementById('editor_textarea');
    textarea.value = EDITOR_INCOMING_TEXT;
    EDITOR_ORIGINAL_TEXT = EDITOR_INCOMING_TEXT;
    EDITOR_INCOMING_TEXT = null;
  }
  hideEditorBanner();
}

function editorSaveAsNew() {
  const textarea = document.getElementById('editor_textarea');
  if (textarea) {
    createItem({parent: EDITOR_PARENT, text: textarea.value}).catch(e => errorAlert(e));
  }
  closeEditor();
}

function showEditorBanner() {
  const banner = document.getElementById('editor_banner');
  if (banner) banner.hidden = false;
}

function hideEditorBanner() {
  const banner = document.getElementById('editor_banner');
  if (banner) {
    banner.hidden = true;
    EDITOR_INCOMING_TEXT = null;
  }
}

// Called from tree.js createOrUpdate for the note currently open in the editor.
export function maybeEditorIncoming(data) {
  if (EDITOR_ITEM_ID === data.id && EDITOR_MODE === 'edit') editorOnIncoming(data);
}
