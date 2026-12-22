// Power-user UI/UX wave 71: Asymptotic (Landau) Notation Ergonomics (Tell Me only).
//   - Insert Big-O Term (O(n), wrapping the selection as the argument; in $...$ outside math)
//   - Cycle Asymptotic Notation at Caret (O -> o -> \Theta -> \Omega -> \mathcal{O} -> O)
//   - Audit Asymptotic Notation (read-only): mixed O / \mathcal{O} / \mathrm{O} styles,
//     lowercase o( used where the document otherwise writes big-O? (reported as little-o note only when mixed with big-O),
//     asymptotic terms typed outside math mode
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, parenGroup, insertCore, row, bodyStartOf } from './notate71.js';

// Landau terms: { s, e, kind: 'O'|'o'|'Theta'|'Omega'|'mathcal'|'mathrm', arg }
export function findLandau(masked) {
  const out = [];
  const re = /\\mathcal\s*\{\s*O\s*\}|\\mathrm\s*\{\s*O\s*\}|\\Theta(?![A-Za-z])|\\Omega(?![A-Za-z])|(?<![A-Za-z\\{])[Oo](?![A-Za-z])/g;
  for (let m; (m = re.exec(masked));) {
    const g = parenGroup(masked, m.index + m[0].length);
    if (!g || !g.inner.trim()) continue;
    const tok = m[0];
    const kind = tok.startsWith('\\mathcal') ? 'mathcal' : tok.startsWith('\\mathrm') ? 'mathrm' : tok === '\\Theta' ? 'Theta' : tok === '\\Omega' ? 'Omega' : tok;
    // a subscript or superscript right before, like x_O(…)? skip
    if (/[_^]\s*$/.test(masked.slice(Math.max(0, m.index - 2), m.index))) continue;
    out.push({ s: m.index, e: g.e, kind, arg: g.inner.trim(), left: g.left });
  }
  return out;
}

// ---- 1. Insert Big-O Term ------------------------------------------------------------------------

export function insertBigOEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const inner = b > a ? src.slice(a, b).trim() || 'n' : 'n';
  const core = 'O(' + inner + ')';
  return { ...insertCore(src, a, b, core, 2, inner.length, false), inner };
}

// ---- 2. Cycle Asymptotic Notation at Caret -------------------------------------------------------

const L_CYCLE = ['O', 'o', 'Theta', 'Omega', 'mathcal'];
export const L_LABELS = { O: 'O', o: 'o', Theta: '\\Theta', Omega: '\\Omega', mathcal: '\\mathcal{O}', mathrm: '\\mathrm{O}' };
const L_TEXT = { O: 'O', o: 'o', Theta: '\\Theta', Omega: '\\Omega', mathcal: '\\mathcal{O}', mathrm: '\\mathcal{O}' };

export function cycleAsymptoticEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findLandau(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const cur = hit.kind === 'mathrm' ? 'mathcal' : hit.kind;
  const next = L_CYCLE[(L_CYCLE.indexOf(cur) + 1) % L_CYCLE.length];
  let sym = L_TEXT[next];
  const par = hit.left ? '\\left(' + hit.arg + '\\right)' : '(' + hit.arg + ')';
  if (/[A-Za-z]$/.test(sym) === false && /^\(/.test(par) === false) sym += ' ';
  const t = sym + par;
  return { ok: true, from: L_LABELS[hit.kind], to: L_LABELS[next], edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Asymptotic Notation (read-only) ----------------------------------------------------

export function auditAsymptotic(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { mixed: 0, text: 0, little: 0 };
  const regions = topRegions(masked, bStart);
  const inMath = (p, e) => regions.some((r) => r.s <= p && e <= r.e);
  const all = findLandau(masked).filter((x) => x.s >= bStart);
  const terms = all.filter((x) => inMath(x.s, x.e));
  const bigO = terms.filter((x) => ['O', 'mathcal', 'mathrm'].includes(x.kind));
  const styles = new Set(bigO.map((x) => x.kind));
  if (styles.size > 1) {
    const main = [...styles].sort((x, y) => bigO.filter((m) => m.kind === y).length - bigO.filter((m) => m.kind === x).length)[0];
    for (const x of bigO.filter((m) => m.kind !== main)) {
      counts.mixed++;
      rows.push(row(src, x.s, 'Big-O style "' + L_LABELS[x.kind] + '" differs from "' + L_LABELS[main] + '"', 'The document mixes big-O styles; pick one'));
    }
  }
  const big = terms.filter((x) => x.kind !== 'o').length, little = terms.filter((x) => x.kind === 'o');
  if (big && little.length && little.length < big) {
    for (const x of little) {
      counts.little++;
      rows.push(row(src, x.s, 'Lowercase "o(' + x.arg + ')" beside big-O terms', 'Check whether little-o is intended here or big-O'));
    }
  }
  // outside math: O(n), o(n) in prose
  const reT = /(?<![A-Za-z\\{$])[Oo]\(([^()\n]{1,30})\)/g;
  for (let m; (m = reT.exec(masked));) {
    const p = m.index;
    if (p < bStart || regions.some((r) => r.s <= p && p < r.e)) continue;
    counts.text++;
    rows.push(row(src, p, '"' + m[0] + '" outside math mode', 'Set asymptotic notation in math, $' + m[0] + '$'));
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openAsymptoticAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditAsymptotic(src);
  if (!r.issues) { if (app.toast) app.toast('Asymptotic notation looks clean in ' + f + '.'); return true; }
  const summary = 'Asymptotic notation: ' + r.mixed + ' mixed big-O style · ' + r.little + ' lowercase o( · ' + r.text + ' outside math';
  return openAuditPop(app, f, 'pop-asymp71-audit', 'Audit Asymptotic Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No asymptotic notation issues found.');
}
