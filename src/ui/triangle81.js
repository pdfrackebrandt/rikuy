// Power-user UI/UX wave 81: Triangle Symbol (Symmetric Difference / Increment) Ergonomics (Tell Me only).
//   - Insert Triangle (\triangle, in $...$ outside math)
//   - Cycle Triangle Symbol at Caret (\triangle -> \bigtriangleup -> \bigtriangledown -> \triangledown -> \triangle)
//   - Audit Triangle Notation (read-only): ASCII "/\\" used as a triangle (symmetric difference) in math,
//     pasted Unicode △ ▽ ▲ ▼, and spelled-out "triangle" / "bigtriangleup" / "bigtriangledown" / "triangledown".
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const TR_RE = /(?<![A-Za-z])\\(bigtriangledown|bigtriangleup|triangledown|triangle)(?![A-Za-z])/g;
const RING = ['triangle', 'bigtriangleup', 'bigtriangledown', 'triangledown'];

export function findTriangle(masked) {
  const out = [];
  TR_RE.lastIndex = 0;
  for (let m; (m = TR_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Triangle --------------------------------------------------------------------------

export function insertTriangleEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\triangle';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Triangle Symbol at Caret -----------------------------------------------------------

export function cycleTriangleEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findTriangle(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Triangle Notation (read-only) ------------------------------------------------------

export function auditTriangle(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  const uniFix = { '△': '\\triangle', '▲': '\\triangle', '▽': '\\triangledown', '▼': '\\triangledown' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // "/\\" (a slash followed by a backslash) drawn between operands is the ASCII symmetric-
    // difference triangle; a "\\" line break or a plain "/" division is left alone.
    const reA = /\/\\(?![A-Za-z\\])/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      rows.push(row(src, r.s + m.index, 'ASCII "/\\" used as a triangle in math', 'Write the symmetric difference as \\triangle'));
    }
    const reU = /[△▽▲▼]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the triangle as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(bigtriangledown|bigtriangleup|triangledown|triangle)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the triangle as \\' + m[1]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openTriangleAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditTriangle(src);
  if (!r.issues) { if (app.toast) app.toast('Triangle notation looks clean in ' + f + '.'); return true; }
  const summary = 'Triangle notation: ' + r.ascii + ' ASCII triangle' + (r.ascii === 1 ? '' : 's') + ' · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-triangle81-audit', 'Audit Triangle Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No triangle notation issues found.');
}
