// Convert Display Equation Environment Mini-Picker (power-user wave 13).
// Searchable keyboard popover to switch a display equation between equation, equation*,
// align, align*, gather, gather*, multline, and \[ ... \] in a single atomic Undo step
// (preserving \label{...} and auto-loading amsmath when needed).

import { mk } from './dom.js';
import { EQ_ENVS, findDisplayEquationAt, convertEquationEnvEdits } from '../transforms.js';

function caretAnchorRect(app) {
  const sel = typeof getSelection === 'function' ? getSelection() : null;
  if (sel && sel.rangeCount && app.root && app.root.contains(sel.anchorNode)) {
    const r = sel.getRangeAt(0).getBoundingClientRect();
    if (r && (r.width || r.height || r.top || r.left)) return r;
  }
  const box = app.root ? app.root.getBoundingClientRect() : { left: 80, top: 80, right: 300, bottom: 100 };
  return { left: box.left + 40, top: Math.max(60, box.top + 40), right: box.left + 40, bottom: Math.max(80, box.top + 60), width: 0, height: 20 };
}

export function openEquationEnvPicker(app, at) {
  const eq = findDisplayEquationAt(app, at);
  if (!eq) {
    app.toast('Place the caret inside or beside a display equation first.');
    return false;
  }

  const c = (at && at.c) || (app.caretNow && app.caretNow());
  const origCaret = (c && !c.ghost && c.f != null)
    ? (c.collapsed === false && c.b > c.a ? { f: c.f, selA: c.a, selB: c.b } : { f: c.f, p: c.a, bias: 1 })
    : { f: eq.f, p: eq.s, bias: 1 };

  const rect = caretAnchorRect(app);
  const p = app.makePop(null, 'pop-eqpick', 'Convert Equation Environment');
  app.pop.rect = rect;
  app.pop.returnCaret = origCaret;

  const head = mk('div', 'eqp-head', `Current: ${eq.current === '\\[' ? '\\[ ... \\]' : eq.current}`);
  p.append(head);

  const inp = mk('input', 'code eqp-q');
  inp.type = 'text';
  inp.id = 'pop-eqpick-q';
  inp.placeholder = 'Filter environment (equation, align, gather, multline, \[)…';
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'Filter display equation environments');
  p.append(inp);

  const list = mk('div', 'eqp-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Equation environments');
  p.append(list);

  const foot = mk('div', 'eqp-foot', 'Up/Down to select · Enter to convert · Esc to cancel');
  p.append(foot);

  let items = [];
  let selIdx = 0;

  const choose = (it) => {
    if (!it) return;
    const src = app.src(eq.f) || '';
    const rawEdits = convertEquationEnvEdits(src, eq, it.id);
    if (!rawEdits.length) {
      app.closePop();
      app.toast('Equation is already ' + it.label + '.');
      return;
    }
    const edits = rawEdits.map((ed) => ({ f: eq.f, s: ed.s, e: ed.e, t: ed.t }));
    const pkgEdits = it.ams && app.packageEdits ? app.packageEdits(['amsmath']) : [];
    const allEdits = [...pkgEdits, ...edits];

    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    app.closeGroup();
    app.commit(allEdits, { f: eq.f, p: eq.s, bias: 1 }, 'equation');
    app.closeGroup();
    app.toast('Converted equation to ' + it.label);
  };

  const syncSel = () => {
    const rows = list.querySelectorAll('.eqp-item');
    rows.forEach((r, idx) => {
      r.classList.toggle('on', idx === selIdx);
      r.setAttribute('aria-selected', idx === selIdx ? 'true' : 'false');
    });
    const cur = rows[selIdx];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  };

  const render = () => {
    const q = inp.value.trim().toLowerCase();
    items = EQ_ENVS.filter((env) => !q || (env.label + ' ' + env.desc + ' ' + env.id).toLowerCase().includes(q));
    if (selIdx >= items.length) selIdx = Math.max(0, items.length - 1);
    list.textContent = '';

    if (!items.length) {
      list.append(mk('div', 'eqp-empty', 'No matching display equation environment.'));
      return;
    }

    items.forEach((it, idx) => {
      const isCur = it.id === eq.current;
      const row = mk('button', 'eqp-item' + (idx === selIdx ? ' on' : '') + (isCur ? ' is-cur' : ''));
      row.type = 'button';
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', idx === selIdx ? 'true' : 'false');
      row.dataset.eqEnv = it.id;
      const top = mk('div', 'eqp-row-top');
      top.append(mk('span', 'eqp-lbl mono', it.label));
      if (isCur) top.append(mk('span', 'eqp-badge', 'current'));
      row.append(top);
      row.append(mk('div', 'eqp-desc', it.desc));
      row.addEventListener('click', () => choose(it));
      list.append(row);
    });
  };

  inp.addEventListener('input', () => { selIdx = 0; render(); });
  p.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length) { selIdx = (selIdx + 1) % items.length; syncSel(); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length) { selIdx = (selIdx - 1 + items.length) % items.length; syncSel(); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (items[selIdx]) choose(items[selIdx]);
    }
  });

  render();
  app.positionPop();
  requestAnimationFrame(() => inp.focus());
  return true;
}
