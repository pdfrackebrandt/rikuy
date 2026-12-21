// Power-user UI/UX wave 30: Number, Math-Text & Assumption Helpers (Tell Me only).
//   - Toggle \num{...} Number Formatting (siunitx)
//   - Toggle \text{...} Wrapper in Math Mode
//   - Insert Numbered Assumption List (enumitem)
// Pure edit builders; each returns edits committed as one Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { findEnclosingMath } from './envpower.js';

function balanced(s, i, o = '{', c = '}') {
  if (s[i] !== o) return -1;
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === o) d++;
    else if (s[k] === c && --d === 0) return k + 1;
    else if (o === '[' && s[k] === '{') { const e = balanced(s, k); if (e < 0) return -1; k = e - 1; }
  }
  return -1;
}
const isEsc = (s, i) => { let n = 0; for (let k = i - 1; k >= 0 && s[k] === '\\'; k--) n++; return (n & 1) === 1; };

// ---- \num ------------------------------------------------------------------------------------

// all \num / \num* commands: { s, e, argS, argE } (arg inside braces)
function scanNum(masked) {
  const out = [];
  const re = /\\num\*?(?![A-Za-z@])/g;
  for (let m; (m = re.exec(masked));) {
    if (isEsc(masked, m.index)) continue;
    let i = m.index + m[0].length;
    while (masked[i] === ' ' || masked[i] === '\t') i++;
    if (masked[i] === '[') { const n = balanced(masked, i, '[', ']'); if (n < 0) continue; i = n; while (masked[i] === ' ' || masked[i] === '\t') i++; }
    if (masked[i] !== '{') continue;
    const n = balanced(masked, i);
    if (n < 0) continue;
    out.push({ s: m.index, e: n, argS: i + 1, argE: n - 1 });
  }
  return out;
}

// number literal: optional sign, digits with thousands separators / decimal point, sci notation
const NUM_CH = /[0-9.,]/;
function numberAt(src, p) {
  let s = p, e = p;
  // caret inside or right after an exponent (1.25e-4): step back over the exponent marker
  const left = src.slice(Math.max(0, p - 24), p);
  const ex = /\d[eEdD](?:[+-]|\^\s*\{?[+-]?\}?)?\d*$/.exec(left);
  if (ex) s = p - ex[0].length + 1;
  while (s > 0 && NUM_CH.test(src[s - 1])) s--;
  while (e < src.length && NUM_CH.test(src[e])) e++;
  // scientific notation: 1.25e-4 / 1E+10 / 3e5
  const sci = /^[eEdD](?:[+-]|\^\s*\{?[+-]?\}?)?\d+/.exec(src.slice(e));
  if (sci && /\d/.test(src.slice(s, e))) e += sci[0].length;
  // caret just after the exponent? caret inside exponent handled by extending left over e- 
  if (!/\d/.test(src.slice(s, e))) {
    // caret may sit right after an exponent's sign? try from p-? nothing
    return null;
  }
  // trim separators that are punctuation, not part of the number
  while (e > s && /[.,]/.test(src[e - 1])) e--;
  while (s < e && /[.,]/.test(src[s])) s++;
  // leading sign
  if (s > 0 && /[-+]/.test(src[s - 1]) && (s < 2 || !/[0-9A-Za-z}\\]/.test(src[s - 2]))) s--;
  if (s >= e || !/\d/.test(src.slice(s, e)) || p < s - 0 || p > e) return null;
  return { s, e };
}

export function toggleSiunitxNumEdits(src, a, b = a) {
  const masked = maskIgnoredExtended(src);
  const nums = scanNum(masked);
  const inside = nums.find((n) => (a >= n.s && a <= n.e && b <= n.e) || (a >= n.argS && b <= n.argE && b > a));
  if (inside && !(b > a && a <= inside.s && b >= inside.e)) {
    let t = src.slice(inside.argS, inside.argE);
    // keep a separating space if the \num is glued to a preceding letter/command? no
    return { edits: [{ s: inside.s, e: inside.e, t }], action: 'unwrap', caret: inside.s + t.length };
  }
  if (b > a) {
    let s = a, e = b;
    while (s < e && /\s/.test(src[s])) s++;
    while (e > s && /\s/.test(src[e - 1])) e--;
    const sel = src.slice(s, e);
    const wrapWhole = nums.find((n) => n.s === s && n.e === e);
    if (wrapWhole) {
      const t = src.slice(wrapWhole.argS, wrapWhole.argE);
      return { edits: [{ s, e, t }], action: 'unwrap', caret: s + t.length };
    }
    if (!sel || !/^[-+]?[\d.,\s]*(?:[eEdD](?:[+-])?\d+)?$/.test(sel) || !/\d/.test(sel) || /\\/.test(sel)) return { error: 'nonumber' };
    const t = '\\num{' + sel + '}';
    return { edits: [{ s, e, t }], action: 'wrap', caret: s + t.length };
  }
  // caret inside a number that is the exponent part: if caret is just after e.g. "1.25e-4", fine.
  let hit = numberAt(src, a);
  if (!hit) {
    // caret inside exponent: e.g. 1.25e-4 with caret after '-'
    const m = /[eEdD][+-]?$/.exec(src.slice(Math.max(0, a - 12), a));
    if (m) hit = numberAt(src, a - m[0].length);
    if (hit && hit.e < a) hit = null;
  }
  if (!hit) return { error: 'nonumber' };
  // if the number is the argument of \num but caret is on the command name handled above; ok
  const t = '\\num{' + src.slice(hit.s, hit.e) + '}';
  return { edits: [{ s: hit.s, e: hit.e, t }], action: 'wrap', caret: hit.s + t.length };
}

// ---- \text in math ---------------------------------------------------------------------------

function scanText(masked, from, to) {
  const out = [];
  const re = /\\text(?![A-Za-z@])/g;
  re.lastIndex = from;
  for (let m; (m = re.exec(masked)) && m.index < to;) {
    if (isEsc(masked, m.index)) continue;
    let i = m.index + m[0].length;
    while (masked[i] === ' ' || masked[i] === '\t') i++;
    if (masked[i] !== '{') continue;
    const n = balanced(masked, i);
    if (n < 0) continue;
    out.push({ s: m.index, e: n, argS: i + 1, argE: n - 1 });
  }
  return out;
}

function wordAt(src, p, lo, hi) {
  let s = p, e = p;
  while (s > lo && /[A-Za-z]/.test(src[s - 1])) s--;
  while (e < hi && /[A-Za-z]/.test(src[e])) e++;
  return s < e ? { s, e } : null;
}

export function toggleMathTextEdits(src, a, b = a) {
  const math = findEnclosingMath(src, a) || (b > a ? findEnclosingMath(src, b) : null);
  if (!math) return { error: 'nomath' };
  const masked = maskIgnoredExtended(src);
  const texts = scanText(masked, math.innerS, math.innerE);
  const inside = texts.find((t) => a >= t.s && b <= t.e && (b > a ? a >= t.s : true) && !(b > a && a <= t.s && b >= t.e));
  if (inside) {
    const t = src.slice(inside.argS, inside.argE);
    return { edits: [{ s: inside.s, e: inside.e, t }], action: 'unwrap', caret: inside.s + t.length };
  }
  let s, e;
  if (b > a) {
    s = a; e = b;
    while (s < e && /\s/.test(src[s])) s++;
    while (e > s && /\s/.test(src[e - 1])) e--;
    if (s >= e) return { error: 'noword' };
  } else {
    const w = wordAt(src, a, math.innerS, math.innerE);
    if (!w) return { error: 'noword' };
    s = w.s; e = w.e;
  }
  const t = '\\text{' + src.slice(s, e) + '}';
  return { edits: [{ s, e, t }], action: 'wrap', caret: s + '\\text{'.length };
}

// ---- Assumption list -------------------------------------------------------------------------

const lineStart = (src, p) => src.lastIndexOf('\n', Math.max(0, p - 1)) + 1;
function lineEnd(src, p) { const i = src.indexOf('\n', p); return i < 0 ? src.length : i; }

export function assumptionListEdit(src, caret) {
  const ls = lineStart(src, caret), le = lineEnd(src, caret);
  const line = src.slice(ls, le);
  const indent = (/^[ \t]*/.exec(line) || [''])[0];
  const before = src.slice(ls, caret), after = src.slice(caret, le);
  const lines = [
    indent + '\\begin{enumerate}[label=\\textbf{(A\\arabic*)}]',
    indent + '  \\item ',
    indent + '  \\item ',
    indent + '  \\item ',
    indent + '\\end{enumerate}',
  ];
  const block = lines.join('\n');
  const firstItem = block.indexOf('\\item ') + '\\item '.length;
  let t, s = ls, e = le, base = ls;
  if (!before.trim() && !after.trim()) { t = block; }
  else if (!before.trim()) { t = block + '\n' + line; }
  else { t = line + '\n' + block; }
  const offset = t.indexOf(block);
  return { edit: { s, e, t }, caret: base + offset + firstItem };
}
