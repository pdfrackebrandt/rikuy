// Power-user UI/UX wave 63: Econometrics tables, booktabs & panel-divider ergonomics (Tell Me only).
//   - Insert Booktabs Panel Header Row
//   - Insert Table Notes Minipage Footer
//   - Audit Booktabs & Table Notes (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { braceArg } from './urlergo60.js';
import { findEnvironments } from './eqalign60.js';

const TABULARS = ['tabular', 'tabular*', 'tabularx', 'longtable', 'longtable*', 'array'];
const TABLES = ['table', 'table*', 'threeparttable', 'sidewaystable', 'sidewaystable*'];

function skipSpaces(src, i) {
  while (i < src.length && /\s/.test(src[i])) i++;
  return i;
}

// The column spec {..} of a tabular-like environment: { s, e } (inside the braces), or null.
export function columnSpec(src, env) {
  let i = skipSpaces(src, env.bodyStart);
  const widthFirst = env.name === 'tabular*' || env.name === 'tabularx';
  if (widthFirst) { const w = braceArg(src, i); if (!w) return null; i = skipSpaces(src, w.close); }
  if (src[i] === '[') { const e = src.indexOf(']', i); if (e < 0) return null; i = skipSpaces(src, e + 1); }
  const g = braceArg(src, i);
  return g ? { s: g.open + 1, e: g.close - 1 } : null;
}

// Number of columns a tabular column specification declares.
export function countColumns(spec) {
  spec = String(spec || '');
  let n = 0;
  const group = (i) => { const g = braceArg(spec, i); return g; };
  let i = 0;
  while (i < spec.length) {
    const c = spec[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '|' || c === ':') { i++; continue; }
    if (c === '@' || c === '!' || c === '>' || c === '<') {
      i = skipSpaces(spec, i + 1);
      const g = group(i);
      i = g ? g.close : i + 1;
      continue;
    }
    if (c === '*') {
      i = skipSpaces(spec, i + 1);
      let k = 1;
      const kg = group(i);
      if (kg) { k = parseInt(spec.slice(kg.open + 1, kg.close - 1), 10) || 1; i = skipSpaces(spec, kg.close); }
      const sg = group(i);
      if (sg) { n += k * countColumns(spec.slice(sg.open + 1, sg.close - 1)); i = sg.close; }
      else i++;
      continue;
    }
    if ('lcrpmbXSs'.includes(c)) {
      n++;
      i = skipSpaces(spec, i + 1);
      if ('pmbSs'.includes(c)) { const g = group(i); if (g) i = g.close; }
      continue;
    }
    if (c === 'D') { // dcolumn D{.}{.}{3}
      n++; i++;
      for (let k = 0; k < 3; k++) { i = skipSpaces(spec, i); const g = group(i); if (g) i = g.close; }
      continue;
    }
    if (c === '\\') { i += 2; continue; }
    i++;
  }
  return n;
}

function innermost(envs, pos) {
  let best = null;
  for (const e of envs) {
    if (pos >= e.start && pos <= e.end && (!best || e.start > best.start)) best = e;
  }
  return best;
}

function lineBounds(src, pos) {
  const ls = src.lastIndexOf('\n', pos - 1) + 1;
  let le = src.indexOf('\n', pos);
  if (le < 0) le = src.length;
  return [ls, le];
}

// ---- 1. Insert Booktabs Panel Header Row --------------------------------------------------------

export function insertPanelHeaderEdits(src, pos) {
  src = String(src || '');
  const eol = eolOf(src);
  const tabs = findEnvironments(src, TABULARS);
  const tab = innermost(tabs, pos);
  let n = 3, letter = 'A';
  if (tab) {
    const spec = columnSpec(src, tab);
    const c = spec ? countColumns(src.slice(spec.s, spec.e)) : 0;
    n = c > 0 ? c : 3;
    const body = maskIgnoredExtended(src).slice(tab.bodyStart, tab.bodyEnd);
    let max = 0;
    for (const m of body.matchAll(/Panel\s+([A-Z])(?![A-Za-z])/g)) max = Math.max(max, m[1].charCodeAt(0) - 64);
    if (max > 0) letter = String.fromCharCode(Math.min(90, 65 + max));
  }
  const title = 'Panel title';
  const row = '\\midrule' + eol + '\\multicolumn{' + n + '}{l}{\\textit{Panel ' + letter + ': ' + title + '}} \\\\';
  const [ls, le] = lineBounds(src, pos);
  const lineText = src.slice(ls, le);
  let edits, at;
  if (lineText.trim() === '' && pos >= ls && pos <= le) {
    // empty line: replace it
    const indent = /^[ \t]*/.exec(lineText)[0];
    const t = indent + row.replace(/\n/g, eol + indent);
    edits = [{ s: ls, e: le, t }];
    at = ls + t.indexOf(title);
  } else if (src.slice(pos, le).trim() === '' ) {
    // caret at end of a content line: add below
    const indent = /^[ \t]*/.exec(lineText)[0];
    const t = eol + indent + row.replace(/\n/g, eol + indent);
    edits = [{ s: le, e: le, t }];
    at = le + t.indexOf(title);
  } else if (src.slice(ls, pos).trim() === '') {
    const indent = /^[ \t]*/.exec(lineText)[0];
    const t = indent + row.replace(/\n/g, eol + indent) + eol;
    edits = [{ s: ls, e: ls, t }];
    at = ls + t.indexOf(title);
  } else {
    // mid-line: split the line
    const t = eol + row + eol;
    edits = [{ s: pos, e: pos, t }];
    at = pos + t.indexOf(title);
  }
  return { edits, sel: { a: at, b: at + title.length }, columns: n, letter, inTabular: !!tab };
}

// ---- 2. Insert Table Notes Minipage Footer ------------------------------------------------------

const NOTES_BODY = "\\footnotesize \\textit{Notes:} Standard errors in parentheses. $^{***} p<0.01$, $^{**} p<0.05$, $^{*} p<0.10$.";

export function insertTableNotesEdits(src, pos) {
  src = String(src || '');
  const eol = eolOf(src);
  const masked = maskIgnoredExtended(src);
  const tpts = findEnvironments(src, ['threeparttable', 'threeparttablex', 'ThreePartTable']);
  const tables = findEnvironments(src, TABLES);
  const tabs = findEnvironments(src, TABULARS);
  const tpt = innermost(tpts, pos);
  const table = innermost(tables, pos);
  const block = (mode) => mode === 'threeparttable'
    ? '\\begin{tablenotes}' + eol + '  \\footnotesize \\item \\textit{Notes:} Standard errors in parentheses. $^{***} p<0.01$, $^{**} p<0.05$, $^{*} p<0.10$.' + eol + '\\end{tablenotes}'
    : '\\begin{minipage}{\\linewidth}' + eol + '  ' + NOTES_BODY + eol + '\\end{minipage}';

  const container = tpt || table;
  if (container) {
    const mode = tpt ? 'threeparttable' : 'minipage';
    // the tabular ending last inside the container (top-level in it)
    const inner = tabs.filter((t) => t.start >= container.bodyStart && t.end <= container.bodyEnd);
    let at;
    if (inner.length) {
      at = Math.max(...inner.map((t) => t.end));
    } else {
      at = container.bodyEnd;
      while (at > container.bodyStart && /\s/.test(src[at - 1])) at--;
    }
    const t = eol + block(mode);
    const k = at + t.indexOf('Standard errors');
    return { edits: [{ s: at, e: at, t }], sel: { a: k, b: k + 'Standard errors'.length }, mode };
  }
  // outside a table: at the caret
  const t = block('minipage');
  const pre = pos > 0 && src[pos - 1] !== '\n' ? eol : '';
  const post = pos < src.length && src[pos] !== '\n' ? eol : '';
  const text = pre + t + post;
  const k = pos + text.indexOf('Standard errors');
  void masked;
  return { edits: [{ s: pos, e: pos, t: text }], sel: { a: k, b: k + 'Standard errors'.length }, mode: 'caret' };
}

// ---- 3. Audit Booktabs & Table Notes (read-only) ------------------------------------------------

export function auditBooktabsNotes(mainSrc, src) {
  mainSrc = String(mainSrc || '');
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const rows = [];
  const add = (kind, title, detail, pos) => rows.push({ kind, title, detail, pos, line: lineOf(src, pos) });

  const tabs = findEnvironments(src, TABULARS);
  const tables = findEnvironments(src, TABLES);
  // outermost tabular-likes (skip nested ones for notes checks)
  const topTabs = tabs.filter((t) => !tabs.some((o) => o !== t && o.start < t.start && o.end > t.end) && !tables.some((o) => o.start < t.start && o.end > t.end));

  for (const t of tabs) {
    const body = masked.slice(t.bodyStart, t.bodyEnd);
    for (const m of body.matchAll(/\\hline(?![A-Za-z@])/g)) {
      const p = t.bodyStart + m.index;
      add('hline', '\\hline in ' + t.name, 'Line ' + lineOf(src, p) + ': use booktabs \\toprule / \\midrule / \\bottomrule instead of \\hline.', p);
    }
    for (const m of body.matchAll(/\\cline\s*\{/g)) {
      const p = t.bodyStart + m.index;
      add('cline', '\\cline in ' + t.name, 'Line ' + lineOf(src, p) + ': prefer booktabs \\cmidrule{...} to \\cline{...}.', p);
    }
    const spec = columnSpec(src, t);
    if (spec) {
      const s = src.slice(spec.s, spec.e);
      const k = s.indexOf('|');
      if (k >= 0) add('vbar', 'Vertical bar in ' + t.name + ' column spec', 'Line ' + lineOf(src, spec.s + k) + ': booktabs tables drop vertical rules (|); remove them from {' + s.trim() + '}.', spec.s + k);
    }
  }

  const usesBooktabs = /\\(toprule|midrule|bottomrule|cmidrule)(?![A-Za-z@])/.test(masked);
  const hasBooktabs = /\\(usepackage|RequirePackage)\s*(\[[^\]]*\])?\s*\{[^}]*\bbooktabs\b[^}]*\}/.test(maskIgnoredExtended(mainSrc))
    || /\\(usepackage|RequirePackage)\s*(\[[^\]]*\])?\s*\{[^}]*\bbooktabs\b[^}]*\}/.test(masked)
    || /\\(toprule|bottomrule)\s*$/.test('') ;
  if (tabs.length && !hasBooktabs) {
    const cls = /booktabs|revtex|beamer|achemso|elsarticle/.test((/\\documentclass\s*(\[[^\]]*\])?\s*\{([^}]*)\}/.exec(maskIgnoredExtended(mainSrc)) || [])[2] || '');
    if (!cls) {
      const p = usesBooktabs ? masked.search(/\\(toprule|midrule|bottomrule|cmidrule)(?![A-Za-z@])/) : tabs[0].start;
      add('no-booktabs', 'Missing \\usepackage{booktabs}', (usesBooktabs ? 'Booktabs rules are used but ' : 'Tables are used but ') + 'booktabs is not loaded in the preamble.', p);
    }
  }

  const noteRe = /\\textit\{Notes?:?\}|\\emph\{Notes?:?\}|\\textbf\{Notes?:?\}|\bNotes?:|\\begin\{tablenotes\}|Standard errors|\$\^\{?\*|\^\{?\\ast|\\sym\{?\*/i;
  for (const t of tables) {
    if (tables.some((o) => o !== t && o.start < t.start && o.end > t.end)) continue;
    if (t.name === 'threeparttable' && tables.some((o) => o !== t && o.start < t.start && o.end > t.end)) continue;
    const body = src.slice(t.bodyStart, t.bodyEnd);
    if (!/\\begin\s*\{(tabular|tabular\*|tabularx|longtable)/.test(body) && t.name !== 'threeparttable') continue;
    if (!noteRe.test(body)) add('no-notes', 'Table without notes', 'Line ' + lineOf(src, t.start) + ': ' + t.name + ' has no notes or significance-star legend (e.g. \\textit{Notes:} $^{***} p<0.01$ ...).', t.start);
  }
  for (const t of topTabs) {
    const body = src.slice(t.start, t.end);
    if (!noteRe.test(body) && t.name.startsWith('longtable')) add('no-notes', 'Longtable without notes', 'Line ' + lineOf(src, t.start) + ': longtable has no notes or significance-star legend.', t.start);
  }

  rows.sort((x, y) => x.pos - y.pos);
  return { rows, tables: tables.length + topTabs.length };
}

export function openBooktabsNotesAudit(app, f, mainSrc, src) {
  const res = auditBooktabsNotes(mainSrc, src);
  const n = res.rows.length;
  const summary = n + ' booktabs / table notes ' + (n === 1 ? 'issue' : 'issues');
  return openAuditPop(app, f, 'pop-econpan63', 'Booktabs & Table Notes Audit', summary, res.rows, 'Booktabs rules and table notes look clean in ' + f + '.');
}
