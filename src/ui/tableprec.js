// Power-user UI/UX wave 32: Advanced Table & Column Precision (Tell Me only).
//   - Insert Numeric Total Row in Enclosing Table
//   - Convert Numeric Table Columns to siunitx S Columns
//   - Toggle \resizebox{\linewidth}{!}{...} Around Enclosing Table
// Pure source scanners & edit builders; comments (%...) are masked for scanning but kept in output.

import { findEnclosingTabular } from './tableio.js';
import { maskIgnoredExtended } from './mathclean.js';

const isWs = (c) => c === ' ' || c === '\t' || c === '\n' || c === '\r';
const eolOf = (src) => (src.includes('\r\n') ? '\r\n' : '\n');

function groupEnd(s, i, open, close) {
  if (s[i] !== open) return -1;
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === open) d++;
    else if (s[k] === close && --d === 0) return k + 1;
  }
  return -1;
}

// Column spec range of a tabular environment: { s, e, spec } (inside the braces)
function specRange(src, env) {
  const masked = maskIgnoredExtended(src);
  let i = env.start + (/^\\begin\{(tabular\*?|tabularx)\}/.exec(src.slice(env.start)) || [''])[0].length;
  const ws = () => { while (i < env.bodyStart && isWs(masked[i])) i++; };
  ws();
  if (env.name !== 'tabular') {
    if (masked[i] === '{') { const n = groupEnd(masked, i, '{', '}'); if (n > 0) i = n; }
    ws();
  }
  if (masked[i] === '[') { const n = groupEnd(masked, i, '[', ']'); if (n > 0) i = n; }
  ws();
  if (masked[i] === '{') {
    const n = groupEnd(masked, i, '{', '}');
    if (n > 0) return { s: i + 1, e: n - 1, spec: src.slice(i + 1, n - 1) };
  }
  return null;
}

// Split a column spec into columns: [{ s, e, tok, letter }] with absolute offsets, plus the
// spec text. Decorations (| @{} !{} >{} <{}) stay attached to neighbours and are never columns.
function specColumns(src, sr) {
  const spec = sr.spec;
  const cols = [];
  let i = 0;
  const rg = (k, o, c) => { const n = groupEnd(spec, k, o, c); return n > 0 ? n : spec.length; };
  while (i < spec.length) {
    const ch = spec[i];
    if (isWs(ch) || ch === '|') { i++; continue; }
    if (ch === '@' || ch === '!' || ch === '>' || ch === '<') {
      let k = i + 1;
      while (k < spec.length && isWs(spec[k])) k++;
      i = spec[k] === '{' ? rg(k, '{', '}') : k + 1;
      continue;
    }
    if (ch === '*') {
      let k = i + 1;
      while (k < spec.length && isWs(spec[k])) k++;
      i = spec[k] === '{' ? rg(k, '{', '}') : k + 1;
      while (i < spec.length && isWs(spec[i])) i++;
      if (spec[i] === '{') i = rg(i, '{', '}');
      cols.push({ repeat: true });
      continue;
    }
    if ('lcrpmbXSs'.includes(ch)) {
      const s = i;
      let k = i + 1;
      if ('pmbS'.includes(ch) || ch === 'X') {
        while (k < spec.length && isWs(spec[k])) k++;
        if (spec[k] === '[') { const n = rg(k, '[', ']'); k = n; while (k < spec.length && isWs(spec[k])) k++; }
        if ('pmb'.includes(ch) && spec[k] === '{') k = rg(k, '{', '}');
      }
      cols.push({ s: sr.s + s, e: sr.s + k, letter: ch, tok: spec.slice(s, k) });
      i = k;
      continue;
    }
    i++;
  }
  return cols;
}

const RULE_RE = /\\(toprule|midrule|bottomrule|hline|hdashline)(?![A-Za-z@])(?:\s*\[[^\]]*\])?/y;
const PARTIAL_RE = /\\(cmidrule|cline|specialrule|addlinespace|morecmidrules|rowcolor|arrayrulecolor)(?![A-Za-z@])/y;

// Rows of the table body. Each row: { cells: [{ s, e, text }], lead: [{kind, s, e}], trail: [...], indent }
function parseRows(src, env) {
  const masked = maskIgnoredExtended(src);
  const bodyS = env.bodyStart, bodyE = env.bodyEnd;
  // physical pieces separated by top-level \\
  const pieces = [];
  let start = bodyS, depth = 0;
  for (let i = bodyS; i < bodyE; i++) {
    const ch = masked[i];
    if (ch === '\\' && masked[i + 1] === '\\' && depth === 0) {
      let j = i + 2;
      if (masked[j] === '*') j++;
      let k = j;
      while (k < bodyE && (masked[k] === ' ' || masked[k] === '\t')) k++;
      if (masked[k] === '[') { const n = groupEnd(masked, k, '[', ']'); if (n > 0) j = n; }
      pieces.push({ s: start, e: i, sepS: i, sepE: j });
      i = j - 1;
      start = j;
    } else if (ch === '{') depth++;
    else if (ch === '}') { if (depth > 0) depth--; }
    else if (ch === '\\') i++;
  }
  pieces.push({ s: start, e: bodyE, sepS: -1, sepE: -1 });

  const rows = [];
  let pending = [];
  const skipSpace = (k, lim) => {
    for (;;) {
      while (k < lim && isWs(masked[k])) k++;
      if (masked[k] === '%') { while (k < lim && masked[k] !== '\n') k++; continue; }
      return k;
    }
  };
  for (const p of pieces) {
    let i = skipSpace(p.s, p.e);
    const lead = [];
    for (;;) {
      RULE_RE.lastIndex = i;
      const m = i < p.e ? RULE_RE.exec(masked) : null;
      if (m && i + m[0].length <= p.e) { lead.push({ kind: m[1], s: i, e: i + m[0].length }); i = skipSpace(i + m[0].length, p.e); continue; }
      PARTIAL_RE.lastIndex = i;
      if (i < p.e && PARTIAL_RE.exec(masked)) {
        // skip to end of line (its arguments included)
        lead.push({ kind: 'partial', s: i, e: i });
        const n = masked.indexOf('\n', i);
        i = n < 0 || n >= p.e ? p.e : skipSpace(n, p.e);
        continue;
      }
      break;
    }
    // trailing rules: from the end backwards
    const trail = [];
    let end = p.e;
    for (;;) {
      let k = end;
      while (k > i && isWs(masked[k - 1])) k--;
      let found = null;
      const re = /\\(toprule|midrule|bottomrule|hline|hdashline)(?![A-Za-z@])(?:\s*\[[^\]]*\])?/g;
      const seg = masked.slice(i, k);
      for (let m; (m = re.exec(seg));) if (i + m.index + m[0].length === k) found = { kind: m[1], s: i + m.index, e: k };
      if (found) { trail.unshift(found); end = found.s; continue; }
      break;
    }
    const contentS = i, contentE = end;
    const hasContent = !!masked.slice(contentS, contentE).trim();
    if (hasContent) {
      const cells = [];
      let d = 0, cs = contentS;
      for (let k = contentS; k < contentE; k++) {
        const ch = masked[k];
        if (ch === '\\') { k++; continue; }
        if (ch === '{') d++;
        else if (ch === '}') { if (d > 0) d--; }
        else if (ch === '&' && d === 0) { cells.push({ s: cs, e: k }); cs = k + 1; }
      }
      cells.push({ s: cs, e: contentE });
      for (const c of cells) { c.text = src.slice(c.s, c.e); c.masked = masked.slice(c.s, c.e); }
      const ls = src.lastIndexOf('\n', contentS - 1) + 1;
      const indent = /^[ \t]*$/.test(src.slice(ls, contentS)) ? src.slice(ls, contentS) : '';
      rows.push({ cells, lead: [...pending, ...lead], trail: [...trail], sepE: p.sepE, sepS: p.sepS, contentS, contentE, indent, spans: /\\(multicolumn|multirow)(?![A-Za-z@])/.test(masked.slice(contentS, contentE)) });
      pending = [];
    } else {
      pending.push(...lead, ...trail);
    }
  }
  return { rows, tail: pending };
}

// A cell's numeric value, or null. Strips $, commas (thousands), %, \textbf{...} and friends,
// \num{...}, \num[opts]{...}, and \(...\).
export function numericValue(text) {
  let t = String(text || '').replace(/(^|[^\\])%.*/g, '$1').trim();
  for (let n = 0; n < 6; n++) {
    const before = t;
    t = t.replace(/^\\(textbf|textit|textrm|textsf|emph|mathbf|mathrm|text|mbox|num|sisetup)\s*(?:\[[^\]]*\])?\s*\{([\s\S]*)\}$/, (m, cmd, inner) => {
      // only when the group closes at the very end
      const open = m.indexOf('{');
      let d = 0;
      for (let k = open; k < m.length; k++) {
        if (m[k] === '{') d++;
        else if (m[k] === '}' && --d === 0) return k === m.length - 1 ? inner : m;
      }
      return m;
    });
    t = t.replace(/^\$(.*)\$$/s, '$1').replace(/^\\\((.*)\\\)$/s, '$1').trim();
    if (t === before) break;
  }
  t = t.replace(/\\[,;:! ]/g, '').replace(/\{,\}/g, '').replace(/,/g, '').replace(/\\%/g, '').replace(/%/g, '').replace(/\\ /g, '').replace(/\s+/g, '');
  t = t.replace(/^\{|\}$/g, '').replace(/^--?/, '-').replace(/[−–]/g, '-');
  if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return { value: parseFloat(t), text: t };
  return null;
}

function decimalsOf(t) {
  const i = t.indexOf('.');
  return i < 0 ? 0 : t.length - i - 1;
}

// Header boundary: index of the first data row. Data rows are below the header \midrule/\hline.
function dataStart(rows) {
  for (let r = 0; r < rows.length; r++) {
    const between = r === 0 ? [] : [...rows[r - 1].trail, ...rows[r].lead];
    if (r > 0 && between.some((x) => x.kind === 'midrule' || x.kind === 'hline' || x.kind === 'hdashline')) return r;
  }
  return 0;
}

function analyze(src, caret) {
  const env = findEnclosingTabular(src, caret);
  if (!env) return null;
  const parsed = parseRows(src, env);
  const sr = specRange(src, env);
  const cols = sr ? specColumns(src, sr) : [];
  return { env, ...parsed, sr, cols };
}

// For each column: numeric if every non-empty data cell is numeric and at least one is.
function numericColumns(rows, from, nCols) {
  const info = [];
  for (let c = 0; c < nCols; c++) {
    let count = 0, bad = false, sum = 0, dec = 0;
    for (let r = from; r < rows.length; r++) {
      const cell = rows[r].cells[c];
      if (!cell || !cell.masked.trim()) continue;
      const v = numericValue(cell.text);
      if (!v) { bad = true; break; }
      count++; sum += v.value; dec = Math.max(dec, decimalsOf(v.text));
    }
    info.push({ numeric: !bad && count > 0, sum, dec, count });
  }
  return info;
}

function colCount(rows, cols) {
  return Math.max(cols.filter((c) => !c.repeat).length, ...rows.map((r) => r.cells.length), 0);
}

// ---- 1. Insert Numeric Total Row ---------------------------------------------------------------

export function insertTableTotalRowEdit(src, caret) {
  const t = analyze(src, caret);
  if (!t) return { error: 'no-table' };
  const { env, rows, tail } = t;
  const from = dataStart(rows);

  if (rows.some((r, i) => i >= from && r.spans)) return { error: 'spans' };
  const nCols = colCount(rows.slice(from), t.cols);
  const info = numericColumns(rows, from, nCols);
  // (the label goes in the first column; if that column is numeric itself, it still says Total)
  if (!info.some((x) => x.numeric)) return { error: 'no-numeric' };
  const eol = eolOf(src);
  const lineIndent = (pos) => { const ls = src.lastIndexOf('\n', pos - 1) + 1; return /^[ \t]*$/.test(src.slice(ls, pos)) ? src.slice(ls, pos) : null; };
  let indent = rows.length ? lineIndent(rows[rows.length - 1].contentS) : null;
  if (indent == null) indent = (rows.find((r) => r.indent) || {}).indent || '';
  const cells = [];
  for (let c = 0; c < nCols; c++) {
    if (c === 0) { cells.push('\\textbf{Total}'); continue; }
    cells.push(info[c] && info[c].numeric ? info[c].sum.toFixed(info[c].dec) : '');
  }
  if (nCols === 1 && info[0]) cells[0] = '\\textbf{Total: ' + info[0].sum.toFixed(info[0].dec) + '}';
  const rowText = indent + '\\midrule' + eol + indent + cells.join(' & ') + ' \\\\';

  // insertion point: before \bottomrule (or a trailing \hline), else right after the last row
  const bottoms = [...(rows.length ? rows[rows.length - 1].trail : []), ...tail].filter((x) => x.kind === 'bottomrule' || x.kind === 'hline');
  let edit;
  if (bottoms.length) {
    const b = bottoms[0];
    const ls = src.lastIndexOf('\n', b.s - 1) + 1;
    if (/^[ \t]*$/.test(src.slice(ls, b.s))) edit = { s: ls, e: ls, t: rowText + eol };
    else edit = { s: b.s, e: b.s, t: rowText + ' ' };
  } else if (rows.length) {
    const last = rows[rows.length - 1];
    if (last.sepE > 0) edit = { s: last.sepE, e: last.sepE, t: eol + rowText };
    else edit = { s: last.contentE, e: last.contentE, t: ' \\\\' + eol + rowText };
  } else {
    edit = { s: env.bodyStart, e: env.bodyStart, t: eol + rowText };
  }
  return { edit, caret: edit.s + edit.t.indexOf('\\textbf{Total}'), count: info.filter(Boolean).length };
}

// ---- 2. Convert Numeric Table Columns to siunitx S ----------------------------------------------

function trimRange(src, s, e) {
  while (s < e && isWs(src[s])) s++;
  while (e > s && isWs(src[e - 1])) e--;
  return { s, e };
}

export function convertNumericColsSiunitxEdits(src, caret) {
  const t = analyze(src, caret);
  if (!t) return { error: 'no-table' };
  const { rows, sr, cols } = t;
  if (!sr) return { error: 'no-spec' };
  if (cols.some((c) => c.repeat)) return { error: 'repeat' };
  const from = dataStart(rows);
  const nCols = colCount(rows.slice(from), cols);
  const info = numericColumns(rows, from, nCols);
  const edits = [];
  const changed = [];
  for (let c = 0; c < nCols; c++) {
    if (!info[c].numeric) continue;
    const col = cols[c];
    if (!col) continue;
    if (col.letter === 'S' || col.letter === 's') continue;
    if (!'lcr'.includes(col.letter)) continue;
    edits.push({ s: col.s, e: col.e, t: 'S' });
    changed.push(c);
    // header cells of this column wrapped in {...}
    for (let r = 0; r < from; r++) {
      const cell = rows[r].cells[c];
      if (!cell) continue;
      const tr = trimRange(src, cell.s, cell.e);
      if (tr.s >= tr.e) continue;
      const txt = src.slice(tr.s, tr.e);
      if (txt.startsWith('{') && groupEnd(txt, 0, '{', '}') === txt.length) continue;
      if (/^\\multicolumn(?![A-Za-z@])/.test(txt)) continue;
      edits.push({ s: tr.s, e: tr.e, t: '{' + txt + '}' });
    }
  }
  if (!changed.length) return { error: info.some((x) => x.numeric) ? 'already' : 'no-numeric' };
  edits.sort((a, b) => a.s - b.s);
  return { edits, count: changed.length, columns: changed };
}

// ---- 3. Toggle \resizebox Around Enclosing Table -----------------------------------------------

function resizeboxWrapper(src, env) {
  const masked = maskIgnoredExtended(src);
  let i = env.start - 1;
  while (i >= 0 && isWs(masked[i])) i--;
  if (masked[i] !== '{') return null;
  const openBrace = i;
  // two arguments before it
  const groupBefore = (end) => {
    let k = end;
    while (k >= 0 && isWs(masked[k])) k--;
    if (masked[k] !== '}') return -1;
    let d = 0;
    for (let j = k; j >= 0; j--) {
      if (masked[j] === '}' && (j === 0 || masked[j - 1] !== '\\')) d++;
      else if (masked[j] === '{' && (j === 0 || masked[j - 1] !== '\\')) { d--; if (d === 0) return j; }
    }
    return -1;
  };
  const g2 = groupBefore(openBrace - 1);
  if (g2 < 0) return null;
  const g1 = groupBefore(g2 - 1);
  if (g1 < 0) return null;
  let k = g1 - 1;
  while (k >= 0 && (masked[k] === ' ' || masked[k] === '\t')) k--;
  const cmd = '\\resizebox';
  if (k - cmd.length + 1 < 0 || masked.slice(k - cmd.length + 1, k + 1) !== cmd) {
    const cmd2 = '\\resizebox*';
    if (!(k - cmd2.length + 1 >= 0 && masked.slice(k - cmd2.length + 1, k + 1) === cmd2)) return null;
    k = k - cmd2.length + 1;
    // fallthrough
    const close = matchBrace(masked, openBrace, env.end);
    if (close < 0) return null;
    return { s: k, open: openBrace, close, e: close + 1 };
  }
  const cmdS = k - cmd.length + 1;
  if (cmdS > 0 && /[A-Za-z@]/.test(masked[cmdS - 1])) return null;
  const close = matchBrace(masked, openBrace, env.end);
  if (close < 0) return null;
  return { s: cmdS, open: openBrace, close, e: close + 1 };
}

function matchBrace(masked, open, mustContainEnd) {
  let d = 0;
  for (let k = open; k < masked.length; k++) {
    if (masked[k] === '\\') { k++; continue; }
    if (masked[k] === '{') d++;
    else if (masked[k] === '}') { d--; if (d === 0) return k >= mustContainEnd ? k : -1; }
  }
  return -1;
}

export function toggleTableResizeboxEdit(src, caret) {
  const env = findEnclosingTabular(src, caret);
  if (!env) return { error: 'no-table' };
  const w = resizeboxWrapper(src, env);
  if (w) {
    // unwrap: drop \resizebox{..}{..}{ and the closing }
    let innerS = w.open + 1;
    let innerE = w.close;
    const edits = [{ s: w.s, e: innerS, t: '' }, { s: innerE, e: w.e, t: '' }];
    // (trim a single space/newline right inside the braces if the table did not start a line)
    return { edits, action: 'unwrap', start: w.s };
  }
  return { edits: [{ s: env.start, e: env.start, t: '\\resizebox{\\linewidth}{!}{' }, { s: env.end, e: env.end, t: '}' }], action: 'wrap', start: env.start, needs: ['graphicx'] };
}
