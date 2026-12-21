// Keyboard-first dialogs (Power-user wave 7): one lightweight helper over every dialog and popover.
//
// - Esc closes the open dialog or popover and gives the document its caret back. A dialog's own
//   Esc (a formula's field, a pane) runs first; this only acts where Esc reached the end unhandled
//   and something is still open.
// - Tab and Shift+Tab stay inside an open dialog (role=dialog, not a menu or a list): past its last
//   control the focus goes to its first, never out into the page behind.
// - A dialog that opens with nothing of its own focused gets its first field (or first control,
//   not Close) focused, so typing or Enter starts there.
// - Enter in a single-line field of a dialog presses the dialog's default button (OK, Insert,
//   Apply, Done, Close…), unless the field or the dialog already did something with it.

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex], [contenteditable="true"]';
const TEXT = 'input:not([type]), input[type="text"], input[type="search"], input[type="number"], input[type="email"], input[type="url"], input[type="password"], textarea, [contenteditable="true"]';
const SINGLE = 'input:not([type]), input[type="text"], input[type="search"], input[type="number"], input[type="email"], input[type="url"], input[type="password"]';

const shown = (x) => x.getClientRects().length > 0 && getComputedStyle(x).visibility !== 'hidden';
const isDialog = (el) => !!el && el.getAttribute('role') === 'dialog' && !el.hidden && el.isConnected && shown(el);

function focusables(p) {
  return [...p.querySelectorAll(FOCUSABLE)].filter((x) => x.tabIndex >= 0 && !x.disabled && !x.closest('[inert], [hidden]') && shown(x) && getComputedStyle(x).display !== 'none');
}

// the open dialog: the app's popover if it is a dialog or a popover, else the topmost dialog in the page
export function openDialog(app) {
  if (app && app.pop && app.pop.el && app.pop.el.isConnected) return app.pop.el;
  const all = [...document.querySelectorAll('[role=dialog]')].filter(isDialog);
  return all.length ? all[all.length - 1] : null;
}

function defaultButton(p) {
  const bs = [...p.querySelectorAll('button')].filter((b) => !b.disabled && shown(b) && !b.classList.contains('pop-x'));
  const named = bs.find((b) => b.matches('[type=submit], .primary, .btn-primary, [data-default]'));
  if (named) return named;
  const want = /^(OK|Insert|Apply|Done|Save|Create|Add|Change|Replace|Go|Open|Close)$/;
  return bs.find((b) => want.test((b.textContent || '').trim())) || null;
}

function giveCaretBack(app) {
  const a = document.activeElement;
  if (a && a !== document.body && a !== document.documentElement) return;
  if (!app || !app.root || document.body.classList.contains('file-open')) return;
  try {
    const c = app.lastCaret || null;
    app.root.focus({ preventScroll: true });
    if (c && app.restoreCaret) app.restoreCaret(c, true);
  } catch (e) { /* the focus is a convenience here */ }
}

export function installDialogKeys(app) {
  if (installDialogKeys.done) return;
  installDialogKeys.done = true;
  // Esc: after every other handler had it (bubble, on the window, last)
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
    const d = openDialog(app);
    if (d && app && app.pop && app.pop.el === d) { e.preventDefault(); app.closePop(); }
    setTimeout(() => { if (!openDialog(app)) giveCaretBack(app); }, 0);
  });
  // Tab kept inside, and Enter on a single-line field
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    const t = e.target;
    if (!(t instanceof Element)) return;
    const d = t.closest('[role=dialog]');
    if (!isDialog(d)) return;
    if (e.key === 'Tab') {
      const all = focusables(d);
      if (!all.length) return;
      const i = all.indexOf(document.activeElement);
      if (e.shiftKey ? i <= 0 : i === all.length - 1 || i < 0) {
        e.preventDefault();
        all[e.shiftKey ? all.length - 1 : 0].focus();
      }
      return;
    }
    if (e.key === 'Enter' && t.matches(SINGLE) && !t.closest('.qat-q, .qatx-q, #rk-search, [role=combobox]')) {
      // (after the field's own Enter, which may run a command of its own)
      setTimeout(() => {
        if (e.defaultPrevented || !d.isConnected) return;
        const b = defaultButton(d);
        if (b) b.click();
      }, 0);
    }
  });
  // Enter already handled by the field: defaultPrevented is set by then only if synchronous. The
  // timeout sees it. Fields whose Enter means "next" or "add" are left alone by name above, and a
  // dialog with no default button does nothing.
  // Auto-focus: a dialog added with the focus still on the page or nowhere
  const mo = new MutationObserver((ms) => {
    for (const m of ms) for (const n of m.addedNodes) {
      if (!(n instanceof Element)) continue;
      const ds = n.matches('[role=dialog]') ? [n] : [...n.querySelectorAll('[role=dialog]')];
      for (const d of ds) requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!isDialog(d) || d.contains(document.activeElement)) return;
        const a = document.activeElement;
        if (a && a !== document.body && a !== (app && app.root) && !(a.closest && a.closest('#ribbon, #rb-top, #bar, #status, #nav'))) return;
        const coarse = matchMedia('(pointer: coarse)').matches;
        const all = focusables(d).filter((x) => !x.classList.contains('pop-x') && !(coarse && x.matches(TEXT)));
        const pick = all.find((x) => x.matches(TEXT + ', select')) || all[0];
        if (pick) pick.focus({ preventScroll: true });
      }));
    }
  });
  mo.observe(document.body, { childList: true, subtree: true });
}
