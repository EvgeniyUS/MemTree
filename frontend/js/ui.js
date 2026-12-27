let timer = null;

export function errorAlert(message) {
  console.error(message);
  const toast = document.getElementById('error_toast');
  if (!toast) return;
  toast.textContent = String(message).slice(0, 300);
  toast.style.display = 'block';
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { toast.style.display = 'none'; }, 5000);
}

export function confirmDialog({content, type = '', buttons, inputs = []}) {
  const overlay = document.createElement('div');
  overlay.id = 'confirm_overlay';
  const box = document.createElement('div');
  box.className = 'confirm_box' + (type ? ' ' + type : '');
  const body = document.createElement('div');
  body.className = 'confirm_content';
  body.innerHTML = content;
  const values = {};
  const inputsWrap = document.createElement('div');
  for (const spec of inputs) {
    const input = document.createElement('input');
    input.className = 'confirm_input';
    input.type = spec.type || 'text';
    input.placeholder = spec.placeholder || '';
    input.autocomplete = 'off';
    inputsWrap.appendChild(input);
    values[spec.name] = input;
  }

  const footer = document.createElement('div');
  footer.className = 'confirm_buttons';
  for (const b of buttons) {
    const btn = document.createElement('button');
    btn.className = 'btn btn-sm ' + (b.btnClass || 'btn-secondary');
    btn.textContent = b.text;
    btn.addEventListener('click', () => {
      if (b.action) b.action(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.value])));
      overlay.remove();
    });
    footer.appendChild(btn);
  }
  box.appendChild(body);
  if (inputs.length) box.appendChild(inputsWrap);
  box.appendChild(footer);
  overlay.appendChild(box);
  document.body.appendChild(overlay);
}
