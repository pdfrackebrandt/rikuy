// Power-user UI/UX wave 40: Table Column Flow (Tell Me only).
//   - Swap Current Table Column with Next (or Previous, on the last column)
//   - Toggle Booktabs Rules (\hline <-> \toprule / \midrule / \bottomrule, adds \usepackage{booktabs})
//   - Align Table / Align Ampersands (&) Vertically
// Pure source scanners & edit builders; comments (%...) and verbatim are masked for scanning but kept in output.

import { maskIgnoredExtended } from './mathclean.js';
import { scanEnvironments } from '../mathdelims.js';
import { parseColSpec } from './tableedit.js';

const SWAP_ENVS = new Set(['tabular', 'tabular*', 'tabularx', 'longtable', 'array']);
const RULE_ENVS = new Set(['tabular', 'tabular*', 'tabularx', 'longtable']);
const ALIGN_ENVS = new Set(['tabular', 'tabular*', 'tabularx', 'longtable', 'array', 'align', 'align*']);
const WIDTH_ARG_ENVS = new Set(['tabular*', 'tabularx']);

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

// Innermost enclosing environment among names around caret, with the body bounds.
function enclosingEnv(src, caret, names) {
  const masked = maskIgnoredExtended(src);
  let best = null;
  for (const e of scanEnvironments(src)) {
    if (!names.has(e.name)) continue;
    if (e.beginStart <= caret && caret <= e.endEnd) {
      if (!best || (e.endEnd - e.beginStart) < (best.endEnd - best.beginStart)) best = e;
    }
  }
  if (!best) return null;
  let i = best.beginRawEnd;
  const ws = () => { while (i < best.endStart && /\s/.test(masked[i])) i++; };
  let specStart = -1, specEnd = -1;
  if (SWAP_ENVS.has(best.name) || best.name === 'longtable') {
    ws();
    if (WIDTH_ARG_ENVS.has(best.name) && masked[i] === '{') { const n = groupEnd(masked, i, '{', '}'); if (n > 0) i = n; ws(); }
    if (masked[i] === '[') { const n = groupEnd(masked, i, '[', ']'); if (n > 0) i = n; ws(); }
    if (masked[i] === '{') {
      const n = groupEnd(masked, i, '{', '}');
      if (n > 0) { specStart = i + 1; specEnd = n - 1; i = n; }
    }
  }
  return {
    name: best.name,
    beginStart: best.beginStart,
    bodyStart: i,
    bodyEnd: best.endStart,
    endEnd: best.endEnd,
    specStart,
    specEnd,
    spec: specStart >= 0 ? src.slice(specStart, specEnd) : null,
  };
}

const LEADING_RULE_RE = /^\s*(?:%[^\n]*\n?|(?:\\(?:hline|toprule|midrule|bottomrule|hdashline|endfirsthead|endhead|endfoot|endlastfoot)(?![A-Za-z@])(?:\s*\[[^\]]*\])?|\\(?:cline|cmidrule|specialrule|addlinespace|morecmidrules|rowcolor)(?![A-Za-z@])(?:\s*\([^)]*\))?(?:\s*\[[^\]]*\])?(?:\s*\{[^{}]*\})*))/;

// Physical rows of a body (offsets relative to body), split on top-level \\ / \tabularnewline.
function splitRows(body, masked) {
  const rows = [];
  let start = 0, depth = 0;
  for (let i = 0; i < masked.length; i++) {
    const ch = masked[i];
    if (ch === '{') depth++;
    else if (ch === '}') { if (depth > 0) depth--; }
    else if (ch === '\\' && depth === 0) {
      let j = -1;
      if (masked[i + 1] === '\\') { j = i + 2; if (masked[j] === '*') j++; }
      else if (masked.startsWith('\\tabularnewline', i) && !/[A-Za-z@]/.test(masked[i + 15] || '')) j = i + 15;
      if (j > 0) {
        let k = j;
        while (k < masked.length && (masked[k] === ' ' || masked[k] === '\t')) k++;
        if (masked[k] === '[') { const end = groupEnd(masked, k, '[', ']'); if (end > 0) j = end; }
        rows.push({ start, contentEnd: i, sepEnd: j });
        i = j - 1;
        start = j;
        continue;
      }
      i++;
    }
  }
  rows.push({ start, contentEnd: body.length, sepEnd: body.length });
  return rows;
}

// Peel leading rules from a row and find its data region. Trailing % comments are excluded from data.
function analyzeRow(body, masked, row) {
  const raw = body.slice(row.start, row.contentEnd);
  const msk = masked.slice(row.start, row.contentEnd);
  let off = 0;
  for (;;) {
    const m = LEADING_RULE_RE.exec(msk.slice(off));
    if (!m || !m[0].length) break;
    off += m[0].length;
  }
  while (off < msk.length && /\s/.test(msk[off])) off++;
  let end = raw.length;
  // trailing whitespace
  while (end > off && /\s/.test(raw[end - 1])) end--;
  // trailing comment (masked to spaces): detect in raw, only if it is a comment in masked
  const lineStart = raw.lastIndexOf('\n', end - 1) + 1;
  for (let k = Math.max(off, lineStart); k < end; k++) {
    if (raw[k] === '%' && msk[k] === ' ' && (k === 0 || raw[k - 1] !== '\\')) { end = k; break; }
  }
  while (end > off && /\s/.test(raw[end - 1])) end--;
  const dataMasked = msk.slice(off, end);
  const trimmed = dataMasked.trim();
  const structural = /^\\(?:caption\*?|label|endfirsthead|endhead|endfoot|endlastfoot)(?![A-Za-z@])/.test(trimmed);
  return {
    ...row,
    dataStart: row.start + off,
    dataEnd: row.start + end,
    dataRaw: raw.slice(off, end),
    dataMasked,
    prefixMasked: msk.slice(0, off),
    hasData: !!trimmed && !structural,
  };
}

function splitCells(dataRaw, dataMasked) {
  const cells = [];
  let depth = 0, start = 0;
  for (let i = 0; i < dataMasked.length; i++) {
    const ch = dataMasked[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') { if (depth > 0) depth--; }
    else if (ch === '&' && depth === 0) {
      cells.push({ raw: dataRaw.slice(start, i), masked: dataMasked.slice(start, i), s: start, e: i });
      start = i + 1;
    }
  }
  cells.push({ raw: dataRaw.slice(start), masked: dataMasked.slice(start), s: start, e: dataRaw.length });
  return cells;
}

function tableRows(src, env) {
  const body = src.slice(env.bodyStart, env.bodyEnd);
  const masked = maskIgnoredExtended(src).slice(env.bodyStart, env.bodyEnd);
  return splitRows(body, masked).map((r) => analyzeRow(body, masked, r));
}

function coreOf(raw) {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw);
  return { lead: m[1], core: m[2], trail: m[3] };
}

// ---- 1. Swap table columns ------------------------------------------------------------------------

export function swapTableColumnsEdit(src, caret) {
  const env = enclosingEnv(src, caret, SWAP_ENVS);
  if (!env) return { error: 'Place the caret inside a tabular, tabularx, longtable or array with at least two columns.' };
  const rows = tableRows(src, env);
  const spec = env.spec != null ? parseColSpec(env.spec) : null;
  const dataRows = rows.filter((r) => r.hasData);
  let nCols = spec ? spec.cols.length : 0;
  for (const r of dataRows) nCols = Math.max(nCols, splitCells(r.dataRaw, r.dataMasked).length);
  if (nCols < 2) return { error: 'The ' + env.name + ' has only one column; there is nothing to swap.' };

  // locate row & column at caret
  const rel = caret - env.bodyStart;
  let loc = null;
  for (const r of rows) {
    if (rel >= r.start && rel <= r.sepEnd) { loc = r; break; }
  }
  if (!loc) loc = rows[rows.length - 1];
  let col = 0;
  if (loc.hasData) {
    const cells = splitCells(loc.dataRaw, loc.dataMasked);
    if (/\\multicolumn\s*\{/.test(loc.dataMasked)) {
      return { error: 'The caret is on a \\multicolumn row; column swapping is not supported there.' };
    }
    const pos = Math.max(0, Math.min(loc.dataRaw.length, rel - loc.dataStart));
    for (let ci = 0; ci < cells.length; ci++) {
      if (pos <= cells[ci].e || ci === cells.length - 1) { col = ci; break; }
    }
  }
  col = Math.min(col, nCols - 1);
  const other = col === nCols - 1 ? col - 1 : col + 1;
  const a = Math.min(col, other), b = Math.max(col, other);

  for (const r of dataRows) {
    if (/\\multicolumn\s*\{/.test(r.dataMasked)) {
      return { error: 'This table has a \\multicolumn row; columns were not swapped to avoid breaking the span.' };
    }
  }

  const edits = [];
  for (const r of dataRows) {
    const cells = splitCells(r.dataRaw, r.dataMasked);
    if (cells.length <= b) continue;
    const ca = coreOf(cells[a].raw), cb = coreOf(cells[b].raw);
    if (ca.core === cb.core) continue;
    const base = env.bodyStart + r.dataStart;
    edits.push({ s: base + cells[a].s + ca.lead.length, e: base + cells[a].s + ca.lead.length + ca.core.length, t: cb.core });
    edits.push({ s: base + cells[b].s + cb.lead.length, e: base + cells[b].s + cb.lead.length + cb.core.length, t: ca.core });
  }

  let specChanged = false;
  if (spec && spec.cols.length > b) {
    const cols = spec.cols.map((c) => c.token);
    if (cols[a] !== cols[b]) {
      [cols[a], cols[b]] = [cols[b], cols[a]];
      const t = spec.leadingSep + cols.map((tok, i) => tok + spec.cols[i].afterSep).join('');
      edits.push({ s: env.specStart, e: env.specEnd, t });
      specChanged = true;
    }
  }
  if (!edits.length) return { error: 'Columns ' + (a + 1) + ' and ' + (b + 1) + ' are identical; nothing to swap.' };
  edits.sort((x, y) => x.s - y.s);
  return { edits, col: a, other: b, from: col, name: env.name, specChanged };
}

// ---- 2. Toggle booktabs rules ---------------------------------------------------------------------

function preambleTarget(app, f) {
  const order = [f, app.main].filter((x, i, arr) => x && arr.indexOf(x) === i);
  for (const g of order) {
    const s = app.src(g);
    if (typeof s === 'string' && /\\documentclass(?![A-Za-z@])/.test(maskIgnoredExtended(s))) return g;
  }
  return null;
}

export function hasPackage(src, pkg) {
  const masked = maskIgnoredExtended(src);
  const bd = /\\begin\s*\{document\}/.exec(masked);
  const pre = masked.slice(0, bd ? bd.index : masked.length);
  const re = /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/g;
  for (let m; (m = re.exec(pre));) if (m[1].split(',').map((s) => s.trim()).includes(pkg)) return true;
  return false;
}

export function addPackageEdit(src, pkg) {
  const masked = maskIgnoredExtended(src);
  const dc = /\\documentclass\s*(?:\[[^\]]*\])?\s*\{[^{}]*\}/.exec(masked);
  const line = '\\usepackage{' + pkg + '}';
  if (!dc) return { s: 0, e: 0, t: line + '\n' };
  let at = dc.index + dc[0].length;
  if (masked[at] === '\n') at += 1;
  const t = at > 0 && src[at - 1] !== '\n' ? '\n' + line + '\n' : line + '\n';
  return { s: at, e: at, t };
}

// Returns { edits: [{f?, s, e, t}], mode, count, addPkgTo } ; app is used to find the preamble file.
export function toggleBooktabsRulesEdit(app, f, caret) {
  const src = app.src(f);
  const env = enclosingEnv(src, caret, RULE_ENVS);
  if (!env) return { error: 'Place the caret inside a tabular, tabularx or longtable that has horizontal rules.' };
  const masked = maskIgnoredExtended(src);
  const body = masked.slice(env.bodyStart, env.bodyEnd);
  const rules = [];
  const re = /\\(hline|toprule|midrule|bottomrule)(?![A-Za-z@])/g;
  let depth = 0;
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '{') depth++;
    else if (body[i] === '}') { if (depth > 0) depth--; }
  }
  void depth;
  for (let m; (m = re.exec(body));) rules.push({ kind: m[1], s: env.bodyStart + m.index, e: env.bodyStart + m.index + m[0].length });
  if (!rules.length) return { error: 'This ' + env.name + ' has no \\hline, \\toprule, \\midrule or \\bottomrule to toggle.' };
  const edits = [];
  const book = rules.filter((r) => r.kind !== 'hline');
  if (book.length) {
    for (const r of book) edits.push({ s: r.s, e: r.e, t: '\\hline' });
    return { edits, mode: 'hline', count: book.length, name: env.name };
  }
  rules.forEach((r, idx) => {
    let t;
    if (rules.length === 1) {
      const before = /[^\s]/.test(masked.slice(env.bodyStart, r.s));
      const after = /[^\s]/.test(masked.slice(r.e, env.bodyEnd));
      t = !before ? '\\toprule' : (!after ? '\\bottomrule' : '\\midrule');
    } else if (idx === 0) t = '\\toprule';
    else if (idx === rules.length - 1) t = '\\bottomrule';
    else t = '\\midrule';
    edits.push({ s: r.s, e: r.e, t });
  });
  let addPkgTo = null;
  const pf = preambleTarget(app, f);
  if (pf && !hasPackage(app.src(pf), 'booktabs')) {
    const pe = addPackageEdit(app.src(pf), 'booktabs');
    edits.push({ ...pe, f: pf });
    addPkgTo = pf;
  }
  edits.sort((x, y) => x.s - y.s);
  return { edits, mode: 'booktabs', count: rules.length, name: env.name, addPkgTo };
}

// ---- 3. Align ampersands --------------------------------------------------------------------------

export function alignAmpersandsEdit(src, caret) {
  const env = enclosingEnv(src, caret, ALIGN_ENVS);
  if (!env) return { error: 'Place the caret inside a tabular, tabularx, longtable, array or align environment.' };
  const rows = tableRows(src, env).filter((r) => r.hasData);
  const parsed = rows.map((r) => ({ r, cells: splitCells(r.dataRaw, r.dataMasked) }));
  const withAmp = parsed.filter((p) => p.cells.length > 1);
  if (!withAmp.length) return { error: 'No & separators in this ' + env.name + ' to align.' };
  const widths = [];
  for (const p of withAmp) {
    p.cells.forEach((c, i) => {
      if (i === p.cells.length - 1) return;
      const len = coreOf(c.raw).core.length;
      widths[i] = Math.max(widths[i] || 0, len);
    });
  }
  const edits = [];
  for (const p of withAmp) {
    const parts = p.cells.map((c, i) => {
      const { lead, core } = coreOf(c.raw);
      const last = i === p.cells.length - 1;
      let left = i === 0 ? lead : (lead.length ? lead : ' ');
      let text = core;
      if (!last) text = core + ' '.repeat(Math.max(0, (widths[i] || 0) - core.length));
      let right = last ? coreOf(c.raw).trail : ' ';
      return left + text + right;
    });
    const t = parts.join('&');
    if (t !== p.r.dataRaw) edits.push({ s: env.bodyStart + p.r.dataStart, e: env.bodyStart + p.r.dataEnd, t });
  }
  if (!edits.length) return { error: 'The & separators in this ' + env.name + ' are already aligned.' };
  return { edits, rows: withAmp.length, name: env.name };
}
