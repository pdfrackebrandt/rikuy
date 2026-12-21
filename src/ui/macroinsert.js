// Power-user wave 6: Insert Macro, a lightweight, non-modal, filterable popover at the caret
// listing the document's own macros (\newcommand, \renewcommand, \providecommand, \def,
// \DeclareMathOperator, as the model read them from the preamble and the files it reads), each
// with its arguments (#1, #2) and its definition. With none defined, a curated set of
// academic and economics operators and symbols. ArrowUp/Down move, Enter inserts \name (or
// \name{} with the caret between the braces when it takes arguments) in one Undo step, Esc
// dismisses and gives the caret back.

import { mk } from './dom.js';

// used when the document defines no macro of its own: written as LaTeX in math
export const CURATED = [
  ['E', 1, '\\mathbb{E}[#1]', 'expectation'],
  ['Prob', 1, '\\mathbb{P}(#1)', 'probability'],
  ['Var', 1, '\\mathrm{Var}(#1)', 'variance'],
  ['Cov', 1, '\\mathrm{Cov}(#1)', 'covariance'],
  ['argmax', 0, '\\operatorname{arg\\,max}', 'operator'],
  ['argmin', 0, '\\operatorname{arg\\,min}', 'operator'],
  ['plim', 0, '\\operatorname{plim}', 'operator'],
  ['R', 0, '\\mathbb{R}', 'real numbers'],
  ['N', 0, '\\mathbb{N}', 'natural numbers'],
  ['ind', 0, '\\mathbf{1}', 'indicator'],
  ['abs', 1, '\\left|#1\\right|', 'absolute value'],
  ['norm', 1, '\\left\\|#1\\right\\|', 'norm'],
  ['diff', 0, '\\,\\mathrm{d}', 'differential'],
  ['eps', 0, '\\varepsilon', 'epsilon'],
];

function score(q, name, body) {
  if (!q) return 1;
  const k = name.toLowerCase();
  if (k === q) return 5;
  if (k.startsWith(q)) return 4;
  if (k.includes(q)) return 3;
  if ((body || '').toLowerCase().includes(q)) return 2;
  let i = 0;
  for (const ch of k) if (ch === q[i] && ++i === q.length) return 1;
  return 0;
}

// how many arguments a body takes: the highest #n in it
function argsInBody(body) {
  let n = 0;
  for (const m of String(body || '').replace(/##/g, '').matchAll(/#(\d)/g)) n = Math.max(n, +m[1]);
  return n;
}

// the document's own macros: [{ name, nargs, body, kind }]
export function documentMacros(app) {
  const M = app.model;
  if (!M) return [];
  const out = new Map();
  for (const [name, d] of (M.textMacros || new Map()).entries()) {
    if (!/^[A-Za-z]+$/.test(name)) continue;
    out.set(name, { name, nargs: d.nargs || 0, body: d.body || '', kind: 'macro', opt: d.dflt != null });
  }
  for (const [k, v] of Object.entries(M.mathMacros || {})) {
    const name = k.replace(/^\\/, '');
    if (!/^[A-Za-z]+$/.test(name) || out.has(name)) continue;
    const body = typeof v === 'string' ? v : (v && v.body) || '';
    const op = /^\\operatorname\*?\{/.test(body);
    const nargs = typeof v === 'object' && v && v.nargs != null ? v.nargs : argsInBody(body);
    out.set(name, { name, nargs, body, kind: op ? 'operator' : 'macro', opt: typeof v === 'object' && !!v && !!v.opt });
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function openMacroInsert(app) {
  const c = app.caretNow();
  if (!c) return false;
  const base = c.ghost ? null : { f: c.f, a: c.a, b: c.b };
  const ghost = c.ghost ? app.ghost : null;
  const sel = getSelection();
  const rect = sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null;
  const p = app.makePop(null, 'pop-qi pop-mi', 'Insert Macro');
  app.pop.rect = rect && (rect.width || rect.height)
    ? rect
    : (sel.anchorNode && sel.anchorNode.parentElement ? sel.anchorNode.parentElement.getBoundingClientRect() : null);
  app.pop.returnCaret = base ? { f: base.f, p: base.a } : null;

  const own = documentMacros(app);
  const all = own.length ? own : CURATED.map(([name, nargs, body, kind]) => ({ name, nargs, body, kind, curated: true }));

  const bar = mk('div', 'qi-bar');
  const pfx = mk('span', 'qi-pfx mono', '\\');
  const inp = mk('input', 'code');
  inp.type = 'text';
  inp.id = 'pop-mi-q';
  inp.placeholder = own.length ? 'Filter the document\'s macros…' : 'Filter macros… (none defined: common ones)';
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'Macro name');
  bar.append(pfx, inp);

  const list = mk('div', 'plist');
  list.id = 'mi-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Macros');
  inp.setAttribute('role', 'combobox');
  inp.setAttribute('aria-controls', list.id);
  inp.setAttribute('aria-expanded', 'true');
  inp.setAttribute('aria-autocomplete', 'list');

  const live = mk('div', 'sr');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  const hint = mk('div', 'hint pad', 'Enter inserts \\macro (\\macro{} with the caret in the braces when it takes arguments) · Esc dismisses');
  p.append(bar, list, live, hint);

  let shown = [], hi = 0;
  const back = () => {
    if (base) app.restoreCaret({ f: base.f, p: base.b, bias: 1 });
    else if (ghost && app.ghost === ghost && ghost.el.isConnected) app.caretToGhost();
    else app.ribbonBack && app.ribbonBack();
  };

  const commitItem = (item) => {
    if (!item) return;
    app.closePop(true);
    const takes = item.nargs > 0;
    const piece = '\\' + item.name + (takes ? '{}' : '');
    const inside = '\\'.length + item.name.length + 1;
    if (ghost) {
      app.insertPiece(null, ghost, piece, '');
      if (takes) { const g = app.caretNow(); if (g && !g.ghost) app.restoreCaret({ f: g.f, p: g.a - 1 }); }
    } else if (base) {
      // a selection is replaced, as typing replaces it
      const at = base.a + (takes ? inside : piece.length);
      app.commit([{ f: base.f, s: base.a, e: base.b, t: piece }], { f: base.f, p: at, bias: 1 }, 'insert');
    }
  };

  const draw = () => {
    const q = inp.value.trim().replace(/^\\/, '').toLowerCase();
    shown = all
      .map((x) => ({ x, s: score(q, x.name, x.body) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => (b.s - a.s) || a.x.name.localeCompare(b.x.name))
      .slice(0, 40)
      .map((r) => r.x);
    hi = Math.min(hi, Math.max(0, shown.length - 1));
    list.replaceChildren();
    if (!shown.length) {
      list.append(mk('div', 'empty', 'No macro matching "' + inp.value.trim() + '".'));
      inp.removeAttribute('aria-activedescendant');
    } else {
      shown.forEach((item, i) => {
        const b = mk('button', 'pitem qi-item' + (i === hi ? ' on' : ''));
        b.type = 'button';
        b.id = 'mi-' + i;
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', i === hi ? 'true' : 'false');
        b.tabIndex = -1;
        const head = mk('span', 'qi-head');
        const args = item.nargs ? Array.from({ length: item.nargs }, (_, k) => '#' + (k + 1)).join('') : '';
        head.append(mk('b', 'mono', '\\' + item.name + (args ? '{' + args + '}' : '')));
        head.append(mk('span', 'qi-meta', item.nargs ? item.nargs + (item.nargs === 1 ? ' argument' : ' arguments') : item.kind === 'operator' ? 'operator' : 'no arguments'));
        b.append(head);
        if (item.body) b.append(mk('span', 'qi-sub mono', item.body.replace(/\s+/g, ' ').slice(0, 90)));
        b.addEventListener('mousedown', (e) => e.preventDefault());
        b.addEventListener('click', () => commitItem(item));
        list.append(b);
      });
      inp.setAttribute('aria-activedescendant', 'mi-' + hi);
    }
    live.textContent = shown.length === 1 ? '1 match' : shown.length + ' matches';
  };

  inp.addEventListener('input', () => { hi = 0; draw(); });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (shown.length) hi = (hi + (e.key === 'ArrowDown' ? 1 : shown.length - 1)) % shown.length;
      draw();
      const el = list.querySelector('.pitem.on');
      if (el) el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      if (shown[hi]) commitItem(shown[hi]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      app.closePop(true);
      back();
    }
  });

  draw();
  app.positionPop();
  inp.focus();
  return true;
}
