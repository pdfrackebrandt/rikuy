// Power-user UI/UX wave 55: LaTeX Grid Alignment & Column Hygiene (Tell Me only).
//   - Align & Columns in Enclosing LaTeX Grid
//   - Append Blank Column to Enclosing LaTeX Grid
//   - Audit LaTeX Grid Column Count Mismatches (read-only modal with Jump buttons)
// Comments and verbatim are never read. Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { groupEnd } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

const ENV_RE = /\\(begin|end)\{(tabular\*?|tabularx|longtable|array)\}/g;

function skipWs(m, i, limit) {
  while (i < limit && /\s/.test(m[i])) i++;
  return i;
}

// Column spec group of the environment opened by \begin{name} ending at `after`.
function specOf(masked, name, after, limit) {
  let i = skipWs(masked, after, limit);
  const group = () => {
    if (masked[i] !== '{') return null;
    const n = groupEnd(masked, i);
    if (n < 0) return null;
    const g = { s: i + 1, e: n - 1 };
    i = skipWs(masked, n, limit);
    return g;
  };
  const opt = () => {
    if (masked[i] === '[') {
      const n = groupEnd(masked, i);
      if (n > 0) i = skipWs(masked, n, limit);
    }
  };
  if (name === 'tabular') { opt(); return group(); }
  if (name === 'tabular*' || name === 'tabularx') { opt(); if (!group()) return null; opt(); return group(); }
  opt(); // longtable, array
  return group();
}

// All grid environments in masked source: [{ name, s, bodyS, bodyE, e, spec }]
export function findGrids(masked) {
  const stack = [];
  const out = [];
  const re = new RegExp(ENV_RE.source, 'g');
  let m;
  while ((m = re.exec(masked))) {
    if (m[1] === 'begin') {
      const spec = specOf(masked, m[2], m.index + m[0].length, masked.length);
      stack.push({ name: m[2], s: m.index, spec, bodyS: spec ? spec.e + 1 : m.index + m[0].length });
    } else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === m[2]) {
          const g = stack[k];
          stack.length = k;
          g.bodyE = m.index;
          g.e = m.index + m[0].length;
          out.push(g);
          break;
        }
      }
    }
  }
  out.sort((x, y) => x.s - y.s);
  return out;
}

export function enclosingGrid(masked, a, b) {
  let best = null;
  for (const g of findGrids(masked)) {
    if (g.s <= a && b <= g.e && (!best || g.s > best.s)) best = g;
  }
  return best;
}

// Split the body into rows at top-level \\ (outside braces and nested environments).
// Each row: { s, e, term, termE }: e at the '\\' (or body end), termE after '\\', '*', optional [len].
function splitRows(masked, s, e) {
  const rows = [];
  let depth = 0, envDepth = 0, start = s;
  let i = s;
  while (i < e) {
    const c = masked[i];
    if (c === '\\') {
      if (masked[i + 1] === '\\' && depth === 0 && envDepth === 0) {
        let t = i + 2;
        if (masked[t] === '*') t++;
        let u = t;
        while (u < e && (masked[u] === ' ' || masked[u] === '\t')) u++;
        if (masked[u] === '[') { const n = groupEnd(masked, u); if (n > 0) t = n; }
        rows.push({ s: start, e: i, term: i, termE: t });
        start = t;
        i = t;
        continue;
      }
      const env = /^\\(begin|end)\{[^{}]*\}/.exec(masked.slice(i, i + 80));
      if (env) { envDepth = Math.max(0, envDepth + (env[1] === 'begin' ? 1 : -1)); i += env[0].length; continue; }
      i += 2;
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') depth = Math.max(0, depth - 1);
    i++;
  }
  if (masked.slice(start, e).trim()) rows.push({ s: start, e, term: -1, termE: e });
  for (const r of rows) {
    const ns = skipLeadingRules(masked, masked, r.s, r.e);
    if (ns > r.s && ns <= r.e) r.s = ns;
  }
  return rows.filter((r) => r.s < r.e || r.term >= 0);
}

// Positions of top-level & separators in [s, e).
// Booktabs / \hline rules usually sit on their own line without a '\\', so a row chunk may start
// with rule lines. Move the row start past leading rule-only lines (and rule tokens on the same line).
const LEAD_RULE_RE = /^\s*(?:\\\\(?:toprule|midrule|bottomrule|hline)|\\\\cline\\s*\\{[^{}]*\\}|\\\\cmidrule(?:\\([^)]*\\))?\\s*(?:\\[[^\\]]*\\])?\\s*\\{[^{}]*\\}|\\\\addlinespace(?:\\[[^\\]]*\\])?)/;

function skipLeadingRules(src, masked, s, e) {
  let i = s;
  for (;;) {
    let j = i;
    while (j < e && /\s/.test(masked[j])) j++;
    if (j >= e) return i;
    let le = masked.indexOf('\n', j);
    if (le < 0 || le > e) le = e;
    const line = masked.slice(j, le);
    if (line.trim() && isRuleOnly(line)) { i = le < e ? le + 1 : e; continue; }
    // rule tokens at the start of a content line
    let k = j;
    for (;;) {
      const m = LEAD_RULE_RE.exec(masked.slice(k, le));
      if (!m || !m[0].trim()) break;
      k += m[0].length;
    }
    return k > j ? k : i;
  }
}

function ampPositions(masked, s, e) {
  const out = [];
  let depth = 0, envDepth = 0;
  let i = s;
  while (i < e) {
    const c = masked[i];
    if (c === '\\') {
      const env = /^\\(begin|end)\{[^{}]*\}/.exec(masked.slice(i, i + 80));
      if (env) { envDepth = Math.max(0, envDepth + (env[1] === 'begin' ? 1 : -1)); i += env[0].length; continue; }
      i += 2;
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') depth = Math.max(0, depth - 1);
    else if (c === '&' && depth === 0 && envDepth === 0) out.push(i);
    i++;
  }
  return out;
}

const RULE_RE = /\\(?:toprule|midrule|bottomrule|hline|cline|cmidrule(?:\([^)]*\))?|specialrule|addlinespace|morecmidrules|noalign)\b\s*(?:\([^)]*\))?\s*(?:\[[^\]]*\])?\s*(?:\{[^{}]*\}(?:\{[^{}]*\})?)?\s*(?:\[[^\]]*\])?/g;
const LT_CTRL_RE = /\\(?:endhead|endfirsthead|endfoot|endlastfoot)\b/g;

function isRuleOnly(text) {
  const t = text.trim();
  if (!t) return true;
  return t.replace(RULE_RE, '').replace(LT_CTRL_RE, '').trim() === '';
}

function hasMulticolumn(masked, s, e) {
  return /\\multicolumn(?![A-Za-z@])/.test(masked.slice(s, e));
}

function trimStart(src, s, e) {
  while (s < e && /\s/.test(src[s])) s++;
  return s;
}
function trimEnd(src, s, e) {
  while (e > s && /\s/.test(src[e - 1])) e--;
  return e;
}

// Count declared columns in a column spec.
export function countColumns(spec) {
  let n = 0;
  let i = 0;
  const readGroup = () => {
    if (spec[i] !== '{') return '';
    const e = groupEnd(spec, i);
    if (e < 0) { const t = spec.slice(i + 1); i = spec.length; return t; }
    const t = spec.slice(i + 1, e - 1);
    i = e;
    return t;
  };
  const ws = () => { while (i < spec.length && /\s/.test(spec[i])) i++; };
  while (i < spec.length) {
    const c = spec[i];
    if (/\s/.test(c) || c === '|' || c === ':') { i++; continue; }
    if (c === '@' || c === '>' || c === '<' || c === '!') { i++; ws(); readGroup(); continue; }
    if (c === '*') {
      i++; ws();
      const num = parseInt(readGroup(), 10);
      ws();
      const sub = readGroup();
      n += (Number.isFinite(num) ? num : 0) * countColumns(sub);
      continue;
    }
    if ('pmbB'.includes(c)) {
      let j = i + 1;
      while (j < spec.length && /\s/.test(spec[j])) j++;
      if (spec[j] === '{') { n++; i = j; readGroup(); continue; }
      n++; i++; continue;
    }
    if (/[A-Za-z]/.test(c)) { n++; i++; continue; }
    i++;
  }
  return n;
}

function multicolumnSpans(masked, s, e) {
  const re = /\\multicolumn(?![A-Za-z@])\s*\{\s*(\d+)\s*\}/g;
  const text = masked.slice(s, e);
  const out = [];
  let m;
  while ((m = re.exec(text))) out.push(parseInt(m[1], 10));
  return out;
}

export function effectiveColumns(masked, s, e) {
  const amps = ampPositions(masked, s, e);
  const bounds = [s, ...amps, e];
  let total = 0;
  for (let k = 0; k + 1 < bounds.length; k++) {
    const cs = k === 0 ? bounds[k] : bounds[k] + 1;
    const ce = bounds[k + 1];
    if (k > 0 && k + 1 === bounds.length - 1 && !masked.slice(cs, ce).trim()) continue; // trailing '&' with nothing after
    const spans = multicolumnSpans(masked, cs, ce);
    total += spans.length === 1 ? spans[0] : 1;
  }
  return total;
}

// ---- 1. Align & Columns --------------------------------------------------------------------------

export function alignGridAmpersandsEdits(src, a, b) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const g = enclosingGrid(masked, a, b);
  if (!g) return { edits: [], error: 'nogrid' };
  const data = [];
  for (const r of splitRows(masked, g.bodyS, g.bodyE)) {
    if (isRuleOnly(masked.slice(r.s, r.e)) || hasMulticolumn(masked, r.s, r.e)) continue;
    const amps = ampPositions(masked, r.s, r.e);
    const cs = trimStart(src, r.s, r.e);
    if (cs >= r.e) continue;
    const ls = src.lastIndexOf('\n', cs - 1) + 1;
    const indent = src.slice(ls, cs).trim() === '' ? cs - ls : 0;
    const bounds = [r.s, ...amps, r.e];
    const cells = [];
    for (let k = 0; k + 1 < bounds.length; k++) {
      const c0 = k === 0 ? bounds[k] : bounds[k] + 1;
      const x = trimStart(src, c0, bounds[k + 1]);
      const y = trimEnd(src, x, bounds[k + 1]);
      cells.push(src.slice(x, y));
    }
    data.push({ r, indent, cells, cs });
  }
  if (!data.length) return { edits: [], error: 'nodata', name: g.name };
  const ncol = Math.max(...data.map((d) => d.cells.length));
  // Left-align each column and pad on the right so every '&' (and '\\') lines up vertically.
  const colW = [];
  for (let k = 0; k < ncol; k++) colW.push(Math.max(0, ...data.filter((d) => k < d.cells.length).map((d) => d.cells[k].length)));
  const edits = [];
  for (const d of data) {
    let out = '';
    d.cells.forEach((cell, k) => {
      if (k + 1 < d.cells.length) out += cell + ' '.repeat(colW[k] - cell.length) + ' & ';
      else out += cell;
    });
    let end;
    if (d.r.term >= 0) {
      if (d.cells.length === ncol) out += ' '.repeat(colW[ncol - 1] - d.cells[ncol - 1].length);
      out += ' ' + src.slice(d.r.term, d.r.termE).trim();
      end = d.r.termE;
    } else {
      end = trimEnd(src, d.cs, d.r.e);
    }
    if (src.slice(d.cs, end) !== out) edits.push({ s: d.cs, e: end, t: out });
  }
  return { edits, name: g.name, rows: data.length };
}

// ---- 2. Append Blank Column ---------------------------------------------------------------------

export function addGridColumnRightEdits(src, a, b) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const g = enclosingGrid(masked, a, b);
  if (!g) return { edits: [], error: 'nogrid' };
  if (!g.spec) return { edits: [], error: 'nospec', name: g.name };
  const declared = countColumns(masked.slice(g.spec.s, g.spec.e));
  let specEnd = g.spec.e;
  while (specEnd > g.spec.s && /\s/.test(src[specEnd - 1])) specEnd--;
  const edits = [{ s: specEnd, e: specEnd, t: 'c' }];
  let added = 0, skipped = 0;
  for (const r of splitRows(masked, g.bodyS, g.bodyE)) {
    const text = masked.slice(r.s, r.e);
    if (isRuleOnly(text)) { skipped++; continue; }
    // full-width \multicolumn row (a single cell spanning every declared column): leave it
    if (hasMulticolumn(masked, r.s, r.e) && !ampPositions(masked, r.s, r.e).length) {
      const spans = multicolumnSpans(masked, r.s, r.e);
      if (spans.length === 1 && spans[0] >= declared) { skipped++; continue; }
    }
    if (/^\s*\\caption\b/.test(text) && !ampPositions(masked, r.s, r.e).length) { skipped++; continue; }
    const at = trimEnd(src, r.s, r.e);
    edits.push({ s: at, e: at, t: at > r.s && src[at - 1] === '&' ? '' : ' &' });
    if (!(at > r.s && src[at - 1] === '&')) added++;
  }
  edits.forEach((e, i) => { if (i > 0 && e.t === '') e.drop = true; });
  return { edits: edits.filter((e) => !e.drop), name: g.name, added, skipped, declared };
}

// ---- 3. Audit Column Count Mismatches (read-only) ------------------------------------------------

export function auditGridColumnCounts(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const grids = findGrids(masked);
  const rows = [];
  let checked = 0, bad = 0, withSpec = 0;
  for (const g of grids) {
    if (!g.spec) continue;
    const declared = countColumns(masked.slice(g.spec.s, g.spec.e));
    if (!declared) continue;
    withSpec++;
    for (const r of splitRows(masked, g.bodyS, g.bodyE)) {
      const text = masked.slice(r.s, r.e);
      if (isRuleOnly(text)) continue;
      if (/^\s*\\caption\b/.test(text) && !ampPositions(masked, r.s, r.e).length) continue;
      checked++;
      const eff = effectiveColumns(masked, r.s, r.e);
      if (eff !== declared) {
        bad++;
        const x = trimStart(src, r.s, r.e);
        const line = lineOf(src, x);
        const snip = src.slice(x, r.e).replace(/\s+/g, ' ').trim();
        rows.push({
          pos: x, line, kind: eff > declared ? 'too-many' : 'too-few',
          title: '\\begin{' + g.name + '} row has ' + eff + ' column' + (eff === 1 ? '' : 's') + ', spec declares ' + declared,
          detail: 'line ' + line + ' \u00b7 WARN \u00b7 ' + (eff > declared ? (eff - declared) + ' extra' : (declared - eff) + ' missing') + ' \u00b7 "' + (snip.length > 48 ? snip.slice(0, 47) + '\u2026' : snip) + '"',
        });
      }
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { rows, grids: withSpec, checked, bad };
}

export function openGridColumnAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditGridColumnCounts(src);
  if (!r.grids) { if (app.toast) app.toast('No LaTeX grid (tabular, tabularx, longtable, array) found in ' + f + '.'); return true; }
  if (!r.rows.length) { if (app.toast) app.toast('All ' + r.checked + ' grid row' + (r.checked === 1 ? '' : 's') + ' match their declared column counts.'); return true; }
  const summary = 'Grid columns: ' + r.grids + ' grid' + (r.grids === 1 ? '' : 's') + ' \u00b7 ' + r.checked + ' data row' + (r.checked === 1 ? '' : 's') + ' checked \u00b7 ' + r.bad + ' mismatch' + (r.bad === 1 ? '' : 'es');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-grid55-audit', 'Audit LaTeX Grid Column Count Mismatches', summary, rows, 'No column count mismatches found.');
}
