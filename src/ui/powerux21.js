// Power-user UI/UX wave 21: floats, lists, revision markup and the prose inspector.
//
// 1. Academic float ergonomics: Wrap in Figure Float, Wrap in Table Float, Cycle Float Placement
//    Specifier ([htbp] -> [t] -> [b] -> [p] -> [H] -> [htbp], \usepackage{float} added for [H]),
//    Toggle Full-Width Float (*).
// 2. Smart list conversions: Convert Lines to Itemize / Enumerate, Unwrap List to Paragraphs,
//    Cycle List Environment (itemize -> enumerate -> description -> itemize).
// 3. Referee R&R revision markup: Mark Selection as Revision Addition (\textcolor{blue}{...},
//    \usepackage{xcolor}), Mark Selection as Revision Deletion (\sout{...},
//    \usepackage[normalem]{ulem}), Accept All / Reject All Revision Markups.
// 4. Prose Repetition & Long-Sentence Inspector.
//
// Every document mutation is one app.commit between closeGroup calls: one atomic Undo step.
// Comments and verbatim (maskIgnored) are never read as structure.

import { maskIgnored } from './refinspector.js';
import { scanEnvironments } from '../mathdelims.js';
import { slugifyLabel, uniqueLabelKey } from './autolabel.js';
import { mk } from './dom.js';

const FLOATS = new Set(['figure', 'figure*', 'table', 'table*']);
const LISTS = ['itemize', 'enumerate', 'description'];
const TABLE_BODIES = new Set(['tabular', 'tabular*', 'tabularx', 'tabulary', 'longtable']);
const PLACEMENTS = ['htbp', 't', 'b', 'p', 'H'];

// ---------------------------------------------------------------- source helpers

export function activeCursor(app, at) {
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
  return { f: c.f, a: c.a, b: c.b, fromSource: false };
}

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function commit(app, cur, edits, caretPos, kind) {
  const list = edits.filter((e) => e && !(e.s === e.e && !e.t)).map((e) => ({ f: e.f || cur.f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const next = { f: cur.f, p: caretPos, bias: 1 };
  app.closeGroup();
  app.commit(list, cur.fromSource ? null : next, kind);
  app.closeGroup();
  if (cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(caretPos));
    app.cm.focus();
  }
  return true;
}

function balanced(src, open, o = '{', c = '}') {
  if (src[open] !== o) return -1;
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if (ch === '\\') { i++; continue; }
    if (ch === o) depth++;
    else if (ch === c) { depth--; if (depth === 0) return i + 1; }
    else if (o === '[' && ch === '{') { const e = balanced(src, i); if (e < 0) return -1; i = e - 1; }
  }
  return -1;
}

const lineStart = (src, p) => src.lastIndexOf('\n', Math.max(0, p - 1)) + 1;
function lineEnd(src, p) { const i = src.indexOf('\n', p); return i < 0 ? src.length : i; }
const indentOf = (line) => (/^[ \t]*/.exec(line) || [''])[0];
const blankLine = (line) => !line.trim() || /^\s*%/.test(line);

function bodyBounds(masked) {
  const b = /\\begin\{document\}/.exec(masked);
  const start = b ? b.index + b[0].length : 0;
  const e = /\\end\{document\}/.exec(masked);
  const end = e && e.index >= start ? e.index : masked.length;
  return { start, end };
}

// environments from the masked text (comments and verbatim blanked)
function envsOf(src) {
  return scanEnvironments(maskIgnored(src));
}

function enclosing(envs, pos, names, { inside = false } = {}) {
  let best = null;
  for (const env of envs) {
    if (names && !names.has(env.name)) continue;
    const hit = inside ? pos > env.beginStart && pos < env.endEnd : pos >= env.beginStart && pos <= env.endEnd;
    if (hit && (!best || env.endEnd - env.beginStart < best.endEnd - best.beginStart)) best = env;
  }
  return best;
}

function existingLabels(src) {
  const out = new Set();
  for (const m of maskIgnored(src).matchAll(/\\label\s*\{([^{}]*)\}/g)) out.add(m[1].trim());
  return out;
}

// Grow [s, e) to whole lines when only blanks sit beside it on its lines.
function wholeLines(src, s, e) {
  const ls = lineStart(src, s);
  let le = lineEnd(src, e);
  if (e > s && src[e - 1] === '\n') le = e - 1;
  const before = src.slice(ls, s), after = src.slice(e, le);
  return {
    s: /^[ \t]*$/.test(before) ? ls : s,
    e: /^[ \t\r]*$/.test(after) ? le : e,
    indent: /^[ \t]*$/.test(before) ? before : indentOf(src.slice(ls, lineEnd(src, ls))),
    block: /^[ \t]*$/.test(before) && /^[ \t\r]*$/.test(after),
  };
}

function reindent(text, indent) {
  const lines = text.replace(/^\n+|\s+$/g, '').split('\n');
  let common = null;
  for (const l of lines) {
    if (!l.trim()) continue;
    const ind = indentOf(l);
    if (common == null) common = ind;
    else { let k = 0; while (k < common.length && k < ind.length && common[k] === ind[k]) k++; common = common.slice(0, k); }
  }
  common = common || '';
  return lines.map((l) => (l.trim() ? indent + '  ' + l.slice(l.startsWith(common) ? common.length : 0) : '')).join('\n');
}

// ---------------------------------------------------------------- 1. floats

function includegraphicsOn(masked, src, ls, le) {
  const re = /\\includegraphics\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/g;
  re.lastIndex = ls;
  for (let m; (m = re.exec(masked)) && m.index < le;) return { s: m.index, e: m.index + m[0].length, file: m[1].trim() };
  return null;
}

export function wrapInFigureFloat(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { toast(app, 'Select a graphic or put the caret on an \\includegraphics line first.'); return false; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const masked = maskIgnored(src);
  let s, e, file = '';
  if (cur.b > cur.a && src.slice(cur.a, cur.b).trim()) {
    s = cur.a; e = cur.b;
    const g = includegraphicsOn(masked, src, s, e);
    if (g) file = g.file;
  } else {
    const ls = lineStart(src, cur.a), le = lineEnd(src, cur.a);
    const g = includegraphicsOn(masked, src, ls, le);
    if (!g) { toast(app, 'Select content or put the caret on an \\includegraphics line first.'); return false; }
    s = ls; e = le; file = g.file;
  }
  const w = wholeLines(src, s, e);
  const ind = w.indent;
  const base = file ? file.split('/').pop().replace(/\.[A-Za-z0-9]{1,5}$/, '') : '';
  const label = uniqueLabelKey('fig:', slugifyLabel(base, 'figure'), existingLabels(src));
  const inner = reindent(src.slice(w.s, w.e), ind);
  const block = ind + '\\begin{figure}[htbp]\n' + ind + '  \\centering\n' + inner + '\n' +
    ind + '  \\caption{}\n' + ind + '  \\label{' + label + '}\n' + ind + '\\end{figure}';
  const caret = block.indexOf('\\caption{}') + '\\caption{'.length;
  commit(app, cur, [{ s: w.s, e: w.e, t: block }], w.s + caret, 'float');
  toast(app, 'Wrapped in a figure float (\\label{' + label + '}).');
  return true;
}

export function wrapInTableFloat(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { toast(app, 'Select a tabular or put the caret inside one first.'); return false; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const envs = envsOf(src);
  let s, e;
  if (cur.b > cur.a && src.slice(cur.a, cur.b).trim()) {
    s = cur.a; e = cur.b;
  } else {
    const body = enclosing(envs, cur.a, TABLE_BODIES);
    if (!body) { toast(app, 'Select a tabular or put the caret inside a tabular environment first.'); return false; }
    s = body.beginStart; e = body.endEnd;
  }
  const host = enclosing(envs, s, FLOATS, { inside: true });
  if (host && host.beginStart <= s && e <= host.endEnd) {
    // a selection that is exactly the float itself is fine to leave; content inside a float is not wrapped again
    if (!(s <= host.beginStart && e >= host.endEnd)) {
      toast(app, 'This is already inside a ' + host.name + ' float.');
      return false;
    }
  }
  const w = wholeLines(src, s, e);
  const ind = w.indent;
  const label = uniqueLabelKey('tab:', 'table', existingLabels(src));
  const inner = reindent(src.slice(w.s, w.e), ind);
  const block = ind + '\\begin{table}[htbp]\n' + ind + '  \\centering\n' +
    ind + '  \\caption{}\n' + ind + '  \\label{' + label + '}\n' + inner + '\n' + ind + '\\end{table}';
  const caret = block.indexOf('\\caption{}') + '\\caption{'.length;
  commit(app, cur, [{ s: w.s, e: w.e, t: block }], w.s + caret, 'float');
  toast(app, 'Wrapped in a table float (\\label{' + label + '}).');
  return true;
}

function floatAt(app, at, verb) {
  const cur = activeCursor(app, at);
  if (!cur) { toast(app, 'Put the caret inside a figure or table float first.'); return null; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return null;
  const envs = envsOf(src);
  // innermost float containing the caret or selection; the caret just after \end counts too
  let env = enclosing(envs, cur.a, FLOATS) || (cur.b > cur.a ? enclosing(envs, cur.b, FLOATS) : null);
  if (!env) {
    // a selection covering the whole float
    env = envs.filter((x) => FLOATS.has(x.name) && x.beginStart >= cur.a && x.endEnd <= cur.b).sort((x, y) => x.beginStart - y.beginStart)[0] || null;
  }
  if (!env) { toast(app, 'Put the caret inside a figure or table float to ' + verb + '.'); return null; }
  return { cur, src, env, masked: maskIgnored(src) };
}

function placementOf(masked, env) {
  let i = env.beginRawEnd;
  while (masked[i] === ' ' || masked[i] === '\t') i++;
  if (masked[i] !== '[') return null;
  const e = balanced(masked, i, '[', ']');
  if (e < 0) return null;
  return { s: i, e, spec: masked.slice(i + 1, e - 1).trim() };
}

export function cycleFloatPlacement(app, at) {
  const hit = floatAt(app, at, 'cycle its placement');
  if (!hit) return false;
  const { cur, env, masked } = hit;
  const p = placementOf(masked, env);
  let next, edits;
  if (!p) {
    next = 'htbp';
    edits = [{ s: env.beginRawEnd, e: env.beginRawEnd, t: '[htbp]' }];
  } else {
    const k = PLACEMENTS.indexOf(p.spec);
    next = k < 0 ? 'htbp' : PLACEMENTS[(k + 1) % PLACEMENTS.length];
    edits = [{ s: p.s, e: p.e, t: '[' + next + ']' }];
  }
  let added = false;
  if (next === 'H' && app.packageEdits) {
    const pk = app.packageEdits(['float']);
    if (pk.length) { edits.push(...pk); added = true; }
  }
  commit(app, cur, edits, cur.a, 'float');
  toast(app, env.name + ' placement set to [' + next + ']' + (added ? ' (added \\usepackage{float})' : '') + '.');
  return true;
}

export function toggleFloatStarred(app, at) {
  const hit = floatAt(app, at, 'toggle its full width');
  if (!hit) return false;
  const { cur, env } = hit;
  const starred = env.name.endsWith('*');
  const next = starred ? env.name.slice(0, -1) : env.name + '*';
  commit(app, cur, [
    { s: env.nameStart, e: env.nameEnd, t: next },
    { s: env.endNameStart, e: env.endNameEnd, t: next },
  ], cur.a, 'float');
  toast(app, starred ? 'Made the ' + env.name + ' a single-column ' + next + '.' : 'Made the ' + env.name + ' full width (' + next + ').');
  return true;
}

// ---------------------------------------------------------------- 2. lists

const BULLET = /^(\s*)(?:[-*\u2022\u2013]\s+|\(?\d+[.)]\s+|\(?[a-zA-Z][.)]\s+(?=\S))?/;

function paragraphLines(src, pos) {
  let ls = lineStart(src, pos), le = lineEnd(src, pos);
  if (blankLine(src.slice(ls, le))) return null;
  while (ls > 0) {
    const ps = lineStart(src, ls - 1);
    if (blankLine(src.slice(ps, ls - 1))) break;
    ls = ps;
  }
  while (le < src.length) {
    const ne = lineEnd(src, le + 1);
    if (blankLine(src.slice(le + 1, ne))) break;
    le = ne;
  }
  return { s: ls, e: le };
}

function convertLinesToList(app, at, kind) {
  const cur = activeCursor(app, at);
  if (!cur) { toast(app, 'Select lines to convert to a list first.'); return false; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  let s, e;
  if (cur.b > cur.a && src.slice(cur.a, cur.b).trim()) {
    s = lineStart(src, cur.a);
    let b = cur.b;
    if (b > cur.a && src[b - 1] === '\n') b--;
    e = lineEnd(src, b);
  } else {
    const para = paragraphLines(src, cur.a);
    if (!para) { toast(app, 'Put the caret in a paragraph or select lines to convert to a list.'); return false; }
    s = para.s; e = para.e;
  }
  const text = src.slice(s, e);
  const lines = text.split('\n');
  const content = lines.filter((l) => l.trim() && !/^\s*%/.test(l));
  if (!content.length) { toast(app, 'There are no lines to convert to a list.'); return false; }
  if (content.some((l) => /\\(begin|end)\{(itemize|enumerate|description)\}/.test(l))) {
    toast(app, 'These lines already hold a list.');
    return false;
  }
  const ind = indentOf(content[0]);
  const items = content.map((l) => ind + '  \\item ' + l.replace(BULLET, '').trim());
  const block = ind + '\\begin{' + kind + '}\n' + items.join('\n') + '\n' + ind + '\\end{' + kind + '}';
  commit(app, cur, [{ s, e, t: block }], s + block.length, 'list');
  toast(app, 'Converted ' + items.length + ' line' + (items.length === 1 ? '' : 's') + ' to ' + kind + '.');
  return true;
}

export const convertLinesToItemize = (app, at) => convertLinesToList(app, at, 'itemize');
export const convertLinesToEnumerate = (app, at) => convertLinesToList(app, at, 'enumerate');

function listAt(app, at, verb) {
  const cur = activeCursor(app, at);
  if (!cur) { toast(app, 'Put the caret inside a list first.'); return null; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return null;
  const names = new Set(LISTS);
  const envs = envsOf(src);
  let env = enclosing(envs, cur.a, names) || (cur.b > cur.a ? enclosing(envs, cur.b, names) : null);
  if (!env) env = envs.filter((x) => names.has(x.name) && x.beginStart >= cur.a && x.endEnd <= cur.b).sort((x, y) => x.beginStart - y.beginStart)[0] || null;
  if (!env) { toast(app, 'Put the caret inside an itemize, enumerate or description list to ' + verb + '.'); return null; }
  return { cur, src, env, envs };
}

// Extend a removal of a line-alone command to its whole line.
function lineAloneRemoval(src, s, e, { leadingNewline = false } = {}) {
  let ls = s;
  while (ls > 0 && (src[ls - 1] === ' ' || src[ls - 1] === '\t')) ls--;
  let le = e;
  while (le < src.length && (src[le] === ' ' || src[le] === '\t' || src[le] === '\r')) le++;
  const atLineStart = ls === 0 || src[ls - 1] === '\n';
  const atLineEnd = le === src.length || src[le] === '\n';
  if (atLineStart && atLineEnd) {
    if (le < src.length) return { s: ls, e: le + 1, t: '' };
    if (leadingNewline && ls > 0) return { s: ls - 1, e: le, t: '' };
    return { s: ls, e: le, t: '' };
  }
  return { s, e, t: '' };
}

// \item spans of this list only (not of nested lists), with optional [label]
function itemsOf(src, env, envs) {
  const masked = maskIgnored(src);
  const nested = envs.filter((x) => x !== env && x.beginStart >= env.beginEnd && x.endEnd <= env.endStart && LISTS.includes(x.name));
  const out = [];
  const re = /\\item(?![A-Za-z@])/g;
  re.lastIndex = env.beginEnd;
  for (let m; (m = re.exec(masked)) && m.index < env.endStart;) {
    if (nested.some((n) => m.index > n.beginStart && m.index < n.endEnd)) continue;
    let e = m.index + m[0].length;
    let j = e;
    while (masked[j] === ' ' || masked[j] === '\t') j++;
    if (masked[j] === '[') {
      const b = balanced(masked, j, '[', ']');
      if (b > 0) e = b;
    }
    while (src[e] === ' ' || src[e] === '\t') e++;
    out.push({ s: m.index, e });
  }
  return out;
}

export function unwrapListToParagraphs(app, at) {
  const hit = listAt(app, at, 'unwrap it');
  if (!hit) return false;
  const { cur, src, env, envs } = hit;
  const edits = [];
  edits.push(lineAloneRemoval(src, env.beginStart, env.beginEnd));
  edits.push(lineAloneRemoval(src, env.endStart, env.endEnd, { leadingNewline: true }));
  for (const it of itemsOf(src, env, envs)) edits.push({ s: it.s, e: it.e, t: '' });
  // drop edits swallowed by a line removal
  const sorted = edits.filter(Boolean).sort((x, y) => x.s - y.s || y.e - x.e);
  const clean = [];
  for (const x of sorted) {
    const prev = clean[clean.length - 1];
    if (prev && x.s < prev.e) { prev.e = Math.max(prev.e, x.e); continue; }
    clean.push({ ...x });
  }
  commit(app, cur, clean, Math.max(0, env.beginStart), 'list');
  toast(app, 'Unwrapped the ' + env.name + ' list to paragraphs.');
  return true;
}

export function cycleListEnvironment(app, at) {
  const hit = listAt(app, at, 'cycle it');
  if (!hit) return false;
  const { cur, env } = hit;
  const next = LISTS[(LISTS.indexOf(env.name) + 1) % LISTS.length];
  commit(app, cur, [
    { s: env.nameStart, e: env.nameEnd, t: next },
    { s: env.endNameStart, e: env.endNameEnd, t: next },
  ], cur.a, 'list');
  toast(app, 'Changed ' + env.name + ' to ' + next + '.');
  return true;
}

// ---------------------------------------------------------------- 3. revision markup

function markSelection(app, at, kind) {
  const cur = activeCursor(app, at);
  const add = kind === 'add';
  if (!cur || cur.b <= cur.a || !String(app.src(cur.f) || '').slice(cur.a, cur.b).trim()) {
    toast(app, 'Select the text to mark as a revision ' + (add ? 'addition' : 'deletion') + ' first.');
    return false;
  }
  const src = app.src(cur.f);
  let s = cur.a, e = cur.b;
  while (s < e && /\s/.test(src[s])) s++;
  while (e > s && /\s/.test(src[e - 1])) e--;
  const inner = src.slice(s, e);
  const open = add ? '\\textcolor{blue}{' : '\\sout{';
  const edits = [{ s, e, t: open + inner + '}' }];
  let added = '';
  if (app.packageEdits) {
    const pk = add ? app.packageEdits(['xcolor']) : app.packageEdits({ ulem: 'normalem' });
    if (pk.length) { edits.push(...pk); added = add ? ' (added \\usepackage{xcolor})' : ' (added \\usepackage[normalem]{ulem})'; }
  }
  commit(app, cur, edits, e + open.length + 1, 'revision');
  toast(app, 'Marked selection as revision ' + (add ? 'addition' : 'deletion') + added + '.');
  return true;
}

export const markRevisionAddition = (app, at) => markSelection(app, at, 'add');
export const markRevisionDeletion = (app, at) => markSelection(app, at, 'del');

export function findRevisionMarkups(src) {
  const masked = maskIgnored(src);
  const { start, end } = bodyBounds(masked);
  const out = [];
  const blue = /\\textcolor\s*\{\s*blue\s*\}\s*\{/g;
  for (let m; (m = blue.exec(masked));) {
    if (m.index < start || m.index >= end) continue;
    const open = m.index + m[0].length - 1;
    const close = balanced(masked, open);
    if (close < 0) continue;
    out.push({ kind: 'add', s: m.index, open, close, e: close });
  }
  const sout = /\\sout\s*\{/g;
  for (let m; (m = sout.exec(masked));) {
    if (m.index < start || m.index >= end) continue;
    const open = m.index + m[0].length - 1;
    const close = balanced(masked, open);
    if (close < 0) continue;
    out.push({ kind: 'del', s: m.index, open, close, e: close });
  }
  return out.sort((a, b) => a.s - b.s || b.e - a.e);
}

// Rebuild [from, to) resolving markups: mode 'accept' keeps additions and drops deletions,
// 'reject' drops additions and keeps deletions. Nested markups resolve the same way.
function resolveRange(src, marks, from, to, mode, counter) {
  let out = '', pos = from;
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i];
    if (m.s < pos || m.s < from) continue;
    if (m.e > to) break;
    out += src.slice(pos, m.s);
    counter.n++;
    const keep = mode === 'accept' ? m.kind === 'add' : m.kind === 'del';
    if (keep) {
      const innerMarks = marks.filter((x) => x !== m && x.s > m.open && x.e <= m.close - 1);
      out += resolveRange(src, innerMarks, m.open + 1, m.close - 1, mode, counter);
    }
    pos = m.e;
    while (i + 1 < marks.length && marks[i + 1].s < m.e) { if (marks[i + 1].s >= m.s) counter.n++; i++; }
  }
  return out + src.slice(pos, to);
}

function resolveAllRevisions(app, at, mode) {
  if (!app || !app.files || !app.files.size) return false;
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  const cur = activeCursor(app, at) || { f: (c && c.f) || app.cur || app.main, a: 0, b: 0, fromSource: false };
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const marks = findRevisionMarkups(src);
  const verb = mode === 'accept' ? 'accepted' : 'rejected';
  if (!marks.length) { toast(app, 'No revision markups (\\textcolor{blue}{...} or \\sout{...}) found in the document body.'); return false; }
  const counter = { n: 0 };
  const next = resolveRange(src, marks, 0, src.length, mode, counter);
  if (next === src) return false;
  // one replacement over the changed span keeps the edit small
  let s = 0;
  while (s < src.length && s < next.length && src[s] === next[s]) s++;
  let se = src.length, ne = next.length;
  while (se > s && ne > s && src[se - 1] === next[ne - 1]) { se--; ne--; }
  const caret = Math.min(cur.a, next.length);
  commit(app, cur, [{ s, e: se, t: next.slice(s, ne) }], caret, 'revision');
  const n = marks.length;
  toast(app, (mode === 'accept' ? 'Accepted ' : 'Rejected ') + n + ' revision markup' + (n === 1 ? '' : 's') + '.');
  return true;
}

export const acceptAllRevisions = (app, at) => resolveAllRevisions(app, at, 'accept');
export const rejectAllRevisions = (app, at) => resolveAllRevisions(app, at, 'reject');

// ---------------------------------------------------------------- 4. prose inspector

const STOP = new Set(('a about above after again against all also am an and any are as at be because been before being below ' +
  'between both but by can could did do does doing done down during each either else even ever every few for from further ' +
  'had has have having he her here hers herself him himself his how however i if in into is it its itself just may me might ' +
  'more most much must my myself no nor not now of off on once only or other others our ours ourselves out over own per ' +
  'same she should since so some such than that the their theirs them themselves then there these they this those though ' +
  'through thus to too under until up upon us very via was we were what when where whether which while who whom whose why ' +
  'will with within without would yet you your yours yourself yourselves one two et al eq figs fig table section eqref ' +
  'shall cannot whose among across').split(/\s+/));

const MATH_ENVS = ['equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*', 'eqnarray', 'eqnarray*', 'displaymath', 'math', 'flalign', 'flalign*', 'alignat', 'alignat*', 'tikzpicture', 'picture'];

// prose mask: comments, verbatim, math and command names blanked, offsets kept
export function maskProse(src) {
  const chars = [...maskIgnored(src)];
  const blank = (a, b) => { for (let i = a; i < b; i++) if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' '; };
  const m0 = chars.join('');
  const { start } = bodyBounds(m0);
  blank(0, start);
  const ed = m0.indexOf('\\end{document}', start);
  if (ed >= 0) blank(ed, m0.length);
  for (const env of MATH_ENVS) {
    const esc = env.replace('*', '\\*');
    const re = new RegExp('\\\\begin\\{' + esc + '\\}[\\s\\S]*?(?:\\\\end\\{' + esc + '\\}|$)', 'g');
    for (let m; (m = re.exec(m0));) blank(m.index, m.index + m[0].length);
  }
  let t = chars.join('');
  // display and inline math
  for (const re of [/\\\[[\s\S]*?\\\]/g, /\\\([\s\S]*?\\\)/g]) for (let m; (m = re.exec(t));) blank(m.index, m.index + m[0].length);
  t = chars.join('');
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '\\' && t[i + 1] === '$') { i++; continue; }
    if (t[i] !== '$') continue;
    const dd = t[i + 1] === '$';
    let j = i + (dd ? 2 : 1);
    while (j < t.length) {
      if (t[j] === '\\') { j += 2; continue; }
      if (t[j] === '$' && (!dd || t[j + 1] === '$')) break;
      if (!dd && t[j] === '\n' && t[j + 1] === '\n') break;
      j++;
    }
    const e = Math.min(t.length, j + (dd ? 2 : 1));
    blank(i, e);
    i = e - 1;
  }
  t = chars.join('');
  // arguments of commands whose contents are not prose (keys, files, code, preamble-like)
  t = chars.join('');
  const argRe = /\\(label|ref|eqref|cref|Cref|autoref|pageref|nameref|vref|[a-zA-Z]*cite[a-zA-Z]*|includegraphics|input|include|bibliography|bibliographystyle|usepackage|documentclass|url|href|texttt|lstinline|hyperref|graphicspath|usetikzlibrary|setlength|setcounter|addtocounter|vspace|hspace|index)\\*?(?:\\[[^\\]\\n]*\\])?\s*\{/g;
  for (let m; (m = argRe.exec(t));) {
    const open = m.index + m[0].length - 1;
    const close = balanced(t, open);
    if (close > 0) { blank(open, close); argRe.lastIndex = close; }
  }
  // command names (their braced arguments stay: they are usually prose)
  for (const m of t.matchAll(/\\[A-Za-z@]+\*?|\\[^A-Za-z\s]/g)) blank(m.index, m.index + m[0].length);
  return chars.join('');
}

const WORD = /[A-Za-z][A-Za-z'\u2019-]*/g;

export function findDuplicateWords(src) {
  const prose = maskProse(src);
  const out = [];
  const re = /\b([A-Za-z][A-Za-z'\u2019-]*)([ \t]+|\n(?![ \t]*\n))([A-Za-z][A-Za-z'\u2019-]*)\b/g;
  for (let m; (m = re.exec(prose));) {
    if (m[1].toLowerCase() !== m[3].toLowerCase()) continue;
    const secondS = m.index + m[1].length + m[2].length;
    out.push({ s: m.index, mid: m.index + m[1].length, secondS, e: secondS + m[3].length, word: m[1], second: m[3] });
    re.lastIndex = secondS + m[3].length;
  }
  return out;
}

function lineOf(src, pos) { let n = 1; for (let i = 0; i < pos; i++) if (src[i] === '\n') n++; return n; }

function snippetAt(src, s, e, max = 110) {
  let ls = lineStart(src, s);
  let a = Math.max(ls, s - 30);
  const text = src.slice(a, Math.min(src.length, Math.max(e, a + max))).replace(/\s+/g, ' ').trim();
  return (a > ls ? '…' : '') + text.slice(0, max) + (a + max < e + 20 ? '…' : '');
}

export function findLongSentences(src, limit = 40) {
  const prose = maskProse(src);
  const out = [];
  // paragraphs split on blank lines, sentences on . ! ? followed by space/end
  const paraRe = /[^\n][\s\S]*?(?=\n[ \t]*\n|$)/g;
  for (let pm; (pm = paraRe.exec(prose));) {
    const para = pm[0];
    if (/^\s*\\(begin|end|section|subsection|subsubsection|chapter|part|paragraph|item|caption|label|maketitle|title|author)\b/.test(src.slice(pm.index, pm.index + 20)) && /^\s*\\(begin|end)\{/.test(para)) {
      // keep scanning inside environments; only structural lines are skipped below
    }
    const sre = /[\s\S]*?(?:[.!?]+["'\u201d\u2019)\]]*(?=\s|$)|$)/g;
    for (let sm; (sm = sre.exec(para));) {
      if (!sm[0]) { if (sre.lastIndex >= para.length) break; sre.lastIndex++; continue; }
      const words = sm[0].match(WORD) || [];
      const nums = sm[0].match(/\b\d+(?:[.,]\d+)*\b/g) || [];
      const count = words.length + nums.length;
      if (count > limit) {
        const lead = sm[0].length - sm[0].trimStart().length;
        const s = pm.index + sm.index + lead;
        out.push({ s, e: s + sm[0].trim().length, words: count, snippet: snippetAt(src, s, s + sm[0].trim().length) });
      }
      if (sre.lastIndex >= para.length) break;
    }
  }
  return out;
}

export function topContentWords(src, top = 15) {
  const prose = maskProse(src);
  const map = new Map();
  for (const m of prose.matchAll(WORD)) {
    const w = m[0].toLowerCase().replace(/^['\u2019-]+|['\u2019-]+$/g, '');
    if (w.length < 3 || STOP.has(w)) continue;
    let r = map.get(w);
    if (!r) map.set(w, (r = { word: w, count: 0, first: m.index, spots: [] }));
    r.count++;
    r.spots.push(m.index);
  }
  return [...map.values()].filter((r) => r.count > 1).sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)).slice(0, top);
}

export function analyzeProse(src) {
  return { duplicates: findDuplicateWords(src), longs: findLongSentences(src), overused: topContentWords(src) };
}

function proseFile(app, at) {
  const cur = activeCursor(app, at);
  return cur ? cur.f : (app.cur || app.main);
}

export function openProseInspector(app, at) {
  if (!app || !app.files || !app.files.size) return false;
  const f = proseFile(app, at);
  const c = app.caretNow && app.caretNow();
  const kept = c && !c.ghost && c.f != null
    ? (c.collapsed ? { f: c.f, p: c.a } : { f: c.f, p: c.a, selA: c.a, selB: c.b })
    : null;

  const p = app.makePop(null, 'pop-prose', 'Prose Repetition & Long-Sentence Inspector');
  const W = Math.min(600, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 60, bottom: 60, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const summary = mk('div', 'prose-summary');
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);
  const list = mk('div', 'prose-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Prose findings');
  p.append(list);
  p.append(mk('div', 'prose-foot', 'Up/Down to select · Enter to jump · Esc to close'));

  let rows = [];
  let selIdx = 0;

  const jumpTo = (pos) => {
    if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    app.restoreCaret({ f, p: pos, bias: 1 }, true);
    if (app.goTo) app.goTo(f, pos);
    if (app.scrollToCaret) app.scrollToCaret();
  };

  const fixDuplicate = (d) => {
    const src = app.src(f);
    const fresh = findDuplicateWords(src).find((x) => x.s === d.s && x.word === d.word);
    if (!fresh) { render(); return; }
    app.closeGroup();
    app.commit([{ f, s: fresh.mid, e: fresh.secondS + fresh.second.length, t: '' }], null, 'prose');
    app.closeGroup();
    toast(app, 'Removed duplicate "' + fresh.second + '".');
    render();
    focusRow();
  };

  // (opening: the inspector opens at the top of its list. The first row can be below the
  // section headings, and scrolling it into view as the inspector opened, on a touch screen in
  // landscape, put the first heading "Duplicate adjacent words" above the visible list)
  let opening = true;
  const syncSel = () => {
    const els = list.querySelectorAll('.prose-row');
    els.forEach((r, idx) => {
      r.classList.toggle('on', idx === selIdx);
      r.setAttribute('aria-selected', idx === selIdx ? 'true' : 'false');
      r.tabIndex = idx === selIdx ? 0 : -1;
    });
    const cur = els[selIdx];
    if (!opening && cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  };
  const focusRow = () => {
    const els = list.querySelectorAll('.prose-row');
    const cur = els[selIdx];
    if (cur) cur.focus({ preventScroll: true });
  };

  const addRow = (section, cls, main, sub, onJump, onFix) => {
    const idx = rows.length;
    const row = mk('div', 'prose-row ' + cls);
    row.setAttribute('role', 'option');
    row.dataset.section = section;
    const jump = mk('button', 'prose-jump');
    jump.type = 'button';
    jump.tabIndex = -1;
    jump.append(mk('span', 'prose-main', main));
    if (sub) jump.append(mk('span', 'prose-sub', sub));
    jump.addEventListener('click', onJump);
    row.append(jump);
    if (onFix) {
      const fix = mk('button', 'btn ghost sm prose-fix', 'Fix');
      fix.type = 'button';
      fix.title = 'Remove the repeated word';
      fix.addEventListener('click', (e) => { e.stopPropagation(); selIdx = idx; onFix(); });
      row.append(fix);
    }
    row.addEventListener('focus', () => { selIdx = idx; syncSel(); });
    list.append(row);
    rows.push({ jump: onJump });
  };

  const heading = (text, n) => {
    const h = mk('div', 'prose-h', text + ' (' + n + ')');
    h.setAttribute('role', 'presentation');
    list.append(h);
  };

  function render() {
    const src = app.src(f) || '';
    const a = analyzeProse(src);
    rows = [];
    selIdx = 0;
    list.textContent = '';
    summary.textContent = a.duplicates.length + ' duplicate word' + (a.duplicates.length === 1 ? '' : 's') + ' · ' +
      a.longs.length + ' long sentence' + (a.longs.length === 1 ? '' : 's') + ' · ' +
      a.overused.length + ' repeated content word' + (a.overused.length === 1 ? '' : 's');

    heading('Duplicate adjacent words', a.duplicates.length);
    if (!a.duplicates.length) list.append(mk('div', 'prose-empty', 'No duplicate adjacent words.'));
    for (const d of a.duplicates) {
      addRow('dup', 'prose-dup', '"' + d.word + ' ' + d.second + '"  ·  line ' + lineOf(src, d.s), snippetAt(src, d.s, d.e), () => jumpTo(d.s), () => fixDuplicate(d));
    }
    heading('Long sentences (over 40 words)', a.longs.length);
    if (!a.longs.length) list.append(mk('div', 'prose-empty', 'No sentences over 40 words.'));
    for (const l of a.longs) {
      addRow('long', 'prose-long', l.words + ' words  ·  line ' + lineOf(src, l.s), l.snippet, () => jumpTo(l.s));
    }
    heading('Top overused content words', a.overused.length);
    if (!a.overused.length) list.append(mk('div', 'prose-empty', 'No repeated content words.'));
    for (const o of a.overused) {
      addRow('word', 'prose-word', o.word, o.count + ' occurrences  ·  first at line ' + lineOf(src, o.first), () => jumpTo(o.first));
    }
    syncSel();
  }

  p.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!rows.length) return;
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length;
      syncSel();
      focusRow();
    } else if (e.key === 'Enter') {
      if (e.target && e.target.classList && e.target.classList.contains('prose-fix')) return;
      e.preventDefault();
      if (rows[selIdx]) rows[selIdx].jump();
    } else if (e.key === 'Home' && rows.length && e.target !== undefined && !(e.target && e.target.tagName === 'INPUT')) {
      e.preventDefault(); selIdx = 0; syncSel(); focusRow();
    } else if (e.key === 'End' && rows.length && !(e.target && e.target.tagName === 'INPUT')) {
      e.preventDefault(); selIdx = rows.length - 1; syncSel(); focusRow();
    }
  });

  render();
  app.positionPop();
  requestAnimationFrame(() => { if (rows.length) focusRow(); opening = false; });
  return true;
}
