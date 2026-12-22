// Power-user UI/UX wave 79: Logical Negation Notation Ergonomics (Tell Me only).
//   - Insert Negation (\neg, in $...$ outside math)
//   - Cycle Negation at Caret (\neg <-> \lnot)
//   - Audit Negation Notation (read-only): a spaced tilde " ~ " before an operand used as negation in math,
//   -     pasted Unicode ¬, and spelled-out "neg" / "lnot" / "negation" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const NEG_RE = /\\(neg|lnot)(?![A-Za-z])/g;
const RING = ['neg', 'lnot'];

export function findNegation(masked) {
  const out = [];
  NEG_RE.lastIndex = 0;
  for (let m; (m = NEG_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Negation --------------------------------------------------------------------------

export function insertNegationEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\neg';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Negation at Caret ------------------------------------------------------------------

export function cycleNegationEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findNegation(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Negation Notation (read-only) ------------------------------------------------------

export function auditNegation(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // A tilde with spaces on both sides is never a non-breaking tie, so "a ~ b" is a typed negation
    // (or a relation); ties such as "Fig.~1" or "a~b" have no space before the tilde.
    const reA = /(?<=\s)~(?=\s+[\\A-Za-z(])/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      rows.push(row(src, r.s + m.index, 'Spaced tilde "~" used as negation in math', 'Write logical negation as \\neg (a tie has no spaces around ~)'));
    }
    const reU = /¬/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "¬" in math', 'Write logical negation as \\neg'));
    }
    const reS = /(?<![\\A-Za-z])(negation|lnot|neg)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write logical negation as ' + (m[1] === 'lnot' ? '\\lnot' : '\\neg')));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openNegationAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditNegation(src);
  if (!r.issues) { if (app.toast) app.toast('Negation notation looks clean in ' + f + '.'); return true; }
  const summary = 'Negation notation: ' + r.ascii + ' spaced tilde' + (r.ascii === 1 ? '' : 's') + ' · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-neg79-audit', 'Audit Negation Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No negation notation issues found.');
}
