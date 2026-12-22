// Power-user UI/UX wave 77: Logical Conjunction & Disjunction Notation Ergonomics (Tell Me only).
//   - Insert Logical And (\wedge, in $...$ outside math)
//   - Cycle Logical Connective at Caret (\wedge -> \land -> \vee -> \lor -> \wedge)
//   - Audit Logical Connective Notation (read-only): ASCII "&&" / "&" used as and in math,
//     pasted Unicode ∧ ∨, and spelled-out "wedge" / "vee" / "land" / "lor" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const LOG_RE = /(?<!big)\\(wedge|land|vee|lor)(?![A-Za-z])/g;
const RING = ['wedge', 'land', 'vee', 'lor'];

export function findLogical(masked) {
  const out = [];
  LOG_RE.lastIndex = 0;
  for (let m; (m = LOG_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Logical And -----------------------------------------------------------------------

export function insertWedgeEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\wedge';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Logical Connective at Caret --------------------------------------------------------

export function cycleLogicalEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findLogical(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Logical Connective Notation (read-only) --------------------------------------------

export function auditLogical(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // "&&" or a lone "&" (not an alignment tab at a line start or after a space, not \&) between operands.
    const reA = /(&&)|(?<![\\&\s])\s&(?!&)\s(?=\S)/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      const ai = r.s + m.index + (m[1] ? 0 : m[0].indexOf('&'));
      rows.push(row(src, ai, 'ASCII "' + (m[1] || '&') + '" used as logical and in math', 'Write the conjunction as \\wedge or \\land'));
    }
    const reU = /[∧∨]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the connective as ' + (m[0] === '∧' ? '\\wedge' : '\\vee')));
    }
    const reS = /(?<![\\A-Za-z])(wedge|vee|land|lor)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the connective as \\' + m[1]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openLogicalAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditLogical(src);
  if (!r.issues) { if (app.toast) app.toast('Logical connective notation looks clean in ' + f + '.'); return true; }
  const summary = 'Logical connective notation: ' + r.ascii + ' ASCII and' + (r.ascii === 1 ? '' : 's') + ' · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-logical77-audit', 'Audit Logical Connective Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No logical connective notation issues found.');
}
