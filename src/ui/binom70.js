// Power-user UI/UX wave 70: Binomial Coefficient Notation Ergonomics (Tell Me only).
//   - Insert Binomial Coefficient (\binom{n}{k}, wrapping the selection; adds amsmath when missing)
//   - Cycle Binomial Notation at Caret (\binom -> \dbinom -> \tbinom -> {n \choose k} -> \binom)
//   - Audit Binomial Notation (read-only): legacy \choose, \atop stacks, C(n, k) in math, missing amsmath
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf, missingPackages, preambleEndOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { mathRegions, mathRegionAt, bodyStartOf } from './statnot62.js';
import { addPackagesEdit } from './econpower.js';

export function braceGroup(s, i) {
  while (s[i] === ' ') i++;
  if (s[i] !== '{') return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '{') depth++;
    else if (s[j] === '}') { depth--; if (depth === 0) return { s: i, inner: s.slice(i + 1, j), e: j + 1 }; }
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

// All binomials in the masked source: { kind: 'binom'|'dbinom'|'tbinom'|'choose', s, e, top, bot }
export function findBinomials(masked) {
  const out = [];
  const re = /\\(binom|dbinom|tbinom)(?![A-Za-z])/g;
  for (let m; (m = re.exec(masked));) {
    const g1 = braceGroup(masked, m.index + m[0].length);
    if (!g1) continue;
    const g2 = braceGroup(masked, g1.e);
    if (!g2) continue;
    out.push({ kind: m[1], s: m.index, e: g2.e, top: g1.inner.trim(), bot: g2.inner.trim() });
  }
  const re2 = /\\choose(?![A-Za-z])/g;
  for (let m; (m = re2.exec(masked));) {
    // enclosing { ... } group (or the math region bounds when unbraced)
    let depth = 0, open = -1;
    for (let j = m.index - 1; j >= 0; j--) {
      const c = masked[j];
      if (j > 0 && masked[j - 1] === '\\') continue;
      if (c === '}') depth++;
      else if (c === '{') { if (depth === 0) { open = j; break; } depth--; }
      else if (c === '$') break;
    }
    if (open < 0) continue;
    const g = braceGroup(masked, open);
    if (!g || m.index > g.e) continue;
    let top = masked.slice(open + 1, m.index).trim();
    let bot = masked.slice(m.index + m[0].length, g.e - 1).trim();
    // chained {n \choose k \choose j}: keep only this operator's operands
    const prev = top.lastIndexOf('\\choose');
    if (prev >= 0) top = top.slice(prev + 7).trim();
    const nx = bot.indexOf('\\choose');
    if (nx >= 0) bot = bot.slice(0, nx).trim();
    out.push({ kind: 'choose', s: open, e: g.e, top, bot, chained: prev >= 0 || nx >= 0 });
  }
  return out.sort((x, y) => x.s - y.s);
}

function amsEdit(src) {
  const miss = missingPackages(src, ['amsmath']);
  if (!miss.length) return null;
  // mathtools loads amsmath
  const masked = maskIgnoredExtended(src);
  if (/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\bmathtools\b/.test(masked)) return null;
  if (/\\documentclass\s*(?:\[[^\]]*\])?\s*\{ams(?:art|book|proc)\}/.test(masked)) return null;
  return addPackagesEdit(src, ['amsmath']);
}

// ---- 1. Insert Binomial Coefficient --------------------------------------------------------------

export function insertBinomialCoefficientEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const inMath = !!mathRegionAt(mathRegions(masked), a, b);
  let top = 'n', bot = 'k';
  if (b > a) {
    const sel = src.slice(a, b).trim();
    const parts = sel.split(',');
    if (parts.length === 2 && parts[0].trim() && parts[1].trim()) { top = parts[0].trim(); bot = parts[1].trim(); }
    else if (sel) top = sel;
  }
  const core = '\\binom{' + top + '}{' + bot + '}';
  const text = inMath ? core : '$' + core + '$';
  const edits = [{ s: a, e: b, t: text }];
  const pk = amsEdit(src);
  if (pk && pk.s <= a) edits.push({ s: pk.s, e: pk.e, t: pk.t });
  const shift = pk && pk.s <= a ? pk.t.length : 0;
  const topStart = a + shift + text.indexOf('{') + 1;
  return {
    ok: true, inMath, edits,
    sel: { a: topStart, b: topStart + top.length },
    addedAms: !!(pk && pk.s <= a),
  };
}

// ---- 2. Cycle Binomial Notation at Caret ---------------------------------------------------------

const BINOM_STATES = ['binom', 'dbinom', 'tbinom', 'choose'];
export const BINOM_LABELS = { binom: '\\binom', dbinom: '\\dbinom', tbinom: '\\tbinom', choose: '{n \\choose k}' };

export function cycleBinomialNotationEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const hits = findBinomials(masked).filter((x) => (b > a ? x.s < b && a < x.e : (x.s <= a && a <= x.e)));
  if (!hits.length) return { error: 'none' };
  if (hits.some((x) => x.chained)) return { error: 'chained' };
  const hit = hits.sort((x, y) => (x.e - x.s) - (y.e - y.s))[0];
  const next = BINOM_STATES[(BINOM_STATES.indexOf(hit.kind) + 1) % BINOM_STATES.length];
  const t = next === 'choose' ? '{' + hit.top + ' \\choose ' + hit.bot + '}' : '\\' + next + '{' + hit.top + '}{' + hit.bot + '}';
  return { ok: true, from: hit.kind, to: next, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Binomial Notation (read-only) ------------------------------------------------------

export function auditBinomialNotation(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { choose: 0, atop: 0, ck: 0, ams: 0 };
  const bins = findBinomials(masked).filter((x) => x.s >= bStart);
  for (const x of bins) {
    if (x.kind !== 'choose') continue;
    counts.choose++;
    rows.push({ title: 'Line ' + lineOf(src, x.s) + ' · Legacy "{' + x.top + ' \\choose ' + x.bot + '}"', detail: 'Use \\binom{' + x.top + '}{' + x.bot + '} (amsmath) instead of \\choose: ' + snipOf(src, x.s), pos: x.s, line: lineOf(src, x.s) });
  }
  const regions = topRegions(masked, bStart);
  for (const r of regions) {
    const seg = masked.slice(r.s, r.e);
    const reA = /\\atop(?![A-Za-z])/g;
    for (let m; (m = reA.exec(seg));) {
      const p = r.s + m.index;
      // only a parenthesised stack {( ... ) \atop ( ... )} reads as a binomial
      const before = seg.slice(0, m.index), after = seg.slice(m.index + m[0].length);
      if (!/[A-Za-z0-9)}]\s*$/.test(before) || !/^\s*[({\\A-Za-z0-9]/.test(after)) continue;
      counts.atop++;
      rows.push({ title: 'Line ' + lineOf(src, p) + ' · Stacked "\\atop" binomial', detail: 'Use \\binom{n}{k} instead of a parenthesised \\atop stack: ' + snipOf(src, p), pos: p, line: lineOf(src, p) });
    }
    const reC = /(?<![A-Za-z\\])C\s*(?:\\left)?\s*\(\s*([A-Za-z0-9\\]+)\s*,\s*([A-Za-z0-9\\]+)\s*(?:\\right)?\s*\)/g;
    for (let m; (m = reC.exec(seg));) {
      const p = r.s + m.index;
      if (p > r.s && /[_^]\s*$/.test(seg.slice(Math.max(0, m.index - 2), m.index))) continue;
      counts.ck++;
      rows.push({ title: 'Line ' + lineOf(src, p) + ' · Inline "C(' + m[1] + ', ' + m[2] + ')" binomial', detail: 'Prefer \\binom{' + m[1] + '}{' + m[2] + '} for binomial coefficients: ' + snipOf(src, p), pos: p, line: lineOf(src, p) });
    }
  }
  const usesBinom = bins.some((x) => x.kind !== 'choose') || /\\[dt]?binom(?![A-Za-z])/.test(masked.slice(bStart));
  if (usesBinom && preambleEndOf(masked) >= 0 && amsEdit(src)) {
    const p = masked.search(/\\[dt]?binom(?![A-Za-z])/);
    counts.ams++;
    rows.push({ title: 'Line ' + lineOf(src, p) + ' · \\binom used without amsmath', detail: 'Add \\usepackage{amsmath} to the preamble: ' + snipOf(src, p), pos: p, line: lineOf(src, p) });
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openBinomialNotationAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditBinomialNotation(src);
  if (!r.issues) {
    if (app.toast) app.toast('Binomial notation looks clean in ' + f + '.');
    return true;
  }
  const summary = 'Binomial notation: ' + r.choose + ' legacy \\choose · ' + r.atop + ' \\atop stack' + (r.atop === 1 ? '' : 's')
    + ' · ' + r.ck + ' C(n, k) form' + (r.ck === 1 ? '' : 's') + ' · ' + r.ams + ' missing amsmath';
  return openAuditPop(app, f, 'pop-binom70-audit', 'Audit Binomial Notation', summary,
    r.rows.map((it) => ({ ...it, f })), 'No binomial notation issues found.');
}
