// Power-user UI/UX wave 79: Existence Quantifier Notation Ergonomics (Tell Me only).
//   - Insert Exists (\exists, in $...$ outside math)
//   - Cycle Existence Quantifier at Caret (\exists <-> \nexists)
//   - Audit Existence Quantifier Notation (read-only): ASCII "E!" / "!E" / "~E" used as an existence quantifier
//   -     in math, pasted Unicode ∃ ∄, and spelled-out "exists" / "nexists" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const EX_RE = /\\(exists|nexists)(?![A-Za-z])/g;
const RING = ['exists', 'nexists'];

export function findExists(masked) {
  const out = [];
  EX_RE.lastIndex = 0;
  for (let m; (m = EX_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Exists ----------------------------------------------------------------------------

export function insertExistsEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\exists';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Existence Quantifier at Caret ------------------------------------------------------

export function cycleExistsEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findExists(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Existence Quantifier Notation (read-only) ------------------------------------------

export function auditExists(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reA = /(?<![A-Za-z\\!~])(E!|!E|~E)(?![A-Za-z!=])/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      rows.push(row(src, r.s + m.index, 'ASCII "' + m[1] + '" used as an existence quantifier in math', 'Write it as ' + (m[1] === '~E' ? '\\nexists' : (m[1] === 'E!' ? '\\exists!' : '\\exists'))));
    }
    const reU = /[∃∄]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the quantifier as ' + (m[0] === '∄' ? '\\nexists' : '\\exists')));
    }
    const reS = /(?<![\\A-Za-z])(nexists|exists)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the quantifier as \\' + m[1]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openExistsAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditExists(src);
  if (!r.issues) { if (app.toast) app.toast('Existence quantifier notation looks clean in ' + f + '.'); return true; }
  const summary = 'Existence quantifier notation: ' + r.ascii + ' ASCII quantifier' + (r.ascii === 1 ? '' : 's') + ' · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-exists79-audit', 'Audit Existence Quantifier Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No existence quantifier notation issues found.');
}
