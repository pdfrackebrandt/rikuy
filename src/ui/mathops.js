// Power-user UI/UX wave 40: Math Operator Ergonomics (Tell Me only).
//   - Toggle Limits on Big Operator (\sum -> \sum\limits -> \sum\nolimits -> \sum)
//   - Swap Subscript and Superscript (_{a}^{b} <-> ^{b}_{a}, _a^b <-> ^b_a)
//   - Insert Piecewise Function Block (\begin{cases} ..., in an equation outside math, adds amsmath)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { inMathAt, amsmathEdit } from './matrixergo.js';

export const BIG_OPERATORS = [
  'sum', 'prod', 'coprod', 'int', 'iint', 'iiint', 'oint', 'lim', 'limsup', 'liminf',
  'max', 'min', 'sup', 'inf', 'bigcup', 'bigcap', 'bigoplus', 'bigotimes',
];

const OP_RE = new RegExp('\\\\(' + [...BIG_OPERATORS].sort((a, b) => b.length - a.length).join('|') + ')(?![A-Za-z@])', 'g');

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

function skipSpaces(s, i) {
  while (i < s.length && (s[i] === ' ' || s[i] === '\t')) i++;
  return i;
}

// Parse a script argument at i (after _ or ^): {s, e} of the argument, or null.
function scriptArg(masked, i) {
  i = skipSpaces(masked, i);
  if (i >= masked.length) return null;
  const ch = masked[i];
  if (ch === '{') {
    const e = groupEnd(masked, i, '{', '}');
    return e > 0 ? { s: i, e } : null;
  }
  if (ch === '\\') {
    let j = i + 1;
    if (/[A-Za-z@]/.test(masked[j] || '')) { while (j < masked.length && /[A-Za-z@]/.test(masked[j])) j++; }
    else j++;
    return { s: i, e: j };
  }
  if (/[\s_^&}{%$]/.test(ch) || ch === '\\\\') return null;
  return { s: i, e: i + 1 };
}

// Find big operators with their optional \limits / \nolimits suffix.
function findOperators(masked) {
  const out = [];
  OP_RE.lastIndex = 0;
  for (let m; (m = OP_RE.exec(masked));) {
    const end = m.index + m[0].length;
    let limits = null;
    const k = skipSpaces(masked, end);
    const lm = /^\\(limits|nolimits)(?![A-Za-z@])/.exec(masked.slice(k));
    if (lm) limits = { kind: lm[1], s: k, e: k + lm[0].length };
    out.push({ name: m[1], s: m.index, e: end, limits, zoneEnd: limits ? limits.e : end });
  }
  return out;
}

function nearest(items, caret, sOf, eOf, slack = 1) {
  let best = null, bestD = Infinity;
  for (const it of items) {
    const s = sOf(it), e = eOf(it);
    let d;
    if (caret >= s && caret <= e) d = 0;
    else d = caret < s ? s - caret : caret - e;
    if (d <= slack && d < bestD) { best = it; bestD = d; }
  }
  return best;
}

// ---- 1. Toggle limits -----------------------------------------------------------------------------

export function toggleLimitsEdit(src, caret) {
  const masked = maskIgnoredExtended(src);
  const ops = findOperators(masked);
  const op = nearest(ops, caret, (o) => o.s, (o) => o.zoneEnd, 1);
  if (!op) return { error: 'No big operator (\\sum, \\prod, \\int, \\lim, \\max, ...) at or next to the caret.' };
  if (!op.limits) {
    return { edits: [{ s: op.e, e: op.e, t: '\\limits' }], op: op.name, from: 'plain', to: 'limits' };
  }
  if (op.limits.kind === 'limits') {
    return { edits: [{ s: op.limits.s, e: op.limits.e, t: '\\nolimits' }], op: op.name, from: 'limits', to: 'nolimits' };
  }
  // remove \nolimits and the spaces before it
  let s = op.limits.s;
  while (s > op.e && (masked[s - 1] === ' ' || masked[s - 1] === '\t')) s--;
  return { edits: [{ s, e: op.limits.e, t: '' }], op: op.name, from: 'nolimits', to: 'plain' };
}

// ---- 2. Swap subscript and superscript ------------------------------------------------------------

// Parse scripts attached after position i: returns list of { kind, s, e, argS, argE } in source order.
function scriptsAfter(masked, i) {
  const out = [];
  for (let guard = 0; guard < 2; guard++) {
    const k = skipSpaces(masked, i);
    const ch = masked[k];
    if (ch !== '_' && ch !== '^') break;
    if (out.some((x) => x.kind === ch)) break;
    const arg = scriptArg(masked, k + 1);
    if (!arg) break;
    out.push({ kind: ch, s: k, e: arg.e, argS: arg.s, argE: arg.e });
    i = arg.e;
  }
  return out;
}

// Find the end of a base token ending at or before position: scan bases.
function findScriptPairs(masked) {
  const pairs = [];
  // bases: control sequences, single chars, or closing braces
  const baseRe = /\\[A-Za-z@]+|\\.|[^\s\\]/g;
  for (let m; (m = baseRe.exec(masked));) {
    const end = m.index + m[0].length;
    const k = skipSpaces(masked, end);
    if (masked[k] !== '_' && masked[k] !== '^') continue;
    const scr = scriptsAfter(masked, end);
    if (scr.length === 2) {
      pairs.push({ baseS: m.index, baseE: end, scripts: scr, s: m.index, e: scr[1].e });
      baseRe.lastIndex = Math.max(baseRe.lastIndex, scr[1].e);
    }
  }
  return pairs;
}

export function swapScriptsEdit(src, caret) {
  const masked = maskIgnoredExtended(src);
  const pairs = findScriptPairs(masked);
  const pair = nearest(pairs, caret, (p) => p.s, (p) => p.e, 0);
  if (!pair) return { error: 'Place the caret on a math token that has both a subscript and a superscript.' };
  const [first, second] = pair.scripts;
  const between = src.slice(first.e, second.s);
  const a = src.slice(first.s, first.e);
  const b = src.slice(second.s, second.e);
  return {
    edits: [{ s: first.s, e: second.e, t: b + between + a }],
    from: first.kind === '_' ? 'sub-sup' : 'sup-sub',
  };
}

// ---- 3. Piecewise block ---------------------------------------------------------------------------

export const PIECEWISE_BLOCK = 'f(x) = \\begin{cases}\n  1 & \\text{if } x \\ge 0, \\\\\n  0 & \\text{otherwise.}\n\\end{cases}';

export function insertPiecewiseEdit(src, a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const masked = maskIgnoredExtended(src);
  const bd = /\\begin\s*\{document\}/.exec(masked);
  if (bd && lo < bd.index + bd[0].length) return { error: 'Place the caret in the document body to insert a piecewise function.' };
  const inside = inMathAt(src, lo);
  let text = PIECEWISE_BLOCK;
  let caretOff = 'f(x) = \\begin{cases}\n  '.length;
  if (!inside) {
    text = '\\begin{equation}\n' + PIECEWISE_BLOCK + '\n\\end{equation}';
    caretOff += '\\begin{equation}\n'.length;
  }
  const edits = [{ s: lo, e: hi, t: text }];
  const ams = amsmathEdit(src);
  const addAms = !!(ams && ams.s <= lo);
  if (addAms) edits.push(ams);
  return { edits, caret: lo + caretOff, inMath: inside, addedAmsmath: addAms };
}
