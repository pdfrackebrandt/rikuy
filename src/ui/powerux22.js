// Power-user UI/UX wave 22: equation & align ergonomics, table column power operations, and the
// pre-submission academic checklist.
//
// 1. Toggle Equation Numbering (*) (equation <-> equation*, align <-> align*, gather, multline,
//    flalign, alignat), Toggle Line Numbering (\notag) in Align, Split Display Equation into
//    Multi-line align.
// 2. Move Table Column Left / Right, Duplicate Table Column, Delete Table Column: the column
//    specification and every row's cell, in one step.
// 3. Pre-Submission Academic Checklist: title & author, abstract, TODO markers, remaining
//    revision markups, unresolved \ref / \eqref / \cref / \cite, unbalanced \begin / \end and
//    \left / \right, unused .bib entries, each with Jump (jumpHistory recorded).
//
// Every document mutation is one app.commit between closeGroup calls: one atomic Undo step.
// Comments and verbatim (maskIgnored) are never read as structure (TODO markers in comments count).

import { maskIgnored } from './refinspector.js';
import { scanEnvironments } from '../mathdelims.js';
import { tableAt, cellAt } from '../table.js';
import { mk } from './dom.js';

const NUM_ENVS = new Set(['equation', 'align', 'gather', 'multline', 'flalign', 'alignat',
  'equation*', 'align*', 'gather*', 'multline*', 'flalign*', 'alignat*']);
const MULTILINE = new Set(['align', 'gather', 'flalign', 'alignat']);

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

const lineStart = (src, p) => src.lastIndexOf('\n', Math.max(0, p - 1)) + 1;
function lineEnd(src, p) { const i = src.indexOf('\n', p); return i < 0 ? src.length : i; }
const indentOf = (line) => (/^[ \t]*/.exec(line) || [''])[0];
const lineOf = (src, p) => src.slice(0, p).split('\n').length;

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

const isEscaped = (src, i) => { let n = 0; while (i > 0 && src[i - 1] === '\\') { n++; i--; } return n % 2 === 1; };

function envsOf(src) { return scanEnvironments(maskIgnored(src)); }

function enclosing(envs, pos, names) {
  let best = null;
  for (const env of envs) {
    if (names && !names.has(env.name)) continue;
    if (pos >= env.beginStart && pos <= env.endEnd && (!best || env.endEnd - env.beginStart < best.endEnd - best.beginStart)) best = env;
  }
  return best;
}

// ---------------------------------------------------------------- 1a. equation numbering

export function toggleEquationNumbering(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { toast(app, 'Put the caret inside an equation, align, gather, multline, flalign or alignat environment.'); return false; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const env = enclosing(envsOf(src), cur.a, NUM_ENVS);
  if (!env) { toast(app, 'Put the caret inside an equation, align, gather, multline, flalign or alignat environment.'); return false; }
  const starred = env.name.endsWith('*');
  const base = starred ? env.name.slice(0, -1) : env.name;
  const next = starred ? base : base + '*';
  const edits = [
    { s: env.nameStart, e: env.nameEnd, t: next },
    { s: env.endNameStart, e: env.endNameEnd, t: next },
  ];
  let caret = cur.a;
  // keep the caret on the same character when it sits inside one of the names
  for (const ed of edits) {
    if (caret > ed.s && caret <= ed.e) caret = ed.s + next.length;
  }
  commit(app, cur, edits, caret, 'equation');
  toast(app, starred ? 'Equation numbered (' + base + ').' : 'Equation unnumbered (' + next + ').');
  return true;
}

// ---------------------------------------------------------------- 1b. \notag on a row

// top-level row breaks \\ inside [from, to): [{ s, e }] (e after a star and an optional [len])
function rowBreaks(masked, from, to) {
  const out = [];
  let depth = 0, env = 0;
  for (let i = from; i < to; i++) {
    const c = masked[i];
    if (c === '{') { depth++; continue; }
    if (c === '}') { depth--; continue; }
    if (c !== '\\') continue;
    if (masked[i + 1] === '\\') {
      if (depth === 0 && env === 0) {
        let e = i + 2;
        if (masked[e] === '*') e++;
        let q = e;
        while (q < to && (masked[q] === ' ' || masked[q] === '\t')) q++;
        if (masked[q] === '[') { const z = balanced(masked, q, '[', ']'); if (z > 0) e = z; }
        out.push({ s: i, e });
      }
      i++;
      continue;
    }
    const m = /^\\(begin|end)\b/.exec(masked.slice(i, i + 7));
    if (m) { env += m[1] === 'begin' ? 1 : -1; }
    const nm = /^\\[A-Za-z]+/.exec(masked.slice(i, i + 40));
    i += nm ? nm[0].length - 1 : 1;
  }
  return out;
}

export function toggleAlignLineNotag(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { toast(app, 'Put the caret on a row of an align, gather, flalign or alignat environment.'); return false; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const masked = maskIgnored(src);
  const envs = scanEnvironments(masked);
  const multi = enclosing(envs, cur.a, MULTILINE);
  const star = enclosing(envs, cur.a, new Set(['align*', 'gather*', 'flalign*', 'alignat*']));
  if (star && (!multi || star.endEnd - star.beginStart < multi.endEnd - multi.beginStart)) {
    toast(app, 'Rows of ' + star.name + ' are not numbered: nothing to suppress with \\notag.');
    return false;
  }
  if (!multi) { toast(app, 'Put the caret on a row of a numbered align, gather, flalign or alignat environment.'); return false; }
  const bodyS = multi.beginEnd, bodyE = multi.endStart;
  if (cur.a < bodyS || cur.a > bodyE) { toast(app, 'Put the caret on a row of the ' + multi.name + ' environment.'); return false; }
  const breaks = rowBreaks(masked, bodyS, bodyE);
  let rowS = bodyS, brk = null;
  for (const b of breaks) {
    if (cur.a > b.s && cur.a <= b.e) { brk = b; break; }
    if (b.e <= cur.a) rowS = b.e;
    else { brk = b; break; }
  }
  const rowE = brk ? brk.s : bodyE;
  const rowText = masked.slice(rowS, rowE);
  const existing = /\\(notag|nonumber)\b\s*/.exec(rowText);
  if (existing) {
    let s = rowS + existing.index, e = rowS + existing.index + existing[0].trimEnd().length;
    const before = s > rowS && /[ \t]/.test(src[s - 1]);
    let q = e;
    while (q < rowE && /[ \t]/.test(src[q])) q++;
    if (before && q > e) e = q;            // " \notag " -> one space stays
    else if (before && q >= rowE) s--;     // " \notag" at the row's end
    else if (!before && q > e && q >= rowE) e = q;
    const caret = cur.a >= e ? cur.a - (e - s) : Math.min(cur.a, s);
    commit(app, cur, [{ s, e, t: '' }], caret, 'equation');
    toast(app, 'Line number restored on this row.');
    return true;
  }
  // insert right before \\, after the row's trailing spaces
  let ins = rowE;
  while (ins > rowS && /[ \t\n\r]/.test(src[ins - 1])) ins--;
  if (!masked.slice(rowS, rowE).trim()) { toast(app, 'This row is empty.'); return false; }
  const before = ins > rowS && !/\s/.test(src[ins - 1]) ? ' ' : '';
  commit(app, cur, [{ s: ins, e: ins, t: before + '\\notag' }], cur.a <= ins ? cur.a : cur.a + before.length + 6, 'equation');
  toast(app, 'Line number suppressed on this row (\\notag).');
  return true;
}

// ---------------------------------------------------------------- 1c. split into align

function displayAt(masked, pos) {
  const opens = [];
  for (let i = 0; i < masked.length - 1; i++) {
    if (masked[i] !== '\\') continue;
    const c = masked[i + 1];
    if (c === '[') { opens.push(i); i++; continue; }
    if (c === ']') {
      const o = opens.pop();
      if (o != null && pos >= o && pos <= i + 2) return { kind: 'bracket', s: o, bodyS: o + 2, bodyE: i, e: i + 2, starred: true };
      i++;
      continue;
    }
    if (/[A-Za-z]/.test(c)) { const m = /^\\[A-Za-z]+/.exec(masked.slice(i, i + 40)); i += m[0].length - 1; }
    else i++;
  }
  return null;
}

// depth-0 positions of operators in a math body
function depth0Ops(masked, s, e) {
  const eq = [], pm = [];
  let brace = 0, paren = 0, env = 0;
  for (let i = s; i < e; i++) {
    const c = masked[i];
    if (c === '\\') {
      const m = /^\\([A-Za-z]+|.)/.exec(masked.slice(i, i + 40));
      const nm = m ? m[1] : '';
      if (nm === 'begin') env++;
      else if (nm === 'end') env--;
      else if (nm === 'left' || nm === 'bigl' || nm === 'Bigl' || nm === 'biggl' || nm === 'Biggl') paren++;
      else if (nm === 'right' || nm === 'bigr' || nm === 'Bigr' || nm === 'biggr' || nm === 'Biggr') paren--;
      i += m ? m[0].length - 1 : 0;
      if (m && m[0].length === 2 && nm === '\\') { /* \\ */ }
      continue;
    }
    if (c === '{') { brace++; continue; }
    if (c === '}') { brace--; continue; }
    if (c === '(' || c === '[') { paren++; continue; }
    if (c === ')' || c === ']') { paren--; continue; }
    if (brace !== 0 || paren > 0 || env !== 0) continue;
    if (c === '=') {
      const prev = masked[i - 1], next = masked[i + 1];
      if (prev === '<' || prev === '>' || prev === ':' || prev === '!' || next === '=') continue;
      eq.push(i);
    } else if (c === '+' || c === '-') {
      // binary only: something that is not an operator or opener before it
      let j = i - 1;
      while (j >= s && /\s/.test(masked[j])) j--;
      if (j < s) continue;
      const prev = masked[j];
      if ('=+-<>([{,&^_'.includes(prev)) continue;
      let k = i + 1;
      while (k < e && /\s/.test(masked[k])) k++;
      if (k >= e) continue;
      pm.push(i);
    }
  }
  return { eq, pm };
}

export function splitEquationToAlign(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { toast(app, 'Put the caret inside a display equation (equation, equation* or \\[...\\]).'); return false; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const masked = maskIgnored(src);
  const envs = scanEnvironments(masked);
  let target = null;
  const env = enclosing(envs, cur.a, new Set(['equation', 'equation*', 'displaymath']));
  const br = displayAt(masked, cur.a);
  if (env && (!br || env.endEnd - env.beginStart <= br.e - br.s)) {
    target = { kind: 'env', s: env.beginStart, e: env.endEnd, bodyS: env.beginEnd, bodyE: env.endStart, starred: env.name !== 'equation', name: env.name };
  } else if (br) target = br;
  if (!target) { toast(app, 'Put the caret inside a display equation (equation, equation* or \\[...\\]).'); return false; }
  const body = src.slice(target.bodyS, target.bodyE);
  const mbody = masked.slice(target.bodyS, target.bodyE);
  if (rowBreaks(masked, target.bodyS, target.bodyE).length) { toast(app, 'This equation already has several lines (\\\\).'); return false; }
  // labels move to the end of the last line
  const labels = [];
  let stripped = '', sm = '';
  let pos = 0;
  for (const m of mbody.matchAll(/\\label\s*\{[^{}]*\}/g)) {
    labels.push(body.slice(m.index, m.index + m[0].length));
    stripped += body.slice(pos, m.index);
    sm += mbody.slice(pos, m.index);
    pos = m.index + m[0].length;
  }
  stripped += body.slice(pos);
  sm += mbody.slice(pos);
  const ops = depth0Ops(sm, 0, sm.length);
  let cuts, marker;
  if (ops.eq.length >= 2) { cuts = ops.eq.slice(1); marker = '='; }
  else if (ops.pm.length >= 1 && (ops.eq.length === 1 || ops.pm.length >= 2)) { cuts = ops.pm; marker = 'pm'; }
  else { toast(app, 'Nothing to split: the equation needs several = signs, or + / − terms.'); return false; }
  const pieces = [];
  let p0 = 0;
  for (const c of cuts) { pieces.push(stripped.slice(p0, c).trim()); p0 = c; }
  pieces.push(stripped.slice(p0).trim());
  if (pieces.some((x) => !x)) { toast(app, 'Nothing to split: an empty part would be left.'); return false; }
  const lines = pieces.map((piece, i) => {
    if (i === 0) {
      if (marker === '=') {
        const k = depth0Ops(sm, 0, sm.length).eq[0];
        // first piece: put & before its =
        const kk = piece.indexOf('=');
        return kk >= 0 && k >= 0 ? piece.slice(0, kk).trimEnd() + ' &= ' + piece.slice(kk + 1).trimStart() : piece;
      }
      const k = ops.eq.length === 1 ? piece.indexOf('=') : -1;
      return k >= 0 ? piece.slice(0, k).trimEnd() + ' &= ' + piece.slice(k + 1).trimStart() : piece + ' &';
    }
    if (marker === '=') return '&' + piece.replace(/^=\s*/, '= ');
    return '&' + piece[0] + ' ' + piece.slice(1).trimStart();
  });
  if (labels.length) lines[lines.length - 1] += ' ' + labels.join(' ');
  const ls = lineStart(src, target.s);
  const block = /^[ \t]*$/.test(src.slice(ls, target.s)) && /^[ \t\r]*$/.test(src.slice(target.e, lineEnd(src, target.e)));
  const ind = indentOf(src.slice(ls, lineEnd(src, ls)));
  const name = target.starred ? 'align*' : 'align';
  const nl = '\n';
  const text = '\\begin{' + name + '}' + nl + lines.map((l) => ind + '  ' + l).join(' \\\\' + nl) + nl + ind + '\\end{' + name + '}';
  let s = target.s, e = target.e;
  commit(app, cur, [{ s, e, t: text }], s + ('\\begin{' + name + '}').length + 1 + ind.length + 2, 'equation');
  toast(app, 'Split into ' + lines.length + ' lines of ' + name + (labels.length ? ' (label kept)' : '') + '.');
  return true;
}

// ---------------------------------------------------------------- 2. table columns

function tableContext(app, at) {
  const act = typeof document !== 'undefined' ? document.activeElement : null;
  const inSource = !!(act && act.closest && act.closest('#srcpane') && app.cm);
  if (!inSource) {
    const ctx = at || (app.ribbonAt && app.ribbonAt());
    if (ctx && ctx.c && !ctx.c.ghost) {
      try {
        const h = app.tableHere(ctx);
        if (h && h.T) return { f: h.f, T: h.T, col: h.cell ? h.cell.col : h.k, pos: ctx.c.a, cur: { f: h.f, a: ctx.c.a, b: ctx.c.b, fromSource: false } };
      } catch { /* fall through */ }
    }
  }
  const cur = activeCursor(app, at);
  if (!cur) return null;
  const src = app.src(cur.f);
  if (typeof src !== 'string') return null;
  const T = tableAt(src, cur.a);
  if (!T) return null;
  const A = cellAt(T, cur.a);
  const col = A && A.cell ? A.cell.col : 0;
  return { f: cur.f, T, col, pos: cur.a, cur };
}

// the specification's pieces [lead, col0, sep, col1, ..., last]; stars are written out
function specPiecesOf(src, T) {
  const sp = T.spec;
  if (!sp || !sp.cols.length) return null;
  if (sp.stars && sp.stars.length) return null;
  const cols = sp.cols;
  const pieces = [src.slice(sp.s, cols[0].s)];
  cols.forEach((c, k) => { pieces.push(src.slice(c.s, c.e)); pieces.push(src.slice(c.e, k + 1 < cols.length ? cols[k + 1].s : sp.e)); });
  return pieces;
}

function specReplace(src, T, pieces) {
  const t = pieces.join('');
  if (t === src.slice(T.specS, T.specE)) return null;
  return { s: T.specS, e: T.specE, t };
}

const merged = (cell) => cell.span > 1;

// the words of a cell with the spaces that belong to it, without the whitespace that leads the
// row's first cell (a newline and indent after \hline stay where they are)
function contentOf(src, c) {
  let s = c.cs, e = c.ce;
  if (c.empty) { s = e = Math.min(c.e, Math.max(c.s, c.cs)); }
  return [s, Math.max(s, e)];
}

function columnOp(app, at, op) {
  const h = tableContext(app, at);
  if (!h) { toast(app, 'Put the caret inside a table cell first.'); return false; }
  const src = app.src(h.f);
  const T = h.T, col = h.col, n = T.ncols;
  const rows = T.rows.filter((r) => r.kind === 'row');
  const pieces = specPiecesOf(src, T);
  if (!pieces) { toast(app, T.spec && T.spec.stars && T.spec.stars.length ? 'This table uses *{n}{...} in its column specification, which these column operations do not rewrite.' : 'This table has no column specification to edit.'); return false; }
  if (T.spec.cols.length !== n) { toast(app, 'The column specification does not match the rows of this table.'); return false; }
  const covers = (c, k) => c.col <= k && k < c.col + c.span;
  const edits = [];
  const name = (k) => 'column ' + (k + 1);

  if (op === 'left' || op === 'right') {
    const k = col + (op === 'left' ? -1 : 1);
    if (k < 0) { toast(app, 'Column 1 is already the first column.'); return false; }
    if (k >= n) { toast(app, 'Column ' + n + ' is already the last column.'); return false; }
    for (const row of rows) for (const c of row.cells) {
      if (merged(c) && (covers(c, col) || covers(c, k))) { toast(app, 'Cannot move ' + name(col) + ': a \\multicolumn cell spans it or its neighbour.'); return false; }
    }
    const tmp = pieces[2 * col + 1]; pieces[2 * col + 1] = pieces[2 * k + 1]; pieces[2 * k + 1] = tmp;
    const se = specReplace(src, T, pieces); if (se) edits.push(se);
    for (const row of rows) {
      const A = row.cells.find((c) => c.col === col), B = row.cells.find((c) => c.col === k);
      if (!A || !B) continue;
      const [as, ae] = contentOf(src, A), [bs, be] = contentOf(src, B);
      const ta = src.slice(as, ae), tb = src.slice(bs, be);
      if (ta === tb) continue;
      edits.push({ s: as, e: ae, t: tb }, { s: bs, e: be, t: ta });
    }
  } else if (op === 'dup') {
    for (const row of rows) for (const c of row.cells) {
      if (merged(c) && covers(c, col)) { toast(app, 'Cannot duplicate ' + name(col) + ': a \\multicolumn cell spans it.'); return false; }
    }
    const copy = pieces[2 * col + 1];
    const sep = pieces[2 * col + 2] || pieces[2 * col] || '';
    pieces.splice(2 * col + 2, 0, sep, copy);
    const se = specReplace(src, T, pieces); if (se) edits.push(se);
    for (const row of rows) {
      const A = row.cells.find((c) => c.col === col);
      if (!A) {
        if (row.cells.length && row.width === col) { const c = row.cells[row.cells.length - 1]; edits.push({ s: c.e, e: c.e, t: ' &' }); }
        continue;
      }
      const [cs0, ce0] = contentOf(src, A);
      const raw = src.slice(cs0, ce0);
      const isLast = A === row.cells[row.cells.length - 1];
      edits.push({ s: ce0, e: ce0, t: ' & ' + raw });
    }
  } else if (op === 'del') {
    if (n <= 1) { toast(app, 'Cannot delete the only column of the table.'); return false; }
    for (const row of rows) for (const c of row.cells) {
      if (merged(c) && covers(c, col)) { toast(app, 'Cannot delete ' + name(col) + ': a \\multicolumn cell spans it.'); return false; }
    }
    if (col > 0) pieces.splice(2 * col, 2);
    else pieces.splice(1, 2);
    const se = specReplace(src, T, pieces); if (se) edits.push(se);
    for (const row of rows) {
      const idx = row.cells.findIndex((c) => c.col === col);
      if (idx < 0) continue;
      const A = row.cells[idx];
      if (idx + 1 < row.cells.length) {
        if (idx === 0) { const [ns] = contentOf(src, row.cells[1]); edits.push({ s: contentOf(src, A)[0], e: ns, t: '' }); }
        else edits.push({ s: A.s, e: row.cells[idx + 1].s, t: '' });
      } else if (idx > 0) edits.push({ s: A.s - 1, e: A.e, t: '' });
    }
  }
  if (!edits.length) { toast(app, 'Nothing changed.'); return false; }
  // caret follows the column
  let caret = h.pos;
  if (op === 'left' || op === 'right') {
    const row = rows.find((r) => r.cells.some((c) => h.pos >= c.s && h.pos <= c.e));
    if (row) {
      const A = row.cells.find((c) => c.col === col), B = row.cells.find((c) => c.col === col + (op === 'left' ? -1 : 1));
      if (A && B && h.pos >= A.s && h.pos <= A.e) {
        const off = Math.min(h.pos - A.s, src.slice(A.s, A.e).length);
        // compute new position of B's slot
        const sorted = [...edits].sort((x, y) => x.s - y.s);
        let target = B.s + Math.min(off, src.slice(B.s, B.e).length);
        let shift = 0;
        for (const x of sorted) if (x.e <= B.s && x.s < B.s) shift += x.t.length - (x.e - x.s);
        caret = target + shift;
      }
    }
  }
  commit(app, h.cur, edits.map((e) => ({ ...e, f: h.f })), caret, 'table');
  const msg = { left: 'Moved ' + name(col) + ' left.', right: 'Moved ' + name(col) + ' right.', dup: 'Duplicated ' + name(col) + '.', del: 'Deleted ' + name(col) + '.' }[op];
  toast(app, msg);
  return true;
}

export const moveTableColumnLeft = (app, at) => columnOp(app, at, 'left');
export const moveTableColumnRight = (app, at) => columnOp(app, at, 'right');
export const duplicateTableColumn = (app, at) => columnOp(app, at, 'dup');
export const deleteTableColumn = (app, at) => columnOp(app, at, 'del');


// ---------------------------------------------------------------- 3. pre-submission checklist

const CITE_RE = /\\(cite|citep|citet|citealt|citealp|citeauthor|citeyear|citeyearpar|autocite|autocites|textcite|textcites|parencite|parencites|footcite|footcites|fullcite|nocite|supercite|smartcite|cites|Cite|Citep|Citet|Autocite|Textcite|Parencite)\*?\s*(?:\[[^\]\n]*\]\s*)*(?:\{([^{}]*)\}\s*)+/g;
const REF_RE = /\\(ref|eqref|cref|Cref|autoref|pageref|vref|Vref|cpageref|labelcref|nameref|Ref)\*?\s*\{([^{}]*)\}/g;

function texFiles(app) {
  const all = [...app.files.keys()].filter((f) => /\.(tex|sty|cls|ltx)$/i.test(f));
  const main = app.main;
  return [main, ...all.filter((f) => f !== main).sort()].filter((f) => f && app.files.has(f));
}

function bibEntries(text) {
  const out = [];
  const re = /@([A-Za-z]+)\s*([{(])/g;
  for (let m; (m = re.exec(text));) {
    const type = m[1].toLowerCase();
    if (type === 'comment' || type === 'preamble' || type === 'string') continue;
    const rest = text.slice(m.index + m[0].length, m.index + m[0].length + 400);
    const k = /^\s*([^,\s{}]+)\s*,/.exec(rest);
    if (k) out.push({ key: k[1], s: m.index });
  }
  return out;
}

function groupText(src, nameEnd) {
  // nameEnd: index right after command name; returns braced argument text or null
  let j = nameEnd;
  while (j < src.length && /[ \t]/.test(src[j])) j++;
  if (src[j] === '[') { const z = balanced(src, j, '[', ']'); if (z < 0) return null; j = z; while (j < src.length && /\s/.test(src[j])) j++; }
  if (src[j] !== '{') return null;
  const e = balanced(src, j);
  return e < 0 ? null : src.slice(j + 1, e - 1);
}

function findCmd(masked, name) {
  const re = new RegExp('\\\\' + name + '(?![A-Za-z])', 'g');
  const out = [];
  for (let m; (m = re.exec(masked));) out.push(m.index + m[0].length);
  return out;
}

export function runChecklist(app) {
  const files = texFiles(app);
  const docs = files.map((f) => { const src = app.src(f) || ''; return { f, src, masked: maskIgnored(src), noComments: maskCommentsOnly(src) }; });
  const checks = [];
  const item = (id, title, status, detail, spots = []) => checks.push({ id, title, status, detail, spots });

  // title & author
  const meta = {};
  for (const d of docs) for (const nm of ['title', 'author']) {
    for (const end of findCmd(d.masked, nm)) {
      const t = groupText(d.src, end);
      if (t != null && (meta[nm] == null || !meta[nm].text)) meta[nm] = { text: t.replace(/\\\\|\\and\b/g, ' ').trim(), f: d.f, s: end };
    }
  }
  {
    const missing = ['title', 'author'].filter((n) => !meta[n] || !meta[n].text);
    const spot = missing.length && meta[missing[0]] ? [{ f: meta[missing[0]].f, s: meta[missing[0]].s }] : [];
    item('meta', 'Title & Author', missing.length ? 'warn' : 'pass',
      missing.length ? 'Missing or empty: ' + missing.map((n) => '\\' + n + '{...}').join(', ') : '\\title and \\author present', spot);
  }
  // abstract
  {
    let found = null;
    for (const d of docs) {
      const m = /\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/.exec(d.masked);
      if (m) { found = { text: m[1].trim(), f: d.f, s: m.index }; break; }
      const k = /\\abstract\s*\{/.exec(d.masked);
      if (k) { const t = groupText(d.src, k.index + '\\abstract'.length); found = { text: (t || '').trim(), f: d.f, s: k.index }; break; }
    }
    item('abstract', 'Abstract', found && found.text ? 'pass' : 'warn', !found ? 'No abstract found' : found.text ? 'Abstract present' : 'Abstract is empty', found && !found.text ? [{ f: found.f, s: found.s }] : []);
  }
  // TODO markers (comments count; verbatim does not)
  {
    const spots = [];
    for (const d of docs) {
      const re = /\b(TODO|FIXME|XXX)\b|\\todo(?![A-Za-z])/g;
      for (let m; (m = re.exec(d.noComments));) spots.push({ f: d.f, s: m.index, label: m[1] || '\\todo' });
    }
    item('todo', 'TODO / FIXME Markers', spots.length ? 'warn' : 'pass', spots.length ? spots.length + ' marker' + (spots.length === 1 ? '' : 's') : 'No TODO, FIXME, XXX or \\todo', spots);
  }
  // revision markups
  {
    const spots = [];
    for (const d of docs) {
      const re = /\\textcolor\s*\{blue\}\s*\{|\\sout\s*\{/g;
      for (let m; (m = re.exec(d.masked));) spots.push({ f: d.f, s: m.index, label: m[0].startsWith('\\sout') ? '\\sout' : '\\textcolor{blue}' });
    }
    item('rev', 'Remaining Revision Markups', spots.length ? 'warn' : 'pass', spots.length ? spots.length + ' markup' + (spots.length === 1 ? '' : 's') + ' left' : 'No \\textcolor{blue} or \\sout left', spots);
  }
  // refs and cites
  const labels = new Set();
  for (const d of docs) for (const m of d.masked.matchAll(/\\label\s*\{([^{}]*)\}/g)) labels.add(m[1].trim());
  const bibs = [...app.files.keys()].filter((f) => /\.bib$/i.test(f)).sort();
  const bibKeys = new Map();
  for (const b of bibs) for (const e of bibEntries(app.src(b) || '')) if (!bibKeys.has(e.key)) bibKeys.set(e.key, { f: b, s: e.s });
  const cited = new Set();
  let nociteAll = false;
  const cites = [];
  for (const d of docs) {
    for (const m of d.masked.matchAll(CITE_RE)) {
      const groups = [...m[0].matchAll(/\{([^{}]*)\}/g)];
      for (const g of groups) for (const key of g[1].split(',').map((x) => x.trim()).filter(Boolean)) {
        if (key === '*') { nociteAll = true; continue; }
        cited.add(key);
        cites.push({ f: d.f, s: m.index, key });
      }
    }
    // inline bibliographies
    for (const m of d.masked.matchAll(/\\bibitem\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/g)) bibKeys.set(m[1].trim(), { f: d.f, s: m.index, inline: true });
  }
  {
    const spots = [];
    for (const d of docs) for (const m of d.masked.matchAll(REF_RE)) {
      for (const key of m[2].split(',').map((x) => x.trim()).filter(Boolean)) if (!labels.has(key)) spots.push({ f: d.f, s: m.index, label: '\\' + m[1] + '{' + key + '}' });
    }
    if (bibs.length || [...bibKeys.values()].some((v) => v.inline)) {
      for (const c of cites) if (!bibKeys.has(c.key)) spots.push({ f: c.f, s: c.s, label: 'cite ' + c.key });
    }
    // thebibliography counts as a bibliography
    spots.sort((a, b) => (a.f === b.f ? a.s - b.s : 0));
    item('refs', 'Unresolved \\ref / \\eqref / \\cite', spots.length ? 'warn' : 'pass',
      spots.length ? spots.length + ' unresolved: ' + spots.slice(0, 4).map((x) => x.label).join(', ') + (spots.length > 4 ? ', …' : '') : 'Every reference and citation resolves', spots);
  }
  // unbalanced environments and \left / \right
  {
    const spots = [];
    for (const d of docs) {
      const m = d.masked;
      const stack = [];
      const re = /\\(begin|end)\s*\{([^{}]*)\}|\\(left|right)(?![A-Za-z])/g;
      const lr = [];
      for (let x; (x = re.exec(m));) {
        if (x[1]) {
          const name = x[2].trim();
          if (x[1] === 'begin') stack.push({ name, s: x.index });
          else {
            const top = stack[stack.length - 1];
            if (top && top.name === name) stack.pop();
            else {
              const k = stack.map((y) => y.name).lastIndexOf(name);
              if (k >= 0) { for (let q = stack.length - 1; q > k; q--) spots.push({ f: d.f, s: stack[q].s, label: '\\begin{' + stack[q].name + '} not closed' }); stack.length = k; }
              else spots.push({ f: d.f, s: x.index, label: '\\end{' + name + '} without \\begin' });
            }
          }
        } else if (x[3] === 'left') lr.push(x.index);
        else if (!lr.length) spots.push({ f: d.f, s: x.index, label: '\\right without \\left' });
        else lr.pop();
      }
      for (const y of stack) spots.push({ f: d.f, s: y.s, label: '\\begin{' + y.name + '} not closed' });
      for (const p of lr) spots.push({ f: d.f, s: p, label: '\\left without \\right' });
    }
    spots.sort((a, b) => (a.f === b.f ? a.s - b.s : 0));
    item('balance', 'Unbalanced \\left / \\right or Environments', spots.length ? 'warn' : 'pass',
      spots.length ? spots.length + ' problem' + (spots.length === 1 ? '' : 's') + ': ' + spots.slice(0, 3).map((x) => x.label).join(', ') + (spots.length > 3 ? ', …' : '') : 'All environments and \\left / \\right balanced', spots);
  }
  // unused bib
  if (bibs.length) {
    const unused = [...bibKeys.entries()].filter(([k, v]) => !v.inline && !cited.has(k) && !nociteAll);
    item('bib', 'Unused .bib Entries', unused.length ? 'warn' : 'pass',
      unused.length ? unused.length + ' of ' + bibKeys.size + ' uncited: ' + unused.slice(0, 4).map(([k]) => k).join(', ') + (unused.length > 4 ? ', …' : '') : 'All ' + bibKeys.size + ' entries cited',
      unused.map(([k, v]) => ({ f: v.f, s: v.s, label: k })));
  } else {
    item('bib', 'Unused .bib Entries', 'pass', 'No .bib file in the project', []);
  }
  return checks;
}

// verbatim blanked, comments kept (TODO markers live in comments)
// blank verbatim environments and \verb only, keeping comments
function maskCommentsOnly(src) {
  const chars = [...src];
  const blank = (from, to) => { for (let i = from; i < to; i++) if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' '; };
  for (const env of ['verbatim', 'verbatim*', 'lstlisting', 'minted', 'comment']) {
    const esc = env.replace('*', '\\*');
    const re = new RegExp('\\\\begin\\{' + esc + '\\}[\\s\\S]*?(?:\\\\end\\{' + esc + '\\}|$)', 'g');
    for (let m; (m = re.exec(src));) blank(m.index, m.index + m[0].length);
  }
  const verbRe = /\\verb\*?([^A-Za-z\s\n])/g;
  for (let m; (m = verbRe.exec(src));) {
    const end = src.indexOf(m[1], m.index + m[0].length);
    const nl = src.indexOf('\n', m.index + m[0].length);
    if (end > 0 && (nl < 0 || end < nl)) { blank(m.index, end + 1); verbRe.lastIndex = end + 1; }
  }
  return chars.join('');
}

export function openPresubmissionChecklist(app, at) {
  if (!app || !app.files || !app.files.size) return false;
  const c = app.caretNow && app.caretNow();
  const kept = c && !c.ghost && c.f != null ? (c.collapsed ? { f: c.f, p: c.a } : { f: c.f, p: c.a, selA: c.a, selB: c.b }) : null;
  const p = app.makePop(null, 'pop-checklist', 'Pre-Submission Academic Checklist');
  if (!p) return false;
  const W = Math.min(640, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const summary = mk('div', 'chk-summary');
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);
  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Checklist');
  p.append(list);
  p.append(mk('div', 'chk-foot', 'Up/Down to select · Enter to jump to the next finding · Esc to close'));

  let checks = [];
  let rows = [];
  let selIdx = 0;
  const cursor = new Map();

  const jumpTo = (spot) => {
    if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    if (/\.(bib|sty|cls)$/i.test(spot.f) && app.reveal) {
      app.reveal(spot.f, spot.s, true);
    } else {
      if (app.goTo) app.goTo(spot.f, spot.s);
      app.restoreCaret({ f: spot.f, p: spot.s, bias: 1 }, true);
      if (app.root && app.root.focus) app.root.focus({ preventScroll: true });
    }
    if (app.scrollToCaret) app.scrollToCaret();
    if (app.root && app.root.focus) app.root.focus({ preventScroll: true });
  };

  const render = () => {
    checks = runChecklist(app);
    list.replaceChildren();
    rows = [];
    const warns = checks.filter((x) => x.status === 'warn').length;
    summary.textContent = warns ? warns + ' of ' + checks.length + ' checks need attention' : 'All ' + checks.length + ' checks pass';
    summary.dataset.warns = String(warns);
    for (const ck of checks) {
      const row = mk('div', 'chk-row');
      row.setAttribute('role', 'option');
      row.dataset.check = ck.id;
      row.dataset.status = ck.status;
      row.tabIndex = -1;
      const badge = mk('span', 'chk-badge chk-' + ck.status, ck.status === 'pass' ? 'PASS' : 'WARN');
      const main = mk('div', 'chk-main');
      main.append(mk('div', 'chk-title', ck.title), mk('div', 'chk-detail', ck.detail));
      row.append(badge, main);
      const jump = () => {
        if (!ck.spots.length) { toast(app, ck.title + ': nothing to jump to.'); return; }
        const k = cursor.get(ck.id) || 0;
        cursor.set(ck.id, (k + 1) % ck.spots.length);
        jumpTo(ck.spots[k % ck.spots.length]);
      };
      if (ck.spots.length) {
        const btn = mk('button', 'chk-jump', ck.spots.length > 1 ? 'Jump (' + ck.spots.length + ')' : 'Jump');
        btn.type = 'button';
        btn.tabIndex = -1;
        btn.addEventListener('click', (e) => { e.stopPropagation(); jump(); });
        row.append(btn);
      }
      row.addEventListener('click', () => { selIdx = rows.findIndex((r) => r.ck === ck); syncSel(); if (ck.spots.length) jump(); });
      list.append(row);
      rows.push({ el: row, ck, jump });
    }
    if (selIdx >= rows.length) selIdx = Math.max(0, rows.length - 1);
    syncSel();
  };
  const syncSel = () => rows.forEach((r, i) => {
    r.el.classList.toggle('on', i === selIdx);
    r.el.setAttribute('aria-selected', i === selIdx ? 'true' : 'false');
    r.el.tabIndex = i === selIdx ? 0 : -1;
  });

  p.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length;
      syncSel();
      rows[selIdx].el.focus({ preventScroll: true });
      rows[selIdx].el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (rows[selIdx]) rows[selIdx].jump();
    } else if (e.key === 'Home') { e.preventDefault(); selIdx = 0; syncSel(); rows[0].el.focus({ preventScroll: true }); }
    else if (e.key === 'End') { e.preventDefault(); selIdx = rows.length - 1; syncSel(); rows[selIdx].el.focus({ preventScroll: true }); }
  });
  render();
  app.positionPop();
  requestAnimationFrame(() => { if (rows.length) rows[selIdx].el.focus({ preventScroll: true }); });
  return true;
}

