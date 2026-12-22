// Power-user UI/UX wave 71: shared helpers for floor/ceiling, modulo/congruence and asymptotic notation.
import { maskIgnoredExtended } from './mathclean.js';
import { lineOf, missingPackages, preambleEndOf } from './tikzergo.js';
import { mathRegions, mathRegionAt, bodyStartOf } from './statnot62.js';
import { addPackagesEdit } from './econpower.js';

export { lineOf, bodyStartOf };

export function maskedOf(src) { return maskIgnoredExtended(String(src || '')); }

export function topRegions(masked, bStart) {
  const regions = mathRegions(masked).filter((r) => r.e > bStart);
  return regions.filter((r) => !regions.some((t) => t !== r && t.s <= r.s && r.e <= t.e));
}

export function inMathAt(masked, a, b) { return !!mathRegionAt(mathRegions(masked), a, b); }

export function snipOf(src, p) {
  const ls = src.lastIndexOf('\n', p - 1) + 1;
  let le = src.indexOf('\n', p);
  if (le < 0) le = src.length;
  return src.slice(ls, le).trim().slice(0, 110);
}

export function bounds(selA, selB) { return [Math.min(selA, selB), Math.max(selA, selB)]; }

export const inside = (a, b) => (x) => (b > a ? x.s < b && a < x.e : (x.s <= a && a <= x.e));

// Balanced { ... } group starting at or after i (spaces skipped).
export function braceGroup(s, i) {
  while (s[i] === ' ') i++;
  if (s[i] !== '{') return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '{') depth++;
    else if (s[j] === '}') { depth--; if (!depth) return { s: i, inner: s.slice(i + 1, j), e: j + 1 }; }
  }
  return null;
}

// Balanced ( ... ) group starting at i (spaces skipped); honours \left( ... \right).
export function parenGroup(s, i) {
  while (s[i] === ' ') i++;
  let left = false;
  if (s.startsWith('\\left', i) && !/[A-Za-z]/.test(s[i + 5] || '')) { left = true; i += 5; while (s[i] === ' ') i++; }
  if (s[i] !== '(') return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '(') depth++;
    else if (s[j] === ')') {
      depth--;
      if (!depth) {
        let e = j + 1;
        if (left) { let k = e; while (s[k] === ' ') k++; if (s.startsWith('\\right', k)) e = k + 6; }
        return { s: i, inner: s.slice(i + 1, j), e, left };
      }
    } else if (s[j] === '$') return null;
  }
  return null;
}

// An \usepackage{amsmath} edit when the preamble lacks amsmath (mathtools loads it).
export function amsEdit(src) {
  if (!missingPackages(src, ['amsmath']).length) return null;
  const masked = maskIgnoredExtended(src);
  if (/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\bmathtools\b/.test(masked)) return null;
  if (/\\documentclass\s*(?:\[[^\]]*\])?\s*\{ams(?:art|book|proc)\}/.test(masked)) return null;
  return preambleEndOf(masked) < 0 ? null : addPackagesEdit(src, ['amsmath']);
}

// Insert core (wrapped in $...$ outside math) replacing [a, b]; optionally add amsmath.
export function insertCore(src, selA, selB, core, targetAt, targetLen, withAms) {
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const inMath = inMathAt(masked, a, b);
  const text = inMath ? core : '$' + core + '$';
  const edits = [{ s: a, e: b, t: text }];
  const pk = withAms ? amsEdit(src) : null;
  if (pk && pk.s <= a) edits.push({ s: pk.s, e: pk.e, t: pk.t });
  const shift = pk && pk.s <= a ? pk.t.length : 0;
  const s0 = a + shift + targetAt + (inMath ? 0 : 1);
  return { ok: true, inMath, edits, sel: { a: s0, b: s0 + targetLen }, addedAms: !!(pk && pk.s <= a) };
}

export function row(src, p, title, detail) {
  return { title: 'Line ' + lineOf(src, p) + ' · ' + title, detail: detail + ': ' + snipOf(src, p), pos: p, line: lineOf(src, p) };
}
