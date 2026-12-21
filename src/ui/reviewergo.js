// Power-user UI/UX wave 43: Color Callouts, Todos & Revision Polish (Tell Me only).
//   - Wrap Selection in Color Highlight (\textcolor{red}{...}; inside one: red -> blue -> teal -> plain)
//   - Insert Inline Todo Note (\todo{...} with todonotes, else \textcolor{red}{[TODO: ...]})
//   - Audit Todo & Fixme Markers (\todo, \fxnote, % TODO, % FIXME, [TODO:) in the project

import { maskIgnoredExtended } from './mathclean.js';
import { addPackagesEdit, loadedPackages } from './econpower.js';
import { groupEnd } from './citeergo.js';

export const HIGHLIGHT_COLORS = ['red', 'blue', 'teal'];

function wordAt(src, pos) {
  const isW = (ch) => ch != null && /[\p{L}\p{N}_'’-]/u.test(ch);
  let s = pos, e = pos;
  while (s > 0 && isW(src[s - 1])) s--;
  while (e < src.length && isW(src[e])) e++;
  // a control word right before the caret (\alpha) counts with its backslash
  if (s > 0 && src[s - 1] === '\\' && e > s) s--;
  return e > s ? { s, e } : null;
}

// \textcolor spans: { start, end, colorS, colorE, color, bodyS, bodyE }
export function scanTextcolors(src, maskedIn) {
  const masked = maskedIn || maskIgnoredExtended(src);
  const out = [];
  const re = /\\textcolor\s*(\[[^\]]*\])?\s*\{/g;
  for (let m; (m = re.exec(masked));) {
    const open = m.index + m[0].length - 1;
    const ce = groupEnd(src, open);
    if (ce < 0) continue;
    let j = ce;
    while (j < src.length && (src[j] === ' ' || src[j] === '\t')) j++;
    if (src[j] !== '{') continue;
    const be = groupEnd(src, j);
    if (be < 0) continue;
    out.push({ start: m.index, end: be, colorS: open + 1, colorE: ce - 1, color: src.slice(open + 1, ce - 1).trim(), bodyS: j + 1, bodyE: be - 1, model: m[1] || '' });
  }
  return out;
}

// ---- Wrap Selection in Color Highlight ---------------------------------------------------------

export function wrapColorHighlightEdit(src, a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const masked = maskIgnoredExtended(src);
  const spans = scanTextcolors(src, masked);
  // already inside a \textcolor{...}{...}: the caret / selection within the whole command
  const encl = spans.filter((t) => t.start <= lo && hi <= t.end && !(lo === t.start && hi === t.start))
    .sort((x, y) => (x.end - x.start) - (y.end - y.start))[0];
  if (encl) {
    const i = HIGHLIGHT_COLORS.indexOf(encl.color.toLowerCase());
    if (i < 0 || i === HIGHLIGHT_COLORS.length - 1) {
      const body = src.slice(encl.bodyS, encl.bodyE);
      return { edits: [{ s: encl.start, e: encl.end, t: body }], caret: encl.start + body.length, action: 'unwrap', from: encl.color };
    }
    const to = HIGHLIGHT_COLORS[i + 1];
    return { edits: [{ s: encl.colorS, e: encl.colorE, t: to }], caret: lo + (lo > encl.colorE ? to.length - (encl.colorE - encl.colorS) : 0), action: 'cycle', from: encl.color, to };
  }
  let s = lo, e = hi;
  if (lo === hi) {
    const w = wordAt(src, lo);
    if (!w) return { error: 'Select text or place the caret on a word to highlight.' };
    s = w.s; e = w.e;
  }
  let body = src.slice(s, e);
  // don't swallow surrounding whitespace of a selection
  const lead = body.match(/^\s*/)[0], trail = body.match(/\s*$/)[0];
  if (lead.length + trail.length >= body.length) return { error: 'Select text or place the caret on a word to highlight.' };
  s += lead.length; e -= trail.length;
  body = src.slice(s, e);
  const t = '\\textcolor{red}{' + body + '}';
  const edits = [{ s, e, t }];
  let added = [];
  if (!loadedPackages(src).has('xcolor') && !loadedPackages(src).has('color')) {
    const pk = addPackagesEdit(src, ['xcolor']);
    if (pk && !(pk.s > s && pk.s < e)) { edits.push(pk); added = ['xcolor']; }
  }
  return { edits, caret: s + t.length, sel: { a: s + '\\textcolor{red}{'.length, b: s + '\\textcolor{red}{'.length + body.length }, action: 'wrap', added };
}

// ---- Insert Inline Todo Note -------------------------------------------------------------------

export function insertInlineTodoEdit(src, a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const pkgs = loadedPackages(src);
  const useTodo = pkgs.has('todonotes');
  let s = lo, e = hi;
  let sel = src.slice(lo, hi);
  const lead = sel.match(/^\s*/)[0], trail = sel.match(/\s*$/)[0];
  s += lead.length; e -= trail.length;
  sel = src.slice(s, e);
  const placeholder = 'note';
  const body = sel || placeholder;
  let t, bodyOff, added = [];
  const edits = [];
  if (useTodo) {
    t = '\\todo{' + body + '}';
    bodyOff = '\\todo{'.length;
  } else {
    t = '\\textcolor{red}{[TODO: ' + body + ']}';
    bodyOff = '\\textcolor{red}{[TODO: '.length;
    if (!pkgs.has('xcolor') && !pkgs.has('color')) {
      const pk = addPackagesEdit(src, ['xcolor']);
      if (pk && !(pk.s > s && pk.s < e)) { edits.push(pk); added = ['xcolor']; }
    }
  }
  edits.push({ s, e, t });
  const shift = edits.filter((x) => x !== edits[edits.length - 1] && x.s <= s).reduce((n, x) => n + x.t.length, 0);
  const bs = s + shift + bodyOff;
  return { edits, caret: bs + body.length, sel: { a: bs, b: bs + body.length }, kind: useTodo ? 'todo' : 'textcolor', added, wrapped: !!sel };
}

// ---- Audit Todo & Fixme Markers ----------------------------------------------------------------

function lineOf(src, pos) { return src.slice(0, pos).split('\n').length; }

export function findTodoMarkers(src) {
  const out = [];
  const masked = maskIgnoredExtended(src);
  const re = /\\(todo|fxnote|fxfatal|fxwarning|fxerror)\b\*?/g;
  for (let m; (m = re.exec(masked));) {
    if (m[1] !== 'todo' && m[1] !== 'fxnote') continue;
    out.push({ pos: m.index, line: lineOf(src, m.index), kind: '\\' + m[1] });
  }
  // comment markers
  const cre = /(^|[^\\])(?:\\\\)*(%.*)$/gm;
  for (let m; (m = cre.exec(src));) {
    const c = m[2];
    const at = m.index + m[0].length - c.length;
    for (const w of ['TODO', 'FIXME']) {
      const wre = new RegExp('(?<!\\\\)' + w + '\\b', 'gi');
      for (let k; (k = wre.exec(c));) out.push({ pos: at + k.index, line: lineOf(src, at), kind: '% ' + w });
    }
  }
  const tre = /\[TODO:/g;
  for (let m; (m = tre.exec(masked));) out.push({ pos: m.index, line: lineOf(src, m.index), kind: '[TODO:' });
  return out.sort((x, y) => x.pos - y.pos);
}

export function auditTodoMarkers(files) {
  const items = [];
  for (const [f, src] of files) for (const m of findTodoMarkers(src)) items.push({ file: f, ...m });
  const byKind = {};
  for (const it of items) byKind[it.kind] = (byKind[it.kind] || 0) + 1;
  return { total: items.length, items, byKind, files: files.length };
}

export function auditTodoSummary(files, multi) {
  const a = auditTodoMarkers(files);
  const scope = multi ? a.files + ' .tex file' + (a.files === 1 ? '' : 's') : 'this document';
  if (!a.total) return 'No TODO / FIXME markers found in ' + scope + '.';
  const kinds = Object.entries(a.byKind).map(([k, n]) => n + ' ' + k).join(', ');
  const locs = a.items.slice(0, 8).map((it) => (multi ? it.file + ':' : 'line ') + it.line + ' ' + it.kind).join('; ');
  const more = a.total > 8 ? '; +' + (a.total - 8) + ' more' : '';
  return 'TODO / FIXME markers: ' + a.total + ' in ' + scope + ' (' + kinds + '): ' + locs + more + '.';
}
