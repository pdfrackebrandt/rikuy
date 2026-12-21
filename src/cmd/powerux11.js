// Power-user wave 11:
// 1. Reference & Citation Integrity Inspector (Ctrl+Alt+Shift+I; Ctrl+Alt+I is taken by preview)
// 2. Wrap Selection Picker (Alt+Shift+W; Mac: Ctrl+Alt+Shift+W) & Toggle Inline Math (Ctrl+Alt+Shift+E)
// 3. Zen / Focus Mode (Ctrl+Alt+Shift+Z; Ctrl+Alt+Z is taken by go-back) & Typewriter Scrolling Toggle
//    (persisted in localStorage under 'rikuy.typewriter.v1').

import { register, onInstall } from '../commands.js';
import { keyLabel, macUA } from '../keys.js';
import { openRefInspector } from '../ui/refinspector.js';
import { openWrapPicker, toggleInlineMath } from '../ui/wrappicker.js';

const always = () => true;
const TYPEWRITER_KEY = 'rikuy.typewriter.v1';

function readTypewriterPref() {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(TYPEWRITER_KEY) === '1';
  } catch {
    return false;
  }
}

function saveTypewriterPref(on) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(TYPEWRITER_KEY, on ? '1' : '0');
  } catch {}
}

export function setZenMode(app, on) {
  if (typeof document === 'undefined') return false;
  const active = !!on;
  document.body.classList.toggle('zen-mode', active);

  const existing = document.getElementById('zen-exit');
  if (active) {
    if (!existing) {
      const btn = document.createElement('button');
      btn.id = 'zen-exit';
      btn.className = 'zen-exit';
      btn.type = 'button';
      const chord = keyLabel('Ctrl+Alt+Shift+Z', macUA());
      btn.textContent = 'Exit Zen Mode (' + chord + ')';
      btn.setAttribute('aria-label', 'Exit Zen Mode (' + chord + ')');
      btn.addEventListener('click', () => setZenMode(app, false));
      document.body.appendChild(btn);
    }
  } else if (existing) {
    existing.remove();
  }

  if (app.rulerSoon) app.rulerSoon();
  if (app.computePx && app.computePx()) app.relayout(true);
  if (app.ribbonSync) app.ribbonSync();
  if (!active && app.root) app.root.focus({ preventScroll: true });
  return true;
}

function centerCaretInDesk(app) {
  if (!app || !app._typewriterOn || !app.desk || !app.root || app.pop) return;
  const sel = typeof getSelection === 'function' ? getSelection() : null;
  if (!sel || !sel.rangeCount) return;
  if (!app.root.contains(sel.anchorNode)) return;
  let rect = sel.getRangeAt(0).getBoundingClientRect();
  if (!rect || (rect.top === 0 && rect.bottom === 0)) {
    const n = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
    if (!n) return;
    rect = n.getBoundingClientRect();
  }
  const D = app.desk.getBoundingClientRect();
  if (!D || D.height <= 0) return;
  const caretMid = (rect.top + rect.bottom) / 2;
  const deskMid = D.top + D.height / 2;
  const delta = caretMid - deskMid;
  if (Math.abs(delta) > 6) {
    const maxTop = Math.max(0, app.desk.scrollHeight - app.desk.clientHeight);
    const nextTop = Math.max(0, Math.min(maxTop, app.desk.scrollTop + delta));
    app.desk.scrollTop = nextTop;
  }
}

let twRaf = 0;
function scheduleTypewriter(app) {
  if (!app || !app._typewriterOn) return;
  if (twRaf) cancelAnimationFrame(twRaf);
  twRaf = requestAnimationFrame(() => {
    twRaf = 0;
    centerCaretInDesk(app);
  });
}

function installTypewriterListeners() {
  if (typeof document === 'undefined' || window.__rikuyTypewriterInstalled) return;
  window.__rikuyTypewriterInstalled = true;
  document.addEventListener('selectionchange', () => {
    const app = window.rikuy;
    if (app && app._typewriterOn) scheduleTypewriter(app);
  });
  document.addEventListener('input', () => {
    const app = window.rikuy;
    if (app && app._typewriterOn) scheduleTypewriter(app);
  }, true);
}

export function setTypewriterScroll(app, on, opts = {}) {
  const active = !!on;
  app._typewriterOn = active;
  if (typeof document !== 'undefined') {
    document.body.classList.toggle('typewriter-on', active);
  }
  saveTypewriterPref(active);
  if (active) {
    installTypewriterListeners();
    scheduleTypewriter(app);
  }
  if (!opts.quiet && app.toast) {
    app.toast(active ? 'Typewriter scrolling on: caret line stays centered.' : 'Typewriter scrolling off.');
  }
  if (app.ribbonSync) app.ribbonSync();
  return true;
}

onInstall((app) => {
  if (readTypewriterPref()) {
    app._typewriterOn = true;
    if (typeof document !== 'undefined') document.body.classList.add('typewriter-on');
    installTypewriterListeners();
  }
});

register(
  {
    id: 'ref-integrity-inspector',
    name: 'Reference & Citation Inspector',
    title: 'Scan the project for undefined references, duplicate labels, missing citations, and unused labels (Ctrl+Alt+Shift+I)',
    synonyms: [
      'Reference inspector', 'Citation audit', 'Check references', 'Broken references',
      'Undefined citations', 'Duplicate labels', 'Unused labels', 'Integrity inspector',
    ],
    keys: ['Ctrl+Alt+Shift+I'],
    keyScope: 'app',
    dialog: true,
    when: always,
    run: (app) => openRefInspector(app),
  },
  {
    id: 'wrap-selection-picker',
    name: 'Wrap Selection',
    title: 'Wrap the current selection (or word under caret) in a LaTeX command, delimiter, or environment (Alt+Shift+W)',
    synonyms: ['Wrap with LaTeX', 'Surround selection', 'Wrap in command', 'Wrap in environment', 'Delimiters'],
    keys: ['Alt+Shift+W'],
    mac: { 'Alt+Shift+W': 'Ctrl+Alt+Shift+W' },
    keyScope: 'page',
    dialog: true,
    when: (app, at) => !!(at && at.c && !at.c.ghost),
    whyNot: () => 'Put the caret in the document text first.',
    run: (app, _args, at) => openWrapPicker(app, at),
  },
  {
    id: 'toggle-inline-math',
    name: 'Toggle Inline Math',
    title: 'Wrap the current selection (or word under caret) in $...$, or unwrap $...$ if already inline math (Ctrl+Alt+Shift+E)',
    synonyms: ['Inline math', 'Wrap in dollars', 'Unwrap inline math', 'Toggle math'],
    keys: ['Ctrl+Alt+Shift+E'],
    keyScope: 'page',
    when: (app, at) => !!(at && at.c && !at.c.ghost),
    whyNot: () => 'Put the caret in the document text first.',
    run: (app, _args, at) => toggleInlineMath(app, at),
  },
  {
    id: 'zen-mode',
    name: 'Zen / Focus Mode',
    title: 'Toggle distraction-free Zen Mode hiding ribbon, sidebars, and status bar (Ctrl+Alt+Shift+Z)',
    synonyms: ['Zen mode', 'Distraction free', 'Writing mode', 'Clean focus', 'Minimal mode'],
    keys: ['Ctrl+Alt+Shift+Z'],
    keyScope: 'app',
    kind: 'toggle',
    when: always,
    on: () => typeof document !== 'undefined' && document.body.classList.contains('zen-mode'),
    run: (app) => setZenMode(app, !document.body.classList.contains('zen-mode')),
  },
  {
    id: 'toggle-typewriter-scroll',
    name: 'Toggle Typewriter Scrolling',
    title: 'Keep the active caret line vertically centered in the viewport while typing or navigating',
    synonyms: ['Typewriter scrolling', 'Center caret line', 'Typewriter mode', 'Centered scrolling'],
    kind: 'toggle',
    when: always,
    on: (app) => !!(app && app._typewriterOn),
    run: (app) => setTypewriterScroll(app, !app._typewriterOn),
  },
);

export const methods = {};
