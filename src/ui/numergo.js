// Power-user UI/UX wave 48: Numbers, Units & siunitx Formatting (Tell Me only).
//   - Wrap Selected Numbers in \num{...} (adding \usepackage{siunitx} if missing)
//   - Convert Numeric Columns to siunitx S Columns (wraps non-numeric header cells in {...})
//   - Audit Numbers, Percentages & Units Consistency (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { stripComments, groupEnd, usePackages, preambleEnd } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

const VERB_ENVS = ['verbatim', 'verbatim*', 'lstlisting', 'minted'];
const SKIP_ARG_CMDS = new Set([
  'num', 'qty', 'SI', 'si', 'ang', 'numlist', 'numrange', 'qtylist', 'qtyrange', 'SIlist', 'SIrange',
  'section', 'subsection', 'subsubsection', 'chapter', 'part', 'paragraph', 'subparagraph',
  'label', 'ref', 'eqref', 'pageref', 'cref', 'Cref', 'autoref', 'nameref',
  'cite', 'citep', 'citet', 'citealp', 'citealt', 'autocite', 'textcite', 'parencite', 'nocite',
  'usepackage', 'RequirePackage', 'documentclass', 'begin', 'end',
  'includegraphics', 'input', 'include', 'bibliography', 'addbibresource', 'bibliographystyle',
  'url', 'href', 'path', 'color', 'textcolor', 'definecolor',
  'vspace', 'hspace', 'setlength', 'addtolength', 'setcounter', 'addtocounter', 'stepcounter',
  'newglossaryentry', 'gls', 'Gls', 'glspl', 'Glspl', 'acrshort', 'acrlong', 'acrfull',
  'sisetup', 'tikzset', 'pgfplotsset', 'hypersetup', 'geometry',
]);

function blankRange(chars, s, e) {
  for (let i = Math.max(0, s); i < Math.min(chars.length, e); i++) {
    if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' ';
  }
}

// Mask comments, verbatim/lstlisting/minted, \verb|...|, and specified command arguments.
function maskProtected(src, maskCmdArgs = true) {
  const noComments = stripComments(src);
  const chars = noComments.split('');

  // Mask verbatim environments
  for (const env of VERB_ENVS) {
    const esc = env.replace('*', '\\*');
    const re = new RegExp('\\\\begin\\{' + esc + '\\}[\\s\\S]*?\\\\end\\{' + esc + '\\}', 'g');
    let m;
    while ((m = re.exec(noComments))) blankRange(chars, m.index, m.index + m[0].length);
  }

  // Mask \verb*?<delim>...<delim>
  const verbRe = /\\verb\*?([^A-Za-z\s])/g;
  let vm;
  while ((vm = verbRe.exec(noComments))) {
    const d = vm[1];
    const end = noComments.indexOf(d, vm.index + vm[0].length);
    if (end >= 0) {
      blankRange(chars, vm.index, end + 1);
      verbRe.lastIndex = end + 1;
    }
  }

  if (maskCmdArgs) {
    const s2 = chars.join('');
    const cmdRe = /\\([A-Za-z@]+)\*?/g;
    let cm;
    while ((cm = cmdRe.exec(s2))) {
      const name = cm[1];
      if (!SKIP_ARG_CMDS.has(name)) continue;
      let i = cm.index + cm[0].length;
      // Consume up to 2 optional [...] and up to 2 required {...} arguments
      let opts = 0, reqs = 0;
      while (i < s2.length && (opts + reqs) < 4) {
        while (i < s2.length && (s2[i] === ' ' || s2[i] === '\t')) i++;
        if (s2[i] === '[' && opts < 2) {
          const ge = groupEnd(s2, i);
          if (ge < 0) break;
          i = ge;
          opts++;
          continue;
        }
        if (s2[i] === '{' && reqs < 2) {
          const ge = groupEnd(s2, i);
          if (ge < 0) break;
          i = ge;
          reqs++;
          // Most single-arg commands stop after 1 braced arg; 2-arg ones keep going
          if (reqs === 1 && !/^(qty|SI|numrange|qtyrange|SIrange|href|textcolor|setlength|addtolength|setcounter|addtocounter|newglossaryentry)$/.test(name)) break;
          continue;
        }
        break;
      }
      if (i > cm.index + cm[0].length) {
        blankRange(chars, cm.index, i);
        cmdRe.lastIndex = i;
      }
    }
  }

  return chars.join('');
}

const NUM_RE = /(?<![A-Za-z0-9_\\:{])([+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)(?![A-Za-z0-9_\\}:])/g;

export function wrapNumbersInSiunitxEdit(src, selA, selB, mainSrc) {
  const a = Math.min(selA, selB);
  const b = Math.max(selA, selB);
  const masked = maskProtected(src, true);

  let matches = [];
  if (b > a) {
    NUM_RE.lastIndex = 0;
    let m;
    while ((m = NUM_RE.exec(masked))) {
      const ms = m.index;
      const me = ms + m[1].length;
      if (ms >= a && me <= b) {
        matches.push({ s: ms, e: me, text: src.slice(ms, me) });
      }
    }
  } else {
    // Collapsed caret: wrap the number touching/under the caret
    NUM_RE.lastIndex = 0;
    let m;
    while ((m = NUM_RE.exec(masked))) {
      const ms = m.index;
      const me = ms + m[1].length;
      if (ms <= a && a <= me) {
        matches.push({ s: ms, e: me, text: src.slice(ms, me) });
        break;
      }
    }
  }

  if (!matches.length) return { error: 'no-numbers', inSel: b > a };

  const edits = matches.map((x) => ({ s: x.s, e: x.e, t: '\\num{' + x.text + '}' }));
  const pkgSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const pkgEdits = usePackages(pkgSrc, ['siunitx']);
  for (const pe of pkgEdits) edits.push({ ...pe, main: true });

  return { edits, count: matches.length, addedPkg: pkgEdits.length > 0, inSel: b > a };
}

// ---- Tabular S-column conversion --------------------------------------------------------------

const TAB_ENVS = new Set(['tabular', 'tabular*', 'tabularx']);

function findEnclosingTabular(src, pos) {
  const masked = stripComments(src);
  const re = /\\(begin|end)\s*\{(tabular\*?|tabularx)\}/g;
  const stack = [];
  let best = null;
  let m;
  while ((m = re.exec(masked))) {
    const kind = m[1], env = m[2];
    if (!TAB_ENVS.has(env)) continue;
    if (kind === 'begin') {
      let i = m.index + m[0].length;
      const skipWs = () => { while (i < masked.length && /\s/.test(masked[i])) i++; };
      skipWs();
      if (env === 'tabular*' || env === 'tabularx') {
        if (masked[i] !== '{') continue;
        const we = groupEnd(masked, i);
        if (we < 0) continue;
        i = we;
        skipWs();
      }
      if (masked[i] === '[') {
        const pe = groupEnd(masked, i);
        if (pe < 0) continue;
        i = pe;
        skipWs();
      }
      if (masked[i] !== '{') continue;
      const ce = groupEnd(masked, i);
      if (ce < 0) continue;
      stack.push({
        env,
        openStart: m.index,
        colSpecStart: i + 1,
        colSpecEnd: ce - 1,
        bodyStart: ce,
      });
    } else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].env === env) {
          const open = stack.splice(k, 1)[0];
          const closeEnd = m.index + m[0].length;
          if (open.openStart <= pos && pos <= closeEnd) {
            if (!best || (closeEnd - open.openStart) < (best.closeEnd - best.openStart)) {
              best = { ...open, bodyEnd: m.index, closeEnd };
            }
          }
          break;
        }
      }
    }
  }
  return best;
}

// Parse tabular column spec into column descriptors: [{ idx, ch, s, e, convertible }]
function parseColSpec(src, s, e) {
  const cols = [];
  let i = s;
  while (i < e) {
    const c = src[i];
    if (/\s/.test(c) || c === '|') { i++; continue; }
    if (c === '@' || c === '!' || c === '>' || c === '<') {
      i++;
      while (i < e && /\s/.test(src[i])) i++;
      if (i < e && src[i] === '{') {
        const ge = groupEnd(src, i);
        if (ge < 0) break;
        i = ge;
      }
      continue;
    }
    if (c === '*') {
      // *{n}{spec} - skip expansion for safety (don't corrupt repeated spec)
      i++;
      while (i < e && /\s/.test(src[i])) i++;
      if (i < e && src[i] === '{') {
        const g1 = groupEnd(src, i);
        if (g1 < 0) break;
        const n = parseInt(src.slice(i + 1, g1 - 1).trim(), 10) || 1;
        i = g1;
        while (i < e && /\s/.test(src[i])) i++;
        if (i < e && src[i] === '{') {
          const g2 = groupEnd(src, i);
          if (g2 < 0) break;
          for (let k = 0; k < n; k++) cols.push({ idx: cols.length, ch: '*', s: i, e: g2, convertible: false });
          i = g2;
        }
      }
      continue;
    }
    if (c === 'l' || c === 'c' || c === 'r' || c === 'S' || c === 'X') {
      const start = i;
      i++;
      if (c === 'S') {
        while (i < e && /\s/.test(src[i])) i++;
        if (i < e && src[i] === '[') {
          const ge = groupEnd(src, i);
          if (ge > 0) i = ge;
        }
      }
      cols.push({ idx: cols.length, ch: c, s: start, e: i, convertible: (c === 'l' || c === 'c' || c === 'r') });
      continue;
    }
    if (c === 'p' || c === 'm' || c === 'b' || c === 'w' || c === 'W') {
      const start = i;
      i++;
      if ((c === 'w' || c === 'W') && i < e && src[i] === '{') {
        const g1 = groupEnd(src, i);
        if (g1 > 0) i = g1;
      }
      if (i < e && src[i] === '{') {
        const ge = groupEnd(src, i);
        if (ge > 0) i = ge;
      }
      cols.push({ idx: cols.length, ch: c, s: start, e: i, convertible: false });
      continue;
    }
    i++;
  }
  return cols;
}

const RULE_RE = /\\(?:hline|toprule|midrule|bottomrule|addlinespace|cline\s*\{[^}]*\}|cmidrule(?:\([^)]*\))?\s*\{[^}]*\})\b/g;

function stripRuleCommands(s) {
  return s.replace(RULE_RE, '').trim();
}

// Parse tabular body into rows with exact cell [s, e] offsets in src.
function parseTabularRows(src, bodyStart, bodyEnd) {
  const body = src.slice(bodyStart, bodyEnd);
  const masked = stripComments(body);
  const rawRows = [];
  let start = 0;
  let brace = 0;
  for (let i = 0; i < masked.length; i++) {
    const c = masked[i];
    if (c === '\\') {
      if (masked[i + 1] === '\\' && brace === 0) {
        rawRows.push({ s: bodyStart + start, e: bodyStart + i });
        i += 2;
        if (masked[i] === '*') i++;
        while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;
        if (masked[i] === '[') {
          const close = masked.indexOf(']', i + 1);
          if (close >= 0) i = close + 1;
        }
        start = i;
        i--;
        continue;
      }
      i++;
      continue;
    }
    if (c === '{') brace++;
    else if (c === '}' && brace > 0) brace--;
  }
  if (start < body.length) rawRows.push({ s: bodyStart + start, e: bodyEnd });

  const rows = [];
  let sawMidrule = false;
  let sawInteriorHline = false;

  for (const rr of rawRows) {
    const raw = src.slice(rr.s, rr.e);
    const mRaw = stripComments(raw);
    const hasMid = /\\midrule\b/.test(mRaw);
    const hasHline = /\\hline\b/.test(mRaw);
    if (hasMid) sawMidrule = true;

    // Strip leading rule commands from cell 0's start offset
    let contentStart = rr.s;
    let lead = src.slice(contentStart, rr.e);
    let progressed = true;
    while (progressed) {
      progressed = false;
      const ws = lead.match(/^[\s\r\n]+/);
      if (ws) { contentStart += ws[0].length; lead = src.slice(contentStart, rr.e); progressed = true; continue; }
      const cm = lead.match(/^%[^\n]*/);
      if (cm) { contentStart += cm[0].length; lead = src.slice(contentStart, rr.e); progressed = true; continue; }
      const rm = lead.match(/^\\(?:hline|toprule|midrule|bottomrule|addlinespace|cline\s*\{[^}]*\}|cmidrule(?:\([^)]*\))?\s*\{[^}]*\})(?![A-Za-z])/);
      if (rm) { contentStart += rm[0].length; lead = src.slice(contentStart, rr.e); progressed = true; continue; }
    }

    const rowText = src.slice(contentStart, rr.e);
    const rowMasked = stripComments(rowText);
    if (!stripRuleCommands(rowMasked)) continue;

    // Split into cells by unescaped &
    const cells = [];
    let cs = 0;
    let b = 0;
    for (let i = 0; i < rowMasked.length; i++) {
      const c = rowMasked[i];
      if (c === '\\') { i++; continue; }
      if (c === '{') b++;
      else if (c === '}' && b > 0) b--;
      else if (c === '&' && b === 0) {
        cells.push(makeCell(src, contentStart + cs, contentStart + i));
        cs = i + 1;
      }
    }
    cells.push(makeCell(src, contentStart + cs, rr.e));
    rows.push({
      cells,
      afterMidrule: sawMidrule,
      hadLeadingHline: hasHline,
    });
    if (hasHline && rows.length > 1) sawInteriorHline = true;
  }

  // Classify header vs body rows
  const hasMidruleSplit = rows.some((r) => r.afterMidrule) && rows.some((r) => !r.afterMidrule);
  for (let i = 0; i < rows.length; i++) {
    if (hasMidruleSplit) {
      rows[i].isHeader = !rows[i].afterMidrule;
    } else if (sawInteriorHline) {
      const firstBody = rows.findIndex((r, idx) => idx > 0 && r.hadLeadingHline);
      rows[i].isHeader = firstBody > 0 ? i < firstBody : i === 0;
    } else {
      rows[i].isHeader = i === 0 && rows.length > 1;
    }
  }
  return rows;
}

function makeCell(src, rawS, rawE) {
  let s = rawS, e = rawE;
  while (s < e && /\s/.test(src[s])) s++;
  while (e > s && /\s/.test(src[e - 1])) e--;
  return { s, e, text: src.slice(s, e) };
}

function parseNumericCell(text) {
  let t = text.trim();
  if (!t) return null;
  if (/^\\multicolumn\b/.test(t)) return null;
  // Unwrap $...$ or \num{...}
  if (t.startsWith('$') && t.endsWith('$') && t.length > 2) t = t.slice(1, -1).trim();
  const numWrap = t.match(/^\\num(?:\[[^\]]*\])?\{([^}]+)\}$/);
  if (numWrap) t = numWrap[1].trim();
  const m = t.match(/^([+-]?(?:\d+(?:,\d{3})*(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)(\\%|%)?$/);
  if (!m) return null;
  const raw = m[1].replace(/,/g, '');
  const dot = raw.indexOf('.');
  let decimals = 0;
  if (dot >= 0) {
    const exp = raw.search(/[eE]/);
    decimals = (exp >= 0 ? exp : raw.length) - dot - 1;
  }
  return { raw, decimals };
}

function isBraced(t) {
  if (!t.startsWith('{') || !t.endsWith('}')) return false;
  return groupEnd(t, 0) === t.length;
}

export function formatTableNumbersSiunitxEdit(src, pos, mainSrc) {
  const tab = findEnclosingTabular(src, pos);
  if (!tab) return { error: 'not-in-tabular' };
  const cols = parseColSpec(src, tab.colSpecStart, tab.colSpecEnd);
  if (!cols.length) return { error: 'no-numeric-cols' };

  const rows = parseTabularRows(src, tab.bodyStart, tab.bodyEnd);
  const bodyRows = rows.filter((r) => !r.isHeader);
  const sampleRows = bodyRows.length ? bodyRows : rows;

  const numericColIndices = new Set();
  for (const col of cols) {
    if (!col.convertible) continue;
    let numCount = 0;
    let nonEmpty = 0;
    for (const r of sampleRows) {
      const cell = r.cells[col.idx];
      if (!cell || !cell.text || /^\\multicolumn\b/.test(cell.text)) continue;
      nonEmpty++;
      if (parseNumericCell(cell.text)) numCount++;
    }
    if (numCount > 0 && numCount / nonEmpty >= 0.8) {
      numericColIndices.add(col.idx);
    }
  }

  if (!numericColIndices.size) return { error: 'no-numeric-cols' };

  const edits = [];
  for (const col of cols) {
    if (numericColIndices.has(col.idx)) {
      edits.push({ s: col.s, e: col.e, t: 'S' });
    }
  }

  let headersWrapped = 0;
  for (const r of rows) {
    for (const idx of numericColIndices) {
      const cell = r.cells[idx];
      if (!cell || !cell.text) continue;
      if (/^\\multicolumn\b/.test(cell.text)) continue;
      if (isBraced(cell.text)) continue;
      if (r.isHeader || !parseNumericCell(cell.text)) {
        edits.push({ s: cell.s, e: cell.e, t: '{' + cell.text + '}' });
        headersWrapped++;
      }
    }
  }

  const pkgSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const pkgEdits = usePackages(pkgSrc, ['siunitx']);
  for (const pe of pkgEdits) edits.push({ ...pe, main: true });

  return {
    edits,
    colsConverted: numericColIndices.size,
    headersWrapped,
    addedPkg: pkgEdits.length > 0,
  };
}

// ---- Audit Numbers, Percentages & Units Consistency (read-only) -------------------------------

export function auditNumbersAndUnits(src) {
  const preEnd = preambleEnd(src);
  const bodyStart = preEnd >= 0 ? src.indexOf('}', preEnd) + 1 : 0;
  const masked = maskProtected(src, true);
  const noVerb = maskProtected(src, false);

  const issues = [];

  // 1. Bare scientific notation outside \num{}/\qty{}/\SI{}
  const sciRe = /(?<![A-Za-z0-9_\\:{])([+-]?\d+(?:\.\d+)?[eE][+-]?\d+)(?![A-Za-z0-9_\\}:])/g;
  sciRe.lastIndex = bodyStart;
  let m;
  while ((m = sciRe.exec(masked))) {
    const pos = m.index;
    const line = lineOf(src, pos);
    issues.push({
      pos,
      line,
      kind: 'sci',
      title: 'Bare scientific notation: ' + m[1],
      detail: 'line ' + line + ' · wrap in \\num{' + m[1] + '} for consistent siunitx typography',
    });
  }

  // 2. Inconsistent percentage styles (\% vs \qty{...}{\percent} / \SI{...}{\percent})
  const barePct = [];
  const siPct = [];
  const barePctRe = /\d\s*\\%/g;
  barePctRe.lastIndex = bodyStart;
  while ((m = barePctRe.exec(masked))) {
    barePct.push({ pos: m.index, line: lineOf(src, m.index), text: src.slice(m.index, m.index + m[0].length) });
  }
  const siPctRe = /\\(?:qty|SI)(?:\[[^\]]*\])?\{[^}]+\}\{(?:\\percent|\\%)\}/g;
  siPctRe.lastIndex = bodyStart;
  while ((m = siPctRe.exec(noVerb))) {
    siPct.push({ pos: m.index, line: lineOf(src, m.index), text: src.slice(m.index, m.index + m[0].length) });
  }
  if (barePct.length > 0 && siPct.length > 0) {
    for (const p of barePct) {
      issues.push({
        pos: p.pos,
        line: p.line,
        kind: 'pct',
        title: 'Mixed percentage style (\\% vs siunitx)',
        detail: 'line ' + p.line + ' · bare “' + p.text + '” alongside ' + siPct.length + ' siunitx \\percent call' + (siPct.length === 1 ? '' : 's'),
      });
    }
  }

  // 3. Inconsistent decimal precision across numeric columns in tables
  const tabRe = /\\begin\s*\{(tabular\*?|tabularx)\}/g;
  tabRe.lastIndex = bodyStart;
  while ((m = tabRe.exec(noVerb))) {
    const tab = findEnclosingTabular(src, m.index + 1);
    if (!tab) continue;
    const rows = parseTabularRows(src, tab.bodyStart, tab.bodyEnd);
    const bodyRows = rows.filter((r) => !r.isHeader);
    if (bodyRows.length < 2) continue;
    const maxCols = Math.max(...bodyRows.map((r) => r.cells.length));
    for (let c = 0; c < maxCols; c++) {
      const decs = new Map(); // decimals -> { cell, text }
      let numCount = 0;
      for (const r of bodyRows) {
        const cell = r.cells[c];
        if (!cell || !cell.text) continue;
        const parsed = parseNumericCell(cell.text);
        if (!parsed) continue;
        numCount++;
        if (!decs.has(parsed.decimals)) decs.set(parsed.decimals, { cell, text: cell.text });
      }
      if (numCount >= 2 && decs.size > 1) {
        const sorted = [...decs.keys()].sort((a, b) => a - b);
        const first = decs.get(sorted[0]);
        const second = decs.get(sorted[sorted.length - 1]);
        const line = lineOf(src, first.cell.s);
        issues.push({
          pos: first.cell.s,
          line,
          kind: 'precision',
          title: 'Inconsistent decimal precision in column ' + (c + 1),
          detail: 'line ' + line + ' · mixes ' + sorted.join(' & ') + ' decimal places (' + first.text + ' vs ' + second.text + ')',
        });
      }
    }
    tabRe.lastIndex = tab.closeEnd;
  }

  issues.sort((a, b) => a.pos - b.pos);
  return { issues };
}

export function openNumbersUnitsAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditNumbersAndUnits(src);
  const n = r.issues.length;
  const summary = 'Numbers & units audit: ' + n + (n === 1 ? ' issue' : ' issues');
  const rows = r.issues.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-numunits-audit48', 'Numbers, Percentages & Units Consistency', summary, rows, 'Numbers, percentages, and table decimal precision look consistent.');
}
