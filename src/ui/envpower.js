// Power-user UI/UX wave 28: Environment & Math Refactoring (Tell Me only).
//   - Unwrap Enclosing LaTeX Environment
//   - Rename Enclosing LaTeX Environment (compact modal)
//   - Toggle \left/\right Delimiters in Enclosing Math

import { mk } from './dom.js';
import { maskIgnoredExtended } from './mathclean.js';
import {
  scanEnvironments, findEnclosingEnvironment, unwrapEnvironmentEdits,
  validateEnvName, renameEnvironmentEdits,
} from '../mathdelims.js';

function enclosingDocAware(src, caret) {
  const inner = findEnclosingEnvironment(src, caret);
  if (inner) return { env: inner };
  const doc = scanEnvironments(src).find((e) => e.name === 'document' && e.beginStart <= caret && caret <= e.endEnd);
  return doc ? { document: true } : { none: true };
}

// ---- Unwrap ------------------------------------------------------------------------------------

export function unwrapEnclosingEnvironmentEdit(src, caret) {
  const hit = enclosingDocAware(src, caret);
  if (hit.document) return { error: 'document' };
  if (!hit.env) return { error: 'none' };
  const edits = unwrapEnvironmentEdits(src, hit.env);
  if (!edits.length) return { error: 'none' };
  return { edits, name: hit.env.name };
}

export function enclosingEnvironmentForRename(src, caret) {
  const hit = enclosingDocAware(src, caret);
  if (hit.document) return { error: 'document' };
  if (!hit.env) return { error: 'none' };
  if (hit.env.name === 'document') return { error: 'document' };
  return { env: hit.env };
}

export { validateEnvName, renameEnvironmentEdits };

// ---- Rename modal ------------------------------------------------------------------------------

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

export function openRenameEnclosingEnvironmentModal(app, cur) {
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const hit = enclosingEnvironmentForRename(src, cur.a);
  if (hit.error === 'document') {
    app.toast('Cannot rename \\begin{document}: it delimits the whole document body.');
    return false;
  }
  if (hit.error) {
    app.toast('No enclosing LaTeX environment at the caret.');
    return false;
  }
  const env = hit.env;
  const p = app.makePop(null, 'pop-envren', 'Rename Enclosing LaTeX Environment');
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
  inp.id = 'pux28-envren-inp';
  inp.value = env.name;
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'New environment name');
  const btn = mk('button', 'btn-pri ren-btn', 'Rename');
  btn.type = 'button';
  row.append(inp, btn);
  p.append(row);

  const status = mk('div', 'ren-status');
  status.id = 'pux28-envren-status';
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
    app.commit(edits, cur.fromSource ? null : { f: cur.f, p: next, bias: 1 }, 'rename-enclosing-environment');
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

// ---- Toggle \left/\right in enclosing math -----------------------------------------------------

const MATH_ENVS = new Set([
  'equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*',
  'eqnarray', 'eqnarray*', 'displaymath', 'math', 'alignat', 'alignat*', 'flalign', 'flalign*',
  'split', 'aligned', 'gathered', 'cases', 'dcases',
]);

function isEsc(s, i) {
  let n = 0;
  for (let k = i - 1; k >= 0 && s[k] === '\\'; k--) n++;
  return (n & 1) === 1;
}

export function findEnclosingMath(src, caret) {
  const m = maskIgnoredExtended(src);
  const spans = [];
  // display \[ ... \] and inline \( ... \)
  for (const [open, close, kind] of [['\\[', '\\]', 'display'], ['\\(', '\\)', 'inline']]) {
    const stack = [];
    for (let i = 0; i < m.length - 1; i++) {
      if (m[i] !== '\\') continue;
      const two = m.slice(i, i + 2);
      if (two === open) { stack.push(i); i++; }
      else if (two === close) { const s = stack.pop(); if (s != null) spans.push({ s, e: i + 2, innerS: s + 2, innerE: i, kind }); i++; }
    }
  }
  // $ ... $ and $$ ... $$
  const dollars = [];
  for (let i = 0; i < m.length; i++) {
    if (m[i] === '\\') { i++; continue; }
    if (m[i] === '$') dollars.push(i);
  }
  let k = 0;
  while (k < dollars.length) {
    const a = dollars[k];
    const dbl = m[a + 1] === '$';
    if (dbl) {
      // find closing $$ (two adjacent dollar positions)
      let j = k + 2;
      while (j + 1 < dollars.length && dollars[j + 1] !== dollars[j] + 1) j++;
      if (j + 1 >= dollars.length) break;
      const b = dollars[j];
      spans.push({ s: a, e: b + 2, innerS: a + 2, innerE: b, kind: 'display' });
      k = j + 2;
    } else {
      let j = k + 1;
      // skip a $$ opener/closer pair
      while (j < dollars.length && m[dollars[j] + 1] === '$') j += 2;
      if (j >= dollars.length) break;
      const b = dollars[j];
      spans.push({ s: a, e: b + 1, innerS: a + 1, innerE: b, kind: 'inline' });
      k = j + 1;
    }
  }
  for (const env of scanEnvironments(src)) {
    if (MATH_ENVS.has(env.name)) spans.push({ s: env.beginStart, e: env.endEnd, innerS: env.beginEnd, innerE: env.endStart, kind: env.name });
  }
  let best = null;
  for (const sp of spans) {
    if (caret >= sp.s && caret <= sp.e && (!best || sp.e - sp.s < best.e - best.s)) best = sp;
  }
  return best;
}

// Matched delimiter pairs of (), [], \{\} inside [s, e)
function matchedPairs(src, s, e) {
  const m = maskIgnoredExtended(src);
  const toks = [];
  for (let i = s; i < e; i++) {
    const ch = m[i];
    if (ch === '\\') {
      const nx = m[i + 1];
      if ((nx === '{' || nx === '}') && i + 1 < e) {
        toks.push({ s: i, e: i + 2, kind: 'brace', dir: nx === '{' ? 'open' : 'close' });
      }
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') toks.push({ s: i, e: i + 1, kind: 'paren', dir: ch === '(' ? 'open' : 'close' });
    else if (ch === '[' || ch === ']') toks.push({ s: i, e: i + 1, kind: 'brack', dir: ch === '[' ? 'open' : 'close' });
  }
  const prefixOf = (t) => {
    // look back for \left / \right (with spaces)
    let k = t.s;
    while (k > s && (m[k - 1] === ' ' || m[k - 1] === '\t')) k--;
    const mm = /\\(left|right)$/.exec(m.slice(Math.max(s, k - 6), k));
    if (!mm) return null;
    const ps = k - mm[0].length;
    if (isEsc(m, ps)) return null;
    return { s: ps, word: mm[1] };
  };
  const stack = [];
  const pairs = [];
  for (const t of toks) {
    const pre = prefixOf(t);
    if (t.dir === 'open') {
      if (pre && pre.word === 'right') continue;
      stack.push({ ...t, pre });
    } else {
      if (pre && pre.word === 'left') continue;
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].kind === t.kind) {
          const o = stack.splice(k, 1)[0];
          stack.length = k;
          pairs.push({ open: o, close: { ...t, pre }, depth: k, sized: !!(o.pre && o.pre.word === 'left' && pre && pre.word === 'right') });
          break;
        }
      }
    }
  }
  return pairs;
}

export function toggleLeftRightDelimitersEdits(src, caret) {
  const math = findEnclosingMath(src, caret);
  if (!math) return { error: 'no-math' };
  const pairs = matchedPairs(src, math.innerS, math.innerE);
  if (!pairs.length) return { error: 'no-pairs' };
  const top = pairs.filter((p) => p.depth === 0);
  const basis = top.length ? top : pairs;
  const add = basis.some((p) => !p.sized);
  const edits = [];
  const m = maskIgnoredExtended(src);
  for (const p of pairs) {
    if (add) {
      if (!(p.open.pre && p.open.pre.word === 'left')) edits.push({ s: p.open.s, e: p.open.s, t: '\\left' });
      if (!(p.close.pre && p.close.pre.word === 'right')) edits.push({ s: p.close.s, e: p.close.s, t: '\\right' });
    } else {
      for (const [tok, word] of [[p.open, 'left'], [p.close, 'right']]) {
        if (tok.pre && tok.pre.word === word) {
          let e = tok.s; // include spaces between \left and delimiter
          edits.push({ s: tok.pre.s, e, t: '' });
        }
      }
    }
  }
  void m;
  if (!edits.length) return { error: 'no-pairs' };
  edits.sort((a, b) => a.s - b.s);
  return { edits, action: add ? 'added' : 'removed', count: pairs.length };
}
