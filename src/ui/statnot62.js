// Power-user UI/UX wave 62: Econometrics & Statistical Notation Ergonomics (Tell Me only).
//   - Insert Expectation or Variance Operator (\mathbb{E}\left[ ... \mid X \right])
//   - Insert Hypothesis Test Pair (H_0 / H_1)
//   - Audit Math Operators & Roman Text (read-only)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function isEscaped(s, idx) {
  let bs = 0;
  for (let k = idx - 1; k >= 0 && s[k] === '\\'; k--) bs++;
  return (bs & 1) === 1;
}

export function bodyStartOf(src, masked) {
  const end = preambleEnd(src);
  if (end < 0) return 0;
  const m = /\\begin\{document\}/.exec(masked.slice(end));
  return m ? end + m.index + m[0].length : end;
}

const MATH_ENVS = [
  'math', 'displaymath', 'equation', 'equation*', 'align', 'align*', 'alignat', 'alignat*', 'flalign', 'flalign*',
  'gather', 'gather*', 'multline', 'multline*', 'eqnarray', 'eqnarray*', 'split', 'cases', 'dcases', 'aligned',
  'alignedat', 'gathered', 'array',
];

// All math-mode regions of the masked source as [{ s, e, inner (bool: pos must be strictly inside), kind }].
export function mathRegions(masked) {
  const out = [];
  const n = masked.length;
  const names = MATH_ENVS.map((x) => x.replace('*', '\\*')).join('|');
  const re = new RegExp('\\\\begin\\{(' + names + ')\\}[\\s\\S]*?\\\\end\\{\\1\\}', 'g');
  for (let m; (m = re.exec(masked));) {
    out.push({ s: m.index, e: m.index + m[0].length, kind: m[1], env: true });
  }
  let i = 0;
  while (i < n) {
    if (masked[i] === '\\') {
      const ch = masked[i + 1];
      if (ch === '(' || ch === '[') {
        const close = ch === '(' ? '\\)' : '\\]';
        let j = i + 2;
        let found = -1;
        while (j < n) {
          if (masked[j] === '\\' && masked[j + 1] === close[1] && !isEscaped(masked, j)) { found = j; break; }
          j++;
        }
        if (found >= 0) {
          out.push({ s: i, e: found + 2, kind: ch === '(' ? 'paren' : 'bracket' });
          i = found + 2;
          continue;
        }
      }
      i += 2;
      continue;
    }
    if (masked[i] === '$' && !isEscaped(masked, i)) {
      const dbl = masked[i + 1] === '$';
      let j = i + (dbl ? 2 : 1);
      let found = -1;
      while (j < n) {
        if (!dbl && masked[j] === '\n' && masked[j + 1] === '\n') break;
        if (masked[j] === '\\') { j += 2; continue; }
        if (masked[j] === '$') {
          if (dbl) { if (masked[j + 1] === '$') { found = j; break; } j++; continue; }
          found = j;
          break;
        }
        j++;
      }
      if (found >= 0) {
        out.push({ s: i, e: found + (dbl ? 2 : 1), kind: dbl ? 'ddollar' : 'dollar' });
        i = found + (dbl ? 2 : 1);
        continue;
      }
    }
    i++;
  }
  return out.sort((a, b) => a.s - b.s || b.e - a.e);
}

// Innermost math region containing [a, b] (caret right after an opening / before a closing delimiter counts).
export function mathRegionAt(regions, a, b) {
  let hit = null;
  for (const r of regions) {
    if (r.s < a && b < r.e) {
      if (!hit || (r.e - r.s) < (hit.e - hit.s)) hit = r;
    } else if (a === b && (a === r.s || a === r.e)) {
      // caret exactly on a delimiter: treat as outside only if not inside another region
    }
  }
  return hit;
}

// ---- 1. Insert Expectation or Variance Operator --------------------------------------------------

export function insertExpectationOperatorEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const regions = mathRegions(masked);
  const inMath = !!mathRegionAt(regions, a, b);
  let target = b > a ? src.slice(a, b).trim() : '';
  if (!target) target = 'Y';
  const core = '\\mathbb{E}\\left[ ' + target + ' \\mid X \\right]';
  const text = inMath ? core : ('$' + core + '$');
  const inner = text.indexOf(target, text.indexOf('\\left[ ') + 7);
  return {
    ok: true,
    inMath,
    target,
    edits: [{ s: a, e: b, t: text }],
    sel: { a: a + inner, b: a + inner + target.length },
  };
}

// ---- 2. Insert Hypothesis Test Pair --------------------------------------------------------------

function padLines(src, a, b, lines, eol) {
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n');
  return (needLead ? eol : '') + lines.join(eol) + (needTrail ? eol : '');
}

export function insertHypothesisTestPairEdits(src, selA, selB) {
  src = String(src || '');
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const inMath = !!mathRegionAt(mathRegions(masked), a, b);
  if (inMath) {
    const text = 'H_0: \\beta = 0 \\quad \\text{vs.} \\quad H_1: \\beta \\neq 0';
    const k = text.indexOf('\\beta');
    return { ok: true, inMath, edits: [{ s: a, e: b, t: text }], sel: { a: a + k, b: a + k + 5 } };
  }
  const lines = [
    '\\begin{align*}',
    '  H_0 &: \\beta = 0 \\\\',
    '  H_1 &: \\beta \\neq 0',
    '\\end{align*}',
  ];
  const text = padLines(src, a, b, lines, eol);
  const k = text.indexOf('\\beta');
  return { ok: true, inMath, edits: [{ s: a, e: b, t: text }], sel: { a: a + k, b: a + k + 5 } };
}

// ---- 3. Audit Math Operators & Roman Text (read-only) ---------------------------------------------

export const BARE_OPERATORS = ['Var', 'Cov', 'Corr', 'plim', 'argmin', 'argmax', 'diag', 'supp', 'OLS', 'IV', 'ATE', 'LATE', 'ATT'];

const ROMAN_CMDS = new Set(['operatorname', 'text', 'mathrm', 'textrm', 'textit', 'textbf', 'mbox', 'hbox', 'mathit', 'mathsf', 'mathbf', 'operatorname*']);

// Read a balanced {...} group starting at i (skipping spaces before it). Returns [innerStart, innerEnd] or null.
function groupAt(s, i) {
  while (s[i] === ' ' || s[i] === '\t') i++;
  if (s[i] !== '{') return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '{') depth++;
    else if (s[j] === '}') { depth--; if (depth === 0) return [i + 1, j]; }
  }
  return [i + 1, s.length];
}

export function auditMathOperatorsAndRomanText(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];

  // Declared operators: \DeclareMathOperator{\Var}{...} / \newcommand{\Var} / \def\Var / \let
  const declared = new Set();
  const dRe = /\\(?:DeclareMathOperator\*?|newcommand\*?|renewcommand\*?|providecommand\*?|def|let)\s*\{?\\([A-Za-z]+)/g;
  for (let m; (m = dRe.exec(masked));) declared.add(m[1]);

  const regions = mathRegions(masked).filter((r) => r.e > bStart);
  // Drop regions nested in another region (e.g. array inside equation)
  const top = [];
  for (const r of regions) {
    if (top.some((t) => t.s <= r.s && r.e <= t.e && t !== r)) continue;
    top.push(r);
  }

  const counts = {};
  let bare = 0;
  const wordRe = new RegExp('(?<![A-Za-z@])(' + BARE_OPERATORS.join('|') + ')(?![A-Za-z])', 'g');
  for (const r of top) {
    // Blank roman-command arguments and \label/\tag/\ref/\cite-like args inside the region.
    const chars = masked.slice(r.s, r.e).split('');
    const seg = chars.join('');
    const cmdRe = /\\([A-Za-z]+\*?)(?![A-Za-z])/g;
    for (let m; (m = cmdRe.exec(seg));) {
      const name = m[1];
      if (ROMAN_CMDS.has(name) || /^(label|tag|ref|eqref|cite[a-zA-Z]*|autoref|cref|Cref|includegraphics|url|href)$/.test(name)) {
        let k = m.index + m[0].length;
        if (seg[k] === '*') k++;
        while (seg[k] === ' ' || seg[k] === '[') {
          if (seg[k] === '[') { const c = seg.indexOf(']', k); if (c < 0) break; k = c + 1; } else k++;
        }
        const g = groupAt(seg, k);
        if (g) {
          for (let x = g[0]; x < g[1]; x++) if (chars[x] !== '\n') chars[x] = ' ';
          if (ROMAN_CMDS.has(name)) cmdRe.lastIndex = Math.max(cmdRe.lastIndex, k); // keep scanning inside for nested
        }
      }
    }
    // Blank nested \text{...} even when inside other args: already handled by scanning.
    const text = chars.join('');
    for (let m; (m = wordRe.exec(text));) {
      const word = m[1];
      const pos = r.s + m.index;
      const prevCh = m.index > 0 ? text[m.index - 1] : '';
      if (prevCh === '\\') continue; // a macro such as \\Var (declared or not) is not a bare identifier
      bare++;
      counts[word] = (counts[word] || 0) + 1;
      const line = lineOf(src, pos);
      rows.push({
        title: 'WARN · Bare operator "' + word + '" in math mode',
        detail: 'line ' + line + ' · write \\operatorname{' + word + '} (or \\mathrm{' + word + '}) so it is set upright',
        pos,
        line,
      });
    }
  }

  rows.sort((a, b) => a.pos - b.pos);
  const issues = rows.length;
  if (!issues) {
    rows.push({
      title: 'PASS · Math operators & roman text look clean',
      detail: 'Checked ' + top.length + ' math region' + (top.length === 1 ? '' : 's') + ': no bare statistical/econometric identifiers.',
      pos: bStart,
      line: lineOf(src, bStart),
    });
  }
  return { regions: top.length, bare, counts, declared: [...declared], issues, rows };
}

export function openMathOperatorsAudit(app, f) {
  if (!app || !app.files || !app.files.size) {
    if (app && app.toast) app.toast('Open a document first.');
    return false;
  }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditMathOperatorsAndRomanText(src);
  const summary = 'Math operator audit: ' + r.bare + ' bare or undeclared operator' + (r.bare === 1 ? '' : 's')
    + ' in ' + r.regions + ' math region' + (r.regions === 1 ? '' : 's');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-statnot62-audit', 'Audit Math Operators & Roman Text', summary, rows, 'Math operator audit complete.');
}
