// Power-user UI/UX wave 82: Diagonal Arrow Notation Ergonomics (Tell Me only).
//   - Insert Northeast Arrow (\nearrow, in $...$ outside math)
//   - Cycle Diagonal Arrow at Caret (\nearrow -> \searrow -> \swarrow -> \nwarrow -> \nearrow)
//   - Audit Diagonal Arrow Notation (read-only): pasted Unicode ↗ ↘ ↙ ↖, and spelled-out
//     "nearrow" / "searrow" / "nwarrow" / "swarrow" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const DA_RE = /\\(nearrow|searrow|swarrow|nwarrow)(?![A-Za-z])/g;
const RING = ['nearrow', 'searrow', 'swarrow', 'nwarrow'];

export function findDiagArrow(masked) {
  const out = [];
  DA_RE.lastIndex = 0;
  for (let m; (m = DA_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Northeast Arrow -------------------------------------------------------------------

export function insertDiagArrowEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\nearrow';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Diagonal Arrow at Caret ------------------------------------------------------------

export function cycleDiagArrowEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findDiagArrow(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Diagonal Arrow Notation (read-only) ------------------------------------------------

export function auditDiagArrow(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '\u2197': '\\nearrow', '\u2198': '\\searrow', '\u2199': '\\swarrow', '\u2196': '\\nwarrow' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u2197\u2198\u2199\u2196]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the diagonal arrow as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(nearrow|searrow|swarrow|nwarrow)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the diagonal arrow as \\' + m[1]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openDiagArrowAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditDiagArrow(src);
  if (!r.issues) { if (app.toast) app.toast('Diagonal arrow notation looks clean in ' + f + '.'); return true; }
  const summary = 'Diagonal arrow notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-diagarrow82-audit', 'Audit Diagonal Arrow Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No diagonal arrow notation issues found.');
}
