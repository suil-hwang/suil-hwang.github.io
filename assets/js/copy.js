const timers = new WeakMap();
let lastMessage = '';

/**
 * Display accessible copy status feedback and clear it after a delay.
 *
 * @param {HTMLButtonElement} button Trigger button element.
 * @param {boolean} ok Whether the clipboard write succeeded.
 */
function report(button, ok) {
  const tip = button.nextElementSibling;
  clearTimeout(timers.get(button));
  button.removeAttribute('data-copied');
  button.removeAttribute('data-failed');

  let message = ok ? 'Copied' : 'Copy failed';
  if (message === lastMessage) {
    message += '\u00A0';
  }
  lastMessage = message;

  if (tip) tip.textContent = '';
  void button.offsetWidth;
  button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
  requestAnimationFrame(() => {
    if (tip) tip.textContent = message;
  });

  timers.set(
    button,
    setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      if (tip) tip.textContent = '';
    }, 2000),
  );
}

/**
 * Copy text content of a target element to the clipboard.
 *
 * @param {HTMLButtonElement} button Copy button element.
 * @param {HTMLElement} target Element whose text or value should be copied.
 */
async function copy(button, target) {
  const text = target.matches('input, textarea')
    ? target.value
    : target.innerText.trim();
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
    report(button, true);
  } catch {
    report(button, false);
  }
}

if ('CommandEvent' in window) {
  document.addEventListener(
    'command',
    (event) => {
      if (event.command.startsWith('--copy')) {
        copy(event.source, event.target);
      }
    },
    true,
  );
} else {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented) return;
    const button = event.target.closest('button[command^="--copy"]');
    if (!button) return;
    const target = document.getElementById(button.getAttribute('commandfor'));
    if (target) copy(button, target);
  });
}
