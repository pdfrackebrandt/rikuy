// Power-user UI/UX wave 78: Empty Set Notation Ergonomics (Tell Me only).
//   - Insert Empty Set (\emptyset, in $...$ outside math)
//   - Cycle Empty Set at Caret (\emptyset <-> \varnothing)
//   - Audit Empty Set Notation (read-only): literal "\{\}" used as the empty set in math, pasted Unicode ∅, and
//   -     spelled-out "emptyset" / "varnothing" / "empty set" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const EMPTY_RE = /\\(emptyset|varnothing)(?![A-Za-z])/g;
const RING = ['emptyset', 'varnothing'];

export function findEmptySet(masked) {
  const out = [];
  EMPTY_RE.lastIndex = 0;
  for (let m; (m = EMPTY_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Empty Set -------------------------------------------------------------------------

export function insertEmptysetEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\emptyset';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Empty Set at Caret -----------------------------------------------------------------

export function cycleEmptySetEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findEmptySet(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Empty Set Notation (read-only) -----------------------------------------------------

export function auditEmptySet(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // Literal "\{\}" standing as an operand: the braces are escaped, so this is not the empty
    // argument of a command such as \hat{}.
    const reA = /\\\{\s*\\\}/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      rows.push(row(src, r.s + m.index, 'Literal "\\{\\}" used as the empty set in math', 'Write the empty set as \\emptyset or \\varnothing'));
    }
    const reU = /∅/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "∅" in math', 'Write the empty set as \\emptyset'));
    }
    const reS = /(?<![\\A-Za-z])(emptyset|varnothing|empty set)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the empty set as ' + (m[1] === 'varnothing' ? '\\varnothing' : '\\emptyset')));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openEmptySetAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditEmptySet(src);
  if (!r.issues) { if (app.toast) app.toast('Empty set notation looks clean in ' + f + '.'); return true; }
  const summary = 'Empty set notation: ' + r.ascii + ' literal \\{\\} · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-empty78-audit', 'Audit Empty Set Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No empty set notation issues found.');
}
