// Power-user UI/UX wave 58: SI Units, Numbers & Ranges Hygiene (Tell Me only).
//   - Wrap Number or Quantity in siunitx (\num / \qty)
//   - Escape Bare Percent Signs After Digits (\%)
//   - Audit Numbers, Units, Percents & Numeric Ranges (read-only modal with Jump buttons)
// Comments, verbatim and the preamble are never touched. Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, packages, groupEnd } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { bodyRange, maskMath } from './secflow.js';

// Mask verbatim-like environments and \verb|...| WITHOUT masking % comments,
// so we can distinguish digit-attached bare % (e.g. 12.5%) from real LaTeX comments.
const VERBATIM_ENVS = ['verbatim', 'verbatim*', 'Verbatim', 'lstlisting', 'minted', 'alltt', 'comment'];

function maskVerbatimOnly(src) {
  const arr = src.split('');
  const blank = (s, e) => {
    for (let i = s; i < e && i < arr.length; i++) if (arr[i] !== '\n') arr[i] = ' ';
  };
  for (const env of VERBATIM_ENVS) {
    const esc = env.replace(/\*/g, '\\*');
    const re = new RegExp('\\\\begin\\{' + esc + '\\}[\\s\\S]*?\\\\end\\{' + esc + '\\}', 'g');
    let m;
    while ((m = re.exec(src))) blank(m.index, m.index + m[0].length);
  }
  // Inline \verb*?<delim>...<delim>
  const verbRe = /\\verb\*?([^A-Za-z\s])/g;
  let vm;
  while ((vm = verbRe.exec(src))) {
    const delim = vm[1];
    const start = vm.index;
    const endIdx = src.indexOf(delim, start + vm[0].length);
    if (endIdx >= 0) {
      blank(start, endIdx + 1);
      verbRe.lastIndex = endIdx + 1;
    }
  }
  return arr.join('');
}

// Find all unescaped % signs immediately following a digit [0-9] within [rangeStart, rangeEnd),
// strictly skipping verbatim environments, already-escaped \%, and real LaTeX comments
// (any % NOT preceded by a digit starts a comment to end of line).
export function findBarePercents(src, rangeStart, rangeEnd) {
  const vmasked = maskVerbatimOnly(src);
  const hits = [];
  let i = rangeStart;
  while (i < rangeEnd) {
    // Find line bounds [lineStart, lineEnd)
    const nl = src.indexOf('\n', i);
    const lineEnd = nl < 0 || nl >= rangeEnd ? rangeEnd : nl;
    let j = i;
    while (j < lineEnd) {
      const ch = vmasked[j];
      if (ch === '\\') {
        // Skip escaped character (handles \\ and \% cleanly)
        j += 2;
        continue;
      }
      if (ch === '%') {
        const prev = j > 0 ? vmasked[j - 1] : '';
        if (/[0-9]/.test(prev)) {
          hits.push({ pos: j, line: lineOf(src, j) });
          j++;
          continue;
        }
        // Not preceded by a digit -> real LaTeX comment, ignore rest of this line
        break;
      }
      j++;
    }
    i = nl < 0 ? rangeEnd : nl + 1;
  }
  return hits;
}

// ---- 1. Wrap Number or Quantity in siunitx (\num / \qty) ----------------------------------------

const NUM_CORE = '[+-]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?(?:[eE][+-]?\\d+)?';
const SEL_QTY_RE = new RegExp(
  '^(' + NUM_CORE + ')(?:\\s*(\\\\?%)|\\s+([A-Za-z\\u00b5\\u03bc\\u00b0\\\\][A-Za-z0-9/^._\\-\\s\\u00b5\\u03bc\\u00b0\\\\]*))?$'
);

function alreadyWrappedInSiunitx(masked, s) {
  const before = masked.slice(Math.max(0, s - 20), s);
  return /\\(?:num|qty|SI|si)\s*(?:\[[^\]]*\])?\s*\{\s*$/.test(before);
}

export function wrapNumberInSiunitxEdits(src, selA, selB) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  let a = Math.min(selA, selB), b = Math.max(selA, selB);

  if (b > a) {
    // Trim outer whitespace from selection
    while (a < b && /\s/.test(src[a])) a++;
    while (b > a && /\s/.test(src[b - 1])) b--;
    if (a >= b) return { edits: [], error: 'nonumber' };
    const text = src.slice(a, b);
    const m = SEL_QTY_RE.exec(text);
    if (!m) return { edits: [], error: 'nonumber' };
    const num = m[1];
    const pct = m[2];
    const unit = m[3] ? m[3].trim() : '';
    let replacement, kind;
    if (pct) {
      replacement = '\\qty{' + num + '}{\\percent}';
      kind = 'qty';
    } else if (unit) {
      replacement = '\\qty{' + num + '}{' + unit + '}';
      kind = 'qty';
    } else {
      replacement = '\\num{' + num + '}';
      kind = 'num';
    }
    return {
      edits: [{ s: a, e: b, t: replacement }],
      caret: a + replacement.length,
      kind,
      num,
      unit: pct ? '\\percent' : unit,
    };
  }

  // Empty selection: find number at/touching caret
  const vmasked = maskVerbatimOnly(src);
  // Check that caret is not in a verbatim block
  if (a < src.length && vmasked[a] === ' ' && src[a] !== ' ' && src[a] !== '\t') {
    return { edits: [], error: 'nonumber' };
  }
  const lineStart = src.lastIndexOf('\n', a - 1) + 1;
  const nl = src.indexOf('\n', a);
  const lineEnd = nl < 0 ? src.length : nl;
  const line = vmasked.slice(lineStart, lineEnd);
  const rel = a - lineStart;

  // Reject if caret is inside a real comment on this line
  for (let j = 0; j < rel; j++) {
    if (line[j] === '\\') { j++; continue; }
    if (line[j] === '%' && !(j > 0 && /[0-9]/.test(line[j - 1]))) {
      return { edits: [], error: 'nonumber' };
    }
  }

  const re = new RegExp(NUM_CORE, 'g');
  let m;
  let found = null;
  while ((m = re.exec(line))) {
    const s = m.index;
    const e = s + m[0].length;
    if (s <= rel && rel <= e) {
      found = { s: lineStart + s, e: lineStart + e, num: m[0] };
      break;
    }
  }
  if (!found) return { edits: [], error: 'nonumber' };
  if (alreadyWrappedInSiunitx(masked, found.s)) {
    return { edits: [], error: 'already' };
  }

  // Check if immediately followed by % or \% (with optional single space)
  let end = found.e;
  const after = src.slice(found.e, lineEnd);
  const pctMatch = /^ ?(\\%|%)/.exec(after);
  if (pctMatch) {
    end = found.e + pctMatch[0].length;
    const replacement = '\\qty{' + found.num + '}{\\percent}';
    return {
      edits: [{ s: found.s, e: end, t: replacement }],
      caret: found.s + replacement.length,
      kind: 'qty',
      num: found.num,
      unit: '\\percent',
    };
  }

  const replacement = '\\num{' + found.num + '}';
  return {
    edits: [{ s: found.s, e: found.e, t: replacement }],
    caret: found.s + replacement.length,
    kind: 'num',
    num: found.num,
    unit: '',
  };
}

// ---- 2. Escape Bare Percent Signs After Digits (\%) ---------------------------------------------

export function convertBarePercentsEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const [bs, be] = bodyRange(src, masked);
  const hasSelection = b > a;
  const rangeStart = hasSelection ? Math.max(a, bs) : bs;
  const rangeEnd = hasSelection ? Math.min(b, be) : be;
  if (rangeStart >= rangeEnd) {
    return { edits: [], count: 0, scope: hasSelection ? 'selection' : 'document' };
  }
  const hits = findBarePercents(src, rangeStart, rangeEnd);
  const edits = hits.map((h) => ({ s: h.pos, e: h.pos + 1, t: '\\%' }));
  return {
    edits,
    count: edits.length,
    scope: hasSelection ? 'selection' : 'document',
  };
}

// ---- 3. Audit Numbers, Units, Percents & Numeric Ranges -----------------------------------------

const SKIP_ARG_CMDS = new Set([
  'label', 'ref', 'eqref', 'cref', 'Cref', 'pageref', 'autoref', 'nameref',
  'cite', 'citep', 'citet', 'citealp', 'citealt', 'autocite', 'parencite', 'textcite',
  'url', 'href', 'includegraphics', 'input', 'include', 'bibliography', 'addbibresource',
  'definecolor', 'colorlet', 'documentclass', 'usepackage', 'bibliographystyle',
]);

function maskSkippedCommandArgs(masked) {
  const arr = masked.split('');
  const re = /\\([A-Za-z@]+)/g;
  let m;
  while ((m = re.exec(masked))) {
    if (!SKIP_ARG_CMDS.has(m[1])) continue;
    let i = m.index + m[0].length;
    while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;
    // Skip optional [...]
    while (masked[i] === '[') {
      const g = groupEnd(masked, i);
      if (g < 0) break;
      i = g;
      while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;
    }
    if (masked[i] === '{') {
      const g = groupEnd(masked, i);
      if (g > 0) {
        for (let k = i; k < g; k++) if (arr[k] !== '\n') arr[k] = ' ';
        re.lastIndex = g;
      }
    }
  }
  return arr.join('');
}

function hasSiunitxPackage(src) {
  const end = preambleEnd(src);
  if (end < 0) return false;
  for (const p of packages(src, end)) {
    for (const n of p.names) {
      if (n.name === 'siunitx') return true;
    }
  }
  return false;
}

export function auditNumbersUnitsAndRanges(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const [bs, be] = bodyRange(src, masked);
  const rows = [];
  const counts = { ranges: 0, percents: 0, siunitx: 0 };

  // (a) Numeric ranges with single hyphen instead of en-dash (e.g. 10-20, 2010-2020, pp. 12-15)
  const proseMask = maskSkippedCommandArgs(maskMath(src, masked));
  const bodyProse = proseMask.slice(bs, be);
  const rangeRe = /(?<![A-Za-z0-9\\\-])(\d+)-(\d+)(?![A-Za-z0-9\-])/g;
  let rm;
  while ((rm = rangeRe.exec(bodyProse))) {
    const pos = bs + rm.index;
    const line = lineOf(src, pos);
    counts.ranges++;
    rows.push({
      title: 'Line ' + line + ' \u00b7 Hyphen in numeric range: ' + rm[0],
      detail: 'Use an en-dash (' + rm[1] + '--' + rm[2] + ') instead of a single hyphen.',
      pos,
    });
  }

  // (b) Unescaped digit-attached %
  const barePcts = findBarePercents(src, bs, be);
  for (const h of barePcts) {
    counts.percents++;
    const snippetStart = Math.max(bs, h.pos - 8);
    const snippetEnd = Math.min(be, h.pos + 12);
    const snippet = src.slice(snippetStart, snippetEnd).replace(/\s+/g, ' ').trim();
    rows.push({
      title: 'Line ' + h.line + ' \u00b7 Unescaped % after digit',
      detail: 'Escape as \\% so LaTeX does not comment out the rest of the line: "' + snippet + '"',
      pos: h.pos,
    });
  }

  // (c) \num / \qty / \SI / \si / \ang used without \usepackage{siunitx}
  if (!hasSiunitxPackage(src)) {
    const siRe = /\\(num|qty|SI|si|ang|numrange|qtyrange)(?![A-Za-z@])/g;
    siRe.lastIndex = bs;
    let sm;
    while ((sm = siRe.exec(masked)) && sm.index < be) {
      const line = lineOf(src, sm.index);
      counts.siunitx++;
      rows.push({
        title: 'Line ' + line + ' \u00b7 \\' + sm[1] + ' used without \\usepackage{siunitx}',
        detail: 'Add \\usepackage{siunitx} to the preamble to compile \\' + sm[1] + '{...}.',
        pos: sm.index,
      });
    }
  }

  rows.sort((x, y) => x.pos - y.pos);
  return { rows, ...counts };
}

export function openNumbersUnitsRangesAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditNumbersUnitsAndRanges(src);
  if (!r.rows.length) {
    if (app.toast) app.toast('No number, unit, percent, or range issues found in ' + f + '.');
    return true;
  }
  const summary = 'Numbers & units: ' + r.ranges + ' hyphen range' + (r.ranges === 1 ? '' : 's')
    + ' \u00b7 ' + r.percents + ' bare %'
    + ' \u00b7 ' + r.siunitx + ' missing siunitx';
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(
    app,
    f,
    'pop-units58-audit',
    'Audit Numbers, Units, Percents & Numeric Ranges',
    summary,
    rows,
    'No number, unit, percent, or range issues found.'
  );
}
