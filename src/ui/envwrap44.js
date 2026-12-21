// Power-user UI/UX wave 44: Proofs, Environments & Wrapping Ergonomics (Tell Me only).
//   - Wrap Selection in Environment (compact modal with preset chips)
//   - Unwrap Innermost Environment around the caret (never \begin{document})
//   - Rename Innermost Environment around the caret (compact modal, both tags together)
// (src/ui/envpower.js of wave 28 already exists on main, so this wave's module is envwrap44.js.)

import { mk } from './dom.js';
import { maskIgnoredExtended } from './mathclean.js';
import {
  scanEnvironments, findEnclosingEnvironment, unwrapEnvironmentEdits,
  validateEnvName, renameEnvironmentEdits,
} from '../mathdelims.js';

export const WRAP_PRESETS = ['quote', 'center', 'proof', 'remark', 'minipage'];

const eolOf = (src) => (src.includes('\r\n') ? '\r\n' : '\n');

// Innermost environment around the caret, never document: { env } | { document: true } | { none: true }
export function innermostEnvironment(src, caret) {
  const inner = findEnclosingEnvironment(src, caret);
  if (inner && inner.name !== 'document') return { env: inner };
  const doc = scanEnvironments(src).find((e) => e.name === 'document' && e.beginStart <= caret && caret <= e.endEnd);
  return doc ? { document: true } : { none: true };
}

// ---- 1. Wrap ------------------------------------------------------------------------------------

// Current paragraph around [a, b]: bounded by blank lines, \begin/\end lines, or the document edges.
function paragraphAround(src, a, b) {
  const masked = maskIgnoredExtended(src);
  const lineStart = (p) => src.lastIndexOf('\n', p - 1) + 1;
  const lineEnd = (p) => { const n = src.indexOf('\n', p); return n < 0 ? src.length : n; };
  const isBoundary = (ls, le) => {
    const t = masked.slice(ls, le).trim();
    return !t || /^\\(begin|end)\s*\{/.test(t) || /^\\(section|subsection|subsubsection|paragraph|chapter|part|maketitle|appendix)\b/.test(t) && ls !== lineStart(a);
  };
  let s = lineStart(a);
  while (s > 0) {
    const pe = s - 1;
    const ps = lineStart(pe);
    if (isBoundary(ps, pe)) break;
    s = ps;
  }
  let e = lineEnd(b);
  while (e < src.length) {
    const ns = e + 1;
    const ne = lineEnd(ns);
    if (isBoundary(ns, ne)) break;
    e = ne;
  }
  // trim surrounding whitespace
  while (s < e && /[ \t\r\n]/.test(src[s]) && !(src[s] === '\n')) s++;
  while (e > s && /\s/.test(src[e - 1])) e--;
  return { s, e };
}

export function wrapInEnvironmentEdit(src, a, b, name) {
  const env = String(name || '').trim();
  const v = validateEnvName(env, null);
  if (!v.ok) return { error: 'name', message: v.error };
  const eol = eolOf(src);
  let s = Math.min(a, b), e = Math.max(a, b);
  let wrapped = e > s;
  if (wrapped) {
    while (s < e && /\s/.test(src[s])) s++;
    while (e > s && /\s/.test(src[e - 1])) e--;
    if (s >= e) wrapped = false;
  }
  if (!wrapped) {
    const p = paragraphAround(src, s, s);
    s = p.s; e = p.e;
    if (s >= e || !src.slice(s, e).trim()) return { error: 'empty' };
  }
  const inner = src.slice(s, e);
  const open = '\\begin{' + env + '}' + (env === 'minipage' ? '{\\linewidth}' : '');
  const t = open + eol + inner + eol + '\\end{' + env + '}';
  return { edit: { s, e, t }, caret: s + open.length + eol.length + inner.length, name: env, wrapped, inner };
}

// ---- 2. Unwrap ----------------------------------------------------------------------------------

export function unwrapInnermostEdit(src, caret) {
  const hit = innermostEnvironment(src, caret);
  if (hit.document) return { error: 'document' };
  if (!hit.env) return { error: 'none' };
  const edits = unwrapEnvironmentEdits(src, hit.env);
  if (!edits.length) return { error: 'none' };
  return { edits, name: hit.env.name };
}

// ---- 3. Rename ----------------------------------------------------------------------------------

export { validateEnvName, renameEnvironmentEdits };

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function placePop(app, p, cur, w0) {
  const vw = typeof innerWidth !== 'undefined' ? innerWidth : 1024;
  const w = Math.min(w0, vw - 24);
  const l = Math.max(12, Math.round((vw - w) / 2));
  if (app.pop && app.pop.el === p) {
    app.pop.rect = { left: l, top: 72, right: l + w, bottom: 92 };
    app.pop.returnCaret = cur.fromSource ? null : (cur.b > cur.a ? { f: cur.f, selA: cur.a, selB: cur.b } : { f: cur.f, p: cur.a, bias: 1 });
  }
}

export function openWrapEnvironmentModal(app, cur, onWrap) {
  const p = app.makePop(null, 'pop-dlg pop-wrap-env44', 'Wrap in Environment');
  if (!p) return false;
  placePop(app, p, cur, 420);

  const chips = mk('div', 'wrap-env44-chips');
  chips.style.display = 'flex';
  chips.style.flexWrap = 'wrap';
  chips.style.gap = '6px';
  chips.style.padding = '6px 2px';
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', 'Environment presets');

  const row = mk('div', 'ren-row');
  const inp = mk('input', 'code ren-inp');
  inp.type = 'text';
  inp.id = 'pux44-wrap-env-inp';
  inp.value = 'quote';
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'Environment name');
  const btn = mk('button', 'btn-pri ren-btn', 'Wrap');
  btn.type = 'button';
  btn.id = 'pux44-wrap-env-ok';
  row.append(inp, btn);

  const status = mk('div', 'ren-status');
  status.id = 'pux44-wrap-env-status';
  status.setAttribute('role', 'status');

  const chipEls = [];
  const sync = () => {
    const v = validateEnvName(inp.value, null);
    status.className = 'ren-status';
    if (!v.ok) { status.textContent = v.error; status.classList.add('err'); btn.disabled = true; }
    else { status.textContent = 'Will wrap in \\begin{' + v.value + '} ... \\end{' + v.value + '}.'; btn.disabled = false; }
    for (const c of chipEls) c.setAttribute('aria-pressed', c.dataset.env === inp.value.trim() ? 'true' : 'false');
    return v;
  };
  for (const name of WRAP_PRESETS) {
    const c = mk('button', 'btn ghost sm wrap-env44-chip', name);
    c.type = 'button';
    c.dataset.env = name;
    c.addEventListener('click', () => { inp.value = name; sync(); inp.focus({ preventScroll: true }); });
    chips.append(c);
    chipEls.push(c);
  }
  p.append(chips, row, status);
  p.append(mk('div', 'ren-foot', 'Pick a preset or type a name · Enter wraps · Esc cancels'));

  const apply = () => {
    const v = sync();
    if (!v.ok) return;
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    onWrap(cur, v.value);
  };
  inp.addEventListener('input', sync);
  btn.addEventListener('click', apply);
  p.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !(e.target && e.target.tagName === 'BUTTON' && e.target !== btn)) { e.preventDefault(); e.stopPropagation(); apply(); }
  });
  sync();
  app.positionPop();
  requestAnimationFrame(() => { inp.focus(); inp.select(); });
  return true;
}

export function openRenameInnermostModal(app, cur) {
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const hit = innermostEnvironment(src, cur.a);
  if (hit.document) { app.toast('Cannot rename \\begin{document}: it delimits the whole document body.'); return false; }
  if (!hit.env) { app.toast('No enclosing LaTeX environment at the caret.'); return false; }
  const env = hit.env;
  const p = app.makePop(null, 'pop-envren pop-rename-env44', 'Rename Innermost Environment');
  if (!p) return false;
  placePop(app, p, cur, 400);

  const head = mk('div', 'ren-head');
  head.append(mk('span', 'ren-kind', 'Environment'));
  head.append(mk('span', 'ren-old mono', '\\begin{' + env.name + '}'));
  p.append(head);

  const row = mk('div', 'ren-row');
  const inp = mk('input', 'code ren-inp');
  inp.type = 'text';
  inp.id = 'pux44-rename-env-inp';
  inp.value = env.name;
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'New environment name');
  const btn = mk('button', 'btn-pri ren-btn', 'Rename');
  btn.type = 'button';
  btn.id = 'pux44-rename-env-ok';
  row.append(inp, btn);
  p.append(row);

  const status = mk('div', 'ren-status');
  status.id = 'pux44-rename-env-status';
  status.setAttribute('role', 'status');
  p.append(status);
  p.append(mk('div', 'ren-foot', 'Enter renames \\begin and \\end together · Esc cancels'));

  const sync = () => {
    const v = validateEnvName(inp.value, env.name);
    status.className = 'ren-status';
    if (!v.ok) { status.textContent = v.error; status.classList.add('err'); btn.disabled = true; }
    else if (v.unchanged) { status.textContent = 'Type a new environment name.'; btn.disabled = true; }
    else { status.textContent = 'Will rename \\begin{' + env.name + '} and \\end{' + env.name + '} to ' + v.value + '.'; btn.disabled = false; }
    return v;
  };

  const apply = () => {
    const v = sync();
    if (!v.ok || v.unchanged) return;
    const now = app.src(cur.f);
    const fresh = scanEnvironments(now).find((e) => e.beginStart === env.beginStart && e.name === env.name) || env;
    const raw = renameEnvironmentEdits(now, fresh, v.value);
    const edits = raw.map((e) => ({ f: cur.f, s: e.s, e: e.e, t: e.t }));
    const next = adjustPos(cur.a, raw);
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    app.closeGroup();
    app.commit(edits, cur.fromSource ? null : { f: cur.f, p: next, bias: 1 }, 'rename-innermost-environment');
    app.closeGroup();
    if (cur.fromSource && app.cm) {
      const d = app.cm.getDoc();
      d.setCursor(d.posFromIndex(next));
      app.cm.focus();
    } else if (app.root) {
      app.root.focus({ preventScroll: true });
    }
    app.toast('Renamed environment ' + env.name + ' → ' + v.value + '.');
  };

  inp.addEventListener('input', sync);
  btn.addEventListener('click', apply);
  p.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); apply(); }
  });
  sync();
  app.positionPop();
  requestAnimationFrame(() => { inp.focus(); inp.select(); });
  return true;
}
