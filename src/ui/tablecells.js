// Power-user UI/UX wave 44: Table Cell & Row Precision (Tell Me only).
//   - Insert \multicolumn Header on Current Table Cell
//   - Toggle Row Highlight (\rowcolor{gray!15}) on Current Table Row
//   - Transpose Rows & Columns of Enclosing Table
// Pure source scanners & edit builders; comments and verbatim are masked for scanning, kept in output.

import { findEnclosingTabular } from './tableio.js';
import { maskIgnoredExtended } from './mathclean.js';
import { transposeTableEdit } from './tableergo.js';

function groupEnd(s, i, open = '{', close = '}') {
  if (s[i] !== open) return -1;
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === open) d++;
    else if (s[k] === close && --d === 0) return k + 1;
  }
  return -1;
}

const TABULAR_RE = /^\\begin\{(tabular\*?|tabularx)\}/;

function enclosingBody(src, caret) {
  const env = findEnclosingTabular(src, caret);
  if (!env || env.bodyStart == null) return null;
  if (caret < env.bodyStart || caret > env.bodyEnd) return null;
  void TABULAR_RE;
  return env;
}

// Physical rows of [bodyStart, bodyEnd): split at top-level \\ (with *, [..]).
function physicalRows(src, env) {
  const masked = maskIgnoredExtended(src);
  const rows = [];
  let start = env.bodyStart;
  let depth = 0;
  for (let i = env.bodyStart; i < env.bodyEnd; i++) {
    const ch = masked[i];
    if (ch === '{') depth++;
    else if (ch === '}') { if (depth > 0) depth--; }
    else if (ch === '\\' && masked[i + 1] === '\\' && depth === 0) {
      let j = i + 2;
      if (masked[j] === '*') j++;
      let k = j;
      while (k < env.bodyEnd && (masked[k] === ' ' || masked[k] === '\t')) k++;
      if (masked[k] === '[') { const n = groupEnd(masked, k, '[', ']'); if (n > 0) j = n; }
      rows.push({ s: start, e: i, sepS: i, sepE: j });
      i = j - 1;
      start = j;
    } else if (ch === '\\') {
      i++;
    }
  }
  rows.push({ s: start, e: env.bodyEnd, sepS: env.bodyEnd, sepE: env.bodyEnd });
  return rows;
}

const LEAD_RULE_RE = /\\(toprule|midrule|bottomrule|hline|hdashline|cmidrule|cline|specialrule|addlinespace|morecmidrules|rowcolor|cellcolor)(?![A-Za-z@])/y;

// The row holding the caret: { s, e, contentS, contentE } (content without leading rules/space, trailing space)
function rowAt(src, env, caret) {
  const masked = maskIgnoredExtended(src);
  const rows = physicalRows(src, env);
  let row = rows.find((r) => caret >= r.s && caret <= r.sepE);
  if (!row) row = rows[rows.length - 1];
  // content start: skip leading whitespace, rules and comments
  let i = row.s;
  for (;;) {
    while (i < row.e && /\s/.test(masked[i])) i++;
    if (masked[i] === '%') { while (i < row.e && masked[i] !== '\n') i++; continue; }
    LEAD_RULE_RE.lastIndex = i;
    const m = LEAD_RULE_RE.exec(masked);
    if (m && i + m[0].length <= row.e) {
      let k = i + m[0].length;
      // optional args and the colour argument of \rowcolor
      for (;;) {
        let q = k;
        while (q < row.e && (masked[q] === ' ' || masked[q] === '\t')) q++;
        if (masked[q] === '[' || (masked[q] === '{' && /^\\(rowcolor|cellcolor|cmidrule|cline|specialrule)/.test(m[0]))) {
          const n = groupEnd(masked, q, masked[q], masked[q] === '[' ? ']' : '}');
          if (n > 0) { k = n; continue; }
        }
        break;
      }
      if (/^\\(cmidrule|cline|specialrule|addlinespace|morecmidrules)/.test(m[0])) {
        // partial rules take (...)(...) arguments
        while (masked[k] === '(') { const n = masked.indexOf(')', k); if (n < 0) break; k = n + 1; }
      }
      i = k;
      continue;
    }
    break;
  }
  let end = row.e;
  while (end > i && /\s/.test(masked[end - 1])) end--;
  return { s: row.s, e: row.e, contentS: i, contentE: end, masked };
}

// Cells of the row content: [{ s, e }] offsets in src
function cellsOf(src, row) {
  const { masked } = row;
  const cells = [];
  let depth = 0;
  let start = row.contentS;
  for (let i = row.contentS; i < row.contentE; i++) {
    const ch = masked[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') { if (depth > 0) depth--; }
    else if (ch === '&' && depth === 0) { cells.push({ s: start, e: i }); start = i + 1; }
  }
  cells.push({ s: start, e: row.contentE });
  return cells;
}

const trimRange = (src, s, e) => {
  while (s < e && /\s/.test(src[s])) s++;
  while (e > s && /\s/.test(src[e - 1])) e--;
  return [s, e];
};

// ---- 1. \multicolumn header ---------------------------------------------------------------------

export function multicolumnHeaderEdit(src, a, b) {
  const env = enclosingBody(src, a);
  if (!env || (b > a && b > env.bodyEnd)) return { error: 'no-table' };
  const row = rowAt(src, env, a);
  if (row.contentS >= row.contentE && a < row.contentS) return { error: 'rule-line' };
  const cells = cellsOf(src, row);
  const lo = Math.min(a, b), hi = Math.max(a, b);
  let first = -1, last = -1;
  cells.forEach((c, i) => {
    const hit = hi > lo ? (c.e >= lo && c.s <= hi && !(c.s === hi && i > 0 && c.s > lo) && !(c.e === lo && c.e < hi)) : (lo >= c.s && lo <= c.e);
    if (hit) { if (first < 0) first = i; last = i; }
  });
  if (first < 0) {
    first = cells.findIndex((c) => lo <= c.e);
    if (first < 0) first = cells.length - 1;
    last = first;
  }
  const n = last - first + 1;
  const span = n > 1 ? n : 2;
  const [cs, ce] = trimRange(src, cells[first].s, cells[last].e);
  let inner = src.slice(cs, ce);
  let innerS = cs;
  // a single cell that already is a \multicolumn: select its text instead of nesting
  const already = /^\\multicolumn\s*\{[^{}]*\}\s*\{(?:[^{}]|\{[^{}]*\})*\}\s*\{/.exec(inner);
  if (n === 1 && already && already[0].length < inner.length) {
    const open = cs + already[0].length - 1;
    const close = groupEnd(maskIgnoredExtended(src), open);
    if (close === ce) {
      const [ts, te] = trimRange(src, open + 1, close - 1);
      return { already: true, sel: { a: ts, b: te } };
    }
  }
  if (n > 1) {
    // join the spanned cells' texts with a space, dropping the & separators
    const parts = [];
    for (let i = first; i <= last; i++) {
      const [ps, pe] = trimRange(src, cells[i].s, cells[i].e);
      if (pe > ps) parts.push(src.slice(ps, pe));
    }
    inner = parts.join(' ');
  }
  const t = '\\multicolumn{' + span + '}{c}{' + inner + '}';
  const selS = cs + '\\multicolumn{'.length + String(span).length + '}{c}{'.length;
  void innerS;
  return { edit: { s: cs, e: ce, t }, sel: { a: selS, b: selS + inner.length }, span, cells: n };
}

// ---- 2. Row highlight ---------------------------------------------------------------------------

export function toggleRowHighlightEdit(src, caret) {
  const env = enclosingBody(src, caret);
  if (!env) return { error: 'no-table' };
  const row = rowAt(src, env, caret);
  const masked = row.masked;
  // a \rowcolor anywhere before the cells of this row (leading), or at the row's very start
  const re = /\\rowcolor(?![A-Za-z@])/g;
  re.lastIndex = row.s;
  let m;
  while ((m = re.exec(masked)) && m.index < row.contentE) {
    let k = m.index + m[0].length;
    while (k < row.e && /\s/.test(masked[k])) k++;
    if (masked[k] === '[') { const n = groupEnd(masked, k, '[', ']'); if (n > 0) { k = n; while (k < row.e && /\s/.test(masked[k])) k++; } }
    if (masked[k] === '{') { const n = groupEnd(masked, k); if (n > 0) k = n; }
    let e = k;
    if (src[e] === ' ') e++;
    return { edits: [{ s: m.index, e, t: '' }], action: 'remove', caret: m.index };
  }
  // insert before the first cell content, after leading rules
  let at = row.contentS;
  // if the row's content is empty and it is only rules, refuse
  const lineStart = src.lastIndexOf('\n', at - 1) + 1;
  const indentOnly = /^[ \t]*$/.test(src.slice(lineStart, at));
  if (row.contentS >= row.contentE) {
    // empty row: put it at the caret line
    at = Math.max(row.s, Math.min(caret, row.e));
  }
  const text = indentOnly || row.contentS >= row.contentE ? '\\rowcolor{gray!15} ' : '\\rowcolor{gray!15} ';
  return { edits: [{ s: at, e: at, t: text }], action: 'add', caret: at + text.length, enable: true };
}

// ---- 3. Transpose -------------------------------------------------------------------------------

export function transposeRowsColsEdit(src, caret) {
  const res = transposeTableEdit(src, caret);
  if (res.error === 'no-table') return res;
  if (res.error) {
    // transposeTableEdit looks at the whole tabular; a caret in the column spec still counts.
    return res;
  }
  return res;
}
