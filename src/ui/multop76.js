// Power-user UI/UX wave 76: Multiplication Operator Notation Ergonomics (Tell Me only).
//   - Insert Centered-Dot Product (\cdot, in $...$ outside math)
//   - Cycle Multiplication Operator at Caret (\cdot -> \times -> \ast -> \cdot)
//   - Audit Multiplication Notation (read-only): an asterisk "*" or lowercase "x" used as a product between
//     operands in math, and pasted Unicode ⋅ · × ∗.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const MUL_RE = /\\(cdot|times|ast)(?![A-Za-z])/g;
const RING = ['cdot', 'times', 'ast'];

export function findMulOps(masked) {
  const out = [];
  MUL_RE.lastIndex = 0;
  for (let m; (m = MUL_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Centered-Dot Product --------------------------------------------------------------

export function insertCdotEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\cdot';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Multiplication Operator at Caret ---------------------------------------------------

export function cycleMulOpEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findMulOps(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Multiplication Notation (read-only) ------------------------------------------------

export function auditMulOps(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { star: 0, letterx: 0, unicode: 0 };
  const uniFix = { '⋅': '\\cdot', '·': '\\cdot', '×': '\\times', '∗': '\\ast' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // "*" between two operands, e.g. a * b or 2*x (not a superscript star like x^* or a^*).
    const reStar = /([A-Za-z0-9)}\]])\s*\*\s*(?=[A-Za-z0-9({\\])/g;
    for (let m; (m = reStar.exec(seg));) {
      counts.star++;
      const si = r.s + m.index + m[0].indexOf('*');
      rows.push(row(src, si, 'Asterisk "*" used as a product in math', 'Write the product with \\cdot or \\times'));
    }
    // A lowercase "x" standing between two operands, e.g. a x b or 3 x 4.
    const reX = /([A-Za-z0-9)}\]])\s+(x)\s+(?=[A-Za-z0-9({\\]|[0-9])/g;
    for (let m; (m = reX.exec(seg));) {
      counts.letterx++;
      const xi = r.s + m.index + m[0].lastIndexOf('x');
      rows.push(row(src, xi, 'Letter "x" used as a product in math', 'Write the product as \\times (or \\cdot)'));
      reX.lastIndex = xi - r.s + 1;
    }
    const reU = /[⋅·×∗]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the operator as ' + uniFix[m[0]]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openMulOpAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditMulOps(src);
  if (!r.issues) { if (app.toast) app.toast('Multiplication notation looks clean in ' + f + '.'); return true; }
  const summary = 'Multiplication notation: ' + r.star + ' asterisk' + (r.star === 1 ? '' : 's') + ' · ' + r.letterx + ' letter "x" · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's');
  return openAuditPop(app, f, 'pop-multop76-audit', 'Audit Multiplication Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No multiplication notation issues found.');
}
