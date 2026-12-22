// Power-user UI/UX wave 69: Derivative Notation Ergonomics (Tell Me only).
//   - Insert Derivative Fraction (\frac{d y}{d x}; with a selection, \frac{\partial f}{\partial x})
//   - Cycle Derivative Notation at Caret (\frac{d y}{d x} -> y' -> \dot{y} -> \frac{d y}{d x})
//   - Audit Derivative Notation (read-only): italic d differentials in derivative fractions, mixed prime/fraction styles
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { mathRegions, mathRegionAt, bodyStartOf } from './statnot62.js';

export function braceGroup(s, i) {
  if (s[i] !== '{') return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '{') depth++;
    else if (s[j] === '}') { depth--; if (depth === 0) return [i + 1, j, j + 1]; }
  }
  return null;
}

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

// ---- 1. Insert Derivative Fraction ---------------------------------------------------------------

export function insertDerivativeFractionEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const inMath = !!mathRegionAt(mathRegions(masked), a, b);
  const sel = b > a ? src.slice(a, b).trim() : '';
  const partial = !!sel;
  const num = partial ? sel : 'y';
  const core = partial ? '\\frac{\\partial ' + num + '}{\\partial x}' : '\\frac{d y}{d x}';
  const text = inMath ? core : '$' + core + '$';
  const numStart = a + text.indexOf(partial ? '\\partial ' : 'd ') + (partial ? 9 : 2);
  return {
    ok: true, inMath, partial, num,
    edits: [{ s: a, e: b, t: text }],
    sel: { a: numStart, b: numStart + num.length },
    pos: a + text.length,
  };
}

// ---- 2. Cycle Derivative Notation at Caret -------------------------------------------------------

// A differential in a fraction argument: d, \mathrm{d}, \text{d}, \operatorname{d}, {\rm d}.
const DIFF_RE = /^(?:\\mathrm\s*\{\s*d\s*\}|\\text\s*\{\s*d\s*\}|\\operatorname\s*\{\s*d\s*\}|\{\s*\\rm\s+d\s*\}|d)/;

// Parse "d y" / "dy" / "\mathrm{d}y" style argument. Returns the dependent/independent variable or null.
function diffArg(arg, allowEmpty) {
  const t = arg.trim();
  const m = DIFF_RE.exec(t);
  if (!m) return null;
  let rest = t.slice(m[0].length).trim();
  if (rest.startsWith('{') ) { const g = braceGroup(rest, 0); if (g && g[2] === rest.length) rest = rest.slice(g[0], g[1]).trim(); }
  if (!rest && !allowEmpty) return null;
  if (/[=+\-]/.test(rest)) return null;
  return rest;
}

// Second-order Leibniz form: \frac{d^2 y}{d x^2}, \frac{d^{2}y}{dx^{2}}, \frac{\mathrm{d}^2 y}{\mathrm{d} x^2}.
function secondOrder(n, d) {
  const strip = (t) => t.trim().replace(/^\\mathrm\s*\{\s*d\s*\}/, 'd').replace(/^\\text\s*\{\s*d\s*\}/, 'd');
  const nn = strip(n), dd = strip(d);
  const mn = /^d\s*(?:\^\s*2|\^\s*\{\s*2\s*\})\s*(.+)$/.exec(nn);
  const md = /^d\s*(.+?)\s*(?:\^\s*2|\^\s*\{\s*2\s*\})$/.exec(dd);
  if (!mn || !md) return null;
  const num = mn[1].trim(), den = md[1].trim();
  if (!num || !den || /^[^A-Za-z\\]/.test(den)) return null;
  return { num, den };
}

// All derivative fractions in masked: [{ s, e, num, den, partial }]
export function findDerivativeFractions(masked) {
  const out = [];
  const re = /\\(?:d|t)?frac(?![A-Za-z])/g;
  for (let m; (m = re.exec(masked));) {
    let i = m.index + m[0].length;
    while (masked[i] === ' ') i++;
    const g1 = braceGroup(masked, i);
    if (!g1) continue;
    let j = g1[2];
    while (masked[j] === ' ') j++;
    const g2 = braceGroup(masked, j);
    if (!g2) continue;
    const n = masked.slice(g1[0], g1[1]), d = masked.slice(g2[0], g2[1]);
    const pn = /^\s*\\partial(?![A-Za-z])/.exec(n), pd = /^\s*\\partial(?![A-Za-z])/.exec(d);
    if (pn && pd) {
      out.push({ s: m.index, e: g2[2], num: n.slice(pn[0].length).trim(), den: d.slice(pd[0].length).trim(), partial: true });
      continue;
    }
    const hi = secondOrder(n, d);
    if (hi) { out.push({ s: m.index, e: g2[2], num: hi.num, den: hi.den, partial: false, order: 2 }); continue; }
    const num = diffArg(n, true), den = diffArg(d, false);
    if (num == null || den == null) continue;
    out.push({ s: m.index, e: g2[2], num, den, partial: false });
  }
  return out;
}

const ATOM_NOPRIME_RE = /(?:\\[A-Za-z]+|[A-Za-z])(?:_\{[^{}]*\}|_[A-Za-z0-9])*/y;
const ATOM_RE = /(?:\\[A-Za-z]+|[A-Za-z])(?:_\{[^{}]*\}|_[A-Za-z0-9]|\^\{[^{}]*\}|\^[A-Za-z0-9])*/y;

// Prime form ending at e: atom followed by ' or ''. Returns { s, e, atom, order }.
function primeEndingAt(masked, e) {
  const pm = /\^\s*\{\s*\\prime(\s*\\prime)?\s*\}$|\^\s*\\prime(\s*\\prime)?$/.exec(masked.slice(Math.max(0, e - 24), e));
  if (pm) {
    const order = (pm[1] || pm[2]) ? 2 : 1;
    const k = e - pm[0].length;
    let s = k;
    while (s > 0 && /[A-Za-z0-9_^{}\\]/.test(masked[s - 1])) s--;
    while (s < k) {
      ATOM_NOPRIME_RE.lastIndex = s;
      const m = ATOM_NOPRIME_RE.exec(masked);
      if (m && s + m[0].length === k) {
        const atom = masked.slice(s, k);
        if (/^\\(?:dot|ddot|frac|dfrac|tfrac)/.test(atom)) return null;
        return { s, e, atom, order };
      }
      s++;
    }
    return null;
  }
  if (masked[e] === '^' && /^\^\s*(?:\{\s*)?\\prime/.test(masked.slice(e, e + 12))) return null;
  let k = e, order = 0;
  while (k < masked.length && masked[k] === "'" && k - e < 2) k++;
  e = k;
  while (k > 0 && masked[k - 1] === "'" && order < 2) { k--; order++; }
  if (!order) return null;
  // find atom start: scan back over atom chars
  let s = k;
  while (s > 0 && /[A-Za-z0-9_^{}\\]/.test(masked[s - 1])) s--;
  while (s < k) {
    ATOM_RE.lastIndex = s;
    const m = ATOM_RE.exec(masked);
    if (m && s + m[0].length === k) {
      const atom = masked.slice(s, k);
      if (/^\\(?:dot|ddot|frac|dfrac|tfrac)/.test(atom)) return null;
      return { s, e, atom, order };
    }
    s++;
  }
  return null;
}

function dotAt(masked, caret) {
  const re = /\\(dot|ddot)(?![A-Za-z])/g;
  for (let m; (m = re.exec(masked));) {
    let i = m.index + m[0].length;
    while (masked[i] === ' ') i++;
    let end, atom;
    if (masked[i] === '{') {
      const g = braceGroup(masked, i);
      if (!g) continue;
      atom = masked.slice(g[0], g[1]).trim(); end = g[2];
    } else {
      ATOM_RE.lastIndex = i;
      const a = ATOM_RE.exec(masked);
      if (!a) continue;
      atom = a[0]; end = i + a[0].length;
    }
    const sc = /^(?:_\{[^{}]*\}|_[A-Za-z0-9]|\^\{[^{}]*\}|\^[A-Za-z0-9])*/.exec(masked.slice(end))[0];
    end += sc.length; atom += sc;
    if (caret >= m.index && caret <= end) return { s: m.index, e: end, atom, order: m[1] === 'ddot' ? 2 : 1 };
  }
  return null;
}

function primes(n) { return n === 2 ? "''" : "'"; }
function dots(atom, n) { return (n === 2 ? '\\ddot{' : '\\dot{') + atom + '}'; }

export function cycleDerivativeNotationEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB);
  const masked = maskIgnoredExtended(src);
  const region = mathRegionAt(mathRegions(masked), a, a) || mathRegionAt(mathRegions(masked), Math.max(selA, selB), Math.max(selA, selB));
  if (!region) return { error: 'nomath' };

  // fraction
  const fr = findDerivativeFractions(masked).find((f) => a >= f.s && a <= f.e);
  if (fr) {
    if (fr.partial) return { error: 'partial' };
    if (!fr.num) return { error: 'operator' };
    if (!/^(?:\\[A-Za-z]+|[A-Za-z])(?:_\{[^{}]*\}|_[A-Za-z0-9])?$/.test(fr.num)) return { error: 'complex' };
    const t = fr.num + (fr.order === 2 ? "''" : "'");
    return { ok: true, from: 'fraction', to: 'prime', edits: [{ s: fr.s, e: fr.e, t }], pos: fr.s + t.length };
  }
  // dot
  const dt = dotAt(masked, a);
  if (dt) {
    const v = dt.order === 2 ? '^2 ' : ' ';
    const t = '\\frac{d' + v + dt.atom + '}{d x' + (dt.order === 2 ? '^2' : '') + '}';
    return { ok: true, from: 'dot', to: 'fraction', edits: [{ s: dt.s, e: dt.e, t }], pos: dt.s + t.length };
  }
  // prime: the caret on/after the primes, or right after the atom before its primes
  let pr = null;
  for (let e = a; e <= Math.min(region.e, a + 28) && !pr; e++) {
    const cand = primeEndingAt(masked, e);
    if (cand && a >= cand.s && a <= cand.e) pr = cand;
  }
  if (!pr && masked[a] === "'") pr = primeEndingAt(masked, a + 1) || primeEndingAt(masked, a + 2);
  if (pr) {
    const t = dots(pr.atom, pr.order);
    return { ok: true, from: 'prime', to: 'dot', edits: [{ s: pr.s, e: pr.e, t }], pos: pr.s + t.length };
  }
  return { error: 'none' };
}

// ---- 3. Audit Derivative Notation (read-only) ----------------------------------------------------

export function auditDerivativeNotation(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStartOf(src, masked);
  const top = topRegions(masked, bStart);
  const rows = [];
  const counts = { italic: 0, mixed: 0 };
  let fractionUses = 0, primeUses = 0, firstPrime = -1;
  for (const r of top) {
    const seg = masked.slice(r.s, r.e);
    for (const f of findDerivativeFractions(seg)) {
      if (f.partial) continue;
      fractionUses++;
      const text = seg.slice(f.s, f.e);
      // italic d: the fraction contains a bare d not inside \mathrm/\text/\operatorname
      const italic = /\{[^{}]*?(?<![A-Za-z\\])d/.test(text.replace(/\\(?:mathrm|text|operatorname)\s*\{\s*d\s*\}/g, 'DD').replace(/\{\s*\\rm\s+d\s*\}/g, 'DD'));
      if (!italic) continue;
      const p = r.s + f.s;
      counts.italic++;
      rows.push({ title: 'Line ' + lineOf(src, p) + ' · Italic "d" in derivative fraction', detail: 'Set the differential upright, e.g. \\frac{\\mathrm{d} y}{\\mathrm{d} x}: ' + snipOf(src, p), pos: p, line: lineOf(src, p) });
    }
    // primes on single-letter functions: f', y'', f^{\prime}
    const prRe = /(?<![A-Za-z\\])(?:\\[A-Za-z]+|[A-Za-z])(?:_\{[^{}]*\}|_[A-Za-z0-9])?(?:''|'(?!')|\^\{\\prime(?:\\prime)?\}|\^\\prime)/g;
    for (let m; (m = prRe.exec(seg));) {
      primeUses++;
      if (firstPrime < 0) firstPrime = r.s + m.index;
    }
  }
  if (fractionUses && primeUses && firstPrime >= 0) {
    counts.mixed++;
    rows.push({ title: 'Line ' + lineOf(src, firstPrime) + ' · Mixed prime and fraction derivative styles', detail: 'The document writes derivatives both with primes (' + primeUses + ') and as fractions (' + fractionUses + '); pick one style: ' + snipOf(src, firstPrime), pos: firstPrime, line: lineOf(src, firstPrime) });
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { regions: top.length, ...counts, issues: rows.length, rows };
}

export function openDerivativeNotationAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditDerivativeNotation(src);
  if (!r.issues) {
    if (app.toast) app.toast('Derivative notation looks consistent in ' + f + ' (' + r.regions + ' math region' + (r.regions === 1 ? '' : 's') + ' checked).');
    return true;
  }
  const summary = 'Derivative notation: ' + r.italic + ' italic differential' + (r.italic === 1 ? '' : 's')
    + ' · ' + r.mixed + ' mixed-style finding' + (r.mixed === 1 ? '' : 's');
  return openAuditPop(app, f, 'pop-deriv69-audit', 'Audit Derivative Notation', summary,
    r.rows.map((it) => ({ ...it, f })), 'No derivative notation issues found.');
}
