// Power-user UI/UX wave 38: Math Delimiters & Optimization (Tell Me only).
//   - Cycle Math Delimiter Size: plain -> \bigl/\bigr -> \Bigl/\Bigr -> \biggl/\biggr ->
//     \Biggl/\Biggr -> \left/\right -> plain, for the math delimiter pair around (or adjacent to) the caret
//   - Toggle Math Bold / Font: x -> \mathbf{x} -> \boldsymbol{x} -> \mathbb{x} -> \mathcal{x} -> x
//   - Insert Aligned Optimization Problem (\max_{x} ... s.t. ...), in an equation outside math
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { findEnclosingDelimiterPair } from './mathergo.js';
import { inMathAt, loadedPackages, addPackagesEdit } from './econpower.js';

// ---- 1. delimiter size ---------------------------------------------------------------------------

const SIZE_STAGES = [
  { open: '', close: '' },
  { open: '\\bigl', close: '\\bigr' },
  { open: '\\Bigl', close: '\\Bigr' },
  { open: '\\biggl', close: '\\biggr' },
  { open: '\\Biggl', close: '\\Biggr' },
  { open: '\\left', close: '\\right' },
];
const SIZE_LABELS = ['plain', '\\bigl/\\bigr', '\\Bigl/\\Bigr', '\\biggl/\\biggr', '\\Biggl/\\Biggr', '\\left/\\right'];

function stageOf(prefix) {
  if (!prefix) return 0;
  if (/^(?:big|bigl|bigr)$/.test(prefix)) return 1;
  if (/^(?:Big|Bigl|Bigr)$/.test(prefix)) return 2;
  if (/^(?:bigg|biggl|biggr)$/.test(prefix)) return 3;
  if (/^(?:Bigg|Biggl|Biggr)$/.test(prefix)) return 4;
  if (/^(?:left|right)$/.test(prefix)) return 5;
  return 0;
}

export function cycleMathDelimiterSizeEdit(src, a, b = a) {
  const masked = maskIgnoredExtended(src);
  const lo = Math.min(a, b);
  let pair = findEnclosingDelimiterPair(src, lo);
  if (!pair && b > a) pair = findEnclosingDelimiterPair(src, b);
  if (!pair) {
    // adjacent: just before an opening delimiter, or just after a closing one
    for (const probe of [lo + 1, lo - 1, lo + 2]) {
      if (probe < 0 || probe > src.length) continue;
      const p = findEnclosingDelimiterPair(src, probe);
      if (!p) continue;
      if (probe === lo + 1 && p.open.s <= probe && probe <= p.open.e) { pair = p; break; }
      if (probe === lo - 1 && p.close.s <= probe && probe <= p.close.e) { pair = p; break; }
    }
  }
  if (!pair) return { error: 'No matching math delimiter pair ( ) [ ] \\{ \\} | | \\| \\| or \\langle \\rangle around the caret.' };
  const sized = pair.open.prefix || pair.close.prefix;
  if (!sized && !inMathAt(src, pair.open.s, masked)) {
    return { error: 'The delimiter pair around the caret is not in math.' };
  }
  const cur = stageOf(pair.open.prefix || pair.close.prefix);
  const next = (cur + 1) % SIZE_STAGES.length;
  const spec = SIZE_STAGES[next];
  const edits = [
    { s: pair.open.s, e: pair.open.e, t: spec.open + pair.open.glyph },
    { s: pair.close.s, e: pair.close.e, t: spec.close + pair.close.glyph },
  ];
  return { edits, from: SIZE_LABELS[cur], to: SIZE_LABELS[next] };
}

// ---- 2. math font ---------------------------------------------------------------------------------

export const MATH_FONT_CYCLE = ['mathbf', 'boldsymbol', 'mathbb', 'mathcal'];

function braceEnd(masked, open) {
  let depth = 0;
  for (let i = open; i < masked.length; i++) {
    const c = masked[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i; }
  }
  return -1;
}

function fontWrappers(src, masked) {
  const re = /\\(mathbf|boldsymbol|mathbb|mathcal)\s*(?:\{|(\\[A-Za-z]+|[A-Za-z0-9]))/g;
  const out = [];
  for (let m; (m = re.exec(masked));) {
    const argStart = m.index + m[0].length;
    if (m[2]) {
      out.push({ name: m[1], s: m.index, argS: argStart - m[2].length, argE: argStart, e: argStart, braced: false });
    } else {
      const close = braceEnd(masked, argStart - 1);
      if (close < 0) continue;
      out.push({ name: m[1], s: m.index, argS: argStart, argE: close, e: close + 1, braced: true });
    }
  }
  return out;
}

// The symbol at the caret: a control word (\alpha), a single letter or digit.
function symbolAt(masked, pos) {
  // caret inside or right after a control word
  let i = pos;
  if (/[A-Za-z]/.test(masked[i] || '') || i >= masked.length || !/[A-Za-z\\]/.test(masked[i] || '')) {
    // walk back over letters to see if a backslash starts them
    let k = i;
    while (k > 0 && /[A-Za-z]/.test(masked[k - 1])) k--;
    if (k > 0 && masked[k - 1] === '\\' && k < i + 1 && /[A-Za-z]/.test(masked[k] || '') && (i > k || i === k)) {
      let e = k;
      while (e < masked.length && /[A-Za-z]/.test(masked[e])) e++;
      if (i >= k && i <= e) return { s: k - 1, e, cmd: true };
    }
  }
  if (masked[i] === '\\' && /[A-Za-z]/.test(masked[i + 1] || '')) {
    let e = i + 1;
    while (e < masked.length && /[A-Za-z]/.test(masked[e])) e++;
    return { s: i, e, cmd: true };
  }
  if (/[A-Za-z0-9]/.test(masked[i] || '') && masked[i - 1] !== '\\') return { s: i, e: i + 1 };
  if (i > 0 && /[A-Za-z0-9]/.test(masked[i - 1] || '') && masked[i - 2] !== '\\') return { s: i - 1, e: i };
  return null;
}

export function toggleMathBoldFontEdit(src, a, b = a) {
  const masked = maskIgnoredExtended(src);
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const wrappers = fontWrappers(src, masked);
  // innermost wrapper enclosing the selection / caret
  let wrap = null;
  for (const w of wrappers) {
    const inside = hi > lo ? (w.s <= lo && hi <= w.e) : (w.s <= lo && lo <= w.e);
    if (inside && (!wrap || (w.e - w.s) < (wrap.e - wrap.s))) wrap = w;
  }
  let target; // { s, e } content to (re)wrap
  let curName = null;
  if (wrap && !(hi > lo && lo > wrap.s && hi <= wrap.argE && lo >= wrap.argS && !(lo === wrap.argS && hi === wrap.argE) && false)) {
    curName = wrap.name;
  }
  if (hi > lo && (!wrap || (lo >= wrap.argS && hi <= wrap.argE && !(lo === wrap.s)))) {
    // a selection inside a wrapper's argument, or of a plain range
    if (wrap && lo >= wrap.argS && hi <= wrap.argE) { target = { s: wrap.argS, e: wrap.argE }; }
    else if (wrap && lo === wrap.s && hi === wrap.e) { target = { s: wrap.argS, e: wrap.argE }; }
    else { wrap = null; curName = null; target = { s: lo, e: hi }; }
  } else if (wrap) {
    target = { s: wrap.argS, e: wrap.argE };
  } else {
    const sym = symbolAt(masked, lo);
    if (!sym) return { error: 'Place the caret on a math symbol or letter, or select the expression to style.' };
    target = sym;
  }
  const inner = src.slice(target.s, target.e);
  if (!inner.trim()) return { error: 'Nothing to style at the caret.' };
  const idx = curName ? MATH_FONT_CYCLE.indexOf(curName) : -1;
  const nextName = idx + 1 < MATH_FONT_CYCLE.length ? MATH_FONT_CYCLE[idx + 1] : null;
  const edits = [];
  let caret;
  if (wrap) {
    if (nextName) {
      edits.push({ s: wrap.s + 1, e: wrap.s + 1 + wrap.name.length, t: nextName });
      caret = lo + (nextName.length - wrap.name.length) > wrap.s ? lo + (nextName.length - wrap.name.length) : wrap.s;
      if (lo < wrap.s) caret = lo;
    } else {
      edits.push({ s: wrap.s, e: target.s, t: '' });
      if (wrap.braced) edits.push({ s: target.e, e: wrap.e, t: '' });
      caret = Math.max(wrap.s, lo - (target.s - wrap.s));
      if (lo > target.e) caret = Math.max(wrap.s, lo - (target.s - wrap.s) - (wrap.e - target.e));
    }
  } else {
    const single = /^\\[A-Za-z]+$/.test(inner) || inner.length === 1;
    const t = '\\' + nextName + '{' + inner + '}';
    edits.push({ s: target.s, e: target.e, t });
    caret = hi > lo ? target.s + t.length : target.s + nextName.length + 2 + (single ? inner.length : 0);
    if (hi > lo) return finish(src, masked, edits, caret, curName, nextName, { selA: target.s, selB: target.s + t.length });
  }
  if (hi > lo && wrap) {
    const delta = nextName ? nextName.length - wrap.name.length : -(target.s - wrap.s);
    const sa = wrap.s + (nextName ? 1 + nextName.length + 1 : 0);
    return finish(src, masked, edits, caret, curName, nextName, { selA: sa, selB: sa + inner.length });
  }
  return finish(src, masked, edits, caret, curName, nextName, null);
}

function finish(src, masked, edits, caret, curName, nextName, sel) {
  const need = [];
  if (nextName === 'boldsymbol' || nextName === 'mathbb') {
    const have = loadedPackages(src);
    if (nextName === 'boldsymbol' && !have.has('amsmath') && !have.has('amsbsy')) need.push('amsmath');
    if (nextName === 'mathbb' && !have.has('amssymb') && !have.has('amsfonts')) need.push('amssymb');
  }
  const added = [];
  if (need.length) {
    const pk = addPackagesEdit(src, need);
    if (pk) {
      edits.push(pk);
      added.push(...(pk.missing || []));
      const minS = Math.min(...edits.filter((e) => e !== pk).map((e) => e.s));
      if (pk.s <= minS) {
        caret += pk.t.length;
        if (sel) { sel = { selA: sel.selA + pk.t.length, selB: sel.selB + pk.t.length }; }
      }
    }
  }
  return { edits, caret, sel, from: curName, to: nextName, added };
}

// ---- 3. optimization problem -----------------------------------------------------------------------

export const OPTIMIZATION_BODY = '\\begin{aligned}\n  \\max_{x} &\\; f(x) \\\\\n  \\text{s.t.} &\\; g(x) \\le 0\n\\end{aligned}';

export function insertOptimizationEdit(src, a, b = a) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const masked = maskIgnoredExtended(src);
  const bd = /\\begin\s*\{document\}/.exec(masked);
  if (bd && lo < bd.index + bd[0].length) return { error: 'Place the caret in the document body to insert an optimization problem.' };
  const inside = inMathAt(src, lo, masked);
  let text = OPTIMIZATION_BODY;
  if (!inside) text = '\\begin{equation}\n' + text + '\n\\end{equation}';
  let s = lo, e = hi;
  const ls = src.lastIndexOf('\n', lo - 1) + 1;
  let le = src.indexOf('\n', lo);
  if (le < 0) le = src.length;
  if (lo === hi && !src.slice(ls, lo).trim() && !src.slice(lo, le).trim()) { s = ls; e = le; }
  else {
    const before = s > 0 && src[s - 1] !== '\n' ? '\n' : '';
    const after = e < src.length && src[e] !== '\n' ? '\n' : '';
    text = before + text + after;
  }
  const edits = [{ s, e, t: text }];
  const pk = addPackagesEdit(src, ['amsmath']);
  let shift = 0;
  if (pk && pk.s <= s) { edits.push(pk); shift = pk.t.length; }
  const fIdx = text.indexOf('f(x)');
  return { edits, caret: s + shift + fIdx, inMath: inside, addedAmsmath: !!(pk && pk.s <= s) };
}
