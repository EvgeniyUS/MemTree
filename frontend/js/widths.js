const WIDTH_CHECK_PENDING = new Set();
let WIDTH_CHECK_RESIZE_TIMER = null;
let WIDTH_CHECK_SCHEDULE_TIMER = null;

export function requestWidthCheck(item) {
  WIDTH_CHECK_PENDING.add(item);
  clearTimeout(WIDTH_CHECK_SCHEDULE_TIMER);
  WIDTH_CHECK_SCHEDULE_TIMER = setTimeout(processWidthChecks, 100);
}

export function processWidthChecks() {
  if (WIDTH_CHECK_PENDING.size === 0) return;
  const items = Array.from(WIDTH_CHECK_PENDING).filter(item => item.isConnected);
  WIDTH_CHECK_PENDING.clear();
  if (items.length === 0) return;
  let fits = null;
  let wanted = null;
  try {
    for (const item of items) {
      item.text.classList.remove('wide');
      item.text.style.removeProperty('--note-desired');
    }
    fits = items.map(item => item.text.getBoundingClientRect().width);
    for (const item of items) {
      item.text.style.width = 'max-content';
      item.text.style.maxWidth = 'none';
      for (const block of item.text.querySelectorAll('pre, table')) {
        block.style.width = 'max-content';
        block.style.maxWidth = 'none';
      }
    }
    wanted = items.map(item => item.text.getBoundingClientRect().width);
  } finally {
    for (const item of items) {
      item.text.style.width = '';
      item.text.style.maxWidth = '';
      for (const block of item.text.querySelectorAll('pre, table')) {
        block.style.width = '';
        block.style.maxWidth = '';
      }
    }
  }
  if (fits === null || wanted === null) return;
  items.forEach((item, i) => {
    if (wanted[i] > fits[i] + 1) {
      item.text.classList.add('wide');
      item.text.style.setProperty('--note-desired', Math.max(0, wanted[i]) + 'px');
    } else {
      item.text.classList.remove('wide');
      item.text.style.removeProperty('--note-desired');
    }
  });
}

window.addEventListener('resize', function () {
  clearTimeout(WIDTH_CHECK_RESIZE_TIMER);
  WIDTH_CHECK_RESIZE_TIMER = setTimeout(function () {
    for (const item of document.getElementsByClassName('item')) {
      requestWidthCheck(item);
    }
    processWidthChecks();
  }, 200);
});
