// Power-user UI/UX wave 83: Top & Bottom Symbol Notation Ergonomics (Tell Me only).
//   - Insert Top Symbol (\top, in $...$ outside math)
//   - Cycle Top / Bottom Symbol at Caret (\top <-> \bot)
//   - Audit Top & Bottom Notation (read-only): pasted Unicode ⊤, a superscript letter "T" used as a
//     transpose ("A^T", "x^{T}", "(AB)^{\mathrm{T}}"), and spelled-out "transpose" / "top symbol" /
//     "bottom symbol" in math. Unicode ⊥ is left to the wave 76 perpendicular audit.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const TB_RE = /\\(top|bot)(?![A-Za-z])/g;
const RING = ['top', 'bot'];

export function findTopBot(masked) {
  const out = [];
  TB_RE.lastIndex = 0;
  for (let m; (m = TB_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Top Symbol ------------------------------------------------------------------------

export function insertTopEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\top';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Top / Bottom Symbol at Caret -------------------------------------------------------

export function cycleTopBotEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findTopBot(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Top & Bottom Notation (read-only) --------------------------------------------------

export function auditTopBot(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, transpose: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /⊤/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "⊤" in math', 'Write the top symbol as \\top'));
    }
    // A superscript "T" right after a letter, ")" or "]" ("A^T", "x^{T}", "(AB)^{\mathrm{T}}") is a
    // transpose typed with a letter; A^{\top} and exponents such as x^{T_0} are left alone.
    const reT = /[A-Za-z)}\]]\s*\^\s*(?:\{\s*(?:T|\\(?:mathrm|mathsf)\s*\{\s*T\s*\})\s*\}|T(?![A-Za-z0-9]))/g;
    for (let m; (m = reT.exec(seg));) {
      counts.transpose++;
      rows.push(row(src, r.s + m.index, 'Superscript "T" used as a transpose in math', 'Write the transpose as ^{\\top} (or ^{\\mathsf{T}})'));
    }
    const reS = /(?<![\\A-Za-z])(transposed?|top symbol|bottom symbol)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const fix = m[1] === 'bottom symbol' ? '\\bot' : (m[1] === 'top symbol' ? '\\top' : '^{\\top}');
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write it as ' + fix));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openTopBotAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditTopBot(src);
  if (!r.issues) { if (app.toast) app.toast('Top and bottom symbol notation looks clean in ' + f + '.'); return true; }
  const summary = 'Top & bottom notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.transpose + ' superscript "T" \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-topbot83-audit', 'Audit Top & Bottom Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No top or bottom symbol notation issues found.');
}
