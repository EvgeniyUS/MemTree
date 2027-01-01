# [MemTree](https://github.com/EvgeniyUS/MemTree)

<p align="center">
  <img src="docs/screenshots/main.png" width="32%" alt="MemTree: tree of notes with rich Markdown rendering">
  <img src="docs/screenshots/editor.png" width="32%" alt="Fullscreen Markdown editor with toolbar">
  <img src="docs/screenshots/embed.png" width="32%" alt="Embedding a note by its uuid">
</p>

<p align="center">
  <img src="docs/screenshots/mobile.png" width="20%" alt="MemTree on a phone">
</p>

A web app for tree-structured text notes: nested notes in Markdown, one note embedded into another, everything in sync across your devices.

**Demo:** [memtree.ru](https://memtree.ru/) &mdash; user `test`, password `test`

## Getting started

1. **Create a note.** Press **Add**. Select another note with the first click (it turns green) and press **Add** again &mdash; the new note becomes nested inside it.
2. **Write in Markdown.** Select a note and press **Edit** &mdash; a fullscreen editor opens with a toolbar: bold, italic, headings, lists, check lists, code, quotes, links, images, tables, undo/redo.
   - **Save** (`Ctrl+S`) saves the text and stays in the editor;
   - **Save & Close** (`Ctrl+Enter`) saves and returns to the tree;
   - **Cancel** leaves the text as it was and returns to the tree.
   - If a note was changed in another session while you edit it, you get a conflict banner: load the actual version or save yours as a new note.
3. **Organize.** Collapse and expand branches with the `>` arrows. Mark notes with the second click (yellow, any number), select the future parent (green) and use the **Action** menu: **Move**, **Delete** &mdash; plus **Move nested** / **Delete nested** for whole branches.
4. **Find.** Type into the **Search** field in the header &mdash; matches are counted across the whole tree.
5. **Take your data with you.** In the user menu, **Export** downloads the whole tree as a JSON file, **Import** restores it (created and modified timestamps are preserved).
6. **Help on board.** Menu &rarr; **Help** drops this help as note into your tree. Keep it, nest it, or delete it and drop a new one any time: the text always comes from the current version of the app.

## Markdown in notes

Notes render right in the tree: headings, **bold**, *italic*, ~~strikethrough~~, unordered and ordered lists, check lists, tables, block quotes, links, images and horizontal rules. Fenced code blocks get syntax highlighting. Everything is sanitized with DOMPurify, so even pasted HTML stays safe.

A taste of what a note can contain:

| Feature | In the tree | In the editor |
|---------|-------------|---------------|
| Tables | yes | yes |
| Check lists | yes | yes |
| Code highlighting | yes | yes |

- [x] write the plan
- [ ] ship it

```python
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)
```

> Tables, lists, quotes and images &mdash; rendered in place, right in the tree.

## Embedding notes

Put the uuid of another note inside `{{...}}` anywhere in the text:

```
Plan for the release
- review the notes below

{{c75828f6-88bd-4809-95cc-b16fe50095910}}
```

The marker is replaced with the content of that note:

- the embed follows the formatting of the surrounding text &mdash; there is no frame or box;
- nesting depth is one: markers inside an embedded note stay as plain text, so cycles are impossible;
- changes to the source note appear in every note that embeds it, as they happen;
- if the source note is deleted, the marker is shown as strikethrough id of note.

To copy a uuid, open the note in the editor and click its title.

## Live sync

All open sessions of your account update instantly over WebSocket &mdash; no reloads. If a note you are editing was changed elsewhere, a conflict banner offers to load the actual version or keep your edit as a separate note.

## Works everywhere

Mouse and touch, desktop and phone. The tree scrolls horizontally on small screens.

## Self-hosting

The repo ships with Ansible playbooks for a clean Debian/Ubuntu server:

```
git clone https://github.com/EvgeniyUS/MemTree.git
cd MemTree/ansible
# add your server address and admin user to hosts
ssh-copy-id <your_admin_user>@<your_server_address>
ansible-playbook -i hosts provision.yaml -e letsencrypt_enable=true
```

The playbooks install fail2ban, nginx and Redis, deploy the project and set up Supervisor services (Daphne, Celery worker, Celery beat). A free Let's Encrypt certificate is issued for the domain from `ansible/vars.yaml`; for local testing leave `letsencrypt_enable` as `false` &mdash; a self-signed fallback certificate is generated automatically.

### Backups

A nightly cron job (04:30) takes a consistent SQLite snapshot, gzips it, optionally encrypts it with [age](https://github.com/FiloSottile/age) and uploads it to Yandex Disk. Rotation: 7 days locally, 30 days in the cloud. Configure the token and `AGE_RECIPIENT` in `/etc/memtree/backup.env` (see `ansible/backup.yaml`).

## Development

Redis on `localhost:6379` is expected (see `backend/memtree/settings.py`).

```
cd memtree
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate

daphne memtree.asgi:application     # or: python manage.py runserver
celery -A memtree worker -l info    # in another terminal
celery -A memtree beat -l info      # in another terminal
```

## API

The REST API is authenticated with JWT: `POST /api/token/` with `username`/`password` returns an access token (5 minutes) and a refresh token (1 day, rotated with a blacklist). Every item is scoped to its owner; fields: `id` (UUID), `text` (Markdown), `parent` (UUID or null), `collapsed`, `created`, `modified`.

<details>
<summary>Full API reference</summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/items/` | list items; filters `?text=` (substring), `?parent=null&#124;id`; `ordering` and `search` |
| POST | `/api/items/` | create a note |
| GET | `/api/items/{id}/` | retrieve a note |
| PUT | `/api/items/{id}/` | update text / collapsed / parent |
| DELETE | `/api/items/{id}/` | delete a note with its nested notes |
| DELETE | `/api/items/bulk-delete/` | delete many notes: `{"items_ids": [...]}` |
| PUT | `/api/items/bulk-move/` | move many notes: `{"items_ids": [...], "parent": id or null}` |
| DELETE | `/api/items/{id}/delete-children/` | remove all nested notes of a note |
| PUT | `/api/items/{id}/move-children/` | move all nested notes to another parent |
| GET | `/api/items/export-data/` | download the whole tree as JSON |
| POST | `/api/items/import-data/` | upload a JSON file (multipart `file` field) |
| GET | `/api/items/full-tree/` | the whole tree, nested |
| GET | `/api/items/{id}/tree/` | the subtree under a note |
| GET | `/api/help/` | the Help text (the README) |

</details>

## License

Released under the MIT License.

## Feedback

Issues and pull requests are welcome. Questions and wishes: [eugene.v.us@gmail.com](mailto:eugene.v.us@gmail.com).
