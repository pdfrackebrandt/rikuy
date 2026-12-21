// Academic Table & Equation Power Transforms (power-user wave 13).
// Pure source-edit builders:
//   - convertTableToBooktabs(src, T): converts \hline rules to \toprule/\midrule/\bottomrule
//     and strips vertical | bars from the column spec.
//   - transposeTableEdits(src, T): swaps rows and columns of a regular rectangular tabular table
//     (rejecting \multicolumn / \multirow).
//   - findDisplayEquationAt(app, at) & convertEquationEnvEdits(src, eq, targetEnv): detects a
//     display equation at/beside the caret and converts its environment preserving \label{...}.

import { displayDelims, kindEdits } from './cmd/equation.js';
import { maskIgnored } from './ui/refinspector.js';

const BOOKTABS_ENVS = new Set(['tabular', 'tabular*', 'tabularx', 'longtable']);
const TRANSPOSE_ENVS = new Set(['tabular', 'tabular*', 'tabularx']);

// Remove top-level vertical '|' bars from a LaTeX column spec while preserving braces like @{|}.
export function stripVerticalBars(spec) {
  let out = '', depth = 0;
  for (let i = 0; i < spec.length; i++) {
    const c = spec[i];
    if (c === '\\') { out += c + (spec[i + 1] || ''); i++; continue; }
    if (c === '{') { depth++; out += c; continue; }
    if (c === '}') { depth = Math.max(0, depth - 1); out += c; continue; }
    if (c === '|' && depth === 0) continue;
    out += c;
  }
  return out;
}

function indentBefore(src, pos) {
  const nl = src.lastIndexOf('\n', pos - 1);
  const seg = src.slice(nl + 1, pos);
  const m = /^[ \t]*/.exec(seg);
  return m ? m[0] : '';
}

// Convert a parsed table T (from src/table.js) to publication-grade booktabs rules.
// Returns { edits: [{ s, e, t }], why?: string }.
export function convertTableToBooktabs(src, T) {
  if (!T || !BOOKTABS_ENVS.has(T.name)) {
    return { why: 'Place the caret inside a tabular, tabular*, or tabularx table.' };
  }
  const dataRows = T.rows.filter((r) => r.kind === 'row');
  if (!dataRows.length) return { why: 'Table has no data rows.' };

  const eol = T.eol || '\n';
  const edits = [];

  // 1. Strip vertical bars from column spec
  const oldSpec = src.slice(T.specS, T.specE);
  const newSpec = stripVerticalBars(oldSpec);
  if (newSpec !== oldSpec) {
    edits.push({ s: T.specS, e: T.specE, t: newSpec });
  }

  // Helper to replace or insert a single rule in a lead list
  const replaceLeadRule = (lead, insertPos, desiredRule) => {
    const hlines = lead.filter((x) => x.name === 'hline');
    const existingDesired = lead.find((x) => x.name === desiredRule);
    if (desiredRule === null) {
      // Remove all \hline rules (and trailing whitespace/newline on their own line)
      for (const h of hlines) {
        let s = h.s, e = h.e;
        // Consume spaces and one newline if \hline is alone on its line
        let ls = s;
        while (ls > 0 && (src[ls - 1] === ' ' || src[ls - 1] === '\t')) ls--;
        let le = e;
        while (le < src.length && (src[le] === ' ' || src[le] === '\t')) le++;
        if (src[le] === '\r' && src[le + 1] === '\n') le += 2;
        else if (src[le] === '\n') le += 1;
        if (ls === 0 || src[ls - 1] === '\n') s = ls;
        edits.push({ s, e: le, t: '' });
      }
      return;
    }
    if (existingDesired) {
      // Keep existing desired booktabs rule; remove any extra \hline in the same lead
      for (const h of hlines) {
        let le = h.e;
        while (le < src.length && (src[le] === ' ' || src[le] === '\t')) le++;
        if (src[le] === '\r' && src[le + 1] === '\n') le += 2;
        else if (src[le] === '\n') le += 1;
        edits.push({ s: h.s, e: le, t: '' });
      }
      return;
    }
    if (hlines.length) {
      edits.push({ s: hlines[0].s, e: hlines[0].e, t: '\\' + desiredRule });
      for (let i = 1; i < hlines.length; i++) {
        let le = hlines[i].e;
        while (le < src.length && (src[le] === ' ' || src[le] === '\t')) le++;
        if (src[le] === '\r' && src[le + 1] === '\n') le += 2;
        else if (src[le] === '\n') le += 1;
        edits.push({ s: hlines[i].s, e: le, t: '' });
      }
      return;
    }
    // Insert desired rule at insertPos
    const ind = indentBefore(src, insertPos);
    const prefix = insertPos > 0 && src[insertPos - 1] !== '\n' ? eol : '';
    edits.push({ s: insertPos, e: insertPos, t: prefix + ind + '\\' + desiredRule + eol });
  };

  // Top rule on first data row
  replaceLeadRule(dataRows[0].lead, dataRows[0].cs, 'toprule');

  // Midrule after header row (before second data row)
  if (dataRows.length >= 2) {
    replaceLeadRule(dataRows[1].lead, dataRows[1].cs, 'midrule');
  }

  // Strip interior \hline between body rows
  for (let i = 2; i < dataRows.length; i++) {
    replaceLeadRule(dataRows[i].lead, dataRows[i].cs, null);
  }

  // Bottom rule in tail
  const tailPos = T.tail ? T.tail.e : T.bodyE;
  replaceLeadRule((T.tail && T.tail.lead) || [], tailPos, 'bottomrule');

  return { edits };
}

// Transpose a regular rectangular tabular table (swapping rows and columns).
// Returns { edits: [{ s, e, t }], why?: string }.
export function transposeTableEdits(src, T) {
  if (!T || !TRANSPOSE_ENVS.has(T.name)) {
    return { why: 'Place the caret inside a tabular, tabular*, or tabularx table.' };
  }
  const dataRows = T.rows.filter((r) => r.kind === 'row');
  if (!dataRows.length) return { why: 'Table has no data rows.' };

  const R = dataRows.length;
  const C = dataRows[0].cells.length;
  if (!C) return { why: 'Table has no columns.' };

  for (const row of dataRows) {
    if (row.cells.length !== C) {
      return { why: 'Cannot transpose an irregular table with varying column counts.' };
    }
    for (const cell of row.cells) {
      const raw = src.slice(cell.cs, cell.ce);
      if (cell.span > 1 || cell.mc || cell.mr || /\\(?:multicolumn|multirow)(?![A-Za-z@])/.test(raw)) {
        return { why: 'Cannot transpose a table containing \\multicolumn or \\multirow.' };
      }
    }
  }

  const grid = dataRows.map((row) => row.cells.map((cell) => src.slice(cell.cs, cell.ce).trim()));
  const transposed = [];
  for (let c = 0; c < C; c++) {
    const newRow = [];
    for (let r = 0; r < R; r++) newRow.push(grid[r][c]);
    transposed.push(newRow);
  }

  // Build updated column spec for R columns
  const oldSpec = src.slice(T.specS, T.specE);
  const hasBars = /\|/.test(oldSpec);
  const colTokens = (T.spec && T.spec.cols && T.spec.cols.length)
    ? T.spec.cols.map((col) => {
        const s = col.s != null && col.e != null ? src.slice(col.s, col.e) : (col.kind || 'l');
        return s.trim() || 'l';
      })
    : ['l'];
  const firstAlign = colTokens[0] || 'l';
  const restAlign = colTokens.length > 1 ? colTokens[colTokens.length - 1] : firstAlign;
  const newCols = [];
  for (let r = 0; r < R; r++) newCols.push(r === 0 ? firstAlign : restAlign);
  const newSpec = hasBars ? '|' + newCols.join('|') + '|' : newCols.join('');

  // Detect rule style (booktabs vs hline vs none)
  const allLeads = [...dataRows.flatMap((r) => r.lead), ...((T.tail && T.tail.lead) || [])];
  const isBooktabs = allLeads.some((x) => x.name === 'toprule' || x.name === 'midrule' || x.name === 'bottomrule');
  const hasHline = allLeads.some((x) => x.name === 'hline');

  const eol = T.eol || '\n';
  const ind = indentBefore(src, dataRows[0].cs) || '  ';
  const endInd = indentBefore(src, T.bodyE);
  const lines = [];
  if (isBooktabs) lines.push(ind + '\\toprule');
  else if (hasHline) lines.push(ind + '\\hline');

  for (let i = 0; i < transposed.length; i++) {
    lines.push(ind + transposed[i].join(' & ') + ' \\\\');
    if (i === 0 && transposed.length > 1) {
      if (isBooktabs) lines.push(ind + '\\midrule');
      else if (hasHline) lines.push(ind + '\\hline');
    }
  }

  if (isBooktabs) lines.push(ind + '\\bottomrule');
  else if (hasHline) lines.push(ind + '\\hline');

  const newBody = eol + lines.join(eol) + eol + endInd;

  return {
    edits: [
      { s: T.specS, e: T.specE, t: newSpec },
      { s: T.bodyS, e: T.bodyE, t: newBody },
    ],
  };
}

export const EQ_ENVS = [
  { id: 'equation', label: 'equation', desc: 'Numbered single-line equation', numbered: true, ams: false },
  { id: 'equation*', label: 'equation*', desc: 'Unnumbered single-line equation', numbered: false, ams: true },
  { id: 'align', label: 'align', desc: 'Aligned multi-row equations, numbered', numbered: true, ams: true },
  { id: 'align*', label: 'align*', desc: 'Aligned multi-row equations, unnumbered', numbered: false, ams: true },
  { id: 'gather', label: 'gather', desc: 'Centered multi-row equations, numbered', numbered: true, ams: true },
  { id: 'gather*', label: 'gather*', desc: 'Centered multi-row equations, unnumbered', numbered: false, ams: true },
  { id: 'multline', label: 'multline', desc: 'One long equation split across lines, numbered', numbered: true, ams: true },
  { id: '\\[', label: '\\[ ... \\]', desc: 'Unnumbered display math brackets', numbered: false, ams: false },
];

const DISPLAY_ENV_RE = /\\begin\s*\{(equation\*?|align\*?|gather\*?|multline\*?|flalign\*?|displaymath)\}([\s\S]*?)\\end\s*\{\1\}/g;
const DISPLAY_BRACK_RE = /\\\[[\s\S]*?\\\]/g;
const DISPLAY_DOLLAR_RE = /\$\$[\s\S]*?\$\$/g;

// Find a display equation containing or directly adjacent to the caret.
export function findDisplayEquationAt(app, at) {
  if (!app) return null;
  // 1. Open math popover or right-clicked equation
  if (app.eqTarget) {
    const T = app.eqTarget();
    if (T && T.display && T.info) {
      const src = app.src(T.f);
      const d = displayDelims(src, T);
      if (d) return { f: T.f, s: T.s, e: T.e, d, current: d.kind === 'env' ? d.name : d.kind };
    }
  }
  // 2. Selected math atom
  if (app.eqSelected) {
    const T = app.eqSelected();
    if (T && T.display) {
      const src = app.src(T.f);
      const d = displayDelims(src, T);
      if (d) return { f: T.f, s: T.s, e: T.e, d, current: d.kind === 'env' ? d.name : d.kind };
    }
  }
  // 3. Scan source around caret (inside or adjacent within 16 chars / same block)
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (!c || c.ghost || c.f == null) return null;
  const f = c.f;
  const src = app.src(f);
  if (typeof src !== 'string') return null;
  const masked = maskIgnored(src);

  const candidates = [];
  for (const re of [DISPLAY_ENV_RE, DISPLAY_BRACK_RE, DISPLAY_DOLLAR_RE]) {
    re.lastIndex = 0;
    for (let m; (m = re.exec(masked));) {
      const s = m.index, e = s + m[0].length;
      const inside = s <= c.b && e >= c.a;
      const dist = inside ? 0 : (c.b < s ? s - c.b : c.a - e);
      if (dist <= 16) {
        const d = displayDelims(src, { s, e });
        if (d) candidates.push({ f, s, e, d, current: d.kind === 'env' ? d.name : d.kind, dist });
      }
    }
  }
  if (!candidates.length) return null;
  candidates.sort((x, y) => x.dist - y.dist);
  return candidates[0];
}

export function convertEquationEnvEdits(src, eq, targetEnv) {
  if (!eq || !eq.d) return [];
  return kindEdits(src, { s: eq.s, e: eq.e }, eq.d, targetEnv) || [];
}
