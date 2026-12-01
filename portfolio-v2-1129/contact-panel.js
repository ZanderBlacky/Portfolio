(() => {
  'use strict';
  const dialog = document.getElementById('hire-dialog');
  const mobile = document.querySelector('.mobile-hire-link');
  const desktop = document.getElementById('spider-hire');
  const closeButton = dialog?.querySelector('.hire-dialog-close');
  const copyButton = document.getElementById('hire-copy-email');
  const copyLabel = document.getElementById('hire-copy-label');
  const email = 'imlavansivakumar@gmail.com';
  if (!dialog) return;
  let lastFocus = null;
  let previousOverflow = '';
  const getFocusable = () => Array.from(dialog.querySelectorAll('a[href],button:not([disabled])'))
    .filter(el => el.getClientRects().length > 0);
  function open(event) {
    if (event) event.preventDefault();
    if (dialog.classList.contains('is-open')) return;
    lastFocus = document.activeElement;
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.classList.add('is-open');
    dialog.setAttribute('aria-hidden','false');
    copyLabel.textContent = 'Copy email address';
    closeButton?.focus();
  }
  function close() {
    if (!dialog.classList.contains('is-open')) return;
    dialog.classList.remove('is-open');
    dialog.setAttribute('aria-hidden','true');
    document.body.style.overflow = previousOverflow;
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }
  mobile?.addEventListener('click',open);
  desktop?.addEventListener('click',open);
  dialog.querySelectorAll('[data-hire-close]').forEach(el => el.addEventListener('click',close));
  document.addEventListener('keydown', event => {
    if (!dialog.classList.contains('is-open')) return;
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (event.key !== 'Tab') return;
    const focusable = getFocusable();
    if (!focusable.length) { event.preventDefault(); dialog.focus(); return; }
    const first = focusable[0], last = focusable[focusable.length-1];
    if (event.shiftKey && document.activeElement === first) {event.preventDefault();last.focus();}
    else if (!event.shiftKey && document.activeElement === last) {event.preventDefault();first.focus();}
  });
  copyButton?.addEventListener('click',async () => {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(email);
      else {
        const input = document.createElement('textarea');
        input.value = email;
        input.style.position = 'fixed';input.style.opacity = '0';
        document.body.appendChild(input); input.select();
        if (!document.execCommand('copy')) throw new Error('Copy failed');
        input.remove();
      }
      copyLabel.textContent = 'Email copied';
    } catch {
      copyLabel.textContent = email;
    }
  });
})();
