// Power-user UI/UX wave 61: Revision, Diff-Markup & Referee-Response Ergonomics (Tell Me only).
//   - Insert Referee Comment & Response Block (\paragraph{Referee Comment N:} ... + \paragraph{Response:} ...)
//   - Wrap Selection in Revision Highlight (\textcolor{blue}{...}; unwraps when the caret is inside one)
//   - Audit Revision Markers & Todo Notes (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function balancedEnd(s, open) {
  if (s[open] !== '{') return -1;
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue; }
    if (s[i] === '{') depth++;
    else if (s[i] === '}') { depth--; if (depth === 0) return i + 1; }
  }
  return -1;
}

// ---- 1. Insert Referee Comment & Response Block -------------------------------------------------

export function nextRefereeNumber(src) {
  const masked = maskIgnoredExtended(String(src || ''));
  const re = /Referee\s+Comment\s+(\d+)/gi;
  let max = 0, m;
  while ((m = re.exec(masked))) max = Math.max(max, parseInt(m[1], 10));
  return max + 1;
}

export function insertRefereeBlockEdits(src, a, b = a) {
  src = String(src || '');
  const n = nextRefereeNumber(src);
  const s = Math.min(a, b), e = Math.max(a, b);
  const comment = 'Comment text.';
  const block = ['\\paragraph{Referee Comment ' + n + ':} ' + comment, '', '\\paragraph{Response:} Response text.'].join('\n');
  const selFor = (start, text) => { const at = start + text.indexOf(comment); return { a: at, b: at + comment.length }; };
  const placeholderSel = e > s && src.slice(s, e) === 'Comment text.' && /\\paragraph\{Referee Comment \d+:\} $/.test(src.slice(src.lastIndexOf('\n', s - 1) + 1, s));
  if (e > s && src.slice(s, e).trim() && !placeholderSel) {
    // replace the selection with the block on its own lines
    const ls = src.lastIndexOf('\n', s - 1) + 1;
    let le = src.indexOf('\n', e);
    if (le < 0) le = src.length;
    const before = src.slice(ls, s), after = src.slice(e, le);
    let text = block, start = s, end = e;
    if (before.trim()) text = '\n\n' + text;
    if (after.trim()) text = text + '\n\n';
    return { edits: [{ s: start, e: end, t: text }], n, sel: selFor(start, text) };
  }
  const ls = src.lastIndexOf('\n', s - 1) + 1;
  let le = src.indexOf('\n', s);
  if (le < 0) le = src.length;
  const line = src.slice(ls, le);
  if (!line.trim()) {
    // empty line: put the block here
    return { edits: [{ s: ls, e: le, t: block }], n, sel: selFor(ls, block) };
  }
  // caret on a referee comment line: go past its Response paragraph so blocks stay in order
  if (/^\s*\\paragraph\{Referee Comment \d+:\}/.test(line)) {
    let k = le;
    while (k < src.length) {
      const ns = k + 1;
      let ne = src.indexOf('\n', ns);
      if (ne < 0) ne = src.length;
      const nl = src.slice(ns, ne);
      if (/^\s*\\paragraph\{Response:\}/.test(nl)) { le = ne; break; }
      if (/^\s*\\paragraph\{Referee Comment \d+:\}/.test(nl)) break;
      k = ne;
      if (ne >= src.length) break;
    }
  }
  // otherwise insert the block as a new paragraph after the caret's line
  let text = '\n\n' + block;
  if (le >= src.length) text = '\n\n' + block;
  return { edits: [{ s: le, e: le, t: text }], n, sel: selFor(le, text) };
}

// ---- 2. Wrap Selection in Revision Highlight ----------------------------------------------------

export function findBlueHighlights(src) {
  const masked = maskIgnoredExtended(src);
  const out = [];
  const re = /\\textcolor\s*\{blue\}\s*\{/g;
  for (let m; (m = re.exec(masked));) {
    const open = m.index + m[0].length - 1;
    const end = balancedEnd(masked, open);
    if (end < 0) continue;
    out.push({ s: m.index, innerS: open + 1, innerE: end - 1, e: end });
  }
  return out;
}

export function revisionHighlightEdits(src, a, b) {
  src = String(src || '');
  a = Math.min(a, b); b = Math.max(a, b);
  const spans = findBlueHighlights(src).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  const whole = b > a ? spans.find((sp) => (sp.s === a && sp.e === b) || (sp.innerS === a && sp.innerE === b)) : null;
  const inside = spans.find((sp) => sp.s <= a && b <= sp.e && (b > a ? a >= sp.innerS - 0 && b <= sp.innerE || (sp.s === a && sp.e === b) : true));
  const hit = whole || (b === a ? spans.filter((sp) => sp.s <= a && a <= sp.e).sort((x, y) => (x.e - x.s) - (y.e - y.s))[0] : (inside && a >= inside.s && b <= inside.e && !(a < inside.innerS && b > inside.innerE) ? inside : null));
  if (hit) {
    const inner = src.slice(hit.innerS, hit.innerE);
    const shift = hit.innerS - hit.s;
    const map = (p) => Math.max(hit.s, Math.min(p - shift, hit.s + inner.length));
    return {
      edits: [{ s: hit.s, e: hit.innerS, t: '' }, { s: hit.innerE, e: hit.e, t: '' }],
      action: 'unwrap',
      sel: b > a ? { a: map(a), b: map(b) } : null,
      caret: map(a),
    };
  }
  if (b <= a || !src.slice(a, b).trim()) return { error: 'no-selection' };
  let s = a, e = b;
  while (s < e && /\s/.test(src[s])) s++;
  while (e > s && /\s/.test(src[e - 1])) e--;
  const open = '\\textcolor{blue}{';
  return { edits: [{ s, e, t: open + src.slice(s, e) + '}' }], action: 'wrap', sel: { a: s + open.length, b: e + open.length } };
}

// ---- 3. Audit Revision Markers & Todo Notes -----------------------------------------------------

const MARKUP_CMDS = [
  ['textcolor', /\\textcolor\s*(?:\[[^\]]*\]\s*)?\{/],
  ['hl', /\\hl\s*\{/],
  ['sout', /\\sout\s*\{/],
  ['added', /\\added\s*(?:\[[^\]]*\]\s*)?\{/],
  ['deleted', /\\deleted\s*(?:\[[^\]]*\]\s*)?\{/],
  ['replaced', /\\replaced\s*(?:\[[^\]]*\]\s*)?\{/],
];

export function auditRevisionMarkers(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const rows = [];
  const counts = { highlights: 0, todos: 0, comments: 0 };
  for (const [name, re0] of MARKUP_CMDS) {
    const re = new RegExp(re0.source, 'g');
    for (let m; (m = re.exec(masked));) {
      counts.highlights++;
      const extra = name === 'textcolor' ? '{' + masked.slice(m.index + m[0].length, masked.indexOf('}', m.index + m[0].length)) + '}' : '';
      rows.push({ kind: 'markup', pos: m.index, line: lineOf(src, m.index), title: 'Line ' + lineOf(src, m.index) + ' \u00b7 Revision highlight \\' + name + extra, detail: src.slice(m.index, Math.min(src.length, m.index + 90)).split('\n')[0] });
    }
  }
  const todoRe = /\\(todo|todo\[[^\]]*\]|fxnote|fxwarning)\b/g;
  for (let m; (m = todoRe.exec(masked));) {
    counts.todos++;
    rows.push({ kind: 'todo', pos: m.index, line: lineOf(src, m.index), title: 'Line ' + lineOf(src, m.index) + ' \u00b7 \\' + m[1].replace(/\[.*/, '') + ' note', detail: src.slice(m.index, Math.min(src.length, m.index + 90)).split('\n')[0] });
  }
  // comment notes in the raw source (masking blanks comments out)
  const lines = src.split('\n');
  let off = 0;
  for (const ln of lines) {
    for (let i = 0; i < ln.length; i++) {
      if (ln[i] === '\\') { i++; continue; }
      if (ln[i] === '%') {
        const rest = ln.slice(i);
        const mm = /%\s*(TODO|FIXME|NOTE)\b/.exec(rest);
        if (mm) {
          counts.comments++;
          rows.push({ kind: 'comment', pos: off + i, line: lineOf(src, off + i), title: 'Line ' + lineOf(src, off + i) + ' \u00b7 % ' + mm[1] + ' comment', detail: rest.trim().slice(0, 100) });
        }
        break;
      }
    }
    off += ln.length + 1;
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { rows, ...counts, total: rows.length };
}

export function openRevisionMarkersAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditRevisionMarkers(src);
  if (!r.rows.length) { if (app.toast) app.toast('No revision markers or TODO notes found in ' + f + '.'); return true; }
  const summary = 'Revision markers: ' + r.highlights + ' highlight/markup' + (r.highlights === 1 ? '' : 's')
    + ' \u00b7 ' + r.todos + ' \\todo note' + (r.todos === 1 ? '' : 's')
    + ' \u00b7 ' + r.comments + ' TODO/FIXME/NOTE comment' + (r.comments === 1 ? '' : 's');
  return openAuditPop(app, f, 'pop-revise61-audit', 'Audit Revision Markers & Todo Notes', summary,
    r.rows.map((it) => ({ ...it, f })), 'No revision markers or TODO notes found.');
}
