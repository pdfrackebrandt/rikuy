// Power-user UI/UX wave 70: Radical & Root Notation Ergonomics (Tell Me only).
//   - Insert Square Root (\sqrt{...}, wrapping the selection; in $...$ outside math)
//   - Cycle Root Notation at Caret (\sqrt{x} -> x^{1/2} -> (x)^{1/2} -> \sqrt{x}; \sqrt[n]{x} <-> x^{1/n})
//   - Audit Radical Notation (read-only): unbraced \sqrt x / \sqrt2, nested \sqrt without parentheses,
//     fractional exponents x^{1/2} mixed with \sqrt
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { mathRegions, mathRegionAt, bodyStartOf } from './statnot62.js';
import { braceGroup } from './binom70.js';

function topRegions(masked, bStart) {
  const regions = mathRegions(masked).filter((r) => r.e > bStart);
  return regions.filter((r) => !regions.some((t) => t !== r && t.s <= r.s && r.e <= t.e));
}

function snipOf(src, p) {
  const ls = src.lastIndexOf('\n', p - 1) + 1;
  let le = src.indexOf('\n', p);
  if (le < 0) le = src.length;
  return src.slice(ls, le).trim().slice(0, 110);
}

function bracketOpt(s, i) {
  while (s[i] === ' ') i++;
  if (s[i] !== '[') return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '{') depth++;
    else if (s[j] === '}') depth--;
    else if (s[j] === ']' && depth === 0) return { inner: s.slice(i + 1, j), e: j + 1 };
  }
  return null;
}

// Radicals: { s, e, index (string|null), arg, argS, argE, braced }
export function findRadicals(masked) {
  const out = [];
  const re = /\\sqrt(?![A-Za-z])/g;
  for (let m; (m = re.exec(masked));) {
    let k = m.index + m[0].length;
    let index = null;
    const opt = bracketOpt(masked, k);
    if (opt) { index = opt.inner.trim(); k = opt.e; }
    const g = braceGroup(masked, k);
    if (g) { out.push({ s: m.index, e: g.e, index, arg: masked.slice(g.s + 1, g.e - 1).trim(), argS: g.s, argE: g.e, braced: true }); continue; }
    while (masked[k] === ' ') k++;
    let aS = k, aE = k;
    if (masked[k] === '\\') {
      const c = /^\\[A-Za-z]+/.exec(masked.slice(k));
      aE = k + (c ? c[0].length : 2);
    } else if (k < masked.length && /[A-Za-z0-9]/.test(masked[k])) aE = k + 1;
    if (aE === aS) continue;
    // scripts attached to the unbraced argument belong to it: \sqrt x_1
    while (masked[aE] === '_' || masked[aE] === '^') {
      const sg = braceGroup(masked, aE + 1);
      if (sg) aE = sg.e; else aE += 2;
    }
    out.push({ s: m.index, e: aE, index, arg: masked.slice(aS, aE).trim(), argS: aS, argE: aE, braced: false });
  }
  return out;
}

// Fractional powers x^{1/2}, x^{1/n}: { s, e, base, den }
export function findFractionalPowers(masked) {
  const out = [];
  const re = /\^\s*\{\s*1\s*\/\s*([A-Za-z0-9]+)\s*\}/g;
  for (let m; (m = re.exec(masked));) {
    let j = m.index - 1;
    while (j >= 0 && masked[j] === ' ') j--;
    if (j < 0) continue;
    let bS, bE = j + 1, paren = false;
    if (masked[j] === '}') {
      let depth = 0, open = -1;
      for (let q = j; q >= 0; q--) {
        if (q > 0 && masked[q - 1] === '\\') continue;
        if (masked[q] === '}') depth++;
        else if (masked[q] === '{') { depth--; if (depth === 0) { open = q; break; } }
      }
      if (open < 0) continue;
      bS = open;
      // \sqrt{x}^{1/2} handled by caller; a command name before the brace belongs to it
      let c = open - 1;
      while (c >= 0 && /[A-Za-z]/.test(masked[c])) c--;
      if (c >= 0 && masked[c] === '\\' && c < open - 1) bS = c;
    } else if (masked[j] === ')') {
      let depth = 0, open = -1;
      for (let q = j; q >= 0; q--) {
        if (masked[q] === ')') depth++;
        else if (masked[q] === '(') { depth--; if (depth === 0) { open = q; break; } }
      }
      if (open < 0) continue;
      bS = open; paren = true;
    } else if (/[A-Za-z0-9]/.test(masked[j])) {
      bS = j;
      if (j > 0 && masked[j - 1] === '\\') bS = j - 1;
      else if (/[A-Za-z]/.test(masked[j])) { let c = j - 1; while (c >= 0 && /[A-Za-z]/.test(masked[c])) c--; if (c >= 0 && masked[c] === '\\') bS = c; }
    } else continue;
    const baseRaw = masked.slice(bS, bE);
    out.push({ s: bS, e: m.index + m[0].length, base: baseRaw, baseInner: paren ? baseRaw.slice(1, -1).trim() : baseRaw.trim(), paren, den: m[1] });
  }
  return out;
}

// ---- 1. Insert Square Root -----------------------------------------------------------------------

export function insertSquareRootEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const inMath = !!mathRegionAt(mathRegions(masked), a, b);
  const inner = b > a ? src.slice(a, b).trim() : 'x';
  const core = '\\sqrt{' + inner + '}';
  const text = inMath ? core : '$' + core + '$';
  const innerStart = a + text.indexOf('{') + 1;
  return { ok: true, inMath, inner, edits: [{ s: a, e: b, t: text }], sel: { a: innerStart, b: innerStart + inner.length } };
}

// ---- 2. Cycle Root Notation at Caret -------------------------------------------------------------

function simpleBase(x) {
  return /^(?:\\[A-Za-z]+|[A-Za-z0-9])(?:[_^](?:\{[^{}]*\}|[A-Za-z0-9]))*$/.test(x);
}

export function cycleRootNotationEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const inside = (x) => (b > a ? x.s < b && a < x.e : (x.s <= a && a <= x.e));
  const rads = findRadicals(masked).filter(inside).map((x) => ({ ...x, type: 'rad' }));
  const pows = findFractionalPowers(masked).filter(inside).map((x) => ({ ...x, type: 'pow' }));
  const hits = [...rads, ...pows].sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  let t, from, to;
  if (hit.type === 'rad') {
    const den = hit.index == null ? '2' : hit.index;
    if (!den) return { error: 'none' };
    const base = simpleBase(hit.arg) ? hit.arg : '(' + hit.arg + ')';
    t = base + '^{1/' + den + '}';
    from = hit.index == null ? '\\sqrt{' + hit.arg + '}' : '\\sqrt[' + hit.index + ']{' + hit.arg + '}';
    to = t;
  } else {
    const x = hit.baseInner;
    if (hit.den === '2' && !hit.paren && simpleBase(x)) {
      // x^{1/2} -> (x)^{1/2}
      t = '(' + hit.base.trim() + ')^{1/2}';
      from = hit.base.trim() + '^{1/2}';
      to = t;
    } else {
      t = hit.den === '2' ? '\\sqrt{' + x + '}' : '\\sqrt[' + hit.den + ']{' + x + '}';
      from = hit.base.trim() + '^{1/' + hit.den + '}';
      to = t;
    }
  }
  return { ok: true, from, to, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Radical Notation (read-only) -------------------------------------------------------

export function auditRadicalNotation(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unbraced: 0, nested: 0, frac: 0 };
  const regions = topRegions(masked, bStart);
  const inMath = (p) => regions.some((r) => r.s <= p && p < r.e);
  const rads = findRadicals(masked).filter((x) => x.s >= bStart && inMath(x.s));
  let sqrtCount = 0, fracCount = 0;
  for (const x of rads) {
    sqrtCount++;
    if (!x.braced) {
      counts.unbraced++;
      rows.push({ title: 'Line ' + lineOf(src, x.s) + ' · Unbraced "\\sqrt ' + x.arg + '"', detail: 'Brace the radicand, \\sqrt{' + x.arg + '}: ' + snipOf(src, x.s), pos: x.s, line: lineOf(src, x.s) });
    }
    if (x.braced && /\\sqrt(?![A-Za-z])/.test(masked.slice(x.argS, x.argE))) {
      const inner = findRadicals(masked.slice(x.argS, x.argE));
      const bare = inner.some((y) => !/^\s*\(/.test(masked.slice(x.argS + 1, x.argS + y.s)) );
      if (bare && !/\\left\s*\(/.test(masked.slice(x.argS, x.argE))) {
        counts.nested++;
        rows.push({ title: 'Line ' + lineOf(src, x.s) + ' · Nested \\sqrt inside \\sqrt', detail: 'Parenthesise the inner radical, \\sqrt{ (' + x.arg + ') }, for readability: ' + snipOf(src, x.s), pos: x.s, line: lineOf(src, x.s) });
      }
    }
  }
  const fracs = [];
  for (const r of regions) {
    for (const p of findFractionalPowers(masked)) {
      if (p.s < r.s || p.e > r.e) continue;
      if (p.den !== '2' && !/^[A-Za-z]$|^\d$/.test(p.den)) continue;
      if (/\\sqrt$/.test(masked.slice(Math.max(0, p.s - 5), p.s))) continue;
      fracs.push(p);
    }
  }
  fracCount = fracs.length;
  if (sqrtCount && fracCount) {
    for (const p of fracs) {
      counts.frac++;
      rows.push({ title: 'Line ' + lineOf(src, p.s) + ' · Fractional exponent "' + p.base.trim() + '^{1/' + p.den + '}" beside \\sqrt', detail: 'The document mixes \\sqrt and x^{1/n} root notation; pick one style: ' + snipOf(src, p.s), pos: p.s, line: lineOf(src, p.s) });
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openRadicalNotationAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditRadicalNotation(src);
  if (!r.issues) {
    if (app.toast) app.toast('Radical notation looks clean in ' + f + '.');
    return true;
  }
  const summary = 'Radical notation: ' + r.unbraced + ' unbraced \\sqrt · ' + r.nested + ' nested \\sqrt · ' + r.frac + ' mixed fractional exponent' + (r.frac === 1 ? '' : 's');
  return openAuditPop(app, f, 'pop-root70-audit', 'Audit Radical Notation', summary,
    r.rows.map((it) => ({ ...it, f })), 'No radical notation issues found.');
}
