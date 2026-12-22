// Power-user UI/UX wave 77: Definition & Assignment Relation Notation Ergonomics (Tell Me only).
//   - Insert Defined-As (\coloneqq, in $...$ outside math)
//   - Cycle Definition Relation at Caret (\coloneqq -> \triangleq -> \eqqcolon -> := -> \coloneqq)
//   - Audit Definition Relation Notation (read-only): ASCII ":=" / "=:" in math, pasted Unicode ≔ ≜ ≕,
//     and spelled-out "coloneqq" / "triangleq" / "eqqcolon" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

// A definition relation: \coloneqq / \triangleq / \eqqcolon, or a bare ":=" / "=:" that is not part of "::=" or "=:=".
const DEF_RE = /\\(coloneqq|triangleq|eqqcolon)(?![A-Za-z])|(?<![:=])(:=|=:)(?![:=])/g;
const RING = ['\\coloneqq', '\\triangleq', '\\eqqcolon', ':='];

export function findDefRel(masked) {
  const out = [];
  DEF_RE.lastIndex = 0;
  for (let m; (m = DEF_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] ? '\\' + m[1] : m[2] });
  return out;
}

// ---- 1. Insert Defined-As ------------------------------------------------------------------------

export function insertColoneqqEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\coloneqq';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Definition Relation at Caret -------------------------------------------------------

export function cycleDefRelEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findDefRel(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const i = RING.indexOf(hit.kind);
  const t = RING[(i < 0 ? 0 : i + 1) % RING.length];
  return { ok: true, from: hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Definition Relation Notation (read-only) -------------------------------------------

export function auditDefRel(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  const uniFix = { '≔': '\\coloneqq', '≜': '\\triangleq', '≕': '\\eqqcolon' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    for (const h of findDefRel(seg)) {
      if (h.kind !== ':=' && h.kind !== '=:') continue;
      counts.ascii++;
      rows.push(row(src, r.s + h.s, 'ASCII "' + h.kind + '" definition in math', 'Write the definition as ' + (h.kind === ':=' ? '\\coloneqq' : '\\eqqcolon')));
    }
    const reU = /[≔≜≕]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the definition as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(coloneqq|triangleq|eqqcolon)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the definition as \\' + m[1]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openDefRelAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditDefRel(src);
  if (!r.issues) { if (app.toast) app.toast('Definition relation notation looks clean in ' + f + '.'); return true; }
  const summary = 'Definition relation notation: ' + r.ascii + ' ASCII definition' + (r.ascii === 1 ? '' : 's') + ' · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-defrel77-audit', 'Audit Definition Relation Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No definition relation notation issues found.');
}
