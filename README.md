# MemTree

A simple web application for text notes. It is controlled by both mouse and fingers (touch screen).

Try it here - [memtree.ru](https://memtree.ru/)
- user: test
- password: test

For self-hosted enter your server address in the file `ansible/hosts` and:

  ```
  ssh-copy-id <your_admin_user>@<your_server_address>
  cd ansible
  ansible-playbook -i hosts provision.yaml
  ```
