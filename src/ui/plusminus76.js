// Power-user UI/UX wave 76: Plus-Minus & Sign Notation Ergonomics (Tell Me only).
//   - Insert Plus-Minus (\pm, in $...$ outside math)
//   - Cycle Plus-Minus at Caret (\pm <-> \mp)
//   - Audit Plus-Minus Notation (read-only): ASCII "+-" / "-+" / "+/-" in math, pasted Unicode ± ∓,
//     and spelled-out "pm" / "plusminus" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const PM_RE = /\\(pm|mp)(?![A-Za-z])/g;
const RING = ['pm', 'mp'];

export function findPlusMinus(masked) {
  const out = [];
  PM_RE.lastIndex = 0;
  for (let m; (m = PM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Plus-Minus ------------------------------------------------------------------------

export function insertPlusMinusEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\pm';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Plus-Minus at Caret ----------------------------------------------------------------

export function cyclePlusMinusEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findPlusMinus(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Plus-Minus Notation (read-only) ----------------------------------------------------

export function auditPlusMinus(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reA = /\+\/-|\/-\+|\+-|-\+(?!>)/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      rows.push(row(src, r.s + m.index, 'ASCII "' + m[0] + '" in math', 'Write the sign as ' + (m[0] === '-+' || m[0] === '/-+' ? '\\mp' : '\\pm')));
    }
    const reU = /[±∓]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the sign as ' + (m[0] === '±' ? '\\pm' : '\\mp')));
    }
    const reS = /(?<![\\A-Za-z])(plusminus|plus-minus|pm)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the sign as \\pm'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openPlusMinusAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditPlusMinus(src);
  if (!r.issues) { if (app.toast) app.toast('Plus-minus notation looks clean in ' + f + '.'); return true; }
  const summary = 'Plus-minus notation: ' + r.ascii + ' ASCII sign' + (r.ascii === 1 ? '' : 's') + ' · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-plusminus76-audit', 'Audit Plus-Minus Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No plus-minus notation issues found.');
}
