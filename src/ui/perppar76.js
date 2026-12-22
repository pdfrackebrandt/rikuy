// Power-user UI/UX wave 76: Perpendicular & Parallel Relation Ergonomics (Tell Me only).
//   - Insert Perpendicular (\perp, in $...$ outside math)
//   - Cycle Perpendicular / Parallel at Caret (\perp -> \parallel -> \nparallel -> \perp)
//   - Audit Perpendicular & Parallel Notation (read-only): ASCII "||" used as parallel in math,
//     pasted Unicode ⊥ ∥ ∦, and spelled-out "perp" / "parallel" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const PP_RE = /\\(nparallel|parallel|perp)(?![A-Za-z])/g;
const RING = ['perp', 'parallel', 'nparallel'];

export function findPerpPar(masked) {
  const out = [];
  PP_RE.lastIndex = 0;
  for (let m; (m = PP_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Perpendicular ---------------------------------------------------------------------

export function insertPerpEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\perp';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Perpendicular / Parallel at Caret --------------------------------------------------

export function cyclePerpParEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findPerpPar(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Perpendicular & Parallel Notation (read-only) --------------------------------------

export function auditPerpPar(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  const uniFix = { '⊥': '\\perp', '∥': '\\parallel', '∦': '\\nparallel' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // "||" is also a common (if informal) norm delimiter; only flag it as parallel when it sits
    // between two operands on both sides, e.g. \ell_1 || \ell_2.
    const reA = /\|\|/g;
    for (let m; (m = reA.exec(seg));) {
      const before = seg.slice(0, m.index).replace(/\s+$/, '');
      const after = seg.slice(m.index + 2).replace(/^\s+/, '');
      if (!/[A-Za-z0-9)}\]]$/.test(before) || !/^[A-Za-z0-9({\\]/.test(after)) continue;
      counts.ascii++;
      rows.push(row(src, r.s + m.index, 'ASCII "||" in math', 'Write parallel as \\parallel (or a norm as \\|...\\|)'));
    }
    const reU = /[⊥∥∦]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the relation as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(perp|parallel)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the relation as \\' + m[1]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openPerpParAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditPerpPar(src);
  if (!r.issues) { if (app.toast) app.toast('Perpendicular & parallel notation looks clean in ' + f + '.'); return true; }
  const summary = 'Perpendicular & parallel notation: ' + r.ascii + ' ASCII "||" · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-perppar76-audit', 'Audit Perpendicular & Parallel Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No perpendicular or parallel notation issues found.');
}
