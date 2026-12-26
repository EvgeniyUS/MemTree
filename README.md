# MemTree

<p align="center">
  <img src="docs/screenshots/main.png" width="32%" alt="MemTree tree view with selection">
  <img src="docs/screenshots/editor.png" width="32%" alt="MemTree fullscreen Markdown editor">
  <img src="docs/screenshots/embed.png" width="32%" alt="Embedding a note by its uuid">
</p>

A web app for tree-structured text notes: nested notes in Markdown, one note
embedded into another, everything in sync across your devices.

**Demo:** [memtree.ru](https://memtree.ru/) &mdash; user `test`, password `test`

## Getting started

1. **Create a note.** Press **Add** &mdash; a new note appears. Select another
   note with the first click (it turns green) and press **Add** again &mdash; the
   new note becomes nested inside it.
2. **Write in Markdown.** Select a note and press **Edit** &mdash; a fullscreen
   editor opens with headings, lists, code blocks with syntax highlighting,
   tables, quotes and images. **Save** keeps the text and stays in the editor,
   **Save & Close** returns you to the tree, **Cancel** (or Esc) leaves the
   text as it was.
3. **Organize.** Collapse and expand branches with the arrows. To move notes
   around, mark them with the second click (yellow, any number), then select
   the future parent (green) and press **Move** in the **Action** menu.
   **Delete** works the same way; **Delete nested** and **Move nested** act on
   the whole branch under the selected note.
4. **Find.** Type into the **Search** field in the header &mdash; matches are
   counted across the whole tree.
5. **Take your data with you.** In the menu under your username, **Export**
   downloads the whole tree as a JSON file, **Import** restores it (created and
   modified timestamps are preserved).

## Features

- **Unlimited nesting** &mdash; every note can contain nested notes, so a whole
  project lives in one place.
- **Markdown** &mdash; note text is rendered right in the tree, code blocks get
  syntax highlighting.
- **Note embedding** &mdash; write `{{uuid}}` inside a note to inline another
  note right there (see below).
- **Live sync** &mdash; all open sessions of your account update instantly,
  without a reload.
- **Export / import** &mdash; the whole tree fits into one JSON file.
- **Works everywhere** &mdash; mouse and touch, responsive dark interface.

## Embedding notes

Put the uuid of another note inside `{{...}}` anywhere in the text:

```
Plan for the release
- review the notes below

{{c75828f6-88bd-4809-95cc-b16fe5009591}}
```

The marker is replaced with the content of that note:

- the embed follows the formatting of the surrounding text &mdash; there is no
  frame or box;
- nesting depth is one: markers inside an embedded note stay as plain text, so
  cycles are impossible;
- changes to the source note appear in every note that embeds it, as they
  happen;
- if the source note is deleted, the marker is shown as "The embedded note was
  not found."

To copy a uuid, open the note in the editor and click its title.

## Self-hosting

The repo ships with Ansible playbooks for a clean Debian/Ubuntu server:

```
git clone https://github.com/EvgeniyUS/MemTree.git
cd MemTree/ansible
# add your server address and admin user to hosts
ssh-copy-id <your_admin_user>@<your_server_address>
ansible-playbook -i hosts provision.yaml -e letsencrypt_enable=true
```

The playbooks install fail2ban, nginx and Redis, deploy the project and set up
Supervisor services (Daphne, Celery worker, Celery beat). A free Let's Encrypt
certificate is issued for the domain from `ansible/vars.yaml`; for local
testing leave `letsencrypt_enable` as `false` &mdash; a self-signed fallback
certificate is generated automatically.

### Backups

A nightly cron job (04:30) takes a consistent SQLite snapshot, gzips it,
optionally encrypts it with [age](https://github.com/FiloSottile/age) and
uploads it to Yandex Disk. Rotation: 7 days locally, 30 days in the cloud.
Configure the token and `AGE_RECIPIENT` in `/etc/memtree/backup.env` (see
`ansible/backup.yaml`).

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

The REST API is authenticated with JWT: `POST /api/token/` with
`username`/`password` returns an access token (5 minutes) and a refresh token
(1 day, rotated with a blacklist). Every item is scoped to its owner; fields:
`id` (UUID), `text` (Markdown), `parent` (UUID or null), `collapsed`,
`created`, `modified`.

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

</details>

## License

Released under the MIT License.

## Feedback

Issues and pull requests are welcome. Questions and wishes:
[eugene.v.us@gmail.com](mailto:eugene.v.us@gmail.com).
