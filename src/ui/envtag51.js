// Power-user UI/UX wave 51: LaTeX Environment Tag Ergonomics (Tell Me only).
//   - Rename Enclosing Environment Tags (\begin / \end) — compact modal, single Undo step
//   - Toggle Starred Environment (env <-> env*) — single Undo step
//   - Jump to Matching \begin / \end Tag — read-only navigation
// Every document mutation is one atomic Undo step.

import { mk } from './dom.js';
import {
  scanEnvironments,
  findEnclosingEnvironment,
  validateEnvName,
  renameEnvironmentEdits,
} from '../mathdelims.js';

function enclosingEnvState(src, pos) {
  const inner = findEnclosingEnvironment(src, pos);
  if (inner) return { env: inner };
  const doc = scanEnvironments(src).find((e) => e.name === 'document' && e.beginStart <= pos && pos <= e.endEnd);
  return doc ? { error: 'document' } : { error: 'none' };
}

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

// ---- 1. Rename Enclosing Environment Tags (modal) ---------------------------------------------

export function openRenameEnclosingEnvTagsModal(app, cur) {
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const hit = enclosingEnvState(src, cur.a);
  if (hit.error === 'document') {
    app.toast('Cannot rename \\begin{document}: it delimits the document body.');
    return false;
  }
  if (hit.error || !hit.env) {
    app.toast('Place the caret inside a LaTeX environment first.');
    return false;
  }
  const env = hit.env;
  const p = app.makePop(null, 'pop-envren pop-envtag51', 'Rename Enclosing Environment Tags');
  if (!p) return false;
  const vw = typeof innerWidth !== 'undefined' ? innerWidth : 1024;
  const w = Math.min(400, vw - 24);
  const l = Math.max(12, Math.round((vw - w) / 2));
  if (app.pop && app.pop.el === p) {
    app.pop.rect = { left: l, top: 72, right: l + w, bottom: 92 };
    app.pop.returnCaret = cur.fromSource ? null : { f: cur.f, p: cur.a, bias: 1 };
  }

  const head = mk('div', 'ren-head');
  head.append(mk('span', 'ren-kind', 'Environment'));
  head.append(mk('span', 'ren-old mono', '\\begin{' + env.name + '}'));
  p.append(head);

  const row = mk('div', 'ren-row');
  const inp = mk('input', 'code ren-inp');
  inp.type = 'text';
  inp.id = 'pux51-envren-inp';
  inp.value = env.name;
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'New environment name');
  const btn = mk('button', 'btn-pri ren-btn', 'Rename');
  btn.type = 'button';
  row.append(inp, btn);
  p.append(row);

  const status = mk('div', 'ren-status');
  status.id = 'pux51-envren-status';
  status.setAttribute('role', 'status');
  p.append(status);
  p.append(mk('div', 'ren-foot', 'Enter renames \\begin and \\end together \u00b7 Esc cancels'));

  const sync = () => {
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
      status.textContent = 'Will rename \\begin{' + env.name + '} and \\end{' + env.name + '} to ' + v.value + '.';
      btn.disabled = false;
    }
    return v;
  };

  const apply = () => {
    const v = sync();
    if (!v.ok || v.unchanged) return;
    const now = app.src(cur.f);
    const fresh = scanEnvironments(now).find((e) => e.beginStart === env.beginStart && e.name === env.name) || env;
    const raw = renameEnvironmentEdits(now, fresh, v.value);
    if (!raw || !raw.length) return;
    const edits = raw.map((e) => ({ f: cur.f, s: e.s, e: e.e, t: e.t }));
    edits.sort((a, b) => a.s - b.s);
    const nextPos = adjustPos(cur.a, edits);
    if (app.pop) {
      app.pop.returnCaret = null;
      app.closePop();
    }
    const next = cur.fromSource ? null : { f: cur.f, p: nextPos, bias: -1 };
    app.closeGroup();
    app.commit(edits, next, 'rename-enclosing-env-tags');
    app.closeGroup();
    if (cur.fromSource && app.cm) {
      const doc = app.cm.getDoc();
      doc.setCursor(doc.posFromIndex(Math.min(nextPos, doc.getValue().length)));
      app.cm.focus();
    } else if (app.root) {
      app.root.focus({ preventScroll: true });
    }
    app.toast('Renamed environment: ' + fresh.name + ' \u2192 ' + v.value + '.');
  };

  inp.addEventListener('input', sync);
  btn.addEventListener('click', apply);
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      apply();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (app.pop) app.closePop();
    }
  });

  sync();
  app.positionPop();
  requestAnimationFrame(() => {
    inp.focus();
    inp.select();
  });
  return true;
}

// ---- 2. Toggle Starred Environment (env <-> env*) ---------------------------------------------

export function toggleEnvironmentStarEdit(src, pos) {
  const hit = enclosingEnvState(src, pos);
  if (hit.error) return { error: hit.error };
  const env = hit.env;
  const nextName = env.name.endsWith('*') ? env.name.slice(0, -1) : env.name + '*';
  const edits = renameEnvironmentEdits(src, env, nextName);
  if (!edits || !edits.length) return { error: 'none' };
  return { edits, from: env.name, to: nextName };
}

// ---- 3. Jump to Matching \begin / \end Tag ---------------------------------------------------

export function findMatchingBeginEndTarget(src, pos) {
  const envs = scanEnvironments(src);
  // 1. Caret on a \begin{env} tag -> jump to matching \end{env}
  let onBegin = null;
  for (const e of envs) {
    if (e.beginStart <= pos && pos <= e.beginEnd) {
      if (!onBegin || (e.endEnd - e.beginStart) < (onBegin.endEnd - onBegin.beginStart)) onBegin = e;
    }
  }
  if (onBegin) {
    return { target: onBegin.endStart, name: onBegin.name, kind: 'to-end' };
  }
  // 2. Caret on an \end{env} tag -> jump to matching \begin{env}
  let onEnd = null;
  for (const e of envs) {
    if (e.endStart <= pos && pos <= e.endEnd) {
      if (!onEnd || (e.endEnd - e.beginStart) < (onEnd.endEnd - onEnd.beginStart)) onEnd = e;
    }
  }
  if (onEnd) {
    return { target: onEnd.beginStart, name: onEnd.name, kind: 'to-begin' };
  }
  // 3. Caret inside environment body (ignoring document) -> jump to opening \begin{env}
  const inner = findEnclosingEnvironment(src, pos);
  if (inner) {
    return { target: inner.beginStart, name: inner.name, kind: 'body-to-begin' };
  }
  return { error: 'none' };
}
