// Power-user UI/UX wave 69: Greek Letters in Math Ergonomics (Tell Me only).
//   - Convert Greek Letter Names to Commands (alpha -> \alpha inside math, selection or enclosing paragraph)
//   - Cycle Greek Variant at Caret (\epsilon <-> \varepsilon, \phi <-> \varphi, \theta <-> \vartheta, ...)
//   - Audit Greek Letters Outside Math (read-only): \alpha-style commands in text mode
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { scopeRange } from './punct61.js';
import { mathRegions, bodyStartOf } from './statnot62.js';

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

export const GREEK_LOWER = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'varepsilon', 'zeta', 'eta', 'theta', 'vartheta',
  'iota', 'kappa', 'varkappa', 'lambda', 'mu', 'nu', 'xi', 'pi', 'varpi', 'rho', 'varrho', 'sigma', 'varsigma', 'tau',
  'upsilon', 'phi', 'varphi', 'chi', 'psi', 'omega'];
export const GREEK_UPPER = ['Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Upsilon', 'Phi', 'Psi', 'Omega'];
const GREEK_ALL = new Set([...GREEK_LOWER, ...GREEK_UPPER]);

// Arguments of commands that hold text or names, blanked (offsets kept) so their words are not converted / flagged.
const TEXT_ARGS = /^(?:text|textrm|textit|textbf|texttt|textsc|textsf|textup|textnormal|mbox|hbox|intertext|shortintertext|label|ref|eqref|autoref|cref|Cref|pageref|nameref|cite[a-zA-Z]*|url|href|includegraphics|operatorname|mathrm|mathit|mathbf|mathsf|mathtt|mathcal|mathbb|mathfrak|boldsymbol|tag|nonumber)$/;

function braceGroup(s, i) {
  if (s[i] !== '{') return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '{') depth++;
    else if (s[j] === '}') { depth--; if (depth === 0) return [i + 1, j, j + 1]; }
  }
  return [i + 1, s.length, s.length];
}

function blankTextArgs(seg) {
  const chars = seg.split('');
  const cmdRe = /\\([A-Za-z]+\*?)(?![A-Za-z])/g;
  for (let m; (m = cmdRe.exec(seg));) {
    if (!TEXT_ARGS.test(m[1])) continue;
    let k = m.index + m[0].length;
    while (seg[k] === ' ' || seg[k] === '[') {
      if (seg[k] === '[') { const c = seg.indexOf(']', k); if (c < 0) break; k = c + 1; } else k++;
    }
    const g = braceGroup(seg, k);
    if (g) for (let x = g[0]; x < g[1]; x++) if (chars[x] !== '\n') chars[x] = ' ';
  }
  return chars.join('');
}

// ---- 1. Convert Greek Letter Names to Commands ---------------------------------------------------

export function convertGreekLetterNamesEdits(src, a, b) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const sc = scopeRange(src, masked, a, b);
  const regions = topRegions(masked, 0);
  const edits = [];
  const names = [];
  for (const r of regions) {
    const from = Math.max(sc.from, r.s), to = Math.min(sc.to, r.e);
    if (to <= from) continue;
    const seg = blankTextArgs(masked.slice(r.s, r.e));
    const re = /(?<![A-Za-z\\@])([A-Za-z]+)(?![A-Za-z])/g;
    for (let m; (m = re.exec(seg));) {
      const p = r.s + m.index;
      if (p < from || p + m[1].length > to) continue;
      if (!GREEK_ALL.has(m[1])) continue;
      // skip a word that is the name of a user macro argument? nothing to do
      let t = '\\' + m[1];
      const next = src[p + m[1].length];
      if (next && /[A-Za-z]/.test(next)) t += ' ';
      edits.push({ s: p, e: p + m[1].length, t });
      names.push(m[1]);
    }
  }
  return { edits, count: edits.length, names, scope: sc.scope };
}

// ---- 2. Cycle Greek Variant at Caret -------------------------------------------------------------

export const GREEK_VARIANTS = {
  epsilon: 'varepsilon', varepsilon: 'epsilon',
  phi: 'varphi', varphi: 'phi',
  theta: 'vartheta', vartheta: 'theta',
  sigma: 'varsigma', varsigma: 'sigma',
  rho: 'varrho', varrho: 'rho',
  pi: 'varpi', varpi: 'pi',
  kappa: 'varkappa', varkappa: 'kappa',
};

export function cycleGreekVariantEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const re = /\\([A-Za-z]+)(?![A-Za-z])/g;
  let best = null;
  for (let m; (m = re.exec(masked));) {
    const s = m.index, e = s + m[0].length;
    if (e < a || s > b) continue;
    if (!Object.prototype.hasOwnProperty.call(GREEK_VARIANTS, m[1])) continue;
    const covers = b > a ? (s >= a && e <= b) : (a >= s && a <= e);
    if (!covers) continue;
    if (b > a) { best = best || { s, e, name: m[1] }; if (best && best.s !== s) return { error: 'multi' }; }
    else { best = { s, e, name: m[1] }; break; }
  }
  if (!best) {
    // caret on a spelled-out or other greek letter?
    return { error: 'none' };
  }
  const to = GREEK_VARIANTS[best.name];
  const t = '\\' + to;
  return { ok: true, from: best.name, to, edits: [{ s: best.s, e: best.e, t }], pos: best.s + t.length };
}

// ---- 3. Audit Greek Letters Outside Math (read-only) ---------------------------------------------

export function auditGreekLettersOutsideMath(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStartOf(src, masked);
  const regions = mathRegions(masked);
  const inMath = (p) => regions.some((r) => r.s < p && p < r.e);
  const rows = [];
  const re = /\\([A-Za-z]+)(?![A-Za-z])/g;
  for (let m; (m = re.exec(masked));) {
    const p = m.index;
    if (p < bStart) continue;
    if (!GREEK_ALL.has(m[1])) continue;
    if (inMath(p)) continue;
    rows.push({ title: 'Line ' + lineOf(src, p) + ' · \\' + m[1] + ' outside math mode', detail: 'Greek-letter commands need math mode; write $\\' + m[1] + '$: ' + snipOf(src, p), pos: p, line: lineOf(src, p) });
  }
  return { outside: rows.length, issues: rows.length, rows };
}

export function openGreekOutsideMathAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditGreekLettersOutsideMath(src);
  if (!r.issues) {
    if (app.toast) app.toast('No Greek letters outside math mode in ' + f + '.');
    return true;
  }
  const summary = 'Greek letters outside math: ' + r.outside + ' command' + (r.outside === 1 ? '' : 's');
  return openAuditPop(app, f, 'pop-greek69-audit', 'Audit Greek Letters Outside Math', summary,
    r.rows.map((it) => ({ ...it, f })), 'No Greek letters outside math mode.');
}
