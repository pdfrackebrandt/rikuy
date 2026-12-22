// Power-user UI/UX wave 68: Probability & distribution notation ergonomics (Tell Me only).
//   - Insert Probability Expression (\Pr\left( ... \right))
//   - Insert Distribution Notation (X \sim \mathcal{N}(\mu, \sigma^2))
//   - Audit Probability & Distribution Notation (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { findEnvironments, inMath } from './eqalign60.js';

const MATH_ENVS = ['equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*', 'eqnarray', 'eqnarray*', 'displaymath', 'math', 'aligned', 'split', 'flalign', 'flalign*', 'alignat', 'alignat*', 'cases', 'array'];

function clamp(src, a, b) {
  a = Math.max(0, Math.min(a, src.length));
  b = Math.max(a, Math.min(b, src.length));
  return [a, b];
}

// The selection trimmed, with its offsets; empty when nothing is selected.
function trimmedSel(src, a, b) {
  const raw = src.slice(a, b);
  const lead = raw.length - raw.trimStart().length;
  const sel = raw.trim();
  return { s: a + lead, e: a + lead + sel.length, sel };
}

function selectionIsMath(sel) {
  return /^\$[\s\S]*\$$/.test(sel) || /^\\\([\s\S]*\\\)$/.test(sel) || /^\\\[[\s\S]*\\\]$/.test(sel);
}

// ---- 1. Insert Probability Expression -----------------------------------------------------------

export function insertProbabilityExpressionEdits(src, a, b) {
  src = String(src || '');
  [a, b] = clamp(src, a, b);
  const { s, e, sel } = trimmedSel(src, a, b);
  if (b > a && sel) {
    const math = selectionIsMath(sel) || inMath(src, s);
    const core = '\\Pr\\left( ' + sel + ' \\right)';
    const t = math ? core : '$' + core + '$';
    const k = s + t.indexOf(sel);
    return { edits: [{ s, e, t }], sel: { a: k, b: k + sel.length }, wrapped: !math };
  }
  const math = inMath(src, a);
  const core = '\\Pr\\left(  \\right)';
  const t = math ? core : '$' + core + '$';
  const pos = a + t.indexOf('\\left( ') + '\\left( '.length + 1;
  return { edits: [{ s: a, e: a, t }], pos, wrapped: !math };
}

// ---- 2. Insert Distribution Notation ------------------------------------------------------------

export function insertDistributionNotationEdits(src, a, b) {
  src = String(src || '');
  [a, b] = clamp(src, a, b);
  const { s, e, sel } = trimmedSel(src, a, b);
  const useSel = b > a && sel && !selectionIsMath(sel);
  const v = useSel ? sel : 'X';
  const core = v + ' \\sim \\mathcal{N}(\\mu, \\sigma^2)';
  const math = inMath(src, b > a ? s : a);
  const t = math ? core : '$' + core + '$';
  if (useSel) {
    const edits = [{ s, e, t }];
    const k = s + t.indexOf('\\mu');
    return { edits, sel: { a: k, b: k + 3 }, wrapped: !math, variable: v };
  }
  const pos = a + t.length;
  return { edits: [{ s: a, e: a, t }], pos, sel: b > a ? { a, b: a + t.length } : null, wrapped: !math, variable: v };
}

// ---- 3. Audit Probability & Distribution Notation (read-only) -----------------------------------

function mathRanges(src, masked) {
  const ranges = [];
  for (const e of findEnvironments(src, MATH_ENVS)) ranges.push([e.bodyStart, e.bodyEnd]);
  const opens = [];
  for (let i = 0; i < masked.length; i++) {
    const c = masked[i];
    if (c === '\\') {
      const n = masked[i + 1];
      if (n === '(' || n === '[') opens.push({ kind: n, at: i + 2 });
      else if (n === ')' || n === ']') {
        for (let k = opens.length - 1; k >= 0; k--) {
          if ((n === ')' && opens[k].kind === '(') || (n === ']' && opens[k].kind === '[')) { ranges.push([opens[k].at, i]); opens.length = k; break; }
        }
      }
      i++;
      continue;
    }
    if (c === '$') {
      const dd = masked[i + 1] === '$';
      const kind = dd ? '$$' : '$';
      const top = opens.length ? opens[opens.length - 1] : null;
      if (top && top.kind === kind) { ranges.push([top.at, i]); opens.pop(); }
      else opens.push({ kind, at: i + (dd ? 2 : 1) });
      if (dd) i++;
    }
  }
  return ranges;
}

export function auditProbabilityNotation(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const rows = [];
  const add = (kind, title, detail, pos) => rows.push({ kind, title, detail, pos, line: lineOf(src, pos) });
  const ranges = mathRanges(src, masked);
  const inM = (p) => ranges.some(([s, e]) => p >= s && p < e);

  // plain P( or Pr( used as a probability inside math (not part of a word or a macro)
  for (const m of masked.matchAll(/(^|[^A-Za-z\\@])(Pr?)\s*(?=\(|\\left\s*\()/g)) {
    const p = m.index + m[1].length;
    if (!inM(p)) continue;
    add('plain-p', 'Plain ' + m[2] + '( used as probability', 'Line ' + lineOf(src, p) + ': ' + m[2] + '( in math sets the letters in math italic; use \\Pr\\left( ... \\right) or \\mathbb{P}(...).', p);
  }
  // \Pr without \left / \right sizing before a parenthesis
  for (const m of masked.matchAll(/\\Pr(?![A-Za-z@])\s*(?=\()/g)) {
    add('pr-unsized', '\\Pr with unsized parentheses', 'Line ' + lineOf(src, m.index) + ': \\Pr( ... ) uses fixed-size parentheses; use \\Pr\\left( ... \\right) when the argument is tall.', m.index);
  }
  // \sim, \approx-style distribution relations outside math
  for (const m of masked.matchAll(/\\(sim|thicksim)(?![A-Za-z@])/g)) {
    if (inM(m.index)) continue;
    add('sim-outside', '\\' + m[1] + ' outside math mode', 'Line ' + lineOf(src, m.index) + ': \\' + m[1] + ' is a math relation; wrap the distribution statement in $...$ (e.g. $X \\sim \\mathcal{N}(\\mu, \\sigma^2)$).', m.index);
  }
  // distribution names set upright-looking but italic inside math: X \sim N( , without \mathcal / \mathrm
  for (const m of masked.matchAll(/\\sim\s*([NUB])\s*(?=\()/g)) {
    if (!inM(m.index)) continue;
    add('dist-italic', 'Italic distribution name ' + m[1] + '( after \\sim', 'Line ' + lineOf(src, m.index) + ': \\sim ' + m[1] + '( sets ' + m[1] + ' in math italic; distributions are usually \\mathcal{' + m[1] + '} or \\mathrm{' + m[1] + '}.', m.index);
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { rows };
}

export function openProbabilityNotationAudit(app, f, src) {
  const res = auditProbabilityNotation(src);
  const n = res.rows.length;
  const summary = n + ' probability / distribution notation ' + (n === 1 ? 'issue' : 'issues');
  return openAuditPop(app, f, 'pop-prob68', 'Probability & Distribution Notation Audit', summary, res.rows, 'Probability and distribution notation looks clean in ' + f + '.');
}
