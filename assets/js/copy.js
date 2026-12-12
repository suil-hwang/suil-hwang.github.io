const timers = new WeakMap();
const frames = new WeakMap();
let lastMessage = '';

/**
 * Fallback copy via temporary readonly textarea for restricted webviews or non-HTTPS contexts.
 *
 * @param {string} text Text to copy.
 * @returns {boolean} Whether execCommand reported success.
 */
function legacyCopy(text) {
  const previousFocus =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  try {
    document.body.append(field);
    field.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

/**
 * Display accessible copy status feedback and clear it after a delay.
 *
 * @param {HTMLButtonElement} button Trigger button element.
 * @param {boolean} ok Whether the clipboard write succeeded.
 */
function report(button, ok) {
  const tip = button.nextElementSibling;
  clearTimeout(timers.get(button));
  const pendingFrame = frames.get(button);
  if (pendingFrame !== undefined) cancelAnimationFrame(pendingFrame);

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
  frames.set(
    button,
    requestAnimationFrame(() => {
      frames.delete(button);
      if (tip) tip.textContent = message;
    }),
  );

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
  const text = (
    target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
      ? target.value
      : target.textContent ?? ''
  ).trim();
  if (!text) return;

  let copied = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch {
    // A browser may expose the Clipboard API but deny this write.
  }
  report(button, copied || legacyCopy(text));
}

const supportsInvokerCommands =
  'CommandEvent' in window &&
  'commandForElement' in HTMLButtonElement.prototype &&
  'command' in HTMLButtonElement.prototype;

if (supportsInvokerCommands) {
  document.addEventListener(
    'command',
    (event) => {
      if (
        event.command.startsWith('--copy') &&
        event.source instanceof HTMLButtonElement &&
        event.target instanceof HTMLElement
      ) {
        copy(event.source, event.target);
      }
    },
    true,
  );
} else {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    const button = event.target.closest('button[command^="--copy"]');
    if (!(button instanceof HTMLButtonElement)) return;
    const targetId = button.getAttribute('commandfor');
    const target = targetId ? document.getElementById(targetId) : null;
    if (target instanceof HTMLElement) copy(button, target);
  });
}

for (const control of document.querySelectorAll('.copy-control[hidden]')) {
  control.hidden = false;
}
