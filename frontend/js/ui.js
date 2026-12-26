// Error toast: a small red strip at the top, auto-hides after a few seconds.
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
