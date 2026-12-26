/* jshint esversion: 6 */
/*globals csrftoken:false */
/*globals $:false */
let CHECKED_ITEMS_IDS = Array();
let SELECTED_ITEM_ID = null;
let WEBSOCKET_RECONNECT_TIMEOUT = 1; // sec
/*globals marked:false, DOMPurify:false, EasyMDE:false */
let EDITOR_ITEM_ID = null;
let EDITOR_ORIGINAL_TEXT = null;
let EDITOR_MODIFIED = null;
let EDITOR_PARENT = null;
let EDITOR_INCOMING_TEXT = null;
let EDITOR_MDE = null;
let EDITOR_MODE = null;
const EMBED_CACHE = {};

function connect() {
    "use strict";
    let ws_proto = 'ws://';
    if (window.location.protocol === 'https:') {
        ws_proto = 'wss://';
    }
    const socket = new WebSocket(`${ws_proto}${window.location.host}/ws/`);

    socket.onopen = function () {
        document.getElementById('body').classList.remove('disabled');
        apiList(null);
    };

    socket.onclose = function (event) {
        document.getElementById('body').classList.add('disabled');
        $('.item').addClass('disabled');
        window.console.log(
            `WebSocket is closed. Reconnect will be attempted in ${WEBSOCKET_RECONNECT_TIMEOUT} second.`,
            event.reason
        );
        setTimeout(function() {
            connect();
        }, WEBSOCKET_RECONNECT_TIMEOUT * 1000);
    };

    socket.onmessage = function (event) {
        const data = JSON.parse(event.data);
        if (data.signal === 'deleted') {
            const item = document.getElementById(data.id);
            if (item) {
                item.remove();
            }
            refreshEmbeds(data.id, null);
        } else {
            createOrUpdate(data);
        }
    };

    socket.onerror = function (error) {
        socket.close();
    };
}

function hideDropdowns() {
    "use strict";
    if (window.bootstrap) {
        for (const toggle of document.querySelectorAll('.dropdown-toggle')) {
            const dd = bootstrap.Dropdown.getInstance(toggle);
            if (dd) dd.hide();
        }
    }
}

function removeChecked() {
    "use strict";
    hideDropdowns();
    if (CHECKED_ITEMS_IDS.length > 0) {
        $.confirm({
            title: '',
            content: `Delete all selected (${CHECKED_ITEMS_IDS.length}) elements?`,
            animation: 'none',
            type: 'red',
            theme: 'dark',
            buttons: {
                Yes: {
                    btnClass: 'btn-red',
                    action: function () {
                        apiBulkDelete();
                        CHECKED_ITEMS_IDS = Array();
                        buttonsUpdate();
                    }
                },
                Cancel: {
                    btnClass: 'btn-info',
                    action: function () {
                        // pass
                    }
                }
            }
        });
    }
}

function removeChildren() {
    "use strict";
    hideDropdowns();
    if (CHECKED_ITEMS_IDS.length > 0) {
        $.confirm({
            title: '',
            content: `Delete all children from selected (${CHECKED_ITEMS_IDS.length}) elements?`,
            animation: 'none',
            type: 'red',
            theme: 'dark',
            buttons: {
                Yes: {
                    btnClass: 'btn-red',
                    action: function () {
                        for (const item_id of CHECKED_ITEMS_IDS) {
                            apiDeleteChildren(item_id);
                        }
                        CHECKED_ITEMS_IDS = Array();
                        buttonsUpdate();
                    }
                },
                Cancel: {
                    btnClass: 'btn-info',
                    action: function () {
                        // pass
                    }
                }
            }
        });
    }
}

function setAttributes(element, attrs) {
    "use strict";
    for (const key in attrs) {
        if (attrs.hasOwnProperty(key)) {
            element.setAttribute(key, attrs[key]);
        }
    }
}

function add() {
    "use strict";
    openCreateEditor();
}

function moveChecked() {
    "use strict";
    hideDropdowns();
    if (CHECKED_ITEMS_IDS.length > 0) {
        apiBulkMove();
        CHECKED_ITEMS_IDS = Array();
        buttonsUpdate();
    }
}

function moveChildren() {
    "use strict";
    hideDropdowns();
    if (CHECKED_ITEMS_IDS.length > 0) {
        for (const item_id of CHECKED_ITEMS_IDS) {
            apiMoveChildren({'id': item_id});
        }
        CHECKED_ITEMS_IDS = Array();
        buttonsUpdate();
    }
}

function selection(item_id) {
    "use strict";
    if (SELECTED_ITEM_ID === item_id) {
        SELECTED_ITEM_ID = null;
        CHECKED_ITEMS_IDS.push(item_id);
    } else if (CHECKED_ITEMS_IDS.includes(item_id)) {
        CHECKED_ITEMS_IDS = CHECKED_ITEMS_IDS.filter(val => val !== item_id);
    } else {
        SELECTED_ITEM_ID = item_id;
    }
    buttonsUpdate();
}

function clearSelection() {
    "use strict";
    hideDropdowns();
    SELECTED_ITEM_ID = null;
    CHECKED_ITEMS_IDS = Array();
    buttonsUpdate();
}

function buttonsUpdate() {
    "use strict";
    document.getElementById('footer').style.display = 'block';
    let add_move_button = document.getElementById("add_move_button");
    let action_button = document.getElementById("action_button");
    let edit_button = document.getElementById("edit_button");
    let checked_counter = document.getElementById('checked_counter');
    add_move_button.disabled = false;
    edit_button.disabled = !SELECTED_ITEM_ID;
    action_button.disabled = CHECKED_ITEMS_IDS.length === 0; checked_counter.innerHTML = CHECKED_ITEMS_IDS.length > 0 ? CHECKED_ITEMS_IDS.length : '';
    bordersUpdate();
}

function bordersUpdate() {
    "use strict";
    for (const item of document.getElementsByClassName('item')) {
        if (item.id === SELECTED_ITEM_ID) {
            item.text.style.border = "1px solid rgba(155, 255, 155, 0.5)";
            item.ul.classList.remove("disabled");
        } else if (CHECKED_ITEMS_IDS.includes(item.id)) {
            item.text.style.border = "1px solid rgba(255, 211, 0, 0.7)";
            item.ul.classList.add("disabled");
        } else {
            item.text.style.border = "1px solid rgba(0, 0, 0, 0.8)";
            item.ul.classList.remove("disabled");
        }
    }
}

function createOrUpdate(data) {
    "use strict";
    var item = document.getElementById(data.id);
    if (!item) {
        item = document.createElement('li');
        setAttributes(item, {
            "class": "item",
            "id": data.id,
        });

        item.caret = document.createElement('span');
        item.caret.innerHTML = '>';
        item.caret.className = 'caret';
        item.caret.style.display = 'none';
        item.caret.addEventListener("click", function() {
            apiUpdate({
                'id': this.parentNode.id,
                'collapsed': !this.collapsed
            });
        });

        item.text = document.createElement('div');
        setAttributes(item.text, {
            "class": "text",
            "onclick": "selection(this.parentNode.id)",
        });

        item.counter = document.createElement('sup');
        item.counter.setAttribute('class', 'counter');

        item.ul = document.createElement('ul');
        item.ul.setAttribute('class', 'tree_ul');

        item.appendChild(item.caret);
        item.appendChild(item.text);
        item.appendChild(item.counter);
        item.appendChild(item.ul);
    }
    item.parent = data.parent;
    item.children_count = data.children_count;
    appendToParent(item);
    item.caret.collapsed = data.collapsed;

    const created = new Date(data.created).toLocaleString();
    var modified = new Date(data.modified).toLocaleString();
    if (created === modified) {
        modified = '-';
    }

    item.text.setAttribute('data-bs-toggle', 'tooltip');
    item.text.setAttribute('data-bs-placement', 'top');
    item.text.setAttribute('title',
        `id: ${data.id}\n` +
        `path: ${data.path}\n` +
        `created: ${created}\n` +
        `modified: ${modified}\n` +
        `length: ${data.length}\n` +
        `rows: ${data.rows}\n` +
        `cols: ${data.cols}\n` +
        `alphabet: ${data.alphabet}`
    );
    item.rawText = data.text;
    item.modified = data.modified;
    item.path = data.path;
    item.text.innerHTML = renderMarkdown(applyEmbeds(data.text));

    if (item.children_count > 0) {
        item.caret.style.display = 'inline-block';
        item.counter.innerHTML = item.children_count;
        if (item.caret.collapsed) {
            item.caret.style.transform = 'rotate(0deg)';
            item.ul.innerHTML = '';
        } else {
            item.caret.style.transform = 'rotate(90deg)';
            apiList(item.id);
        }
    } else {
        item.caret.style.display = 'none';
        item.counter.innerHTML = '';
    }

    if (EDITOR_ITEM_ID === data.id && EDITOR_MDE) {
        editorOnIncoming(data);
    }

    item.classList.remove('disabled');
    refreshEmbeds(data.id, data.text);
    return item;
}

function appendToParent(item) {
    "use strict";
    if (item.parent) {
        var parent = document.getElementById(item.parent);
        if (parent) {
            if (parent.ul != item.parentNode) {
                parent.ul.appendChild(item);
            }
        } else {
            item.remove();
        }
    } else {
        parent = document.getElementById("root_ul");
        if (parent != item.parentNode) {
            parent.appendChild(item);
        }
    }
}

function search() {
    "use strict";
    const search_value = document.getElementById('search_input').value;
    const search_counter = document.getElementById('search_counter');
    var marked_items = [];
    if (search_value) {
        fetch(`api/items/?search=${search_value}`, {
            method: 'GET',
            headers: {
                'X-CSRFToken': csrftoken,
            }
        })
        .then(async response => {
            if (response.ok) {
                return response.json();
            } else {
                const errorMessage = await response.text();
                throw new Error(errorMessage);
            }
        })
        .then(data => {
            search_counter.innerHTML = data.length;
            for (const item_data of data) {
                for (const item_id of item_data.path_list) {
                    const item = document.getElementById(item_id);
                    if (item) {
                        item.text.style.background = 'rgba(155, 255, 155, 0.1)';
                        marked_items.push(item_id);
                    } else {
                        break;
                    }
                }
            }
            for (const item of document.getElementsByClassName('item')) {
                if (!marked_items.includes(item.id)) {
                    item.text.style.background = 'transparent';
                }
            }
        })
        .catch(error => {
            errorAlert(error);
        });
    } else {
        search_counter.innerHTML = '';
        for (const item of document.getElementsByClassName('item')) {
            item.text.style.background = 'transparent';
        }
    }
}

function renderMarkdown(text) {
    "use strict";
    const container = document.createElement('div');
    container.innerHTML = DOMPurify.sanitize(marked.parse(text, {breaks: true, gfm: true}));
    if (window.hljs) {
        container.querySelectorAll('pre code').forEach(el => hljs.highlightElement(el));
    }
    return container.innerHTML;
}

function applyEmbeds(text) {
    "use strict";
    const missing = new Set();
    const result = text.replace(/\{\{([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\}\}/g, function (marker, id) {
        if (id in EMBED_CACHE) {
            const cached = EMBED_CACHE[id];
            return cached === null ? marker : cached;
        }
        missing.add(id);
        return marker;
    });
    for (const id of missing) {
        embedFetch(id);
    }
    return result;
}

function embedFetch(id) {
    "use strict";
    EMBED_CACHE[id] = null;
    fetch(`api/items/${id}/`, {
        method: 'GET',
        headers: {
            'X-CSRFToken': csrftoken,
        }
    })
    .then(async response => {
        if (response.ok) {
            return response.json();
        }
        const errorMessage = await response.text();
        const error = new Error(errorMessage);
        error.status = response.status;
        throw error;
    })
    .then(data => {
        refreshEmbeds(id, data.text);
    })
    .catch(error => {
        if (error.status === 404) {
            refreshEmbeds(id, `~~${id}~~`);
        }
    });
}

function refreshEmbeds(id, text) {
    "use strict";
    if (!id) return;
    if (text === null || text === undefined) {
        delete EMBED_CACHE[id];
    } else {
        EMBED_CACHE[id] = text;
    }
    const marker = `{{${id}}}`;
    for (const item of document.querySelectorAll('.item')) {
        if (item.rawText && item.rawText.includes(marker)) {
            item.text.innerHTML = renderMarkdown(applyEmbeds(item.rawText));
        }
    }
}

function buildEditor() {
    "use strict";
    const overlay = document.createElement('div');
    overlay.id = 'editor_overlay';
    overlay.innerHTML = `
        <div id="editor_container">
            <div id="editor_banner" hidden>
                <span>Item was changed in another session.</span>
                <button type="button" class="btn btn-success btn-sm"
                        onclick="editorReloadIncoming()">Load actual version</button>
                <button type="button" class="btn btn-warning btn-sm"
                        onclick="editorSaveAsNew()">Save mine as new item</button>
                <button type="button" class="btn btn-outline-secondary btn-sm"
                        onclick="hideEditorBanner()">Dismiss</button>
            </div>
            <div id="editor_toolbar">
                <span id="editor_title"></span>
                <span id="editor_actions">
                    <button type="button" class="btn btn-outline-success btn-sm"
                            onclick="saveEditor(true)">Save</button>
                    <button type="button" class="btn btn-success btn-sm"
                            onclick="saveEditor(false)">Save &amp; Close</button>
                    <button type="button" class="btn btn-info btn-sm"
                            onclick="closeEditor()">Cancel</button>
                </span>
            </div>
            <div id="editor_body">
                <textarea id="editor_textarea"></textarea>
            </div>
        </div>`;
    document.body.appendChild(overlay);

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && overlay.style.display !== 'none') {
            if (EDITOR_INCOMING_TEXT !== null) {
                hideEditorBanner();
            } else {
                closeEditor();
            }
        }
    });
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', editorViewportFix);
        window.visualViewport.addEventListener('scroll', editorViewportFix);
    }
    document.addEventListener('touchstart', editorTouchStart, {passive: true});
    document.addEventListener('touchmove', editorTouchMove, {passive: false});
    const editor_title = overlay.querySelector('#editor_title');
    editor_title.addEventListener('click', function () {
        "use strict";
        if (EDITOR_ITEM_ID === null) return;
        navigator.clipboard.writeText(EDITOR_ITEM_ID).then(function () {
            editor_title.innerHTML = 'copied!';
            setTimeout(function () {
                if (EDITOR_ITEM_ID !== null) {
                    editor_title.innerHTML = EDITOR_ITEM_ID;
                }
            }, 1000);
        }).catch(function () {});
    });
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

let EDITOR_TOUCH_START = null;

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

function openEditor() {
    "use strict";
    if (!SELECTED_ITEM_ID) return;
    const item = document.getElementById(SELECTED_ITEM_ID);
    if (!item) return;
    EDITOR_ITEM_ID = item.id;
    EDITOR_ORIGINAL_TEXT = item.rawText;
    EDITOR_MODIFIED = item.modified;
    EDITOR_PARENT = item.parent;
    EDITOR_INCOMING_TEXT = null;
    EDITOR_MODE = 'edit';
    if (!document.getElementById('editor_overlay')) {
        buildEditor();
        EDITOR_MDE = newEasyMDE();
    }
    document.getElementById('editor_title').innerHTML = EDITOR_ITEM_ID;
    EDITOR_MDE.value(EDITOR_ORIGINAL_TEXT);
    document.getElementById('editor_overlay').style.display = 'flex';
    EDITOR_MDE.codemirror.refresh();
    EDITOR_MDE.codemirror.focus();
    editorViewportFix();
}

function openCreateEditor() {
    "use strict";
    EDITOR_MODE = 'create';
    EDITOR_ITEM_ID = null;
    EDITOR_ORIGINAL_TEXT = '';
    EDITOR_MODIFIED = null;
    EDITOR_PARENT = SELECTED_ITEM_ID;
    EDITOR_INCOMING_TEXT = null;
    if (!document.getElementById('editor_overlay')) {
        buildEditor();
        EDITOR_MDE = newEasyMDE();
    }
    document.getElementById('editor_title').innerHTML = 'new item';
    EDITOR_MDE.value('');
    document.getElementById('editor_overlay').style.display = 'flex';
    EDITOR_MDE.codemirror.refresh();
    EDITOR_MDE.codemirror.focus();
    editorViewportFix();
}

function closeEditor() {
    "use strict";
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

function saveEditor(keepOpen) {
    "use strict";
    if (!EDITOR_MDE) return;
    const text = EDITOR_MDE.value();
    if (EDITOR_MODE === 'create') {
        apiCreate(text, EDITOR_PARENT);
        closeEditor();
        return;
    }
    if (EDITOR_ITEM_ID) {
        apiUpdate({'id': EDITOR_ITEM_ID, 'text': text});
        EDITOR_ORIGINAL_TEXT = text; // эхо своего сохранения
        if (keepOpen) {
            hideEditorBanner();
            return;
        }
    }
    closeEditor();
}

function editorOnIncoming(data) {
    "use strict";
    const incoming = data.text;
    if (incoming === EDITOR_ORIGINAL_TEXT) return; // эхо своего сохранения
    if (EDITOR_MDE.value() === EDITOR_ORIGINAL_TEXT) {
        // своих правок нет — тихо показываем свежую версию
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
    "use strict";
    if (EDITOR_INCOMING_TEXT !== null) {
        EDITOR_MDE.value(EDITOR_INCOMING_TEXT);
        EDITOR_ORIGINAL_TEXT = EDITOR_INCOMING_TEXT;
        EDITOR_INCOMING_TEXT = null;
    }
    hideEditorBanner();
}

function editorSaveAsNew() {
    "use strict";
    if (EDITOR_MDE) apiCreate(EDITOR_MDE.value(), EDITOR_PARENT);
    closeEditor();
}

function showEditorBanner() {
    "use strict";
    const banner = document.getElementById('editor_banner');
    if (banner) banner.hidden = false;
}

function hideEditorBanner() {
    "use strict";
    const banner = document.getElementById('editor_banner');
    if (banner) {
        banner.hidden = true;
        EDITOR_INCOMING_TEXT = null;
    }
}

function apiRetrieve(item_id) {
    "use strict";
    fetch(`api/items/${item_id}/`, {
        method: 'GET',
        headers: {
            'X-CSRFToken': csrftoken,
        }
    })
    .then(async response => {
        if (response.ok) {
            return response.json();
        } else {
            const errorMessage = await response.text();
            throw new Error(errorMessage);
        }
    })
    .then(data => {
        createOrUpdate(data);
        buttonsUpdate();
        search();
    })
    .catch(error => {
        errorAlert(error);
    });
}

function apiList(parent_id) {
    "use strict";
    fetch(`api/items/?parent=${parent_id}`, {
        method: 'GET',
        headers: {
            'X-CSRFToken': csrftoken,
        }
    })
    .then(async response => {
        if (response.ok) {
            return response.json();
        } else {
            const errorMessage = await response.text();
            throw new Error(errorMessage);
        }
    })
    .then(data => {
        for (const item_data of data) {
            createOrUpdate(item_data);
        }
        buttonsUpdate();
        search();
    })
    .catch(error => {
        errorAlert(error);
    });
}

function apiCreate(text, parent) {
    "use strict";
    fetch(`api/items/`, {
        method: 'POST',
        headers: {
            'X-CSRFToken': csrftoken,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(
            {
                'parent': (typeof parent === 'undefined') ? SELECTED_ITEM_ID : parent,
                'text': text
            })
    })
    .then(response => {
        if (response.ok) {
            search();
        } else {
            return response.text().then(errorMessage => {
                throw new Error(errorMessage);
            })
        }
    })
    .catch(error => {
        errorAlert(error);
    });
}

function apiUpdate(item_data) {
    "use strict";
    const item_id = item_data.id;
    delete item_data.id;
    fetch(`api/items/${item_id}/`, {
        method: 'PUT',
        headers: {
            'X-CSRFToken': csrftoken,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(item_data)
    })
    .then(response => {
        if (response.ok) {
            if ('text' in item_data) {
                search();
            }
        } else {
            return response.text().then(errorMessage => {
                throw new Error(errorMessage);
            })
        }
    })
    .catch(error => {
        errorAlert(error);
    });
}

function apiDelete(item_id) {
    "use strict";
    fetch(`api/items/${item_id}/`, {
        method: 'DELETE',
        headers: {
            'X-CSRFToken': csrftoken,
            'Content-Type': 'application/json'
        }
    })
    .then(response => {
        if (!response.ok) {
            return response.text().then(errorMessage => {
                throw new Error(errorMessage);
            })
        }
    })
    .catch(error => {
        errorAlert(error);
    });
}

function apiBulkDelete() {
    "use strict";
    fetch(`api/items/bulk-delete/`, {
        method: 'DELETE',
        headers: {
            'X-CSRFToken': csrftoken,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({'items_ids': CHECKED_ITEMS_IDS})
    })
    .then(response => {
        if (!response.ok) {
            return response.text().then(errorMessage => {
                throw new Error(errorMessage);
            })
        }
    })
    .catch(error => {
        errorAlert(error);
    });
}

function apiDeleteChildren(item_id) {
    "use strict";
    fetch(`api/items/${item_id}/delete-children/`, {
        method: 'DELETE',
        headers: {
            'X-CSRFToken': csrftoken,
            'Content-Type': 'application/json'
        }
    })
    .then(response => {
        if (!response.ok) {
            return response.text().then(errorMessage => {
                throw new Error(errorMessage);
            })
        }
    })
    .catch(error => {
        errorAlert(error);
    });
}

function apiBulkMove() {
    "use strict";
    fetch(`api/items/bulk-move/`, {
        method: 'PUT',
        headers: {
            'X-CSRFToken': csrftoken,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            'parent': SELECTED_ITEM_ID,
            'items_ids': CHECKED_ITEMS_IDS})
    })
    .then(response => {
        if (!response.ok) {
            return response.text().then(errorMessage => {
                throw new Error(errorMessage);
            })
        }
    })
    .catch(error => {
        errorAlert(error);
    });
}

function apiMoveChildren(item_data) {
    "use strict";
    fetch(`api/items/${item_data.id}/move-children/`, {
        method: 'PUT',
        headers: {
            'X-CSRFToken': csrftoken,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({'parent': SELECTED_ITEM_ID})
    })
    .then(response => {
        if (!response.ok) {
            return response.text().then(errorMessage => {
                throw new Error(errorMessage);
            })
        }
    })
    .catch(error => {
        errorAlert(error);
    });
}
