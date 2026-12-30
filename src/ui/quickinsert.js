// Inline Citation & Cross-Reference Quick-Insert on the typeset page:
// Typing \cite{ (or \citep{, \citet{, \parencite{, \textcite{) or \ref{ (or \eqref{, \cref{,
// \Cref{, \autoref{, \pageref{) — or invoking Quick Insert Citation / Cross-Reference — opens a
// lightweight, non-modal, keyboard-navigable completion popover right at the caret.
// ArrowUp/Down navigate, Enter/Tab insert cleanly into the LaTeX source (one Undo step), Esc dismisses.

import { labelPreview } from '../find.js';
import { mk } from './dom.js';

export const QUICK_CITE_CMDS = /^(cite|citep|citet|citealt|citealp|citeauthor|citeyear|parencite|textcite)$/;
export const QUICK_REF_CMDS = /^(ref|eqref|cref|Cref|autoref|pageref)$/;

function scoreMatch(q, key, rest) {
  if (!q) return 1;
  const k = key.toLowerCase();
  if (k === q) return 5;
  if (k.startsWith(q)) return 4;
  if (k.includes(q)) return 3;
  const r = rest.toLowerCase();
  if (r.includes(q)) return 2;
  // subsequence match on key
  let i = 0;
  for (const ch of k) if (ch === q[i] && ++i === q.length) return 1;
  return 0;
}

export function openQuickInsert(app, kind, cmd, base = null, ghost = null, initialQuery = '') {
  if (!base && !ghost) {
    const c = app.caretNow();
    if (!c) return false;
    base = c.ghost ? null : { f: c.f, a: c.a, b: c.b };
    ghost = c.ghost ? app.ghost : null;
  }
  const sel = getSelection();
  const rect = sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null;
  const isCite = kind === 'cite';
  const title = isCite ? 'Quick Insert Citation' : 'Quick Insert Cross-Reference';
  const p = app.makePop(null, isCite ? 'pop-qi pop-qi-cite' : 'pop-qi', title);
  app.pop.rect = rect && (rect.width || rect.height)
    ? rect
    : (sel.anchorNode && sel.anchorNode.parentElement ? sel.anchorNode.parentElement.getBoundingClientRect() : null);
  app.pop.returnCaret = base ? { f: base.f, p: base.a } : null;

  const bar = mk('div', 'qi-bar');
  const pfx = mk('span', 'qi-pfx mono', '\\' + cmd + '{');
  const inp = mk('input', 'code');
  inp.type = 'text';
  inp.id = 'pop-qi-q';
  inp.value = initialQuery || '';
  inp.placeholder = isCite ? 'Filter citation key, author, title…' : 'Filter label, section, equation…';
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', isCite ? 'Citation key' : 'Cross-reference label');
  const sfx = mk('span', 'qi-pfx mono', '}');
  bar.append(pfx, inp, sfx);

  const list = mk('div', 'plist');
  list.id = 'qi-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', isCite ? 'Citations' : 'Labels');
  inp.setAttribute('role', 'combobox');
  inp.setAttribute('aria-controls', list.id);
  inp.setAttribute('aria-expanded', 'true');
  inp.setAttribute('aria-autocomplete', 'list');

  const live = mk('div', 'sr');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');

  const hint = mk('div', 'hint pad', 'Enter or Tab inserts \\' + cmd + '{…} · Esc dismisses');
  p.append(bar, list, live, hint);

  let all = [];
  if (isCite) {
    all = app.bibList().map((x) => ({
      key: x.key,
      meta: x.label || '',
      sub: x.title || '',
      loose: x.loose || null,
      eqBoost: false,
    }));
  } else {
    const places = app.labelPlaces();
    const eqMode = cmd === 'eqref';
    for (const [k, v] of (app.model && app.model.labels ? app.model.labels.entries() : [])) {
      const pl = places.get(k);
      const pv = pl ? labelPreview(app.src(pl.f), pl.p, v.kind) : { text: '' };
      const num = v.kind === 'equation' && v.num ? '(' + v.num + ')' : (v.num || '');
      const meta = [v.kind, num].filter(Boolean).join(' ');
      const sub = (pv.text || pv.math || '').slice(0, 90);
      all.push({ key: k, meta, sub, eqBoost: eqMode && v.kind === 'equation' });
    }
    // Also include any raw \label{...} not yet in model.labels
    for (const [k, pl] of places.entries()) {
      if (all.some((x) => x.key === k)) continue;
      const pv = labelPreview(app.src(pl.f), pl.p, '');
      all.push({ key: k, meta: 'label', sub: (pv.text || pv.math || '').slice(0, 90), eqBoost: false });
    }
  }

  let shown = [];
  let hi = 0;

  const back = () => {
    if (base) app.restoreCaret({ f: base.f, p: base.a });
    else if (ghost && app.ghost === ghost && ghost.el.isConnected) app.caretToGhost();
  };

  const commitItem = (item) => {
    if (!item) return;
    app.closePop(true);
    const piece = '\\' + cmd + '{' + item.key + '}';
    if (ghost) {
      app.insertPiece(null, ghost, piece, '');
    } else if (base) {
      app.commit([{ f: base.f, s: base.a, e: base.b, t: piece }], { f: base.f, p: base.a + piece.length, bias: 1 }, 'insert');
    }
    if (isCite && item.loose && app.citeBibFor) app.citeBibFor(item.loose);
  };

  const draw = () => {
    const q = inp.value.trim().toLowerCase();
    shown = all
      .map((x) => ({ x, s: scoreMatch(q, x.key, x.meta + ' ' + x.sub) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => (b.x.eqBoost - a.x.eqBoost) || (b.s - a.s) || a.x.key.localeCompare(b.x.key))
      .slice(0, 30)
      .map((r) => r.x);
    hi = Math.min(hi, Math.max(0, shown.length - 1));
    list.replaceChildren();
    if (!shown.length) {
      const msg = !all.length
        ? (isCite ? 'No bibliography entries loaded.' : 'No \\label{…} targets in this document.')
        : (isCite ? 'No citation matching "' + inp.value.trim() + '".' : 'No label matching "' + inp.value.trim() + '".');
      list.append(mk('div', 'empty', msg));
      inp.removeAttribute('aria-activedescendant');
    } else {
      shown.forEach((item, i) => {
        const b = mk('button', 'pitem qi-item' + (i === hi ? ' on' : ''));
        b.type = 'button';
        b.id = 'qi-' + i;
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', i === hi ? 'true' : 'false');
        b.tabIndex = -1;
        const head = mk('span', 'qi-head');
        head.append(mk('b', 'mono', item.key));
        if (item.meta) head.append(mk('span', 'qi-meta', item.meta));
        b.append(head);
        if (item.sub) b.append(mk('span', 'qi-sub', item.sub));
        b.addEventListener('mousedown', (e) => e.preventDefault());
        b.addEventListener('click', () => commitItem(item));
        list.append(b);
      });
      inp.setAttribute('aria-activedescendant', 'qi-' + hi);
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
      app.closePop(true);
      back();
    } else if (e.key === 'Backspace' && !inp.value) {
      e.preventDefault();
      app.closePop(true);
      back();
    }
  });

  draw();
  app.positionPop();
  inp.focus();
  inp.setSelectionRange(inp.value.length, inp.value.length);
  return true;
}

// Jump to a bibliography citation's definition in .bib or \bibitem{key} in .tex
export async function jumpToBibKey(app, key) {
  const esc = key.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  const bibRe = new RegExp('@[A-Za-z]+\\s*\\{\\s*' + esc + '\\s*,');
  for (const [f, t] of app.files) {
    if (!/\.bib$/i.test(f) || typeof t !== 'string') continue;
    const m = bibRe.exec(t);
    if (m) {
      await app.toggleSource(true);
      if (app.showSrcFile) app.showSrcFile(f);
      if (app.reveal) app.reveal(f, m.index, true, m.index + m[0].length);
      return true;
    }
  }
  const itemRe = new RegExp('\\\\bibitem(?:\\[[^\\]]*\\])?\\s*\\{\\s*' + esc + '\\s*\\}');
  for (const [f, t] of app.files) {
    if (!/\.tex$/i.test(f) || typeof t !== 'string') continue;
    const m = itemRe.exec(t);
    if (m) {
      app.restoreCaret({ f, p: m.index, bias: 1 }, true);
      app.goTo(f, m.index);
      return true;
    }
  }
  app.toast('Could not find definition for ' + key + '.');
  return false;
}
