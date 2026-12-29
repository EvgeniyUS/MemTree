import { state } from './state.js';
import { createItem, updateItem } from './api.js';
import { errorAlert } from './ui.js';

/*globals EasyMDE:false */

let EDITOR_ITEM_ID = null;
let EDITOR_ORIGINAL_TEXT = null;
let EDITOR_MODIFIED = null;
let EDITOR_PARENT = null;
let EDITOR_INCOMING_TEXT = null;
let EDITOR_MODE = null;
let EDITOR_MDE = null;
let EDITOR_TOUCH_START = null;

function newEasyMDE() {
  "use strict";
  return new EasyMDE({
    element: document.getElementById('editor_textarea'),
    autofocus: true,
    spellChecker: false,
    status: false,
    minHeight: '200px',
    parsingConfig: {breaks: true},
    indentWithTabs: false,
    tabSize: 4,
    autoDownloadFontAwesome: false,
    promptURLs: true,
    toolbar: ["bold", "italic", "strikethrough", "|",
      "heading", "|",
      "unordered-list", "ordered-list", "check-list", "|",
      "code", "quote", "horizontal-rule", "|",
      "link", "image", "table", "|",
      "undo", "redo", "|",
      "guide"],
  });
}

export function buildEditor() {
  const overlay = document.createElement('div');
  overlay.id = 'editor_overlay';
  overlay.innerHTML = `
    <div id="editor_container">
      <div id="editor_banner" hidden>
        <span>Item was changed in another session.</span>
        <button type="button" class="btn btn-success" id="editor_reload">Load actual version</button>
        <button type="button" class="btn btn-warning" id="editor_save_new">Save mine as new item</button>
        <button type="button" class="btn btn-outline-secondary" id="editor_dismiss">Dismiss</button>
      </div>
      <div id="editor_toolbar">
        <span id="editor_title"></span>
        <span id="editor_actions">
          <button type="button" class="btn btn-outline-success" id="editor_save">Save</button>
          <button type="button" class="btn btn-success" id="editor_save_close">Save &amp; Close</button>
          <button type="button" class="btn btn-info" id="editor_cancel">Cancel</button>
        </span>
      </div>
      <div id="editor_body">
        <textarea id="editor_textarea"></textarea>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  overlay.querySelector('#editor_save').addEventListener('click', () => saveEditor(true));
  overlay.querySelector('#editor_save_close').addEventListener('click', () => saveEditor(false));
  overlay.querySelector('#editor_cancel').addEventListener('click', closeEditor);
  overlay.querySelector('#editor_reload').addEventListener('click', editorReloadIncoming);
  overlay.querySelector('#editor_save_new').addEventListener('click', editorSaveAsNew);
  overlay.querySelector('#editor_dismiss').addEventListener('click', hideEditorBanner);

  document.addEventListener('keydown', (event) => {
    if (overlay.style.display === 'none') return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      saveEditor(true);
    } else if (event.ctrlKey && event.key === 'Enter') {
      event.preventDefault();
      saveEditor(false);
    }
    // Esc intentionally ignored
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

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', editorViewportFix);
    window.visualViewport.addEventListener('scroll', editorViewportFix);
  }
  document.addEventListener('touchstart', editorTouchStart, {passive: true});
  document.addEventListener('touchmove', editorTouchMove, {passive: false});

  try {
    EDITOR_MDE = newEasyMDE();
  } catch (error) {
    EDITOR_MDE = null;
    errorAlert(error);
  }
}

function editorViewportFix() {
  "use strict";
  const overlay = document.getElementById('editor_overlay');
  if (!overlay || overlay.style.display === 'none') return;
  const vv = window.visualViewport;
  if (vv) {
    overlay.style.top = vv.offsetTop + 'px';
    overlay.style.left = vv.offsetLeft + 'px';
    overlay.style.height = vv.height + 'px';
    overlay.style.width = vv.width + 'px';
  }
  if (EDITOR_MDE) EDITOR_MDE.codemirror.refresh();
}

function editorTouchStart(event) {
  "use strict";
  EDITOR_TOUCH_START = (EDITOR_MODE !== null)
    ? {x: event.touches[0].clientX, y: event.touches[0].clientY} : null;
}

function editorTouchMove(event) {
  "use strict";
  if (EDITOR_MODE === null || EDITOR_TOUCH_START === null) return;
  const scroller = document.querySelector('.CodeMirror-scroll');
  if (!scroller) return;
  if (scroller.contains(event.target)) {
    const dy = EDITOR_TOUCH_START.y - event.touches[0].clientY;
    const dx = EDITOR_TOUCH_START.x - event.touches[0].clientX;
    if (Math.abs(dy) >= Math.abs(dx)) {
      const atTop = scroller.scrollTop <= 0;
      const atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight;
      if ((dy < 0 && atTop) || (dy > 0 && atBottom)) {
        event.preventDefault();
      }
    }
  } else {
    event.preventDefault();
  }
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
  if (!EDITOR_MDE) return;
  document.getElementById('editor_title').innerHTML = EDITOR_ITEM_ID;
  EDITOR_MDE.value(EDITOR_ORIGINAL_TEXT);
  EDITOR_MDE.codemirror.clearHistory(); // do not leak undo history across notes
  document.getElementById('editor_overlay').style.display = 'flex';
  EDITOR_MDE.codemirror.refresh();
  EDITOR_MDE.codemirror.focus();
  editorViewportFix();
}

export function openCreateEditor(parentId) {
  EDITOR_MODE = 'create';
  EDITOR_ITEM_ID = null;
  EDITOR_ORIGINAL_TEXT = '';
  EDITOR_MODIFIED = null;
  EDITOR_PARENT = parentId;
  EDITOR_INCOMING_TEXT = null;
  if (!document.getElementById('editor_overlay')) buildEditor();
  if (!EDITOR_MDE) return;
  document.getElementById('editor_title').innerHTML = 'new item';
  EDITOR_MDE.value('');
  EDITOR_MDE.codemirror.clearHistory();
  document.getElementById('editor_overlay').style.display = 'flex';
  EDITOR_MDE.codemirror.refresh();
  EDITOR_MDE.codemirror.focus();
  editorViewportFix();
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
  "use strict";
  if (!EDITOR_MDE) return;
  const text = EDITOR_MDE.value();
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

export function editorOnIncoming(data) {
  const incoming = data.text;
  if (incoming === EDITOR_ORIGINAL_TEXT) return;
  if (EDITOR_MDE && EDITOR_MDE.value() === EDITOR_ORIGINAL_TEXT) {
    EDITOR_MDE.value(incoming);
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
  if (EDITOR_INCOMING_TEXT !== null && EDITOR_MDE) {
    EDITOR_MDE.value(EDITOR_INCOMING_TEXT);
    EDITOR_MDE.codemirror.clearHistory();
    EDITOR_ORIGINAL_TEXT = EDITOR_INCOMING_TEXT;
    EDITOR_INCOMING_TEXT = null;
  }
  hideEditorBanner();
}

function editorSaveAsNew() {
  if (EDITOR_MDE) {
    createItem({parent: EDITOR_PARENT, text: EDITOR_MDE.value()}).catch(e => errorAlert(e));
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

export function maybeEditorIncoming(data) {
  if (EDITOR_ITEM_ID === data.id && EDITOR_MODE === 'edit') editorOnIncoming(data);
}
