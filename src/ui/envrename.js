// Rename Enclosing Environment Popover (power-user wave 15).
// Compact inline popover pre-filled with the innermost enclosing \begin{env}...\end{env} name.
// Pressing Enter updates both \begin{old} and \end{old} in one atomic Undo step; Esc restores caret.

import { mk } from './dom.js';
import { findEnclosingEnvironment, validateEnvName, renameEnvironmentEdits } from '../mathdelims.js';

function activeCursor(app, at) {
  const act = typeof document !== 'undefined' ? document.activeElement : null;
  if (act && act.closest && act.closest('#srcpane') && app.cm) {
    const doc = app.cm.getDoc();
    const f = app.srcFile || app.main;
    const from = doc.indexFromPos(doc.getCursor('from'));
    const to = doc.indexFromPos(doc.getCursor('to'));
    return { f, a: Math.min(from, to), b: Math.max(from, to), fromSource: true };
  }
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (!c || c.ghost || c.f == null) return null;
  return { f: c.f, a: c.a, b: c.b, collapsed: c.collapsed, fromSource: false };
}

function caretAnchorRect(app) {
  const sel = typeof getSelection === 'function' ? getSelection() : null;
  if (sel && sel.rangeCount && app.root && app.root.contains(sel.anchorNode)) {
    const r = sel.getRangeAt(0).getBoundingClientRect();
    if (r && (r.width || r.height || r.top || r.left)) return r;
  }
  const box = app.root ? app.root.getBoundingClientRect() : { left: 80, top: 80, right: 300, bottom: 100 };
  return { left: box.left + 40, top: Math.max(60, box.top + 40), right: box.left + 40, bottom: Math.max(80, box.top + 60), width: 0, height: 20 };
}

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

export function openRenameEnvironmentPopover(app, at) {
  if (!app) return false;
  const cur = activeCursor(app, at);
  if (!cur) {
    app.toast('Place the caret inside a LaTeX environment first.');
    return false;
  }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const env = findEnclosingEnvironment(src, cur.a);
  if (!env) {
    app.toast('No enclosing LaTeX environment at the caret.');
    return false;
  }

  const origCaret = cur.fromSource ? null : (
    cur.collapsed === false && cur.b > cur.a
      ? { f: cur.f, selA: cur.a, selB: cur.b }
      : { f: cur.f, p: cur.a, bias: 1 }
  );

  const rect = caretAnchorRect(app);
  const p = app.makePop(null, 'pop-envren', 'Rename Environment');
  app.pop.rect = rect;
  app.pop.returnCaret = origCaret;

  const head = mk('div', 'ren-head');
  head.append(mk('span', 'ren-kind', 'Environment'));
  head.append(mk('span', 'ren-old mono', '\\begin{' + env.name + '}'));
  p.append(head);

  const row = mk('div', 'ren-row');
  const inp = mk('input', 'code ren-inp');
  inp.type = 'text';
  inp.id = 'pop-envren-inp';
  inp.value = env.name;
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'New environment name');
  row.append(inp);

  const btn = mk('button', 'btn-pri ren-btn', 'Rename');
  btn.type = 'button';
  row.append(btn);
  p.append(row);

  const status = mk('div', 'ren-status');
  status.setAttribute('role', 'status');
  p.append(status);

  const foot = mk('div', 'ren-foot', 'Enter updates \\begin and \\end together · Esc cancels');
  p.append(foot);

  const syncState = () => {
    const v = validateEnvName(inp.value, env.name);
    status.className = 'ren-status';
    if (!v.ok) {
      status.textContent = v.error;
      status.classList.add('err');
      btn.disabled = true;
    } else if (v.unchanged) {
      status.textContent = 'Type a new environment name.';
      btn.disabled = true;
    } else {
      status.textContent = 'Will update \\begin{' + env.name + '} and \\end{' + env.name + '} to ' + v.value + '.';
      btn.disabled = false;
    }
    return v;
  };

  const apply = () => {
    const v = syncState();
    if (!v.ok || v.unchanged) return;
    const rawEdits = renameEnvironmentEdits(src, env, v.value);
    const edits = rawEdits.map((ed) => ({ f: cur.f, s: ed.s, e: ed.e, t: ed.t }));
    const nextPos = adjustPos(cur.a, rawEdits);
    const nextCaret = cur.fromSource ? null : { f: cur.f, p: nextPos, bias: 1 };

    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    app.closeGroup();
    app.commit(edits, nextCaret, 'rename-env');
    app.closeGroup();

    if (cur.fromSource && app.cm) {
      const doc = app.cm.getDoc();
      doc.setCursor(doc.posFromIndex(nextPos));
      app.cm.focus();
    }
    app.toast('Renamed environment ' + env.name + ' → ' + v.value + '.');
  };

  inp.addEventListener('input', syncState);
  btn.addEventListener('click', apply);
  p.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      apply();
    }
  });

  syncState();
  app.positionPop();
  requestAnimationFrame(() => {
    inp.focus();
    inp.select();
  });
  return true;
}
